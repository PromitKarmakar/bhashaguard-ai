"""Dataset explorer endpoints."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query

from ..dataset_store import store

router = APIRouter(prefix="/api/dataset", tags=["dataset"])


@router.get("/rows")
def list_rows(
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=50),
    q: str | None = Query(default=None, max_length=200),
    label: int | None = Query(default=None, ge=0, le=1),
) -> dict:
    if not store.loaded:
        raise HTTPException(
            status_code=503,
            detail={"error_code": "dataset_unavailable", "message": store.error or "Dataset is not loaded."},
        )
    return store.list_rows(offset=offset, limit=limit, query=q, label=label)


@router.get("/rows/{row_id}")
def get_row(row_id: int) -> dict:
    if not store.loaded:
        raise HTTPException(
            status_code=503,
            detail={"error_code": "dataset_unavailable", "message": store.error or "Dataset is not loaded."},
        )
    row = store.get_row(row_id)
    if row is None:
        raise HTTPException(
            status_code=404,
            detail={"error_code": "row_not_found", "message": f"No dataset row with id {row_id}."},
        )
    return row
