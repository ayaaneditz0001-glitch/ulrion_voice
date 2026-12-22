# ULRION Voice Studio

**Free, unlimited, studio-grade Text-to-Speech** powered by **Kokoro-82M** and **eSpeak NG** (for native Hindi & multilingual pronunciation) — with a minimalist ElevenLabs-inspired interface, **54 neural voices**, real-time **Studio Audio Effects**, and **Server API + In-Browser** execution.

> Zero API keys. Zero character limits. Run on any server, Docker container, or directly in the browser.

---

## Features

- **54 Neural Voices (Kokoro-82M)**:
  - **Hindi (eSpeak NG G2P)**: `hf_alpha`, `hf_beta`, `hm_omega`, `hm_psi`
  - **English (US & UK)**: 28 voices including `af_heart`, `af_bella`, `af_nicole`, `am_michael`, `am_fenrir`, `bf_emma`, `bm_george`
  - **Multilingual**: Japanese (`jf_*`, `jm_*`), Mandarin Chinese (`zf_*`, `zm_*`), Spanish (`ef_*`, `em_*`), Portuguese (`pf_*`, `pm_*`), Italian (`if_*`, `im_*`), French (`ff_siwis`)
- **eSpeak NG Hindi Phonemizer**: Accurate Devanagari-to-IPA conversion with live IPA preview.
- **Studio Audio Mastering & Effects**:
  - Presets: *Natural Studio*, *Podcast Pro*, *Cinematic*, *Radio Broadcast*, *Dreamy Hall*
  - Real-time & WAV-exported **Warmth (Low-Shelf EQ)**, **Clarity (High-Shelf EQ)**, **Broadcast Compressor**, and **Studio Reverb**
  - Variable speaking speed (`0.50x` – `2.00x`)
- **Dual Execution Mode**:
  - **Server API Mode (Default)**: Run Kokoro-82M once on your Node.js server (`server/index.js`) so users get instant synthesis without downloading model weights.
  - **In-Browser Mode**: Run 100% client-side via WebGPU / WASM Web Worker.
- **24 kHz WAV Export & Session History**: Interactive waveform scrubber and one-click mastered `.wav` download.

---

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Run Server + Frontend (Development)
In one terminal, start the Kokoro-82M + eSpeak NG backend server:
```bash
npm run server
```
In a second terminal, start the Vite frontend:
```bash
npm run dev
```
Open **http://localhost:5173** in your browser.

### 3. Production Build (Single Server)
```bash
npm run build
npm start
```
The Node server on port `3001` will serve both the `/api/*` endpoints and the built `dist/` frontend.

---

## Docker Deployment

Deploy to any VPS, Render, Railway, or Fly.io with the included `Dockerfile`:

```bash
docker build -t ulriun-voice-studio .
docker run -p 3001:3001 ulriun-voice-studio
```

---

## Environment Variables

Copy `.env.example` to `.env` if you want to customize defaults:

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3001` | HTTP server port |
| `KOKORO_MODEL_ID` | `onnx-community/Kokoro-82M-v1.0-ONNX` | Hugging Face ONNX model ID |
| `KOKORO_DTYPE` | `q8` | Quantization (`q8`, `fp32`, `fp16`, `q4`) |

---

## API Reference

- `GET /api/health` — Returns model & eSpeak NG readiness status.
- `POST /api/phonemize` — Body: `{ "text": "...", "espeakVoice": "hi" }` → Returns `{ "ipa": "..." }`.
- `POST /api/tts` — Body: `{ "text": "...", "voice": "hf_alpha", "espeakVoice": "hi", "speed": 1.0 }` → Returns `audio/wav` (24 kHz PCM) with `X-Phonemes` and `X-Duration` headers.

---

## Google Sign-In Setup

1. Go to [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials).
2. Create an **OAuth 2.0 Client ID** (Web application) and add `http://localhost:5173` (dev) and your production domain to **Authorized JavaScript origins**.
3. Set `GOOGLE_CLIENT_ID` and `SESSION_SECRET` in `.env` (or enter your Client ID in the Sign-In dialog).

---

## License

MIT — see [LICENSE](./LICENSE).
