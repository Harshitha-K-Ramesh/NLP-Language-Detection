"""Real-time NLP Language Detection Engine powered by fastText (lid.176.ftz)."""

from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
import re
import time
import unicodedata
from typing import Dict, List, Tuple
import uuid

import fasttext

from backend.language_catalog import LANGUAGE_CATALOG, get_language_info
from backend.schemas import (
    CandidatePrediction,
    DetectResponse,
    PipelineTelemetry,
    ScriptDistribution,
)

DEFAULT_MODEL_PATH = Path(__file__).resolve().parent / "models" / "lid.176.ftz"

# Unicode block ranges for fast, deterministic script profiling
SCRIPT_RANGES: List[Tuple[int, int, str]] = [
    (0x0041, 0x024F, "Latin"),
    (0x0370, 0x03FF, "Greek"),
    (0x0400, 0x052F, "Cyrillic"),
    (0x0530, 0x058F, "Armenian"),
    (0x0590, 0x05FF, "Hebrew"),
    (0x0600, 0x06FF, "Arabic"),
    (0x0750, 0x077F, "Arabic"),
    (0x0900, 0x097F, "Devanagari"),
    (0x0980, 0x09FF, "Bengali-Assamese"),
    (0x0A00, 0x0A7F, "Gurmukhi"),
    (0x0A80, 0x0AFF, "Gujarati"),
    (0x0B00, 0x0B7F, "Odia"),
    (0x0B80, 0x0BFF, "Tamil"),
    (0x0C00, 0x0C7F, "Telugu"),
    (0x0C80, 0x0CFF, "Kannada"),
    (0x0D00, 0x0D7F, "Malayalam"),
    (0x0D80, 0x0DFF, "Sinhala"),
    (0x0E00, 0x0E7F, "Thai"),
    (0x0E80, 0x0EFF, "Lao"),
    (0x0F00, 0x0FFF, "Tibetan"),
    (0x1000, 0x109F, "Myanmar"),
    (0x10A0, 0x10FF, "Georgian"),
    (0x1100, 0x11FF, "Hangul"),
    (0x1200, 0x137F, "Ethiopic"),
    (0x1780, 0x17FF, "Khmer"),
    (0x3040, 0x309F, "Hiragana"),
    (0x30A0, 0x30FF, "Katakana"),
    (0x3130, 0x318F, "Hangul"),
    (0x4E00, 0x9FFF, "Han (CJK)"),
    (0xAC00, 0xD7AF, "Hangul"),
]


def _classify_char_script(ch: str) -> str:
    """Map an individual Unicode letter character to its script family."""
    cp = ord(ch)
    for start, end, script_name in SCRIPT_RANGES:
        if start <= cp <= end:
            return script_name
    name = unicodedata.name(ch, "")
    if name:
        return name.split(" ")[0].title()
    return "Other"


def _analyze_scripts(text: str) -> Tuple[List[ScriptDistribution], int]:
    """Count script characters across Unicode letter codepoints."""
    counts: Counter[str] = Counter()
    alpha_count = 0
    for ch in text:
        if ch.isalpha():
            alpha_count += 1
            counts[_classify_char_script(ch)] += 1

    if alpha_count == 0:
        return [], 0

    distributions = [
        ScriptDistribution(
            script=script,
            count=count,
            percentage=round((count / alpha_count) * 100.0, 1),
        )
        for script, count in counts.most_common(5)
    ]
    return distributions, alpha_count


def _extract_character_ngrams(text: str, max_items: int = 8) -> List[str]:
    """Extract representative character 3-grams (mirroring fastText subword features)."""
    tokens = [tok for tok in text.split(" ") if len(tok) >= 2]
    ngrams: Counter[str] = Counter()
    for token in tokens[:40]:
        padded = f"<{token}>"
        if len(padded) <= 3:
            ngrams[padded] += 1
        else:
            for i in range(len(padded) - 2):
                ngrams[padded[i : i + 3]] += 1
    return [gram for gram, _ in ngrams.most_common(max_items)]


def _confidence_tier(confidence: float) -> str:
    if confidence >= 0.90:
        return "Very High"
    if confidence >= 0.70:
        return "High"
    if confidence >= 0.45:
        return "Moderate"
    return "Low"


