"""Research dashboard endpoints.

Model metrics are never invented. The API serves `backend/data/metrics.json`,
which is produced by the training notebook (see backend/scripts/export_metrics.py).
When the file is absent the endpoint returns status="pending" and the UI shows
setup instructions instead of numbers.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter

from ..config import get_settings
from ..dataset_store import store

router = APIRouter(prefix="/api/research", tags=["research"])

PENDING_MESSAGE = (
    "Model evaluation results have not been uploaded yet. Run the training notebook, "
    "export metrics.json with backend/scripts/export_metrics.py and place it in backend/data/."
)


def _pending() -> dict:
    return {
        "status": "pending",
        "message": PENDING_MESSAGE,
        "required_files": ["model_comparison_results.csv", "dialect_robustness_results.csv"],
        "models": [],
        "dialects": [],
    }


def load_metrics() -> dict:
    settings = get_settings()
    path = Path(settings.metrics_path)
    if not path.exists():
        return _pending()
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        return {"status": "invalid", "message": f"metrics.json could not be parsed: {exc}", "models": [], "dialects": []}
    if not isinstance(payload, dict):
        return {"status": "invalid", "message": "metrics.json must contain a JSON object.", "models": [], "dialects": []}

    models = payload.get("models") or []
    dialects = payload.get("dialects") or []
    payload.setdefault("generated_at", datetime.now(timezone.utc).isoformat())
    payload.setdefault("status", "ready" if models else "pending")
    payload["models"] = models
    payload["dialects"] = dialects
    return payload


@router.get("/metrics")
def metrics() -> dict:
    return load_metrics()


@router.get("/dataset")
def dataset_stats() -> dict:
    stats = store.stats()
    stats.setdefault("status", "ready")
    return stats


@router.get("/overview")
def overview() -> dict:
    metrics_payload = load_metrics()
    stats = store.stats()
    return {
        "metrics_status": metrics_payload.get("status"),
        "models": [model.get("name") for model in metrics_payload.get("models", [])],
        "dataset_rows": stats.get("rows"),
        "classes": stats.get("classes"),
        "dialects": stats.get("dialects"),
    }
