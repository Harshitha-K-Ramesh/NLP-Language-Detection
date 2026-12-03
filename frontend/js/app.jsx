const { useState, useEffect, useRef, useMemo } = React;

const PIPELINE_STAGES = [
  {
    key: "input_received",
    step: 1,
    title: "Text Input Received",
    shortDesc: "UTF-8 validation & byte profiling",
  },
  {
    key: "preprocessing",
    step: 2,
    title: "Text Preprocessing",
    shortDesc: "Unicode NFC & whitespace normalization",
  },
  {
    key: "feature_extraction",
    step: 3,
    title: "NLP Feature Extraction",
    shortDesc: "Subword 3-grams & script profiling",
  },
  {
    key: "model_analysis",
    step: 4,
    title: "Machine Learning Model Analysis",
    shortDesc: "fastText lid.176 embedding forward pass",
  },
  {
    key: "classification",
    step: 5,
    title: "Language Classification",
    shortDesc: "Softmax scoring & ISO 639-1 mapping",
  },
  {
    key: "completed",
    step: 6,
    title: "Detection Completed",
    shortDesc: "Confidence metrics & explanation ready",
  },
];

const ARCHITECTURE_STAGES = [
  {
    id: "input",
    title: "User Text Input",
    tag: "Stage 01",
    summary:
      "Raw multilingual text enters the REST API via UTF-8 encoding. The backend validates that the payload is non-empty, measures byte length, and inspects character boundaries safely across Latin, Indic, CJK, Arabic, and Cyrillic scripts.",
    algorithm: "UTF-8 Stream Validation & Boundary Check",
    transformExample: (text) => `Raw Input (${new Blob([text]).size} bytes): "${text.slice(0, 90)}${text.length > 90 ? "..." : ""}"`,
  },
  {
    id: "preprocess",
    title: "Text Preprocessing",
    tag: "Stage 02",
    summary:
      "Unicode characters are canonically composed using NFC normalization so accented letters and Indic vowel signs map consistently. Control characters, line breaks, and redundant whitespace are normalized without stripping meaningful diacritics.",
    algorithm: "unicodedata.normalize('NFC') + Regex Whitespace Folding",
    transformExample: (text) => {
      const cleaned = text.normalize("NFC").replace(/\s+/g, " ").trim();
      return `Normalized Tokens (${cleaned.split(" ").filter(Boolean).length} words): "${cleaned.slice(0, 90)}${cleaned.length > 90 ? "..." : ""}"`;
    },
  },
  {
    id: "features",
    title: "Feature Extraction",
    tag: "Stage 03",
    summary:
      "Because unseen words or short phrases occur across 176 languages, the pipeline breaks tokens into overlapping character n-grams (subwords) and profiles Unicode script blocks. Character n-grams capture morphological endings and orthographic signatures.",
    algorithm: "Character N-Grams + FNV-1a Feature Hashing + Script Block Histogram",
    transformExample: (text) => {
      const tokens = text.trim().split(/\s+/).filter((t) => t.length >= 2).slice(0, 4);
      const grams = [];
      tokens.forEach((tok) => {
        const padded = `<${tok}>`;
        for (let i = 0; i <= padded.length - 3 && grams.length < 8; i++) {
          grams.push(padded.slice(i, i + 3));
        }
      });
      return `Extracted Subword N-Grams: [${grams.map((g) => `"${g}"`).join(", ")}]`;
    },
  },
  {
    id: "model",
    title: "Language Detection Model",
    tag: "Stage 04",
    summary:
      "The pretrained fastText lid.176 supervised model maps hashed word and subword n-grams into a dense low-dimensional embedding vector, averages them into a hidden document representation, and multiplies by a 176-class linear output matrix.",
    algorithm: "fastText Supervised Subword Classifier (lid.176.ftz)",
    transformExample: () => "Hidden Vector h = (1 / N) * Σ Embed(n-gram_i)  →  Logits z = W · h across 176 classes",
  },
  {
    id: "classify",
    title: "Language Classification",
    tag: "Stage 05",
    summary:
      "A softmax activation converts raw class logits into calibrated probabilities summing to 1.0. The top-k labels (e.g., __label__kn, __label__en) are sorted by confidence and mapped to human-readable language names, native scripts, and ISO 639-1 codes.",
    algorithm: "Softmax Probability Calibration & Top-K Ranking",
    transformExample: (text, lastResult) =>
      lastResult
        ? `Top Candidates: ${lastResult.top_candidates
            .slice(0, 3)
            .map((c) => `${c.name} (${(c.confidence * 100).toFixed(2)}%)`)
            .join(" | ")}`
        : "Softmax Top-3 Rank: Kannada (99.36%) | Malayalam (0.21%) | Tatar (0.12%)",
  },
  {
    id: "output",
    title: "Predicted Language Output",
    tag: "Stage 06",
    summary:
      "The final JSON response packages the predicted language, ISO code, confidence score, script distribution, latency breakdown, and human-friendly explanation, updating the UI gauges and live session analytics.",
    algorithm: "Structured Telemetry & Session Analytics Sync",
    transformExample: (text, lastResult) =>
      lastResult
        ? `Output → ${lastResult.language_name} [${(lastResult.iso639_1 || lastResult.language_code).toUpperCase()}] • ${lastResult.confidence_percentage}% Confidence`
        : "Output → Kannada [KN] • 99.36% Confidence (Very High)",
  },
];

