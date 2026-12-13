"""Model loading and inference.

The trained ELECTRA checkpoint is stored as a ZIP archive in a *private*
Hugging Face repository. This module downloads it once (using HF_TOKEN),
extracts it into a local cache directory and keeps the model in memory for the
lifetime of the process. No training happens here: inference only.

Supported archive layouts:
  * a Hugging Face transformers model folder anywhere in the archive
    (config.json + model.safetensors / pytorch_model.bin + tokenizer files)
  * the same, but without tokenizer files -> set MODEL_TOKENIZER_FALLBACK
  * a torch state_dict (.pt/.pth) plus config.json

If the archive is a Keras/SavedModel export, the loader raises an explicit
error explaining how to convert it to a transformers checkpoint.
"""

from __future__ import annotations

import json
import logging
import shutil
import threading
import time
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import torch
from huggingface_hub import hf_hub_download
from transformers import AutoModelForSequenceClassification, AutoTokenizer

from .config import Settings, get_settings

logger = logging.getLogger("bhashaguard.model")

WEIGHT_FILES = ("model.safetensors", "pytorch_model.bin", "tf_model.h5")
TOKENIZER_FILES = (
    "tokenizer.json",
    "tokenizer_config.json",
    "vocab.txt",
    "vocab.json",
    "merges.txt",
    "spiece.model",
    "sentencepiece.bpe.model",
    "special_tokens_map.json",
    "added_tokens.json",
)


class ModelLoadError(RuntimeError):
    """Raised when the model archive cannot be loaded."""


def _safe_extract(zip_path: Path, target: Path) -> None:
    """Extract a ZIP while refusing path traversal (zip-slip) entries."""
    target.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(zip_path) as archive:
        for member in archive.infolist():
            member_path = (target / member.filename).resolve()
            if target.resolve() not in member_path.parents and member_path != target.resolve():
                raise ModelLoadError(f"Unsafe path inside model archive: {member.filename}")
        archive.extractall(target)


def _find_file(root: Path, names: tuple[str, ...]) -> Path | None:
    for name in names:
        matches = sorted(root.rglob(name))
        if matches:
            return matches[0]
    return None


