"""FastAPI Backend Server for NLP Language Detection System."""

from collections import Counter
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Dict, List

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend.language_catalog import LANGUAGE_CATALOG, SAMPLE_TEXTS
from backend.nlp_engine import LanguageDetectionEngine
from backend.schemas import DetectRequest, DetectResponse, SessionStatsResponse

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"

# In-memory session store (tracks genuine detections performed in the active server session)
session_history: List[DetectResponse] = []
engine: LanguageDetectionEngine | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global engine
    engine = LanguageDetectionEngine()
    yield
    session_history.clear()


app = FastAPI(
    title="Language Detection Using NLP API",
    description="Real-time multilingual language identification powered by fastText (lid.176).",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check() -> Dict[str, object]:
    if engine is None:
        raise HTTPException(status_code=503, detail="NLP engine is initializing.")
    return {
        "status": "ok",
        "model": engine.model_name,
        "supported_languages": engine.total_languages,
        "session_detections": len(session_history),
    }


@app.post("/api/detect", response_model=DetectResponse)
def detect_language(payload: DetectRequest) -> DetectResponse:
    if engine is None:
        raise HTTPException(status_code=503, detail="NLP model is not loaded yet.")

    if len(payload.text) > 20000:
        raise HTTPException(
            status_code=400,
            detail="Input exceeds the 20,000-character limit. Please provide a shorter excerpt.",
        )

    try:
        result = engine.detect(payload.text)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Model inference failed: {exc}") from exc

    if payload.record_history:
        session_history.insert(0, result)
        if len(session_history) > 100:
            session_history.pop()

    return result


@app.get("/api/languages")
def list_supported_languages() -> Dict[str, object]:
    languages = sorted(LANGUAGE_CATALOG.values(), key=lambda item: item["name"])
    return {
        "total": len(languages),
        "languages": languages,
        "samples": SAMPLE_TEXTS,
    }


@app.get("/api/history")
def get_history() -> Dict[str, object]:
    return {
        "count": len(session_history),
        "items": [item.model_dump() for item in session_history],
    }


@app.delete("/api/history")
def clear_history() -> Dict[str, object]:
    session_history.clear()
    return {"cleared": True, "count": 0}


@app.get("/api/stats", response_model=SessionStatsResponse)
def get_session_stats() -> SessionStatsResponse:
    total_supported = len(LANGUAGE_CATALOG)
    count = len(session_history)

    if count == 0:
        return SessionStatsResponse(
            total_supported_languages=total_supported,
            session_texts_analyzed=0,
            most_recent_language=None,
            most_recent_code=None,
            most_recent_confidence=None,
            average_confidence=0.0,
            average_latency_ms=0.0,
            language_distribution=[],
            confidence_history=[],
        )

    latest = session_history[0]
    lang_counts = Counter(item.language_name for item in session_history)
    code_by_name = {item.language_name: item.language_code for item in session_history}

    distribution = [
        {
            "language": lang,
            "code": code_by_name[lang],
            "count": lang_count,
            "percentage": round((lang_count / count) * 100.0, 1),
        }
        for lang, lang_count in lang_counts.most_common()
    ]

    avg_conf = round(
        sum(item.confidence_percentage for item in session_history) / count, 2
    )
    avg_lat = round(
        sum(item.telemetry.total_latency_ms for item in session_history) / count, 3
    )

    recent_series = [
        {
            "index": idx + 1,
            "language": item.language_name,
            "code": item.language_code,
            "confidence": item.confidence_percentage,
            "latency_ms": item.telemetry.total_latency_ms,
        }
        for idx, item in enumerate(reversed(session_history[:15]))
    ]

    return SessionStatsResponse(
        total_supported_languages=total_supported,
        session_texts_analyzed=count,
        most_recent_language=latest.language_name,
        most_recent_code=latest.language_code,
        most_recent_confidence=latest.confidence_percentage,
        average_confidence=avg_conf,
        average_latency_ms=avg_lat,
        language_distribution=distribution,
        confidence_history=recent_series,
    )


if FRONTEND_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(FRONTEND_DIR)), name="static")


@app.get("/")
def serve_index():
    index_path = FRONTEND_DIR / "index.html"
    if not index_path.exists():
        raise HTTPException(status_code=404, detail="Frontend index.html not found.")
    return FileResponse(str(index_path))
