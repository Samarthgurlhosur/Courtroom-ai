# NYAYA AI — Real-Time Interruptible 3D Voice Courtroom (Google Gemini-Powered)

> *Your arguments. Your voice. Your verdict.*

**NYAYA AI** is a real-time, hands-free, interruptible 3D legal simulation game where you speak naturally as an advocate against an AI lawyer powered by the official **Google Gemini API** (`google-genai`), with an impartial AI Judge managing the trial, evaluating legal arguments, sustaining/overruling objections, and delivering a justified verdict.

No manual "Submit" buttons required: the continuous Voice Activity Detection (VAD) automatically senses when you finish speaking a legal thought, streams it to Gemini 2.5 Flash, speaks the AI counterargument aloud in 3D, and allows **real-time barge-in and interruptions** at any time.

---

## 🏛️ Highlights & Features

- **Live-Web, RAG-Powered Dynamic Legal Simulation & Custom Case Generator**:
  - **Zero Predefined Templates**: Every custom case starts strictly from the user's natural language scenario prompt. No hardcoded exhibits or silent template switching.
  - **Full Multi-Stage RAG Pipeline**:
    - **Stage A (Prompt Analysis)**: Analyzes legal domain (cybercrime, property conveyance, corporate fraud, homicide), jurisdiction, parties, and evidentiary needs.
    - **Stage B (Targeted Retrieval Query Generation)**: Generates 3-5 distinct, targeted search queries tailored to the specific prompt and jurisdiction.
    - **Stage C (Live Web Retrieval & Grounding)**: Leverages Google Gemini Search Grounding (`google-genai`) and live HTTP legal web retrieval across authoritative repositories (*India Code*, *Supreme Court of India*, *Indian Kanoon*, *High Courts*, *Ministry of Corporate Affairs*, *CERT-In*).
    - **Stage D (Document Processing & Semantic Chunking)**: Normalizes legal texts, segments into semantic chunks, and attaches source URL, publisher, and citation tags.
    - **Stage E (FAISS Vector Retrieval)**: Indexes chunks into a per-case FAISS semantic vector store (`faiss.IndexFlatIP`) and performs semantic similarity ranking for statutory elements, precedents, and burdens of proof.
    - **Stage F (Grounded Generation & Consistency Verification)**: Synthesizes scenario-specific exhibits, witness profiles, and incident timelines, with automated cross-document consistency checks.
  - **Legal Research & Grounding Dossier Screen**: Real-time display of search queries executed, authoritative sources consulted with clickable URLs, verified statutory sections, judicial precedents, and honest research limitation notices.
  - **Scenario-Specific Exhibits & Procedural Scenes**:
    - *Cybercrime*: Server room CCTV terminal monitors, firewall syslog & SHA-256 hash audit reports, CISO witness depositions, residential router logs.
    - *Property Disputes*: Sub-Registrar corridor CCTV, registered gift deeds under Transfer of Property Act, forensic handwriting/signature tremor analysis, revenue RTC extracts.
    - *Corporate Fraud*: Port customs gate surveillance, forensic accounting ledgers under Companies Act / PMLA, clearing agent statements, international shipping bills of lading.
    - *Homicide/Assault*: Crime scene CCTV, mobile tower CDR telemetry, ballistic/forensic reports, alibi receipts.
  - **Backend-Only Secret Ground Truth**: Fictional ground-truth reality is kept strictly on the backend and never leaked to the client browser until the judge's final verdict.

- **Create Your Own Case & AI-Generated Evidence System**:
  - **Natural Language Case Creator**: Describe any fictional dispute (e.g. *"I want to fight a murder case in Davangere, Karnataka, involving two suspects, CCTV footage, and a witness whose statement changes"*).
  - **3-Way Case Preparation Flow**:
    - **Option A — Upload My Own Evidence**: Upload real crime scene photos, CCTV MP4 clips, or witness affidavits (with automatic extraction and validation).
    - **Option B — Create My Own Evidence**: Visual manual builder for witness depositions, physical logs, documents, and radar telemetry readouts.
    - **Option C — Generate Everything with AI**: Instant canonical generation of 4-5 exhibits, witness statements, chronological incident timeline, and secret ground truth.
  - **Animated CCTV Reconstruction Engine**: Interactive surveillance HUD with scanlines, timestamp ticks, camera labels (`CAM #03 [REC]`), moving suspect/witness stick-figure vectors, and dropped physical items.
  - **Forensic Telemetry Radar & Document Viewer**: Canvas-based animated signal telemetry scanner and high-contrast forensic document inspections.
  - **Seamless 3D Courtroom Trial**: Enter the 3D courtroom with your custom case facts, debate against Gemini AI Opposing Counsel, raise objections, and hear the Judge's final verdict.

