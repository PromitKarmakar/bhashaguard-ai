"""Health and metadata endpoints."""

from __future__ import annotations

from fastapi import APIRouter

from ..config import get_settings
from ..dataset_store import store
from ..model_loader import manager

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
def health() -> dict:
    settings = get_settings()
    status = manager.status()
    return {
        "status": "ok" if manager.is_ready else "loading",
        "service": settings.app_name,
        "version": settings.app_version,
        "environment": settings.environment,
        "model": status,
        "dataset": {
            "loaded": store.loaded,
            "rows": store.count(),
            "error": store.error,
        },
        "dialects": ["Standard Bangla", "Chittagong", "Noakhali", "Barishal"],
    }


@router.get("/meta")
def meta() -> dict:
    settings = get_settings()
    return {
        "name": settings.app_name,
        "version": settings.app_version,
        "task": "Bangla abusive content detection",
        "labels": ["Non-abusive", "Abusive"],
        "dialects": ["Standard Bangla", "Chittagong", "Noakhali", "Barishal"],
        "model_source": "private Hugging Face repository (loaded at startup)",
        "translation": "separate external service, not used for classification",
    }
