"""Translation endpoint (separate from classification)."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..schemas import TranslateRequest, TranslationResponse
from ..translation import TranslationError, service

router = APIRouter(prefix="/api", tags=["translation"])


@router.post("/translate", response_model=TranslationResponse)
def translate(payload: TranslateRequest) -> TranslationResponse:
    try:
        result = service.translate(payload.text, target=payload.target)
    except TranslationError as exc:
        raise HTTPException(
            status_code=502,
            detail={
                "error_code": "translation_failed",
                "message": str(exc),
            },
        )
    return TranslationResponse(**result)