class LanguageDetectionEngine:
    """Loads fastText lid.176 model and executes a 6-stage NLP prediction pipeline."""

    def __init__(self, model_path: Path = DEFAULT_MODEL_PATH) -> None:
        if not model_path.exists():
            raise FileNotFoundError(
                f"Pretrained fastText model not found at {model_path}. "
                "Please place lid.176.ftz in backend/models/."
            )
        self.model_path = model_path
        self.model = fasttext.load_model(str(model_path))
        self.model_name = f"fastText ({model_path.name})"
        self.total_languages = len(LANGUAGE_CATALOG)

    def detect(self, raw_text: str) -> DetectResponse:
        """Run all 6 NLP pipeline stages on raw_text and return structured prediction."""
        pipeline_start = time.perf_counter()

        # Stage 1: Text Input Received & Validation
        t0 = time.perf_counter()
        if raw_text is None or not raw_text.strip():
            raise ValueError("Input text cannot be empty. Please enter or paste text to analyze.")
        raw_chars = len(raw_text)
        raw_bytes = len(raw_text.encode("utf-8"))
        t1 = time.perf_counter()

        # Stage 2: Text Preprocessing (Unicode NFC normalization + control/whitespace collapse)
        nfc_text = unicodedata.normalize("NFC", raw_text)
        no_ctrl = "".join(
            " " if unicodedata.category(ch) in ("Cc", "Zl", "Zp") else ch
            for ch in nfc_text
        )
        cleaned_text = re.sub(r"\s+", " ", no_ctrl).strip()
        whitespace_normalized = max(0, len(nfc_text) - len(cleaned_text))
        words = [w for w in cleaned_text.split(" ") if w]
        t2 = time.perf_counter()

        # Stage 3: NLP Feature Extraction (Unicode Script Profile + Subword Character N-grams)
        script_dist, alpha_count = _analyze_scripts(cleaned_text)
        if alpha_count == 0:
            raise ValueError(
                "No alphabetic or script characters detected. Please include words in any language (not only numbers or symbols)."
            )
        sample_ngrams = _extract_character_ngrams(cleaned_text)
        t3 = time.perf_counter()

        # Stage 4: Machine Learning Model Analysis (fastText lid.176 supervised inference)
        labels, probs = self.model.predict(cleaned_text, k=5)
        t4 = time.perf_counter()

        # Stage 5: Language Classification & ISO Mapping
        candidates: List[CandidatePrediction] = []
        for raw_label, raw_prob in zip(labels, probs):
            code = raw_label.replace("__label__", "").strip()
            prob = min(max(float(raw_prob), 0.0), 1.0)
            info = get_language_info(code)
            candidates.append(
                CandidatePrediction(
                    code=code,
                    iso639_1=info["iso639_1"],
                    name=info["name"],
                    native_name=info["native_name"],
                    script=info["script"],
                    family=info["family"],
                    confidence=round(prob, 6),
                )
            )

        top = candidates[0]
        second_conf = candidates[1].confidence if len(candidates) > 1 else 0.0
        margin = round(max(0.0, top.confidence - second_conf), 6)
        tier = _confidence_tier(top.confidence)
        is_short = alpha_count < 6
        warning = None
        if is_short:
            warning = (
                f"Short input ({alpha_count} letters). Short fragments can overlap across related languages; "
                "provide a full phrase or sentence for higher certainty."
            )
        t5 = time.perf_counter()

        # Stage 6: Explanation Generation & Response Packaging
        dominant_script = script_dist[0].script if script_dist else top.script
        dominant_script_pct = script_dist[0].percentage if script_dist else 100.0
        iso_display = top.iso639_1.upper() if top.iso639_1 else f"{top.code.upper()} (ISO 639-3)"
        ngram_preview = ", ".join(f"'{g}'" for g in sample_ngrams[:4]) if sample_ngrams else "character tokens"

        explanation = (
            f"The fastText lid.176 classifier identified {top.name} ({iso_display}) with "
            f"{top.confidence * 100:.2f}% confidence ({tier}). "
            f"Unicode script analysis shows {dominant_script_pct:.1f}% {dominant_script} script characters across "
            f"{len(words)} token(s), and subword n-grams such as {ngram_preview} scored "
            f"{margin * 100:.2f} percentage points ahead of the runner-up "
            f"({candidates[1].name if len(candidates) > 1 else 'N/A'})."
        )
        t6 = time.perf_counter()

        stage_timings = {
            "input_received": round((t1 - t0) * 1000.0, 3),
            "preprocessing": round((t2 - t1) * 1000.0, 3),
            "feature_extraction": round((t3 - t2) * 1000.0, 3),
            "model_analysis": round((t4 - t3) * 1000.0, 3),
            "classification": round((t5 - t4) * 1000.0, 3),
            "completed": round((t6 - t5) * 1000.0, 3),
        }
        total_latency = round((t6 - pipeline_start) * 1000.0, 3)

        preview = cleaned_text if len(cleaned_text) <= 120 else f"{cleaned_text[:117]}..."

        return DetectResponse(
            id=str(uuid.uuid4())[:8],
            timestamp=datetime.now(timezone.utc).isoformat(),
            input_preview=preview,
            cleaned_text=cleaned_text,
            language_name=top.name,
            native_name=top.native_name,
            language_code=top.code,
            iso639_1=top.iso639_1,
            script=top.script,
            family=top.family,
            confidence=top.confidence,
            confidence_percentage=round(top.confidence * 100.0, 2),
            confidence_tier=tier,
            margin_over_second=round(margin * 100.0, 2),
            is_short_text=is_short,
            warning=warning,
            explanation=explanation,
            top_candidates=candidates,
            telemetry=PipelineTelemetry(
                raw_characters=raw_chars,
                raw_bytes_utf8=raw_bytes,
                cleaned_characters=len(cleaned_text),
                word_count=len(words),
                alpha_char_count=alpha_count,
                whitespace_normalized_count=whitespace_normalized,
                detected_scripts=script_dist,
                sample_ngrams=sample_ngrams,
                model_name=self.model_name,
                total_supported_languages=self.total_languages,
                stage_timings_ms=stage_timings,
                total_latency_ms=total_latency,
            ),
        )