const NAV_ITEMS = [
  { id: "home", label: "Home" },
  { id: "detector", label: "Language Detector" },
  { id: "how-it-works", label: "How It Works" },
  { id: "languages", label: "Supported Languages" },
  { id: "dashboard", label: "Dashboard" },
  { id: "about", label: "About Project" },
];

const INDIAN_CODES = new Set(["hi", "kn", "te", "ta", "ml", "bn", "mr", "gu", "pa", "or", "as", "ur", "sa", "ne", "sd", "mai", "bh", "gom", "new", "dty", "bpy"]);
const ASIAN_ME_SCRIPTS = new Set(["Arabic", "Han (CJK)", "Han", "Japanese (Kanji/Kana)", "Hangul", "Thai", "Lao", "Khmer", "Myanmar", "Tibetan", "Hebrew", "Ethiopic"]);

function AnimatedNumber({ value, suffix = "" }) {
  const [display, setDisplay] = useState(0);
  const currentRef = useRef(0);
  useEffect(() => {
    const target = Number(value) || 0;
    const duration = 550;
    const start = performance.now();
    const initial = currentRef.current;
    let raf;
    function step(now) {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = initial + (target - initial) * eased;
      currentRef.current = current;
      setDisplay(Number.isInteger(target) ? Math.round(current) : Number(current.toFixed(2)));
      if (progress < 1) raf = requestAnimationFrame(step);
    }
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return (
    <span>
      {display}
      {suffix}
    </span>
  );
}

function RadialConfidenceGauge({ percentage }) {
  const radius = 39;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percentage || 0));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="radial-gauge" aria-label={`Confidence ${clamped}%`}>
      <svg width="96" height="96" viewBox="0 0 96 96">
        <defs>
          <linearGradient id="gaugeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="50%" stopColor="#60a5fa" />
            <stop offset="100%" stopColor="#c084fc" />
          </linearGradient>
        </defs>
        <circle cx="48" cy="48" r={radius} fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth="8" />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke="url(#gaugeGrad)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </svg>
      <div className="radial-gauge-text">{clamped.toFixed(1)}%</div>
    </div>
  );
}