def _find_config(root: Path) -> Path | None:
    configs = sorted(root.rglob("config.json"))
    for config in configs:
        try:
            payload = json.loads(config.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if isinstance(payload, dict) and ("architectures" in payload or "model_type" in payload):
            return config
    return None


def _resolve_abusive_index(id2label: dict[Any, Any], label_1_is_abusive: bool) -> int:
    """Return the class index that means 'Abusive'.

    Prefer explicit labels from model config; fall back to LABEL_1 when the
    config only contains generic Hugging Face placeholder labels.
    """
    negative = ("non", "normal", "neutral", "clean", "benign", "not")
    positive = ("abus", "hate", "offens", "toxic", "threat", "bully", "harass")

    for index, label in id2label.items():
        low = str(label).lower().strip()
        if any(marker in low for marker in negative):
            continue
        if any(marker in low for marker in positive):
            return int(index)

    for index, label in id2label.items():
        low = str(label).lower().strip()
        if any(marker in low for marker in negative):
            continue
        if low in {"1", "1.0"}:
            return int(index)

    return 1 if label_1_is_abusive else 0


class ModelManager:
    """Thread-safe holder for the ELECTRA model, tokenizer and label mapping."""

    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()
        self._lock = threading.Lock()
        self._infer_lock = threading.Lock()
        self._ready = False
        self._error: str | None = None
        self._loading = False
        self._load_started_at: float | None = None
        self._loaded_at: str | None = None
        self._load_seconds: float | None = None
        self.model: Any = None
        self.tokenizer: Any = None
        self.abusive_index: int = 1
        self.id2label: dict[int, str] = {0: "Non-abusive", 1: "Abusive"}
        self.model_name: str = "unknown"
        self.model_format: str = "unknown"
        self.source: str = "unknown"

    # ------------------------------------------------------------------
    # State
    # ------------------------------------------------------------------
    @property
    def is_ready(self) -> bool:
        return self._ready

    @property
    def is_loading(self) -> bool:
        return self._loading

    @property
    def error(self) -> str | None:
        return self._error

    def status(self) -> dict[str, Any]:
        return {
            "loaded": self._ready,
            "loading": self._loading,
            "error": self._error,
            "loaded_at": self._loaded_at,
            "load_seconds": self._load_seconds,
            "model_name": self.model_name,
            "model_format": self.model_format,
            "source": self.source,
            "labels": {str(k): v for k, v in self.id2label.items()},
            "abusive_index": self.abusive_index,
            "device": self.settings.model_device,
        }

    # ------------------------------------------------------------------
    # Loading
    # ------------------------------------------------------------------
    def ensure_loaded(self, wait_seconds: float = 0.0) -> bool:
        """Load the model on first use.

        Returns True when the model is ready. When `wait_seconds` is positive,
        the caller blocks for up to that long while a background load finishes.
        """
        if self._ready:
            return True

        if wait_seconds > 0:
            deadline = time.monotonic() + wait_seconds
            while time.monotonic() < deadline:
                if self._ready:
                    return True
                if self._error:
                    return False
                if not self._loading:
                    # No background load is in flight (for example when the
                    # lifespan hook did not run). Start one synchronously.
                    return self.ensure_loaded()
                time.sleep(0.5)
            return self._ready

        with self._lock:
            if self._ready or self._loading or self._error:
                return self._ready
            self._loading = True
            self._load_started_at = time.monotonic()
        try:
            self._load()
        except Exception as exc:  # noqa: BLE001 - surfaced through status()
            logger.exception("Model loading failed")
            self._error = f"{type(exc).__name__}: {exc}"
            self._ready = False
        finally:
            self._loading = False
        return self._ready

    def start_background_load(self) -> None:
        """Kick off loading without blocking application startup."""
        if self._ready or self._loading or self._error:
            return
        thread = threading.Thread(target=self.ensure_loaded, name="model-loader", daemon=True)
        thread.start()

    def _load(self) -> None:
        started = time.monotonic()
        settings = self.settings

        torch.set_num_threads(max(1, settings.model_num_threads))

        archive = self._resolve_archive()
        cache_root = Path(settings.model_cache_dir)
        extract_dir = cache_root / "extracted"
        cache_root.mkdir(parents=True, exist_ok=True)

        marker = extract_dir / ".extracted"
        archive_signature = f"{archive.name}:{archive.stat().st_size}:{int(archive.stat().st_mtime)}"
        if marker.exists() and marker.read_text(encoding="utf-8").strip() == archive_signature:
            logger.info("Reusing extracted model at %s", extract_dir)
        else:
            logger.info("Extracting %s into %s", archive, extract_dir)
            shutil.rmtree(extract_dir, ignore_errors=True)
            _safe_extract(archive, extract_dir)
            marker.write_text(archive_signature, encoding="utf-8")

        config_path = _find_config(extract_dir)
        if config_path is None:
            raise ModelLoadError(
                "No transformers config.json found in the model archive. "
                "If your ZIP contains a Keras export, re-export it with "
                "model.save_pretrained(...) and tokenizer.save_pretrained(...) first."
            )

        model_dir = config_path.parent
        tokenizer = self._load_tokenizer(model_dir)

        dtype = torch.float16 if settings.model_dtype.lower() == "float16" else torch.float32
        model = AutoModelForSequenceClassification.from_pretrained(
            model_dir,
            torch_dtype=dtype,
        )
        model.to(settings.model_device)
        model.eval()

        raw_id2label = getattr(model.config, "id2label", None) or {0: "LABEL_0", 1: "LABEL_1"}
        id2label = {int(k): str(v) for k, v in raw_id2label.items()}
        abusive_index = _resolve_abusive_index(id2label, settings.label_1_is_abusive)

        self.model = model
        self.tokenizer = tokenizer
        self.id2label = id2label
        self.abusive_index = abusive_index
        self.model_name = getattr(model.config, "_name_or_path", None) or model_dir.name
        self.model_format = "transformers"
        self.source = str(archive)
        self._load_seconds = round(time.monotonic() - started, 3)
        self._loaded_at = datetime.now(timezone.utc).isoformat()
        self._ready = True

        if settings.model_warmup:
            try:
                self.predict(["মডেল প্রস্তুত আছে"], with_probabilities=True)
            except Exception:  # noqa: BLE001 - warmup is best effort
                logger.warning("Model warmup failed", exc_info=True)

        logger.info(
            "Model ready in %.1fs | labels=%s | abusive_index=%s",
            self._load_seconds,
            id2label,
            abusive_index,
        )

    def _resolve_archive(self) -> Path:
        settings = self.settings
        if settings.model_zip_path:
            local = Path(settings.model_zip_path).expanduser()
            if not local.exists():
                raise ModelLoadError(f"MODEL_ZIP_PATH points to a missing file: {local}")
            return local

        if not settings.hf_repo_id:
            raise ModelLoadError(
                "Set HF_REPO_ID (private Hugging Face repository id) or MODEL_ZIP_PATH. "
                "The model is never loaded from a public repository by default."
            )

        logger.info("Downloading %s from %s", settings.hf_model_filename, settings.hf_repo_id)
        return Path(
            hf_hub_download(
                repo_id=settings.hf_repo_id,
                filename=settings.hf_model_filename,
                revision=settings.hf_revision or None,
                repo_type="model",
                token=settings.hf_token or None,
                cache_dir=str(Path(settings.model_cache_dir) / "hf"),
            )
        )

    def _load_tokenizer(self, model_dir: Path):
        try:
            return AutoTokenizer.from_pretrained(model_dir, use_fast=True)
        except Exception as exc:  # noqa: BLE001 - fall back below
            fallback = self.settings.model_tokenizer_fallback
            if not fallback:
                raise ModelLoadError(
                    "The model archive has no tokenizer files. Set MODEL_TOKENIZER_FALLBACK "
                    "to the tokenizer used during training (for example csebuetnlp/banglabert)."
                ) from exc
            logger.warning("Tokenizer missing in archive, falling back to %s", fallback)
            return AutoTokenizer.from_pretrained(fallback, use_fast=True)

    # ------------------------------------------------------------------
    # Inference
    # ------------------------------------------------------------------
    @torch.inference_mode()
    def _forward(self, texts: list[str]) -> torch.Tensor:
        encoded = self.tokenizer(
            texts,
            truncation=True,
            padding=True,
            max_length=self.settings.model_max_length,
            return_tensors="pt",
        )
        encoded = {key: value.to(self.settings.model_device) for key, value in encoded.items()}
        return self.model(**encoded).logits

    def predict(
        self, texts: list[str], batch_size: int | None = None, with_probabilities: bool = True
    ) -> list[dict[str, Any]]:
        """Classify texts. Returns one result per input, in the same order."""
        if not texts:
            return []
        if not self._ready:
            raise ModelLoadError("Model is not loaded")

        batch = batch_size or self.settings.model_batch_size
        results: list[dict[str, Any]] = []

        with self._infer_lock:
            for start in range(0, len(texts), batch):
                chunk = texts[start : start + batch]
                logits = self._forward(chunk)
                probabilities = torch.softmax(logits.float(), dim=-1).cpu().tolist()
                for row in probabilities:
                    abusive_prob = float(row[self.abusive_index])
                    non_abusive_prob = 1.0 - abusive_prob
                    predicted_index = int(max(range(len(row)), key=lambda i: row[i]))
                    label = self.id2label.get(predicted_index, f"LABEL_{predicted_index}")
                    if predicted_index == self.abusive_index:
                        label = "Abusive"
                    elif len(row) == 2:
                        label = "Non-abusive"
                    results.append(
                        {
                            "label": label,
                            "predicted_index": predicted_index,
                            "abusive_probability": round(abusive_prob, 6),
                            "non_abusive_probability": round(non_abusive_prob, 6),
                            "confidence": round(max(abusive_prob, non_abusive_prob), 6)
                            if len(row) == 2
                            else round(float(row[predicted_index]), 6),
                            "probabilities": {str(i): round(float(p), 6) for i, p in enumerate(row)},
                        }
                    )
        return results

    def predict_one(self, text: str) -> dict[str, Any]:
        return self.predict([text])[0]


manager = ModelManager()
