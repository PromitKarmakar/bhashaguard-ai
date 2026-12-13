"""BhashaGuard AI FastAPI application entry point."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from .config import get_settings
from .dataset_store import store
from .model_loader import manager
from .routers import analysis, dataset, health, research, translation

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("bhashaguard")


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    store.load()
    if store.loaded:
        logger.info("Dataset loaded: %s rows", store.count())
    else:
        logger.error("Dataset not loaded: %s", store.error)
    # Downloading the checkpoint can take minutes on a cold start. Do it in the
    # background so health checks and the UI stay responsive; /api/analyze
    # waits for the model to become ready.
    manager.start_background_load()
    yield


settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "Bangla abusive content detection API powered by a fine-tuned ELECTRA model "
        "loaded from a private Hugging Face repository. Includes token-level explanations, "
        "a separate translation service, dialect analysis and research metrics."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in settings.cors_origins.split(",") if origin.strip()],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=1024)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error on %s", request.url.path)
    return JSONResponse(
        status_code=500,
        content={"error_code": "internal_error", "message": "Unexpected server error."},
    )


app.include_router(health.router)
app.include_router(analysis.router)
app.include_router(translation.router)
app.include_router(research.router)
app.include_router(dataset.router)


@app.get("/", include_in_schema=False)
def root() -> dict:
    return {
        "service": settings.app_name,
        "version": settings.app_version,
        "docs": "/docs",
        "health": "/api/health",
        "endpoints": [
            "POST /api/analyze",
            "POST /api/analyze/multi",
            "POST /api/translate",
            "GET /api/research/metrics",
            "GET /api/research/dataset",
            "GET /api/dataset/rows",
            "GET /api/dataset/rows/{row_id}",
        ],
    }
