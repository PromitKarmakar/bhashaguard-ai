"""Explainable AI: leave-one-out token ablation.

For every word in the input we replace that single word with the tokenizer's
mask token, run the *same* model again and measure how the abusive probability
changes.

  delta = P(abusive | full text) - P(abusive | word masked)

A positive delta means the word pushed the model towards "Abusive"; a negative
delta means it pushed towards "Non-abusive". The numbers are computed from the
deployed model at request time - nothing is fabricated, and the method is a
local feature-attribution heuristic, not a causal proof.
"""

from __future__ import annotations

from typing import Any

from .config import Settings, get_settings
from .model_loader import ModelManager


def _word_spans(tokenizer, text: str, max_length: int) -> list[dict[str, Any]] | None:
    """Group subword tokens into words with character offsets.

    Returns None when the tokenizer cannot provide offsets (non-fast tokenizer).
    """
    if not getattr(tokenizer, "is_fast", False):
        return None
    try:
        encoded = tokenizer(
            text,
            truncation=True,
            max_length=max_length,
            return_offsets_mapping=True,
        )
    except Exception:  # noqa: BLE001 - fall back to whitespace splitting
        return None

    offsets = encoded.get("offset_mapping")
    word_ids = encoded.word_ids()
    if offsets is None or word_ids is None:
        return None

    words: list[dict[str, Any]] = []
    for token_index, word_id in enumerate(word_ids):
        if word_id is None:
            continue
        start, end = offsets[token_index]
        if start == end:
            continue
        if words and words[-1]["index"] == word_id:
            words[-1]["start"] = min(words[-1]["start"], start)
            words[-1]["end"] = max(words[-1]["end"], end)
        else:
            words.append({"index": word_id, "start": start, "end": end})
    return words


def _whitespace_spans(text: str) -> list[dict[str, Any]]:
    words: list[dict[str, Any]] = []
    cursor = 0
    for index, chunk in enumerate(text.split()):
        start = text.find(chunk, cursor)
        if start == -1:
            start = cursor
        end = start + len(chunk)
        words.append({"index": index, "start": start, "end": end})
        cursor = end
    return words


def explain(
    text: str,
    model: ModelManager,
    settings: Settings | None = None,
    max_words: int | None = None,
) -> dict[str, Any]:
    settings = settings or get_settings()
    limit = max_words or settings.explain_max_words

    spans = _word_spans(model.tokenizer, text, settings.model_max_length)
    if spans is None:
        spans = _whitespace_spans(text)

    truncated = len(spans) > limit
    spans = spans[:limit]
    if not spans:
        return {
            "method": "leave-one-out token ablation",
            "method_code": "token_ablation",
            "base_probability": None,
            "mask_token": None,
            "word_count": 0,
            "explained_words": 0,
            "truncated": False,
            "tokens": [],
            "top": [],
            "note": "No tokens available to explain.",
        }

    mask_token = getattr(model.tokenizer, "mask_token", None) or "[MASK]"
    base_probability = float(model.predict([text])[0]["abusive_probability"])

    variants = [text[: span["start"]] + mask_token + text[span["end"] :] for span in spans]
    predictions = model.predict(variants, batch_size=settings.explain_batch_size)

    raw_scores = []
    for span, prediction in zip(spans, predictions):
        delta = base_probability - float(prediction["abusive_probability"])
        raw_scores.append(
            {
                "word": text[span["start"] : span["end"]],
                "start": span["start"],
                "end": span["end"],
                "delta": round(delta, 6),
            }
        )

    total = sum(abs(item["delta"]) for item in raw_scores) or 1.0
    tokens = []
    for item in raw_scores:
        magnitude = abs(item["delta"])
        tokens.append(
            {
                "word": item["word"],
                "start": item["start"],
                "end": item["end"],
                "delta": item["delta"],
                "direction": "abusive" if item["delta"] > 0 else "non-abusive",
                "weight": round(magnitude / total, 6),
            }
        )

    top = sorted(tokens, key=lambda item: abs(item["delta"]), reverse=True)[:8]

    return {
        "method": "leave-one-out token ablation",
        "method_code": "token_ablation",
        "base_probability": round(base_probability, 6),
        "mask_token": mask_token,
        "word_count": len(spans),
        "explained_words": len(tokens),
        "truncated": truncated,
        "tokens": tokens,
        "top": top,
        "note": (
            "Each word was replaced with the mask token and the model was re-run. "
            "delta = P(abusive | full text) - P(abusive | word masked). Positive values "
            "push the prediction towards Abusive, negative values towards Non-abusive. "
            "This is a local heuristic, not a causal explanation."
        ),
    }
