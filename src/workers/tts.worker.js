import { KokoroTTS } from 'kokoro-js';
import eSpeakNGModule from '@echogarden/espeak-ng-emscripten';

const MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';

let ttsInstance = null;
let espeakModule = null;
let espeakWorker = null;
let currentBackend = null;

async function ensureEspeak() {
  if (espeakWorker) return espeakWorker;
  if (ttsInstance) {
    self.postMessage({ type: 'status', status: 'loading_espeak', message: 'Initializing eSpeak NG...' });
  }
  espeakModule = await eSpeakNGModule({
    locateFile: (file) =>
      import.meta.env.DEV
        ? `/espeak/${file}`
        : `https://cdn.jsdelivr.net/npm/@echogarden/espeak-ng-emscripten@0.3.5/${file}`,
  });
  espeakWorker = new espeakModule.eSpeakNGWorker();
  return espeakWorker;
}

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

function concatFloat32(chunks, pauseSamples = 3200) {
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

async function loadModel({ dtype = 'q8', device = 'auto' } = {}) {
  if (ttsInstance) return ttsInstance;

  let chosenDevice = device;
  if (chosenDevice === 'auto') {
    chosenDevice = typeof navigator !== 'undefined' && 'gpu' in navigator ? 'webgpu' : 'wasm';
  }

  // q8 (model_quantized.onnx) is ~92MB — 3.3x smaller than q4 (~305MB) and fp32 (~326MB)
  const chosenDtype = dtype || 'q8';

  self.postMessage({
    type: 'status',
    status: 'loading_model',
    message: `Loading Bio-Core (${chosenDevice.toUpperCase()} · ${chosenDtype})...`,
    device: chosenDevice,
    dtype: chosenDtype,
  });

  const fileProgress = new Map();
  const progress_callback = (info) => {
    if (info.status === 'progress' && info.file) {
      fileProgress.set(info.file, { loaded: info.loaded || 0, total: info.total || 0 });
      let loaded = 0;
      let total = 0;
      for (const v of fileProgress.values()) {
        loaded += v.loaded;
        total += v.total;
      }
      const pct = total > 0 ? Math.min(99, Math.round((loaded / total) * 100)) : 0;
      self.postMessage({
        type: 'model_progress',
        progress: pct,
        file: info.file,
        loaded,
        total,
      });
    }
  };

  try {
    ttsInstance = await KokoroTTS.from_pretrained(MODEL_ID, {
      dtype: chosenDtype,
      device: chosenDevice,
      progress_callback,
    });
    currentBackend = { device: chosenDevice, dtype: chosenDtype };
  } catch (err) {
    if (chosenDevice === 'webgpu') {
      self.postMessage({
        type: 'status',
        status: 'loading_model',
        message: 'Switching to WASM (q8)...',
        device: 'wasm',
        dtype: 'q8',
      });
      ttsInstance = await KokoroTTS.from_pretrained(MODEL_ID, {
        dtype: 'q8',
        device: 'wasm',
        progress_callback,
      });
      currentBackend = { device: 'wasm', dtype: 'q8' };
    } else {
      throw err;
    }
  }

  await ensureEspeak();

  self.postMessage({
    type: 'model_ready',
    device: currentBackend.device,
    dtype: currentBackend.dtype,
  });

  return ttsInstance;
}

self.onmessage = async (event) => {
  const { type, payload } = event.data;

  try {
    if (type === 'init') {
      await loadModel(payload);
      return;
    }

    if (type === 'phonemize') {
      const { text, espeakVoice } = payload;
      const ipa = await phonemizeWithEspeak(text, espeakVoice || 'hi');
      self.postMessage({ type: 'phonemes', ipa });
      return;
    }

    if (type === 'generate') {
      const { id, text, voice, espeakVoice, speed = 1.0 } = payload;
      const tts = await loadModel();

      const sentences = splitSentences(text);
      const audioChunks = [];
      const phonemeChunks = [];
      const isBuiltInEnglish = voice.startsWith('a') || voice.startsWith('b');

      for (let i = 0; i < sentences.length; i++) {
        const sentence = sentences[i];
        self.postMessage({
          type: 'generate_progress',
          id,
          current: i + 1,
          total: sentences.length,
          sentence,
        });

        let rawAudio;
        if (isBuiltInEnglish) {
          rawAudio = await tts.generate(sentence, { voice, speed });
          const ipa = await phonemizeWithEspeak(sentence, espeakVoice || 'en-us');
          phonemeChunks.push(ipa);
        } else {
          const ipa = await phonemizeWithEspeak(sentence, espeakVoice || 'hi');
          phonemeChunks.push(ipa);
          const { input_ids } = tts.tokenizer(ipa, { truncation: true });
          rawAudio = await tts.generate_from_ids(input_ids, { voice, speed });
        }

        if (rawAudio && rawAudio.audio) {
          const chunk = new Float32Array(rawAudio.audio);
          audioChunks.push(chunk);

          // Stream first chunk immediately so playback starts without waiting for all sentences
          if (i === 0 && sentences.length > 1) {
            const firstCopy = new Float32Array(chunk);
            self.postMessage(
              {
                type: 'generate_chunk',
                id,
                audio: firstCopy,
                sampleRate: 24000,
                phonemes: phonemeChunks.join(' '),
              },
              [firstCopy.buffer]
            );
          }
        }
      }

      const combined = concatFloat32(audioChunks);
      const fullIpa = phonemeChunks.join(' ');

      self.postMessage(
        {
          type: 'generate_done',
          id,
          audio: combined,
          sampleRate: 24000,
          phonemes: fullIpa,
        },
        [combined.buffer]
      );
    }
  } catch (err) {
    self.postMessage({
      type: 'error',
      id: payload?.id,
      message: err?.message || String(err),
    });
  }
};
