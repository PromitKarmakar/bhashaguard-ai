"""Classification endpoints."""

from __future__ import annotations

import time

from fastapi import APIRouter, HTTPException

from ..config import get_settings
from ..explanation import explain
from ..model_loader import ModelLoadError, manager
from ..schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    MultiAnalyzeRequest,
    Prediction,
)

router = APIRouter(prefix="/api", tags=["analysis"])

DIALECTS = {"Standard Bangla", "Chittagong", "Noakhali", "Barishal"}

NOTES = [
    "Confidence is the model's softmax output, not a calibrated certainty.",
    "The model was trained on Standard Bangla; dialect inputs are scored as-is.",
    "Translation is a separate service and is never used for classification.",
]


def _require_model() -> None:
    if manager.is_ready:
        return
    if not manager.ensure_loaded(wait_seconds=90):
        if manager.error:
            raise HTTPException(
                status_code=503,
                detail={
                    "error_code": "model_load_failed",
                    "message": "The model could not be loaded. Check the server logs and HF credentials.",
                    "detail": manager.error,
                },
            )
        raise HTTPException(
            status_code=503,
            detail={
                "error_code": "model_loading",
                "message": "The model is still loading. This can take a few minutes on a cold start.",
            },
        )


def _validate_dialect(dialect: str | None) -> str | None:
    if dialect is None:
        return None
    cleaned = dialect.strip()
    if cleaned not in DIALECTS:
        raise HTTPException(
            status_code=422,
            detail={
                "error_code": "invalid_dialect",
                "message": f"dialect must be one of {sorted(DIALECTS)}",
            },
        )
    return cleaned


def _meta(latency_ms: int) -> dict:
    settings = get_settings()
    status = manager.status()
    return {
        "model": status["model_name"],
        "model_format": status["model_format"],
        "source": "private Hugging Face repository",
        "latency_ms": latency_ms,
        "max_length": settings.model_max_length,
        "device": status["device"],
        "label_map": status["labels"],
    }


@router.post("/analyze", response_model=AnalyzeResponse)
def analyze(payload: AnalyzeRequest) -> AnalyzeResponse:
    settings = get_settings()
    text = payload.text.strip()
    if not text:
        raise HTTPException(status_code=422, detail={"error_code": "empty_text", "message": "Text is empty."})
    if len(text) > settings.max_text_length:
        raise HTTPException(
            status_code=422,
            detail={
                "error_code": "text_too_long",
                "message": f"Text exceeds the {settings.max_text_length} character limit.",
            },
        )

    dialect = _validate_dialect(payload.dialect)
    _require_model()

    try:
        started = time.perf_counter()
        prediction = manager.predict([text])[0]
        latency_ms = int((time.perf_counter() - started) * 1000)

        explanation_data = None
        if payload.explain and settings.explain_enabled:
            explanation_data = explain(text, manager, settings)

        return AnalyzeResponse(
            text=text,
            dialect=dialect or "Standard Bangla",
            prediction=Prediction(**prediction),
            explanation=explanation_data,  # type: ignore[arg-type]
            meta=_meta(latency_ms),
            notes=NOTES,
        )
    except ModelLoadError as exc:
        raise HTTPException(status_code=503, detail={"error_code": "model_unavailable", "message": str(exc)})


@router.post("/analyze/multi")
def analyze_multi(payload: MultiAnalyzeRequest) -> dict:
    settings = get_settings()
    if len(payload.items) > settings.max_batch_items:
        raise HTTPException(
            status_code=413,
            detail={
                "error_code": "batch_too_large",
                "message": f"Send at most {settings.max_batch_items} items per request.",
            },
        )

    cleaned_items = []
    for item in payload.items:
        text = item.text.strip()
        if not text:
            raise HTTPException(status_code=422, detail={"error_code": "empty_text", "message": "Text is empty."})
        if len(text) > settings.max_text_length:
            raise HTTPException(
                status_code=422,
                detail={
                    "error_code": "text_too_long",
                    "message": f"Text exceeds the {settings.max_text_length} character limit.",
                },
            )
        cleaned_items.append({"text": text, "dialect": _validate_dialect(item.dialect) or "Standard Bangla"})

    _require_model()
    started = time.perf_counter()
    try:
        predictions = manager.predict([item["text"] for item in cleaned_items])
    except ModelLoadError as exc:
        raise HTTPException(status_code=503, detail={"error_code": "model_unavailable", "message": str(exc)})

    latency_ms = int((time.perf_counter() - started) * 1000)
    items = []
    for item, prediction in zip(cleaned_items, predictions):
        items.append(
            {
                "text": item["text"],
                "dialect": item["dialect"],
                "prediction": prediction,
            }
        )

    return {"items": items, "latency_ms": latency_ms, "meta": _meta(latency_ms)}
