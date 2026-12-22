import { encodeWav } from './wav';

export const DEFAULT_FX = {
  pitch: 0,      // -6 to +6 semitones
  warmth: 0,     // -6 to +12 dB (160 Hz lowshelf)
  clarity: 0,    // -6 to +12 dB (3800 Hz highshelf)
  reverb: 0,     // 0 to 0.7 wet mix
  compressor: false,
};

function createImpulseResponse(ctx, duration = 1.6, decay = 2.6) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * duration);
  const impulse = ctx.createBuffer(1, length, rate);
  const data = impulse.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const env = Math.pow(1 - i / length, decay);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  return impulse;
}

export function isFxActive(fx) {
  if (!fx) return false;
  return (fx.pitch || 0) !== 0 || fx.warmth !== 0 || fx.clarity !== 0 || fx.reverb > 0 || fx.compressor;
}

export async function renderMasteredWavBlob(rawWavBuffer, fx) {
  if (!isFxActive(fx)) {
    return new Blob([rawWavBuffer], { type: 'audio/wav' });
  }

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const tempCtx = new AudioCtx();
  const decoded = await tempCtx.decodeAudioData(rawWavBuffer.slice(0));
  await tempCtx.close();

  const tailSeconds = fx.reverb > 0 ? 1.2 : 0.05;
  const totalSamples = decoded.length + Math.floor(decoded.sampleRate * tailSeconds);
  const offline = new OfflineAudioContext(1, totalSamples, decoded.sampleRate);

  const source = offline.createBufferSource();
  source.buffer = decoded;
  if (fx.pitch) {
    source.detune.value = fx.pitch * 100;
  }

  const lowShelf = offline.createBiquadFilter();
  lowShelf.type = 'lowshelf';
  lowShelf.frequency.value = 160;
  lowShelf.gain.value = fx.warmth || 0;

  const highShelf = offline.createBiquadFilter();
  highShelf.type = 'highshelf';
  highShelf.frequency.value = 3800;
  highShelf.gain.value = fx.clarity || 0;

  let lastNode = highShelf;
  source.connect(lowShelf);
  lowShelf.connect(highShelf);

  if (fx.compressor) {
    const comp = offline.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.knee.value = 18;
    comp.ratio.value = 4.5;
    comp.attack.value = 0.005;
    comp.release.value = 0.15;
    lastNode.connect(comp);
    lastNode = comp;
  }

  const dryGain = offline.createGain();
  const wetAmt = Math.max(0, Math.min(0.7, fx.reverb || 0));
  dryGain.gain.value = 1 - wetAmt * 0.35;
  lastNode.connect(dryGain);
  dryGain.connect(offline.destination);

  if (wetAmt > 0) {
    const convolver = offline.createConvolver();
    convolver.buffer = createImpulseResponse(offline);
    const wetGain = offline.createGain();
    wetGain.gain.value = wetAmt * 0.65;
    lastNode.connect(convolver);
    convolver.connect(wetGain);
    wetGain.connect(offline.destination);
  }

  source.start(0);
  const rendered = await offline.startRendering();
  return encodeWav(rendered.getChannelData(0), rendered.sampleRate);
}
