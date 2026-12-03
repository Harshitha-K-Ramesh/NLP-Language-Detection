"""End-to-end verification tests for the NLP Language Detection API and frontend assets."""

import sys
import requests

BASE_URL = "http://127.0.0.1:8000"

MULTILINGUAL_CASES = [
    ("en", "English", "Hello, how are you?"),
    ("kn", "Kannada", "ನಮಸ್ಕಾರ, ನೀವು ಹೇಗಿದ್ದೀರಿ?"),
    ("hi", "Hindi", "नमस्ते, आप कैसे हैं?"),
    ("te", "Telugu", "నమస్కారం, మీరు ఎలా ఉన్నారు?"),
    ("ta", "Tamil", "வணக்கம், நீங்கள் எப்படி இருக்கிறீர்கள்?"),
    ("ml", "Malayalam", "നമസ്കാരം, നിങ്ങൾക്ക് സുഖമാണോ?"),
    ("bn", "Bengali", "নমস্কার, আপনি কেমন আছেন?"),
    ("mr", "Marathi", "नमस्कार, तुम्ही कसे आहात?"),
    ("fr", "French", "Bonjour, comment allez-vous ?"),
    ("de", "German", "Hallo, wie geht es Ihnen?"),
    ("es", "Spanish", "Hola, ¿cómo estás?"),
    ("it", "Italian", "Ciao, come stai?"),
    ("pt", "Portuguese", "Olá, tudo bem com você?"),
    ("ar", "Arabic", "مرحباً، كيف حالك؟"),
    ("ru", "Russian", "Привет, как дела?"),
    ("zh", "Chinese", "你好，你最近怎么样？"),
    ("ja", "Japanese", "こんにちは、お元気ですか？"),
    ("ko", "Korean", "안녕하세요, 잘 지내세요?"),
]


def run_all_tests() -> None:
    # 1. Verify frontend HTML and static vendor assets load
    for path in [
        "/",
        "/static/css/styles.css",
        "/static/js/globe.js",
        "/static/js/app.jsx",
        "/static/vendor/react.production.min.js",
        "/static/vendor/react-dom.production.min.js",
        "/static/vendor/babel.min.js",
        "/static/vendor/chart.umd.min.js",
    ]:
        res = requests.get(f"{BASE_URL}{path}", timeout=10)
        assert res.status_code == 200, f"Static asset failed: {path} -> {res.status_code}"
    print("[PASS] Frontend HTML and all local static/vendor assets served (HTTP 200)")

    # 2. Verify health & languages endpoints
    health = requests.get(f"{BASE_URL}/api/health", timeout=10)
    assert health.status_code == 200
    health_data = health.json()
    assert health_data["status"] == "ok"
    assert health_data["supported_languages"] == 176

    langs = requests.get(f"{BASE_URL}/api/languages", timeout=10)
    assert langs.status_code == 200
    langs_data = langs.json()
    assert langs_data["total"] == 176
    assert len(langs_data["samples"]) == 18
    print("[PASS] /api/health and /api/languages verified (176 languages, 18 samples)")

    # 3. Reset session before testing detections
    del_res = requests.delete(f"{BASE_URL}/api/history", timeout=10)
    assert del_res.status_code == 200

    # 4. Verify all 18 languages via real fastText predictions
    for expected_code, expected_name, text in MULTILINGUAL_CASES:
        res = requests.post(
            f"{BASE_URL}/api/detect",
            json={"text": text, "record_history": True},
            timeout=10,
        )
        assert res.status_code == 200, f"Failed for {expected_name}: {res.text}"
        data = res.json()
        assert data["language_code"] == expected_code, (
            f"Mismatch for '{text}': expected {expected_code}, got {data['language_code']}"
        )
        assert data["language_name"] == expected_name
        assert 0.0 < data["confidence_percentage"] <= 100.0
        assert len(data["top_candidates"]) >= 1
        assert len(data["telemetry"]["stage_timings_ms"]) == 6
        print(
            f"  [OK] {expected_name:<10} ({expected_code}) -> {data['confidence_percentage']:6.2f}% | "
            f"latency={data['telemetry']['total_latency_ms']}ms"
        )
    print(f"[PASS] All {len(MULTILINGUAL_CASES)} languages accurately classified by fastText lid.176")

    # 5. Verify multi-line text normalization & short text warning
    multiline = requests.post(
        f"{BASE_URL}/api/detect",
        json={"text": "Hello world!\n\nThis is a multi-line\tNLP test.", "record_history": False},
        timeout=10,
    )
    assert multiline.status_code == 200
    assert multiline.json()["language_code"] == "en"

    short_res = requests.post(
        f"{BASE_URL}/api/detect",
        json={"text": "Hi", "record_history": False},
        timeout=10,
    )
    assert short_res.status_code == 200
    assert short_res.json()["is_short_text"] is True
    assert short_res.json()["warning"] is not None
    print("[PASS] Multi-line normalization & short-text warning verified")

    # 6. Verify invalid/empty error handling
    for bad_text in ["", "   \n\t  ", "1234567890", "!@#$%^&*()"]:
        bad_res = requests.post(
            f"{BASE_URL}/api/detect",
            json={"text": bad_text, "record_history": True},
            timeout=10,
        )
        assert bad_res.status_code == 400, f"Expected 400 for '{bad_text}', got {bad_res.status_code}"
    print("[PASS] Empty, whitespace, numeric, and symbol-only inputs cleanly rejected (HTTP 400)")

    # 7. Verify session stats & history match exactly 18 recorded detections
    stats = requests.get(f"{BASE_URL}/api/stats", timeout=10).json()
    assert stats["session_texts_analyzed"] == len(MULTILINGUAL_CASES)
    assert stats["most_recent_language"] == "Korean"
    assert len(stats["language_distribution"]) == len(MULTILINGUAL_CASES)
    print("[PASS] Session stats & distribution verified (18/18 recorded)")

    # Clean up test session history
    requests.delete(f"{BASE_URL}/api/history", timeout=10)
    print("[PASS] Session history cleaned up successfully")


if __name__ == "__main__":
    try:
        run_all_tests()
    except AssertionError as exc:
        print(f"[FAIL] {exc}", file=sys.stderr)
        sys.exit(1)
