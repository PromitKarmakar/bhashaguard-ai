"""Request and response schemas for the BhashaGuard AI API."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class AnalyzeRequest(BaseModel):
    model_config = ConfigDict(json_schema_extra={"example": {"text": "তুমি খুব খারাপ মানুষ।"}})

    text: str = Field(..., min_length=1, max_length=2000, description="Bangla text to classify")
    dialect: str | None = Field(
        default="Standard Bangla",
        description="Informational dialect tag: Standard Bangla, Chittagong, Noakhali or Barishal",
    )
    explain: bool = Field(default=True, description="Run leave-one-out token ablation")


class AnalyzeItem(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000)
    dialect: str | None = "Standard Bangla"


class MultiAnalyzeRequest(BaseModel):
    items: list[AnalyzeItem] = Field(..., min_length=1, max_length=12)
    explain: bool = Field(default=False)


class TranslateRequest(BaseModel):
    model_config = ConfigDict(json_schema_extra={"example": {"text": "তুমি খুব খারাপ মানুষ।"}})

    text: str = Field(..., min_length=1, max_length=2000)
    target: str = Field(default="en")


class Prediction(BaseModel):
    label: str
    predicted_index: int
    abusive_probability: float
    non_abusive_probability: float
    confidence: float
    probabilities: dict[str, float]


class ExplanationToken(BaseModel):
    word: str
    start: int
    end: int
    delta: float
    direction: str
    weight: float


class Explanation(BaseModel):
    method: str
    method_code: str
    base_probability: float | None
    mask_token: str | None
    word_count: int
    explained_words: int
    truncated: bool
    tokens: list[ExplanationToken]
    top: list[ExplanationToken]
    note: str


class AnalyzeMeta(BaseModel):
    model: str
    model_format: str
    source: str
    latency_ms: int
    max_length: int
    device: str
    label_map: dict[str, str]


class AnalyzeResponse(BaseModel):
    text: str
    dialect: str | None
    prediction: Prediction
    explanation: Explanation | None
    meta: AnalyzeMeta
    notes: list[str]


class MultiAnalyzeResponse(BaseModel):
    items: list[dict[str, Any]]


class TranslationResponse(BaseModel):
    text: str
    translation: str
    source_lang: str
    target_lang: str
    provider: str
    cached: bool
    note: str