- **Hands-Free Continuous Voice Conversation (No Submit Button Needed)**:
  - Microphone starts automatically once the trial begins (after the Judge's introductory decree).
  - Continuous speech activity tracking and silence segmentation: automatically commits thoughts when the user pauses (~1.5s) without cutting speech short prematurely.
  - Spoken words stream in real-time onto an active speech bubble with live soundwaves.

- **Real-Time Barge-In & Interruption Handling**:
  - **Instant Floor Takeover**: Speaking into the microphone or pressing the **⚡ Interrupt** button / `Spacebar` while the AI Opposing Counsel or Judge is speaking immediately silences their audio playback (`courtroomVoiceOutput.interrupt()`).
  - Active turn cancellation tokens ensure stale AI generations are invalidated.
  - The camera snaps back to the player with an alert stinger sound and captures the user's interruption arguments.

- **Official Google Gemini AI Opposing Counsel (`google-genai`)**:
  - Powered by the official Google Gen AI SDK.
  - Configurable models via backend environment variables (default: `gemini-2.5-flash`, also supports `gemini-1.5-flash` or `gemini-2.0-flash`).
  - Tuned for real-time conversational courtroom pacing: generates 1-3 punchy, razor-sharp spoken sentences grounded strictly in the admitted case exhibits.
  - Transparent status pill indicating live Gemini connection or local simulation demo mode.

- **Bilingual Voice Input (English & Hindi)**:
  - Full support for **Indian English (`en-IN`)**, **conversational Hindi (`hi-IN`)**, and **Hinglish**.
  - **Spoken Objection Recognition**: Speaking *"Objection Your Honor"*, *"I object"*, or *"आपत्ति"* is automatically detected from speech audio and routed directly to the judicial objection engine.
  - Fallback text input drawer for accessibility, noisy rooms, or microphone failures.

- **AI Voice Output & 3D Character Synchronization**:
  - The Gemini AI Lawyer speaks its counterarguments aloud with expressive orator gestures.
  - The AI Judge speaks introductory notices, rulings, and verdicts with gavel strike animations.
  - Non-overlapping sequential speech queue prevents characters from talking over each other.
  - Live subtitle overlay, speech interruption/stop support, volume slider, and audio replay.

- **Real-Time 3D Courtroom Scene**:
  - Built with **Three.js**, **React Three Fiber (@react-three/fiber)**, and **Drei**.
  - 3D Judge behind an elevated dais with animated gavel strikes and head tracking.
  - 3D Player Lawyer and AI Opposing Lawyer at dedicated counsel tables with suit styles, speaking gestures, objection poses, and verdict reactions.
  - Arched windows with sunlight shafts, courtroom seal, scales of justice emblem, witness box, flags, and an interactive wall-mounted evidence screen.
  - Cinematic camera interpolator switching dynamically between Wide Shot, Judge Focus, AI Lawyer Focus, and Player Focus.

- **3 Selectable AI Difficulty Tiers**:
  - **Beginner — Legal Rookie**: Accessible vocabulary, shorter arguments, obvious evidence patterns, and helpful hints.
  - **Intermediate — Skilled Advocate**: Strategic evidence citations, identifies timeline discrepancies, requires grounded reasoning.
  - **Expert — Master Litigator**: Rigorous statutory logic, aggressive counterarguments, strict timecode scrutiny, and fewer hints.

- **3 Fictional Car-Accident Cases**:
  - **Case 01: The Rainy Intersection**: Wet-weather collision at 4th & Pine. Issues of yellow light stopping distance vs. premature green acceleration.
  - **Case 02: The Highway Collision**: Merging sideswipe on Highway 101. Issues of safe lane change signals vs. aggressive intentional obstruction.
  - **Case 03: The Parking Lot Incident**: Supermarket stall reverse collision. Issues of the rule of prudent backing vs. excess speed and last clear chance.

- **Interactive Evidence Briefing & Investigation**:
  - Interactive video/canvas reconstructions with play, pause, seek, and slow-motion 0.5x.
  - Verified timecode markers with click-to-jump.
  - Observation bookmarking and evidence notes.
  - Full case file with witness depositions, accident timeline, and applicable legal principles.
  - Hidden ground truth remains secret until the judge's final verdict.

- **Full 6-Phase Trial Flow**:
  1. *Opening Statements*
  2. *Evidence Presentation*
  3. *Witness Examination*
  4. *Rebuttal & Counterarguments*
  5. *Closing Arguments*
  6. *Judge's Verdict & Decrees*

- **Gamification & Scorecard**:
  - Final score out of 100 based on an objective legal scoring rubric.
  - Three-star case ratings and XP rewards.
  - Badges: *Evidence Detective*, *Logical Thinker*, *Sharp Cross-Examiner*, *Master Advocate*.
  - Hidden ground truth reality revealed upon trial completion.
  - 3 personalized improvement tips and case replay.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Three.js, React Three Fiber, Drei, Web Speech API (STT & TTS), Framer Motion, Zustand, Lucide Icons, Canvas Confetti |
| **Backend** | Python 3.9+, FastAPI, Uvicorn, Pydantic v2, Pydantic-Settings, Pytest, HTTPX |
| **AI Engine** | Official **Google Gen AI SDK** (`google-genai`) + Contextual Simulation Engine (Demo fallback) |
| **Audio** | Web Speech Synthesis + Procedural Web Audio API sound synthesizer |

---

## 🔑 Environment Configuration

Create or edit `backend/.env`:
```ini
APP_NAME="NYAYA AI — Virtual Courtroom"
AI_PROVIDER="gemini"

# Official Google Gemini API Key (Get yours at https://aistudio.google.com/apikey)
GEMINI_API_KEY="your-gemini-api-key-here"
GEMINI_MODEL="gemini-2.5-flash"

CORS_ORIGINS=["http://localhost:5173","http://localhost:5174","http://127.0.0.1:5173","http://127.0.0.1:5174"]
```
*Note: If `GEMINI_API_KEY` is not provided or empty, the backend automatically runs in offline Demo Mode using the built-in legal simulation engine.*

---

## 🚀 Quick Start Guide

### Prerequisites
- Node.js 18+ and npm
- Python 3.9+

### Option A: One-Command Launch (Recommended)
From the root repository directory:
```bash
./start.sh
```
This automatically boots the FastAPI backend on `http://127.0.0.1:8000` and the Vite frontend on `http://localhost:5173` (or `5174`).

---

### Option B: Manual Step-by-Step Launch

#### 1. Backend Setup
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# Run the API server
PYTHONPATH=. ./venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
Backend API documentation is available at `http://127.0.0.1:8000/docs`.

#### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5174` (or `http://localhost:5173`) in your browser.

---

## 🧪 Running Tests

### Backend Unit & Integration Tests
```bash
cd backend
PYTHONPATH=. ./venv/bin/pytest
```
Verifies (13/13 tests passing):
- Health check & `/api/ai/status` endpoint.
- Predefined cases loading and secret ground-truth masking in public APIs.
- Custom case natural language interpretation via Gemini (`/api/custom-cases/interpret`).
- Full AI case generation with dynamic exhibit synthesis (`/api/custom-cases/generate-all`).
- Secret ground-truth privacy filtering on all custom case endpoints.
- Manual evidence addition and exhibit re-generation.
- Custom case 3D courtroom trial initiation and live argument debate cycle.
- Gemini provider initialization, role inversion, and multilingual handling.
- Session creation, phase progression, and objection adjudication.
- Scoring rubric calculation, star awards, XP, and achievements.

### Frontend Typecheck & Build
```bash
cd frontend
npm run build
```
Compiles TypeScript with 0 errors and generates the production Vite bundle.

---

## ⚖️ Legal Disclaimer
*NYAYA AI is an interactive simulation and educational adventure game featuring fictional scenarios, fictional parties, and curated rules of evidence. It does not provide real legal advice or attorney representation.*
