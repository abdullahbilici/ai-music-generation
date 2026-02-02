# AI Music Generation Backend

Node.js/Express backend that orchestrates AI-powered music generation and vocal cover creation through a modular pipeline architecture.

## What It Does

Two main flows:

**Original Music Generation** — Text prompt in, complete song out.
```
User Prompt → Prompt Analyzer → Lyrics Generator → Music Generator → song.wav
```

**Vocal Cover Generation** — Song + voice sample in, covered song out.
```
Song + Voice → Source Separator → Voice Converter → Mixer → final.wav
```

The backend doesn't process audio or text itself — it coordinates three Python microservices and two LLM-based modules to handle each step.

## Project Structure

```
├── src/
│   ├── index.js                 # Express server, all endpoints
│   ├── modules/
│   │   ├── promptAnalyzer.js    # LLM call → structured music representation (JSON)
│   │   ├── lyricsGenerator.js   # LLM call → section-by-section lyrics
│   │   ├── musicGenerator.js    # ACE-Step or Suno API → audio file
│   │   ├── sourceSeparator.js   # Demucs → 6 stems
│   │   ├── voiceConverter.js    # Seed-VC → voice-converted vocal
│   │   └── mixer.js             # FFmpeg → combined audio
│   ├── flows/
│   │   ├── musicGeneration.js   # Orchestrates prompt → lyrics → music
│   │   └── vocalCover.js        # Orchestrates separation → conversion → mix
│   └── services/
│       ├── llm.js               # Groq API wrapper (GPT-OSS models)
│       └── jobManager.js        # Job directory creation and output organization
├── microservices/
│   ├── ace-step-serve.py        # FastAPI wrapper for ACE-Step (port 5002)
│   ├── demucs-serve.py          # FastAPI wrapper for Demucs (port 5001)
│   └── seed-vc-serve.py         # FastAPI wrapper for Seed-VC (port 5003)
├── scripts/
│   ├── start.sh                 # Start all 4 services
│   ├── start-music-gen.sh       # Start ACE-Step + backend only
│   ├── start-vocal-cover.sh     # Start Demucs + Seed-VC + backend only
│   └── kill-all.sh              # Kill all services
└── package.json
```

## Setup

### Prerequisites

- Node.js 18+
- Python 3.10+
- FFmpeg
- A [Groq](https://console.groq.com/) API key (free tier)
- (Optional) A [Suno](https://sunoapi.org/) API key for commercial-quality music generation

### 1. Clone the Python services

The microservices in this repo are FastAPI wrappers around these third-party models. Clone each one as a sibling directory:

```bash
# Expected directory layout:
# project/
# ├── backend/        ← this repo
# ├── ACE-Step/       ← cloned below
# ├── demucs/         ← created below
# └── seed-vc/        ← cloned below

# ACE-Step (text-to-music)
git clone https://github.com/ace-step/ACE-Step.git ../ACE-Step
cd ../ACE-Step && python -m venv venv && source venv/bin/activate
pip install -r requirements.txt && cd -

# Demucs (source separation)
mkdir -p ../demucs && cd ../demucs && python -m venv venv && source venv/bin/activate
pip install demucs fastapi uvicorn python-multipart && cd -

# Seed-VC (voice conversion)
git clone https://github.com/Plachtaa/seed-vc.git ../seed-vc
cd ../seed-vc && python -m venv venv && source venv/bin/activate
pip install -r requirements.txt && pip install fastapi uvicorn python-multipart soundfile && cd -
```

### 2. Copy the serve files

Each Python service needs its `serve.py` from this repo:

```bash
cp microservices/ace-step-serve.py ../ACE-Step/serve.py
cp microservices/demucs-serve.py ../demucs/serve.py
cp microservices/seed-vc-serve.py ../seed-vc/serve.py
```

### 3. Install backend dependencies

```bash
npm install
```

### 4. Environment variables

Create a `.env` file:

```env
GROQ_API_KEY=your_groq_api_key
PORT=3000

# Python microservice URLs (defaults shown)
ACE_STEP_URL=http://localhost:5002
DEMUCS_URL=http://localhost:5001
SEED_VC_URL=http://localhost:5003

# Optional: Suno API for higher-quality music generation
SUNO_API_KEY=your_suno_api_key
```

### 5. Run

```bash
# Start everything at once (from the parent directory)
bash scripts/start.sh

# Or start only what you need
bash scripts/start-music-gen.sh     # Music generation flow only
bash scripts/start-vocal-cover.sh   # Vocal cover flow only

# Stop everything
bash scripts/kill-all.sh
```

## API Endpoints

### Flows (end-to-end)

| Method | Path | Body | Description |
|--------|------|------|-------------|
| POST | `/flows/music-generation` | `{ prompt, duration?, seed? }` | Full text-to-music pipeline |
| POST | `/flows/vocal-cover` | `song` + `voice` (multipart) | Full vocal cover pipeline |

### Module Tests (individual)

| Method | Path | Body | Description |
|--------|------|------|-------------|
| POST | `/test/prompt-analyzer` | `{ prompt }` | Analyze prompt → representation |
| POST | `/test/lyrics-generator` | `{ representation }` | Representation → lyrics |
| POST | `/test/music-generator` | `{ representation, lyrics, provider? }` | Generate music (`"suno"` or `"ace-step"`) |
| POST | `/test/source-separator` | `file` (multipart) | Separate audio → 6 stems |
| POST | `/test/voice-converter` | `source` + `target` (multipart) | Convert voice |

### Example

```bash
# Generate a song from a text prompt
curl -X POST http://localhost:3000/flows/music-generation \
  -H "Content-Type: application/json" \
  -d '{"prompt": "upbeat 2000s pop song with female vocals and heavy guitar"}'
```

All outputs are saved under `output/jobs/{jobId}/`.