function App() {
  const [activeNav, setActiveNav] = useState("home");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [health, setHealth] = useState({ status: "connecting", supported_languages: 176 });

  const [languages, setLanguages] = useState([]);
  const [samples, setSamples] = useState([]);

  const [inputText, setInputText] = useState("");
  const [autoDetect, setAutoDetect] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [activeStage, setActiveStage] = useState(0); // 0 = idle, 1..6 = stage active, 7 = done
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [history, setHistory] = useState([]);
  const [stats, setStats] = useState({
    total_supported_languages: 176,
    session_texts_analyzed: 0,
    most_recent_language: null,
    most_recent_code: null,
    most_recent_confidence: null,
    average_confidence: 0,
    average_latency_ms: 0,
    language_distribution: [],
    confidence_history: [],
  });

  const [selectedArchStage, setSelectedArchStage] = useState(0);
  const [langSearch, setLangSearch] = useState("");
  const [langFilter, setLangFilter] = useState("all");
  const [toast, setToast] = useState("");

  const globeCanvasRef = useRef(null);
  const textareaRef = useRef(null);
  const distChartCanvasRef = useRef(null);
  const confChartCanvasRef = useRef(null);
  const distChartInstance = useRef(null);
  const confChartInstance = useRef(null);
  const autoDetectTimerRef = useRef(null);

  function showToast(message) {
    setToast(message);
    setTimeout(() => setToast(""), 2600);
  }

  // Initialize Globe Canvas
  useEffect(() => {
    if (window.initLanguageGlobe && globeCanvasRef.current) {
      return window.initLanguageGlobe(globeCanvasRef.current);
    }
  }, []);

  // Load initial backend data (health, languages, samples, stats, history)
  async function refreshDashboardData() {
    try {
      const [statsRes, histRes] = await Promise.all([fetch("/api/stats"), fetch("/api/history")]);
      if (statsRes.ok) {
        setStats(await statsRes.json());
      }
      if (histRes.ok) {
        const histData = await histRes.json();
        setHistory(histData.items || []);
      }
    } catch (err) {
      console.error("Dashboard sync failed:", err);
    }
  }

  useEffect(() => {
    async function bootstrap() {
      try {
        const [healthRes, langRes] = await Promise.all([fetch("/api/health"), fetch("/api/languages")]);
        if (healthRes.ok) {
          setHealth(await healthRes.json());
        } else {
          setHealth({ status: "offline", supported_languages: 176 });
        }
        if (langRes.ok) {
          const data = await langRes.json();
          setLanguages(data.languages || []);
          setSamples(data.samples || []);
        }
        await refreshDashboardData();
      } catch (err) {
        setHealth({ status: "offline", supported_languages: 176 });
      }
    }
    bootstrap();
  }, []);

  // Scroll-spy for active navbar link
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveNav(entry.target.id);
          }
        });
      },
      { rootMargin: "-35% 0px -55% 0px" }
    );
    NAV_ITEMS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  // Debounced auto-detect when enabled
  useEffect(() => {
    if (!autoDetect) return;
    if (autoDetectTimerRef.current) clearTimeout(autoDetectTimerRef.current);

    if (!inputText.trim()) {
      setErrorMsg("");
      return;
    }

    autoDetectTimerRef.current = setTimeout(() => {
      runDetection(inputText, { animateSteps: false, recordHistory: false });
    }, 520);

    return () => clearTimeout(autoDetectTimerRef.current);
  }, [inputText, autoDetect]);

  // Update Chart.js graphs when session stats change
  useEffect(() => {
    if (!window.Chart) return;

    if (distChartInstance.current) {
      distChartInstance.current.destroy();
      distChartInstance.current = null;
    }
    if (confChartInstance.current) {
      confChartInstance.current.destroy();
      confChartInstance.current = null;
    }

    const palette = ["#22d3ee", "#a855f7", "#3b82f6", "#34d399", "#f472b6", "#fbbf24", "#38bdf8", "#818cf8"];

    if (stats.language_distribution.length > 0 && distChartCanvasRef.current) {
      distChartInstance.current = new window.Chart(distChartCanvasRef.current, {
        type: "doughnut",
        data: {
          labels: stats.language_distribution.map((d) => `${d.language} (${d.code})`),
          datasets: [
            {
              data: stats.language_distribution.map((d) => d.count),
              backgroundColor: stats.language_distribution.map((_, idx) => palette[idx % palette.length]),
              borderColor: "#080d22",
              borderWidth: 2,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: "62%",
          plugins: {
            legend: {
              position: "bottom",
              labels: { color: "#cbd5e1", padding: 14, font: { size: 12 } },
            },
          },
        },
      });
    }

    if (stats.confidence_history.length > 0 && confChartCanvasRef.current) {
      confChartInstance.current = new window.Chart(confChartCanvasRef.current, {
        type: "bar",
        data: {
          labels: stats.confidence_history.map((item) => `#${item.index} ${item.code.toUpperCase()}`),
          datasets: [
            {
              label: "Confidence (%)",
              data: stats.confidence_history.map((item) => item.confidence),
              backgroundColor: "rgba(34, 211, 238, 0.72)",
              borderColor: "#22d3ee",
              borderWidth: 1,
              borderRadius: 8,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              min: 0,
              max: 100,
              grid: { color: "rgba(148, 163, 184, 0.12)" },
              ticks: { color: "#94a3b8" },
            },
            x: {
              grid: { display: false },
              ticks: { color: "#cbd5e1" },
            },
          },
          plugins: {
            legend: { labels: { color: "#cbd5e1" } },
          },
        },
      });
    }

    return () => {
      if (distChartInstance.current) distChartInstance.current.destroy();
      if (confChartInstance.current) confChartInstance.current.destroy();
    };
  }, [stats]);

  async function runDetection(textToAnalyze, options = { animateSteps: true, recordHistory: true }) {
    const trimmed = (textToAnalyze || "").trim();
    if (!trimmed) {
      setErrorMsg("Please enter or paste some text before running language detection.");
      setResult(null);
      setActiveStage(0);
      return;
    }

    setErrorMsg("");
    setIsDetecting(true);

    if (options.animateSteps) {
      setActiveStage(1);
    }

    try {
      const apiPromise = fetch("/api/detect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: textToAnalyze,
          record_history: options.recordHistory,
        }),
      });

      if (options.animateSteps) {
        // Sequential visual walk-through of stages 1..5 while API completes
        for (let stage = 1; stage <= 5; stage++) {
          setActiveStage(stage);
          await new Promise((res) => setTimeout(res, 175));
        }
      }

      const response = await apiPromise;
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to analyze the provided text.");
      }

      setResult(data);
      if (options.animateSteps) {
        setActiveStage(6);
        await new Promise((res) => setTimeout(res, 180));
      }
      setActiveStage(7); // All 6 stages completed

      if (options.recordHistory) {
        await refreshDashboardData();
      }
    } catch (err) {
      setErrorMsg(err.message || "Network or API error while connecting to NLP backend.");
      setActiveStage(0);
    } finally {
      setIsDetecting(false);
    }
  }

  function handleStartDetection() {
    const el = document.getElementById("detector");
    if (el) el.scrollIntoView({ behavior: "smooth" });
    setTimeout(() => {
      if (textareaRef.current) textareaRef.current.focus();
    }, 450);
  }

  function handleSampleClick(sample) {
    setInputText(sample.text);
    setErrorMsg("");
    runDetection(sample.text, { animateSteps: true, recordHistory: true });
  }

  function handleClearText() {
    setInputText("");
    setErrorMsg("");
    setResult(null);
    setActiveStage(0);
    if (textareaRef.current) textareaRef.current.focus();
  }

  async function handleClearHistory() {
    try {
      await fetch("/api/history", { method: "DELETE" });
      await refreshDashboardData();
      showToast("Session history and dashboard metrics cleared.");
    } catch {
      showToast("Failed to clear history.");
    }
  }

  function handleCopyResult() {
    if (!result) return;
    const summary = [
      `Language Detection Result (fastText lid.176)`,
      `Language: ${result.language_name} (${result.native_name})`,
      `ISO 639-1 Code: ${result.iso639_1 ? result.iso639_1.toUpperCase() : result.language_code.toUpperCase()}`,
      `Confidence: ${result.confidence_percentage}% (${result.confidence_tier})`,
      `Script / Family: ${result.script} / ${result.family}`,
      `Explanation: ${result.explanation}`,
    ].join("\n");
    if (navigator.clipboard) {
      navigator.clipboard.writeText(summary).then(() => {
        showToast("Detection result copied to clipboard!");
      });
    }
  }

  const wordCount = useMemo(() => {
    const trimmed = inputText.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [inputText]);

  const utf8Bytes = useMemo(() => new Blob([inputText]).size, [inputText]);

  const filteredLanguages = useMemo(() => {
    const q = langSearch.trim().toLowerCase();
    return languages.filter((lang) => {
      if (langFilter === "featured" && !lang.featured) return false;
      if (langFilter === "indian" && !INDIAN_CODES.has(lang.code)) return false;
      if (langFilter === "asian" && !ASIAN_ME_SCRIPTS.has(lang.script)) return false;
      if (langFilter === "european" && (INDIAN_CODES.has(lang.code) || ASIAN_ME_SCRIPTS.has(lang.script))) {
        return false;
      }

      if (!q) return true;
      return (
        lang.name.toLowerCase().includes(q) ||
        lang.native_name.toLowerCase().includes(q) ||
        lang.code.toLowerCase().includes(q) ||
        lang.script.toLowerCase().includes(q) ||
        lang.family.toLowerCase().includes(q)
      );
    });
  }, [languages, langSearch, langFilter]);

  const activeArchInfo = ARCHITECTURE_STAGES[selectedArchStage];
  const previewSampleText =
    inputText.trim() || result?.cleaned_text || "ನಮಸ್ಕಾರ, ನೀವು ಹೇಗಿದ್ದೀರಿ?";

  return (
    <div className="app-shell">
      <div className="bg-grid-overlay" aria-hidden="true"></div>
      <div className="ambient-orb ambient-orb-1" aria-hidden="true"></div>
      <div className="ambient-orb ambient-orb-2" aria-hidden="true"></div>

      {/* Navigation Bar */}
      <header className="navbar">
        <div className="container navbar-inner">
          <a href="#home" className="brand">
            <div className="brand-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#030712" strokeWidth="2.4">
                <circle cx="12" cy="12" r="9" />
                <path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
              </svg>
            </div>
            <span>LINGUAPULSE <span className="gradient-text">NLP</span></span>
          </a>

          <ul className="nav-links">
            {NAV_ITEMS.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className={`nav-link ${activeNav === item.id ? "active" : ""}`}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>

          <div className="nav-status-pill" title="Backend fastText model status">
            <span className={`status-dot ${health.status === "ok" ? "" : "offline"}`}></span>
            <span>
              {health.status === "ok"
                ? `fastText Active • ${health.supported_languages} Langs`
                : "Backend Offline"}
            </span>
          </div>

          <button
            className="mobile-menu-btn"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>

        <div className={`mobile-drawer ${mobileMenuOpen ? "open" : ""}`}>
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={`nav-link ${activeNav === item.id ? "active" : ""}`}
              onClick={() => setMobileMenuOpen(false)}
            >
              {item.label}
            </a>
          ))}
        </div>
      </header>

      {/* Hero / Landing Page */}
      <section id="home" className="hero-section">
        <div className="container hero-grid">
          <div>
            <div className="section-eyebrow">
              <span>Academic AI &amp; NLP Capstone</span>
              <span>•</span>
              <span>fastText lid.176</span>
            </div>
            <h1 className="hero-title">
              LANGUAGE DETECTION <span className="gradient-text">USING NLP</span>
            </h1>
            <p className="hero-subtitle-tagline">
              Breaking Language Barriers Through Artificial Intelligence
            </p>
            <p className="hero-description">
              An interactive Natural Language Processing system powered by a pretrained multilingual
              subword classifier. Enter text in any script — from Kannada, Hindi, Tamil, and Telugu to
              Arabic, Japanese, Russian, or European languages — and inspect real-time preprocessing,
              n-gram feature extraction, and calibrated confidence scoring across 176 languages.
            </p>

            <div className="hero-actions">
              <button className="btn btn-primary" onClick={handleStartDetection}>
                <span>START DETECTION</span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <path d="M5 12h14M13 5l7 7-7 7" />
                </svg>
              </button>
              <a href="#how-it-works" className="btn btn-secondary">
                Explore How NLP Works
              </a>
            </div>

            <div className="hero-badges">
              <span className="tech-pill">176 Supported Languages</span>
              <span className="tech-pill">Subword Character N-Grams</span>
              <span className="tech-pill">Unicode NFC Pipeline</span>
              <span className="tech-pill">FastAPI + React 18</span>
            </div>
          </div>

          <div className="globe-stage">
            <canvas
              ref={globeCanvasRef}
              className="globe-canvas"
              aria-label="Interactive 3D globe showing global language hubs"
            ></canvas>
            <div className="floating-chip fc-1">ಕನ್ನಡ • Kannada</div>
            <div className="floating-chip fc-2">हिन्दी • Hindi</div>
            <div className="floating-chip fc-3">日本語 • العربية</div>
            <div className="floating-chip fc-4">English • Français</div>
          </div>
        </div>
      </section>

      {/* Main Language Detection Interface */}
      <section id="detector">
        <div className="container">
          <div className="section-header">
            <div className="section-eyebrow">Live ML Inference Engine</div>
            <h2 className="section-title">
              Real-Time <span className="gradient-text">Language Detector</span>
            </h2>
            <p className="section-subtitle">
              Paste any sentence, paragraph, or phrase below. Every prediction runs through the Python
              FastAPI backend and the pretrained fastText <span className="font-mono">lid.176</span> model.
            </p>
          </div>

          <div className="detector-grid">
            {/* Input Card */}
            <div className="glass-card card-pad">
              <div className="card-title-row">
                <h3 className="card-heading">
                  <span>Text Input Console</span>
                </h3>
                <label className="toggle-label">
                  <span>Auto-Detect</span>
                  <span
                    className={`toggle-switch ${autoDetect ? "on" : ""}`}
                    role="switch"
                    aria-checked={autoDetect}
                    tabIndex={0}
                    onClick={() => setAutoDetect((v) => !v)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") setAutoDetect((v) => !v);
                    }}
                  >
                    <span className="toggle-knob"></span>
                  </span>
                </label>
              </div>

              <div className="textarea-wrap">
                <textarea
                  ref={textareaRef}
                  className="detector-textarea"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Enter or paste your text here to identify its language..."
                  aria-label="Text input for language detection"
                />
              </div>

              <div className="input-meta-bar">
                <div className="meta-stats font-mono">
                  <span>{inputText.length} chars</span>
                  <span>{wordCount} words</span>
                  <span>{utf8Bytes} bytes (UTF-8)</span>
                </div>
                {result?.telemetry?.detected_scripts?.length > 0 && (
                  <span className="info-badge">
                    Script: {result.telemetry.detected_scripts[0].script}
                  </span>
                )}
              </div>

              {errorMsg && (
                <div className="alert-banner alert-error" role="alert">
                  <strong>Input / API Notice:</strong>
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="action-row">
                <button
                  className="btn btn-primary"
                  onClick={() => runDetection(inputText, { animateSteps: true, recordHistory: true })}
                  disabled={isDetecting}
                >
                  {isDetecting ? "Analyzing Text..." : "Detect Language"}
                </button>
                <button className="btn btn-ghost" onClick={handleClearText} disabled={isDetecting}>
                  Clear Text
                </button>
                {history.length > 0 && (
                  <button className="btn btn-ghost" onClick={handleClearHistory}>
                    Reset Session
                  </button>
                )}
              </div>

              {/* Sample Text Buttons */}
              <div className="samples-block">
                <div className="samples-label">Try Multilingual Sample Texts (18 Languages)</div>
                <div className="samples-grid">
                  {samples.map((sample) => (
                    <button
                      key={sample.code}
                      className={`sample-pill ${result?.language_code === sample.code && inputText === sample.text ? "selected" : ""}`}
                      onClick={() => handleSampleClick(sample)}
                      title={sample.text}
                    >
                      <span>{sample.name}</span>
                      <span style={{ opacity: 0.72 }}>({sample.native})</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Detection Results Card */}
            <div className="glass-card card-pad">
              <div className="card-title-row">
                <h3 className="card-heading">Prediction Output</h3>
                {result && (
                  <button className="btn btn-ghost" onClick={handleCopyResult}>
                    Copy Result
                  </button>
                )}
              </div>

              {!result ? (
                <div className="empty-chart-state" style={{ minHeight: "340px" }}>
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#22d3ee" strokeWidth="1.5" style={{ marginBottom: 14, opacity: 0.85 }}>
                    <path d="M12 2a10 10 0 1 0 10 10H12V2z" />
                    <path d="M21.2 8A10 10 0 0 0 16 2.8" />
                  </svg>
                  <p style={{ color: "#e2e8f0", fontWeight: 600, marginBottom: 6 }}>
                    Ready for Language Identification
                  </p>
                  <p style={{ fontSize: "0.9rem", maxWidth: "340px" }}>
                    Enter text on the left or click any sample language pill to run real fastText inference and inspect confidence metrics.
                  </p>
                </div>
              ) : (
                <div>
                  <div className="result-hero">
                    <div>
                      <div style={{ fontSize: "0.78rem", textTransform: "uppercase", letterSpacing: "0.08em", color: "#94a3b8" }}>
                        Predicted Language
                      </div>
                      <div className="result-lang-name">{result.language_name}</div>
                      <div className="result-native">{result.native_name}</div>
                      <div className="badge-strip">
                        <span className="info-badge">
                          ISO 639-1: {result.iso639_1 ? result.iso639_1.toUpperCase() : "N/A"} ({result.language_code})
                        </span>
                        <span className="info-badge purple">{result.script} Script</span>
                        <span className="info-badge emerald">{result.family} Family</span>
                      </div>
                    </div>
                    <RadialConfidenceGauge percentage={result.confidence_percentage} />
                  </div>

                  {result.warning && (
                    <div className="alert-banner alert-warning">
                      <span>{result.warning}</span>
                    </div>
                  )}

                  {/* Confidence Meter */}
                  <div style={{ marginTop: 14 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.84rem", marginBottom: 7 }}>
                      <span style={{ color: "#cbd5e1", fontWeight: 600 }}>
                        Confidence Tier: <span style={{ color: "#22d3ee" }}>{result.confidence_tier}</span>
                      </span>
                      <span className="font-mono" style={{ color: "#94a3b8" }}>
                        {result.confidence_percentage.toFixed(2)}% • Latency {result.telemetry.total_latency_ms} ms
                      </span>
                    </div>
                    <div className="confidence-meter-bar">
                      <div
                        className="confidence-meter-fill"
                        style={{ width: `${Math.max(4, result.confidence_percentage)}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Top 5 Candidate Probabilities */}
                  <div style={{ marginTop: 20 }}>
                    <div className="samples-label">Top Model Probability Distribution</div>
                    <div className="candidates-list">
                      {result.top_candidates.map((cand) => (
                        <div className="candidate-row" key={cand.code}>
                          <span style={{ color: "#e2e8f0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {cand.name} <span style={{ color: "#64748b" }}>({cand.code})</span>
                          </span>
                          <div className="candidate-track">
                            <div
                              className="candidate-bar"
                              style={{ width: `${Math.max(1.5, cand.confidence * 100)}%` }}
                            ></div>
                          </div>
                          <span className="font-mono" style={{ textAlign: "right", color: "#cbd5e1" }}>
                            {(cand.confidence * 100).toFixed(2)}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Explanation & Extracted N-grams */}
                  <div className="explanation-box">
                    <div style={{ fontWeight: 600, color: "#f1f5f9", marginBottom: 6 }}>
                      Model Prediction Explanation
                    </div>
                    <p>{result.explanation}</p>
                    {result.telemetry.sample_ngrams.length > 0 && (
                      <div className="ngram-chips">
                        {result.telemetry.sample_ngrams.map((gram, idx) => (
                          <span className="ngram-chip" key={`${gram}-${idx}`}>
                            {gram}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 6-Stage Processing Sequence Animation */}
          <div className="glass-card pipeline-box">
            <div className="pipeline-header">
              <div>
                <h3 className="card-heading">Real-Time NLP Processing Sequence</h3>
                <p style={{ fontSize: "0.85rem", color: "#94a3b8" }}>
                  Live telemetry across all six execution stages inside the Python NLP backend
                </p>
              </div>
              <span className="info-badge font-mono">
                {activeStage === 0
                  ? "Idle"
                  : activeStage <= 6
                  ? `Running Stage ${activeStage}/6`
                  : `Completed in ${result?.telemetry?.total_latency_ms || 0} ms`}
              </span>
            </div>

            <div className="pipeline-progress-track">
              <div
                className="pipeline-progress-fill"
                style={{
                  width:
                    activeStage === 0
                      ? "0%"
                      : activeStage > 6
                      ? "100%"
                      : `${(activeStage / 6) * 100}%`,
                }}
              ></div>
            </div>

            <div className="pipeline-steps-grid">
              {PIPELINE_STAGES.map((stage) => {
                const isDone = activeStage > stage.step;
                const isActive = activeStage === stage.step;
                const timing = result?.telemetry?.stage_timings_ms?.[stage.key];

                return (
                  <div
                    key={stage.key}
                    className={`pipeline-step-card ${isActive ? "active" : ""} ${isDone ? "done" : ""}`}
                  >
                    <div className="step-badge-row">
                      <span className="step-num">{isDone ? "✓" : stage.step}</span>
                      {timing !== undefined && activeStage > 6 && (
                        <span className="step-timing">{timing} ms</span>
                      )}
                    </div>
                    <div className="step-label">{stage.title}</div>
                    <div className="step-detail">{stage.shortDesc}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Detection History */}
          <div className="glass-card card-pad history-card">
            <div className="card-title-row">
              <h3 className="card-heading">Session Detection History ({history.length})</h3>
              {history.length > 0 && (
                <button className="btn btn-ghost" onClick={handleClearHistory}>
                  Clear History
                </button>
              )}
            </div>
            {history.length === 0 ? (
              <p style={{ color: "#94a3b8", fontSize: "0.9rem" }}>
                No detections recorded in this session yet. Click <strong>Detect Language</strong> or any sample phrase to log predictions here.
              </p>
            ) : (
              <div className="history-list">
                {history.slice(0, 8).map((item) => (
                  <button
                    key={item.id}
                    className="history-item"
                    onClick={() => {
                      setInputText(item.cleaned_text);
                      setResult(item);
                      setActiveStage(7);
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                      <strong style={{ color: "#22d3ee" }}>
                        {item.language_name} ({(item.iso639_1 || item.language_code).toUpperCase()})
                      </strong>
                      <span className="font-mono" style={{ fontSize: "0.78rem", color: "#34d399" }}>
                        {item.confidence_percentage}%
                      </span>
                    </div>
                    <div style={{ fontSize: "0.84rem", color: "#cbd5e1", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {item.input_preview}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* How NLP Works Architecture */}
      <section id="how-it-works">
        <div className="container">
          <div className="section-header">
            <div className="section-eyebrow">Interactive System Blueprint</div>
            <h2 className="section-title">
              HOW <span className="gradient-text">NLP WORKS</span>
            </h2>
            <p className="section-subtitle">
              Click any stage in the pipeline below to inspect the underlying algorithms and see a live
              transformation of your input text.
            </p>
          </div>

          <div className="arch-flow">
            {ARCHITECTURE_STAGES.map((stage, idx) => (
              <React.Fragment key={stage.id}>
                <div
                  className={`arch-node ${selectedArchStage === idx ? "selected" : ""}`}
                  onClick={() => setSelectedArchStage(idx)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") setSelectedArchStage(idx);
                  }}
                >
                  <div className="arch-node-icon font-mono">{idx + 1}</div>
                  <div style={{ fontSize: "0.74rem", color: "#22d3ee", fontFamily: "var(--font-mono)" }}>
                    {stage.tag}
                  </div>
                  <div style={{ fontWeight: 600, fontSize: "0.9rem", marginTop: 4 }}>{stage.title}</div>
                </div>
                {idx < ARCHITECTURE_STAGES.length - 1 && (
                  <div className="arch-connector" aria-hidden="true"></div>
                )}
              </React.Fragment>
            ))}
          </div>

          <div className="glass-card arch-detail-panel">
            <div>
              <span className="info-badge" style={{ marginBottom: 10, display: "inline-block" }}>
                {activeArchInfo.tag} • {activeArchInfo.algorithm}
              </span>
              <h3 className="font-display" style={{ fontSize: "1.45rem", marginBottom: 10 }}>
                {activeArchInfo.title}
              </h3>
              <p style={{ color: "#cbd5e1", fontSize: "0.96rem" }}>{activeArchInfo.summary}</p>
            </div>
            <div>
              <div className="samples-label">Live Stage Transformation Preview</div>
              <div className="live-transform-box">
                {activeArchInfo.transformExample(previewSampleText, result)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Supported Languages */}
      <section id="languages">
        <div className="container">
          <div className="section-header">
            <div className="section-eyebrow">Global Multilingual Coverage</div>
            <h2 className="section-title">
              Supported <span className="gradient-text">Languages ({languages.length || 176})</span>
            </h2>
            <p className="section-subtitle">
              Browse every language class inside the pretrained <span className="font-mono">lid.176</span> vocabulary
              with ISO codes, writing scripts, and language families.
            </p>
          </div>

          <div className="glass-card card-pad">
            <div className="lang-controls">
              <input
                type="text"
                className="search-input"
                placeholder="Search by language name, native script, ISO code, or family..."
                value={langSearch}
                onChange={(e) => setLangSearch(e.target.value)}
              />
              <div className="filter-tabs">
                {[
                  { id: "all", label: `All (${languages.length || 176})` },
                  { id: "featured", label: "Featured (18)" },
                  { id: "indian", label: "Indian Languages" },
                  { id: "european", label: "European & Global" },
                  { id: "asian", label: "East Asian & Arabic" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    className={`filter-tab ${langFilter === tab.id ? "active" : ""}`}
                    onClick={() => setLangFilter(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="languages-grid">
              {filteredLanguages.map((lang) => (
                <div className="lang-card" key={lang.code}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <strong style={{ fontSize: "0.95rem" }}>{lang.name}</strong>
                    <span className="info-badge" style={{ fontSize: "0.7rem", padding: "2px 8px" }}>
                      {(lang.iso639_1 || lang.code).toUpperCase()}
                    </span>
                  </div>
                  <div style={{ color: "#22d3ee", fontSize: "0.9rem", marginTop: 4 }}>{lang.native_name}</div>
                  <div style={{ color: "#94a3b8", fontSize: "0.78rem", marginTop: 6 }}>
                    {lang.script} • {lang.family}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Statistics & Visualization Dashboard */}
      <section id="dashboard">
        <div className="container">
          <div className="section-header">
            <div className="section-eyebrow">Live Session Telemetry</div>
            <h2 className="section-title">
              Analytics <span className="gradient-text">Dashboard</span>
            </h2>
            <p className="section-subtitle">
              Every metric and chart below reflects genuine detections executed during your active session —
              never fabricated usage numbers.
            </p>
          </div>

          <div className="kpi-grid">
            <div className="glass-card kpi-card">
              <div className="kpi-label">Supported Languages</div>
              <div className="kpi-value gradient-text">
                <AnimatedNumber value={stats.total_supported_languages} />
              </div>
              <div className="kpi-sub">Active fastText lid.176 classes</div>
            </div>

            <div className="glass-card kpi-card">
              <div className="kpi-label">Texts Analyzed (Session)</div>
              <div className="kpi-value" style={{ color: "#22d3ee" }}>
                <AnimatedNumber value={stats.session_texts_analyzed} />
              </div>
              <div className="kpi-sub">Real predictions logged this session</div>
            </div>

            <div className="glass-card kpi-card">
              <div className="kpi-label">Most Recent Language</div>
              <div className="kpi-value" style={{ fontSize: "1.5rem", color: "#e2e8f0" }}>
                {stats.most_recent_language || "Awaiting Input"}
              </div>
              <div className="kpi-sub">
                {stats.most_recent_confidence
                  ? `${stats.most_recent_confidence}% confidence (${(stats.most_recent_code || "").toUpperCase()})`
                  : "Run a detection to populate"}
              </div>
            </div>

            <div className="glass-card kpi-card">
              <div className="kpi-label">Avg. Confidence &amp; Speed</div>
              <div className="kpi-value" style={{ color: "#34d399" }}>
                <AnimatedNumber value={stats.average_confidence} suffix="%" />
              </div>
              <div className="kpi-sub">
                Avg latency: <span className="font-mono">{stats.average_latency_ms} ms</span>
              </div>
            </div>
          </div>

          <div className="charts-grid">
            <div className="glass-card card-pad">
              <div className="card-title-row">
                <h3 className="card-heading">Session Language Distribution</h3>
              </div>
              <div className="chart-box">
                {stats.language_distribution.length === 0 ? (
                  <div className="empty-chart-state">
                    <p style={{ fontWeight: 600, color: "#cbd5e1" }}>No Session Data Yet</p>
                    <p style={{ fontSize: "0.86rem", marginTop: 6 }}>
                      Analyze texts in the Language Detector section to populate this real-time distribution chart.
                    </p>
                  </div>
                ) : (
                  <canvas ref={distChartCanvasRef}></canvas>
                )}
              </div>
            </div>

            <div className="glass-card card-pad">
              <div className="card-title-row">
                <h3 className="card-heading">Confidence Score Per Detection</h3>
              </div>
              <div className="chart-box">
                {stats.confidence_history.length === 0 ? (
                  <div className="empty-chart-state">
                    <p style={{ fontWeight: 600, color: "#cbd5e1" }}>No Predictions Recorded</p>
                    <p style={{ fontSize: "0.86rem", marginTop: 6 }}>
                      Each detection appends its exact softmax confidence percentage here.
                    </p>
                  </div>
                ) : (
                  <canvas ref={confChartCanvasRef}></canvas>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About NLP Section */}
      <section id="about">
        <div className="container">
          <div className="section-header">
            <div className="section-eyebrow">Academic Knowledge Base</div>
            <h2 className="section-title">
              About the <span className="gradient-text">Project &amp; NLP Concepts</span>
            </h2>
            <p className="section-subtitle">
              A clear academic overview designed for computer science students and faculty evaluations.
            </p>
          </div>

          <div className="about-grid">
            <article className="glass-card glass-card-hover about-card">
              <h3>1. What is Natural Language Processing?</h3>
              <p>
                Natural Language Processing (NLP) is a core branch of Artificial Intelligence that enables
                computers to read, normalize, interpret, and classify human languages. Rather than matching
                rigid keywords, NLP models learn statistical and structural patterns across scripts and grammar.
              </p>
            </article>

            <article className="glass-card glass-card-hover about-card">
              <h3>2. What is Language Detection?</h3>
              <p>
                Language detection (or language identification) is the task of automatically determining which
                natural language a given text snippet belongs to. It serves as the essential first routing step
                in multilingual pipelines before translation, sentiment analysis, or speech synthesis.
              </p>
            </article>

            <article className="glass-card glass-card-hover about-card">
              <h3>3. How Language Identification Works</h3>
              <p>
                Every language exhibits distinctive character frequencies, diacritics, Unicode script ranges,
                and short subword sequences (such as suffixes, prefixes, and consonant clusters). Supervised ML
                models learn weighted representations of these patterns from massive multilingual corpora.
              </p>
            </article>

            <article className="glass-card glass-card-hover about-card">
              <h3>4. Text Preprocessing</h3>
              <p>
                Before inference, raw input undergoes Unicode NFC normalization to unify composed characters,
                control-character removal, and whitespace collapsing. Clean normalization prevents multi-line
                formatting or inconsistent Unicode encodings from degrading model accuracy.
              </p>
            </article>

            <article className="glass-card glass-card-hover about-card">
              <h3>5. Feature Extraction (N-Grams)</h3>
              <p>
                Instead of relying solely on whole words, fastText extracts overlapping character n-grams
                (subwords like <span className="font-mono">&lt;hel</span>, <span className="font-mono">ell</span>,
                or Indic syllable chunks). Subword features handle spelling variations, compound words, and unseen vocabulary.
              </p>
            </article>

            <article className="glass-card glass-card-hover about-card">
              <h3>6. Machine Learning Classification</h3>
              <p>
                This system integrates Meta AI&apos;s pretrained <strong>fastText lid.176</strong> model. Subword
                embeddings are averaged into a sentence vector and passed through a linear classifier with softmax
                activation, outputting calibrated probabilities across 176 languages in milliseconds.
              </p>
            </article>

            <article className="glass-card glass-card-hover about-card" style={{ gridColumn: "1 / -1" }}>
              <h3>7. Real-World Applications &amp; Tech Stack</h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 20, marginTop: 8 }}>
                <ul>
                  <li><strong>Machine Translation Routing:</strong> Selecting the right source model automatically in tools like translators.</li>
                  <li><strong>Search &amp; Indexing:</strong> Tagging documents by language for region-specific ranking and tokenization.</li>
                  <li><strong>Customer Support Automation:</strong> Routing multilingual support tickets to native-speaking agents.</li>
                  <li><strong>Content Moderation &amp; Voice AI:</strong> Applying language-specific safety policies and ASR acoustic models.</li>
                </ul>
                <div>
                  <p style={{ marginBottom: 10 }}><strong>Implemented Architecture:</strong></p>
                  <div className="badge-strip">
                    <span className="info-badge">Frontend: React 18 + HTML5 Canvas + CSS3</span>
                    <span className="info-badge purple">Visualization: Chart.js 4</span>
                    <span className="info-badge emerald">Backend: Python + FastAPI + Uvicorn</span>
                    <span className="info-badge">ML Model: fastText lid.176 (176 Languages)</span>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      <footer className="footer">
        <div className="container">
          <p>
            <strong>Language Detection From Text Using Natural Language Processing (NLP)</strong> — College Academic Project
          </p>
          <p style={{ marginTop: 6, fontSize: "0.82rem", color: "#64748b" }}>
            Powered by Python FastAPI, fastText Multilingual Classifier (lid.176), React 18, and Chart.js
          </p>
        </div>
      </footer>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(<App />);
