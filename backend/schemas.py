"""Pydantic request and response schemas for the NLP Language Detection API."""

from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class DetectRequest(BaseModel):
    text: str = Field(..., description="Input text to analyze and classify.")
    record_history: bool = Field(
        default=True,
        description="Whether to record this detection in the current session statistics and history.",
    )


class CandidatePrediction(BaseModel):
    code: str
    iso639_1: Optional[str]
    name: str
    native_name: str
    script: str
    family: str
    confidence: float


class ScriptDistribution(BaseModel):
    script: str
    count: int
    percentage: float


class PipelineTelemetry(BaseModel):
    raw_characters: int
    raw_bytes_utf8: int
    cleaned_characters: int
    word_count: int
    alpha_char_count: int
    whitespace_normalized_count: int
    detected_scripts: List[ScriptDistribution]
    sample_ngrams: List[str]
    model_name: str
    total_supported_languages: int
    stage_timings_ms: Dict[str, float]
    total_latency_ms: float


class DetectResponse(BaseModel):
    id: str
    timestamp: str
    input_preview: str
    cleaned_text: str
    language_name: str
    native_name: str
    language_code: str
    iso639_1: Optional[str]
    script: str
    family: str
    confidence: float
    confidence_percentage: float
    confidence_tier: str
    margin_over_second: float
    is_short_text: bool
    warning: Optional[str]
    explanation: str
    top_candidates: List[CandidatePrediction]
    telemetry: PipelineTelemetry


class SessionStatsResponse(BaseModel):
    total_supported_languages: int
    session_texts_analyzed: int
    most_recent_language: Optional[str]
    most_recent_code: Optional[str]
    most_recent_confidence: Optional[float]
    average_confidence: float
    average_latency_ms: float
    language_distribution: List[Dict[str, object]]
    confidence_history: List[Dict[str, object]]
