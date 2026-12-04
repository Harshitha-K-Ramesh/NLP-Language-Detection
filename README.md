# Language Detection From Text Using Natural Language Processing (NLP)

> **Subtitle:** Breaking Language Barriers Through Artificial Intelligence

A complete, full-stack, interactive AI/NLP web application that automatically identifies the language of input text across **176 languages** using Meta AI's pretrained **fastText (`lid.176.ftz`)** multilingual language identification model, served via a **Python FastAPI** backend and an animated **React 18 + HTML5 Canvas + Chart.js** frontend.

---

## Key Features

- **Real Machine Learning Inference (`fastText lid.176`)**: Uses genuine subword character n-gram embeddings and softmax classification — zero hardcoded rules or simulated predictions.
- **176 Supported Languages & Scripts**: Supports English, Kannada, Hindi, Telugu, Tamil, Malayalam, Bengali, Marathi, French, German, Spanish, Italian, Portuguese, Arabic, Russian, Chinese, Japanese, Korean, and 158 additional languages.
- **Interactive 3D Language Globe**: Custom HTML5 Canvas 3D-projected rotating globe with language hubs, animated signal arcs, and drag-to-rotate interaction.
- **6-Stage Real-Time Processing Pipeline**: Animates `Text Input Received → Text Preprocessing → NLP Feature Extraction → Machine Learning Model Analysis → Language Classification → Detection Completed` with actual millisecond stage timings and extracted character 3-grams.
- **Auto-Detect & Sample Presets**: One-click sample phrases for 18 languages, optional debounced auto-detection while typing, clipboard copy, and session detection history.
- **Interactive "HOW NLP WORKS" Explorer**: Click any architecture node to read the algorithm explanation and view a live transformation of your current input text.
- **Live Session Analytics Dashboard**: Real-time session counters and interactive **Chart.js** visualizations reflecting actual detections executed in the current session.
- **Self-Contained Frontend Assets**: React 18, Babel, and Chart.js are vendored locally in `frontend/vendor/` so live classroom demonstrations work reliably even on restricted or offline networks.

---

## Project Folder Structure

```text
Language Text Detection/
├── backend/
│   ├── __init__.py
│   ├── main.py              # FastAPI server, REST API endpoints, and static hosting
│   ├── nlp_engine.py        # 6-stage NLP preprocessing, n-gram extraction & fastText inference
│   ├── language_catalog.py  # Metadata for all 176 lid.176 languages + 18 sample presets
│   ├── schemas.py           # Pydantic request/response schemas
│   └── models/
│       └── lid.176.ftz      # Pretrained fastText 176-language identification model
├── frontend/
│   ├── index.html           # Application entry page
│   ├── css/
│   │   └── styles.css       # Dark glassmorphism UI, gradients, animations, responsive layout
│   ├── js/
│   │   ├── globe.js         # Interactive 3D-projected HTML5 Canvas globe
│   │   └── app.jsx          # React 18 SPA (Hero, Detector, Pipeline, Languages, Dashboard, About)
│   └── vendor/              # Local copies of React 18, ReactDOM 18, Babel, and Chart.js 4
├── tests/
│   └── test_api.py          # End-to-end API & 18-language accuracy verification script
├── requirements.txt         # Python dependencies
├── run.py                   # Single-command application launcher
└── README.md                # Setup guide & academic documentation
```

---

## How to Run Locally

### 1. Prerequisites
- **Python 3.10+** (verified on Python 3.13)

### 2. Activate the Virtual Environment & Install Dependencies
If using the included `.venv` on Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

Or create a fresh virtual environment and install dependencies:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

*(Note: `backend/models/lid.176.ftz` is already included in the repository. If you ever need to re-download it, fetch it from `https://dl.fbaipublicfiles.com/fasttext/supervised-models/lid.176.ftz` into `backend/models/lid.176.ftz`.)*

### 3. Start the Web Application

```powershell
python run.py
```

Open your browser and visit:
**`http://127.0.0.1:8000`**

---

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Returns backend health status, loaded model name, and supported language count |
| `POST` | `/api/detect` | Accepts `{"text": "...", "record_history": true}` and returns prediction, ISO code, confidence, top-5 candidates, n-grams, and stage timings |
| `GET` | `/api/languages` | Returns all 176 supported languages with native scripts, ISO codes, families, and 18 sample phrases |
| `GET` | `/api/stats` | Returns real-time session KPIs and Chart.js distribution data |
| `GET` | `/api/history` | Returns predictions recorded in the current session |
| `DELETE` | `/api/history` | Clears session history and resets dashboard metrics |

---

## Running Automated Verification

Start the server (`python run.py`) or run the included test suite while the server is running:

```powershell
.\.venv\Scripts\python.exe tests/test_api.py
```

The test suite verifies:
1. All static/vendor assets load with HTTP 200.
2. `/api/health` and `/api/languages` report 176 languages.
3. Accurate fastText predictions across all 18 featured languages (English, Kannada, Hindi, Telugu, Tamil, Malayalam, Bengali, Marathi, French, German, Spanish, Italian, Portuguese, Arabic, Russian, Chinese, Japanese, Korean).
4. Multi-line normalization, short-text warnings, and HTTP 400 rejection for empty/numeric/symbol-only inputs.
5. Accurate session statistics tracking and cleanup.



---

## Live Demo

Experience the application here:

**[Launch NLP Language Detection](https://nlp-language-detection-1ba4.onrender.com/)**

The application is deployed on Render and supports real-time multilingual language detection.



## System Architecture

The application follows a client-server architecture. The React frontend communicates with the FastAPI backend, which processes the input text and uses the FastText language identification model to predict the language.

```mermaid
flowchart TD
    A(["User enters text"]) --> B["React 18 Frontend"]
    B --> C["FastAPI Backend"]
    C --> D["Input Validation and Preprocessing"]
    D --> E["Unicode and Text Analysis"]
    E --> F["FastText Language Detection Model: lid.176.ftz"]
    F --> G["Language Prediction and Confidence Scores"]
    G --> H["JSON Response from FastAPI"]
    H --> I["React Results Dashboard"]
    I --> J["Language, Confidence and Analytics"]
    I --> K["Animated Processing Pipeline"]
    I --> L["Chart.js Visualizations"]

    style A fill:#2563eb,color:#fff
    style F fill:#7c3aed,color:#fff
    style J fill:#059669,color:#fff
```


## Application Screenshots

### 1. Application Homepage
![Application Homepage](assets/screenshots/homepage.png)

### 2. Chinese Language Detection

![Chinese Language Detection](assets/screenshots/Chinese-detection.png)

### 3. NLP Analytics Dashboard

![NLP Analytics Dashboard](assets/screenshots/analytics.png)

### 4. Real-Time NLP Processing Sequence

![Real-Time NLP Processing Sequence](assets/screenshots/processing-sequence.png)

---

## Technologies Used

- **Programming Language:** Python
- **Machine Learning:** FastText
- **Backend:** FastAPI, Uvicorn
- **Frontend:** React 18, HTML5, CSS3, JavaScript
- **Visualization:** Chart.js, HTML5 Canvas
- **Deployment:** Render
- **Version Control:** Git and GitHub
