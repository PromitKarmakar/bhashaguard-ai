"""Application settings.

Environment variables can be provided via the process environment or a `.env`
file next to the backend package. See `.env.example` for the full list.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(BASE_DIR / ".env", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "BhashaGuard AI API"
    app_version: str = "1.0.0"
    environment: str = "production"
    log_level: str = "info"

    # ------------------------------------------------------------------
    # Model source (private Hugging Face repository)
    # ------------------------------------------------------------------
    hf_repo_id: str | None = None
    hf_model_filename: str = "final_abusive_model.zip"
    hf_token: str | None = None
    hf_revision: str | None = None

    # Optional local override for development (skips the HF download).
    model_zip_path: str | None = None
    model_cache_dir: Path = BASE_DIR / "model_cache"

    # Model runtime
    model_format: str = "auto"  # auto | transformers
    model_max_length: int = 128
    model_batch_size: int = 16
    model_dtype: str = "float32"  # float32 | float16
    model_device: str = "cpu"
    model_num_threads: int = 2
    model_warmup: bool = True

    # If the model config only exposes LABEL_0/LABEL_1, this flag tells the
    # API which index means "Abusive". Verify it against your training code.
    label_1_is_abusive: bool = True

    # Optional fallback tokenizer when the ZIP contains weights only.
    model_tokenizer_fallback: str | None = None

    # ------------------------------------------------------------------
    # Explainability
    # ------------------------------------------------------------------
    explain_enabled: bool = True
    explain_max_words: int = 40
    explain_batch_size: int = 16

    # ------------------------------------------------------------------
    # Translation (separate service, never used by the classifier)
    # ------------------------------------------------------------------
    translation_provider: str = "google"  # google | libretranslate | none
    libretranslate_url: str | None = None
    libretranslate_api_key: str | None = None
    translation_cache_size: int = 256

    # ------------------------------------------------------------------
    # Data and research artefacts
    # ------------------------------------------------------------------
    dataset_path: Path = BASE_DIR / "data" / "bidwesh_dataset.csv"
    regional_path: Path = BASE_DIR / "data" / "regional_texts.csv"
    dataset_stats_path: Path = BASE_DIR / "app" / "data" / "dataset_stats.json"
    metrics_path: Path = BASE_DIR / "data" / "metrics.json"

    # ------------------------------------------------------------------
    # HTTP
    # ------------------------------------------------------------------
    cors_origins: str = "*"
    max_text_length: int = 2000
    max_batch_items: int = 12


@lru_cache
def get_settings() -> Settings:
    return Settings()
