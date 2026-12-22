import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { KokoroTTS } from 'kokoro-js';
import eSpeakNGModule from '@echogarden/espeak-ng-emscripten';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3001);
const MODEL_ID = process.env.KOKORO_MODEL_ID || 'onnx-community/Kokoro-82M-v1.0-ONNX';
const DTYPE = process.env.KOKORO_DTYPE || 'q8';
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_COOKIE = 'ulrion_session';

const app = express();
app.use(cors({ origin: true, credentials: true, exposedHeaders: ['X-Phonemes', 'X-Duration'] }));
app.use(express.json({ limit: '2mb' }));

function signSession(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifySession(token) {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

let ttsPromise = null;
let ttsInstance = null;
let modelStatus = 'loading';
let modelError = null;

let espeakPromise = null;
let espeakModule = null;
let espeakWorker = null;

async function ensureEspeak() {
  if (espeakWorker) return espeakWorker;
  if (!espeakPromise) {
    espeakPromise = (async () => {
      const espeakDir = path.resolve(__dirname, '../node_modules/@echogarden/espeak-ng-emscripten');
      espeakModule = await eSpeakNGModule({
        locateFile: (file) => path.join(espeakDir, file),
      });
      espeakWorker = new espeakModule.eSpeakNGWorker();
      return espeakWorker;
    })();
  }
  return espeakPromise;
}

async function ensureModel() {
  if (ttsInstance) return ttsInstance;
  if (!ttsPromise) {
    modelStatus = 'loading';
    modelError = null;
    ttsPromise = (async () => {
      try {
        console.log(`[ULRION Server] Loading ${MODEL_ID} (dtype=${DTYPE})...`);
        const [tts] = await Promise.all([
          KokoroTTS.from_pretrained(MODEL_ID, { dtype: DTYPE }),
          ensureEspeak(),
        ]);
        ttsInstance = tts;
        modelStatus = 'ready';
        console.log('[ULRION Server] Kokoro-82M & eSpeak NG ready.');
        return tts;
      } catch (err) {
        modelStatus = 'error';
        modelError = err?.message || String(err);
        ttsPromise = null;
        console.error('[VoxFree Server] Failed to load model:', err);
        throw err;
      }
    })();
  }
  return ttsPromise;
}

// Start loading immediately on server boot
ensureModel().catch(() => {});

function normalizeHindiText(text) {
  return text
    .replace(/।/g, '.')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\u200d/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const PUNCTUATION_SPLIT = /([,.;:!?—–\-\n]+)/;

async function phonemizeWithEspeak(text, lang = 'hi') {
  const worker = await ensureEspeak();
  worker.set_voice(lang);

  const normalized = lang === 'hi' ? normalizeHindiText(text) : text.trim();
  const parts = normalized.split(PUNCTUATION_SPLIT);
  const ipaParts = [];

  for (const part of parts) {
    if (!part) continue;
    if (PUNCTUATION_SPLIT.test(part)) {
      ipaParts.push(part.trim() === '\n' ? ' ' : part);
      continue;
    }
    const trimmed = part.trim();
    if (!trimmed) {
      ipaParts.push(' ');
      continue;
    }
    const tmpFile = `/ipa_${Math.random().toString(36).slice(2)}.txt`;
    const code = worker.synth_ipa_(trimmed, tmpFile);
    let ipa = '';
    if (code === 0) {
      ipa = espeakModule.FS.readFile(tmpFile, { encoding: 'utf8' });
      try {
        espeakModule.FS.unlink(tmpFile);
      } catch {
        // ignore cleanup errors
      }
    }
    const cleaned = ipa.replace(/_/g, '').replace(/\s+/g, ' ').trim();
    if (cleaned) {
      ipaParts.push(cleaned);
    }
  }

  return ipaParts.join(' ').replace(/\s+([,.;:!?])/g, '$1').replace(/\s+/g, ' ').trim();
}

function splitSentences(text) {
  const normalized = text.replace(/।/g, '. ');
  const raw = normalized
    .split(/(?<=[.!?\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return raw.length > 0 ? raw : [text.trim()];
}

function concatFloat32(chunks, pauseSamples = 3600) {
  if (chunks.length === 0) return new Float32Array(0);
  if (chunks.length === 1) return chunks[0];
  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0) + pauseSamples * (chunks.length - 1);
  const out = new Float32Array(totalLen);
  let offset = 0;
  for (let i = 0; i < chunks.length; i++) {
    out.set(chunks[i], offset);
    offset += chunks[i].length;
    if (i < chunks.length - 1) {
      offset += pauseSamples;
    }
  }
  return out;
}

function encodeWavBuffer(samples, sampleRate = 24000) {
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + samples.length * 2, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(samples.length * 2, 40);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff), offset);
    offset += 2;
  }
  return buffer;
}

app.get('/api/auth/config', (_req, res) => {
  res.json({
    googleClientId: GOOGLE_CLIENT_ID || null,
    configured: Boolean(GOOGLE_CLIENT_ID),
  });
});

app.get('/api/auth/me', (req, res) => {
  const cookies = parseCookies(req);
  const user = verifySession(cookies[SESSION_COOKIE]);
  res.json({ user: user || null });
});

app.post('/api/auth/google', async (req, res) => {
  try {
    const { credential, clientId } = req.body || {};
    if (!credential || typeof credential !== 'string') {
      return res.status(400).json({ error: 'Missing Google credential token' });
    }

    const tokenRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    if (!tokenRes.ok) {
      return res.status(401).json({ error: 'Invalid Google ID token' });
    }
    const info = await tokenRes.json();

    const expectedAud = GOOGLE_CLIENT_ID || clientId;
    if (expectedAud && info.aud !== expectedAud) {
      return res.status(401).json({ error: 'Google token audience mismatch' });
    }
    if (info.email_verified !== 'true') {
      return res.status(401).json({ error: 'Google email is not verified' });
    }

    const user = {
      id: info.sub,
      name: info.name || info.email,
      email: info.email,
      picture: info.picture || '',
      provider: 'google',
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    };

    const signed = signSession(user);
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE}=${encodeURIComponent(signed)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 60 * 60}`
    );
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err?.message || 'Google sign-in failed' });
  }
});

app.post('/api/auth/logout', (_req, res) => {
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
  res.json({ ok: true });
});

app.get('/api/health', (_req, res) => {
  res.json({
    status: modelStatus,
    model: MODEL_ID,
    dtype: DTYPE,
    espeakReady: Boolean(espeakWorker),
    error: modelError,
  });
});

app.post('/api/phonemize', async (req, res) => {
  try {
    const { text, espeakVoice = 'hi' } = req.body || {};
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'Missing text' });
    }
    const ipa = await phonemizeWithEspeak(text, espeakVoice);
    res.json({ ipa });
  } catch (err) {
    res.status(500).json({ error: err?.message || String(err) });
  }
});

app.post('/api/tts', async (req, res) => {
  try {
    const { text, voice = 'hf_alpha', espeakVoice = 'hi', speed = 1.0 } = req.body || {};
    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Text is required' });
    }

    const tts = await ensureModel();
    const sentences = splitSentences(text.trim());
    const audioChunks = [];
    const phonemeChunks = [];
    const isBuiltInEnglish = voice.startsWith('a') || voice.startsWith('b');

    for (const sentence of sentences) {
      let rawAudio;
      if (isBuiltInEnglish) {
        rawAudio = await tts.generate(sentence, { voice, speed: Number(speed) || 1.0 });
        const ipa = await phonemizeWithEspeak(sentence, espeakVoice || 'en-us');
        phonemeChunks.push(ipa);
      } else {
        const ipa = await phonemizeWithEspeak(sentence, espeakVoice || 'hi');
        phonemeChunks.push(ipa);
        const { input_ids } = tts.tokenizer(ipa, { truncation: true });
        rawAudio = await tts.generate_from_ids(input_ids, { voice, speed: Number(speed) || 1.0 });
      }

      if (rawAudio && rawAudio.audio) {
        audioChunks.push(new Float32Array(rawAudio.audio));
      }
    }

    const combined = concatFloat32(audioChunks);
    const wavBuffer = encodeWavBuffer(combined, 24000);
    const fullIpa = phonemeChunks.join(' ');
    const duration = combined.length / 24000;

    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Length', wavBuffer.length);
    res.setHeader('X-Phonemes', encodeURIComponent(fullIpa));
    res.setHeader('X-Duration', duration.toFixed(3));
    res.send(wavBuffer);
  } catch (err) {
    console.error('[ULRION Server] TTS Error:', err);
    res.status(500).json({ error: err?.message || String(err) });
  }
});

// Serve built frontend in production / single-server deployments
const distDir = path.resolve(__dirname, '../dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[ULRION Server] Listening on http://0.0.0.0:${PORT}`);
});
