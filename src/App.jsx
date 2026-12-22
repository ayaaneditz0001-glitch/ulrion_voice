import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioLines,
  ChevronRight,
  Clock,
  Cpu,
  Download,
  Languages,
  Loader2,
  LogOut,
  Mic2,
  Play,
  RotateCcw,
  Server,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserCircle2,
  Wand2,
} from 'lucide-react';
import { EFFECT_PRESETS, SAMPLE_PROMPTS, VOICES } from './data/voices';
import { DEFAULT_FX, isFxActive, renderMasteredWavBlob } from './utils/audioFx';
import { encodeWav, extractPeaksFromWavBuffer, formatTime } from './utils/wav';
import WaveformPlayer from './components/WaveformPlayer';
import VoicePickerModal from './components/VoicePickerModal';
import AuthGate from './components/AuthGate';
import { auth, onAuthStateChanged, signOut } from './firebase';

const NAV_TABS = [
  { id: 'studio', label: 'Studio', icon: AudioLines },
  { id: 'voices', label: 'Voices', icon: Mic2 },
  { id: 'history', label: 'History', icon: Clock },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('studio');
  const [selectedVoiceId, setSelectedVoiceId] = useState('hf_alpha');
  const [text, setText] = useState(SAMPLE_PROMPTS[0].text);
  const [speed, setSpeed] = useState(1.0);
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);

  // Firebase Google Sign-In state (required first)
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);

  // Resonance / Studio Effects
  const [fx, setFx] = useState(DEFAULT_FX);
  const [activePreset, setActivePreset] = useState('natural');
  const [showCustomFx, setShowCustomFx] = useState(false);

  // Engine mode: 'server' | 'browser' (auto-select 'browser' on static GitHub Pages)
  const [engineMode, setEngineMode] = useState(() =>
    typeof window !== 'undefined' && window.location.hostname.endsWith('github.io')
      ? 'browser'
      : 'server'
  );
  const [serverUrl, setServerUrl] = useState('');
  const [serverState, setServerState] = useState('checking');
  const [serverMessage, setServerMessage] = useState('Connecting...');

  // Worker & Model state (In-Browser fallback)
  const workerRef = useRef(null);
  const [modelState, setModelState] = useState('idle');
  const [modelMessage, setModelMessage] = useState('Ready (~92MB cached)');
  const [modelProgress, setModelProgress] = useState(0);

  // Generation state
  const [isGenerating, setIsGenerating] = useState(false);
  const [genProgress, setGenProgress] = useState(null);
  const [error, setError] = useState(null);

  // Phoneme preview
  const [showPhonemes, setShowPhonemes] = useState(false);
  const [ipaPreview, setIpaPreview] = useState('');

  // Audio player & history
  const [currentTrack, setCurrentTrack] = useState(null);
  const [history, setHistory] = useState([]);
  const [libraryFilter, setLibraryFilter] = useState('All');
  const [installPrompt, setInstallPrompt] = useState(null);
  const [packProgress, setPackProgress] = useState(null); // null | { done, total }
  const [packReady, setPackReady] = useState(
    () => localStorage.getItem('ulrion_54_pack_ready') === '1'
  );

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const handleDownloadAllVoices = async () => {
    if (packProgress) return;
    setPackProgress({ done: 0, total: VOICES.length });

    try {
      if (navigator.storage?.persist) {
        await navigator.storage.persist().catch(() => {});
      }

      const cache = await caches.open('kokoro-voices');
      let done = 0;
      const batchSize = 6;

      for (let i = 0; i < VOICES.length; i += batchSize) {
        const batch = VOICES.slice(i, i + batchSize);
        await Promise.all(
          batch.map(async (v) => {
            const url = `https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/voices/${v.id}.bin`;
            const existing = await cache.match(url);
            if (!existing) {
              const res = await fetch(url);
              if (res.ok) {
                await cache.put(url, res);
              }
            }
            done += 1;
            setPackProgress({ done, total: VOICES.length });
          })
        );
      }

      // Also ensure model + eSpeak NG are warmed
      workerRef.current?.postMessage({ type: 'init', payload: { dtype: 'q8' } });
      localStorage.setItem('ulrion_54_pack_ready', '1');
      setPackReady(true);
    } catch (err) {
      setError(err?.message || 'Failed to cache voice pack');
    } finally {
      setPackProgress(null);
    }
  };

  const selectedVoice = useMemo(
    () => VOICES.find((v) => v.id === selectedVoiceId) || VOICES[0],
    [selectedVoiceId]
  );

  const apiBase = useMemo(() => serverUrl.trim().replace(/\/+$/, ''), [serverUrl]);

  const estSeconds = useMemo(() => {
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    return Math.max(0, Math.round((words / 2.4) / (speed || 1)));
  }, [text, speed]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(
        firebaseUser
          ? {
              uid: firebaseUser.uid,
              name: firebaseUser.displayName || firebaseUser.email || 'User',
              email: firebaseUser.email || '',
              picture: firebaseUser.photoURL || '',
            }
          : null
      );
      setAuthChecking(false);
    });
    return () => unsub();
  }, []);

  const handleLogout = async () => {
    await signOut(auth);
  };

  // Poll server health
  useEffect(() => {
    if (engineMode !== 'server') return;
    let cancelled = false;

    const checkHealth = async () => {
      try {
        const res = await fetch(`${apiBase}/api/health`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (cancelled) return;
        if (data.status === 'ready') {
          setServerState('ready');
          setServerMessage(`24 kHz Bio-Core · ${data.dtype || 'q8'}`);
        } else if (data.status === 'loading') {
          setServerState('loading');
          setServerMessage('Loading Bio-Core...');
        } else {
          setServerState('error');
          setServerMessage(data.error || 'Server error');
        }
      } catch {
        if (cancelled) return;
        setServerState('offline');
        setServerMessage('Offline — run npm run server');
      }
    };

    checkHealth();
    const timer = setInterval(checkHealth, 4000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [engineMode, apiBase]);

  // Initialize Web Worker & pre-warm in background once authenticated
  useEffect(() => {
    if (!user || engineMode !== 'browser') return;
    const worker = new Worker(new URL('./workers/tts.worker.js', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;

    // Pre-warm smallest q8 model (~92MB) immediately so Generate Speech is fast
    worker.postMessage({ type: 'init', payload: { dtype: 'q8' } });

    worker.onmessage = (event) => {
      const msg = event.data;
      if (msg.type === 'status') {
        setModelState('loading');
        setModelMessage(msg.message);
      } else if (msg.type === 'model_progress') {
        setModelState('loading');
        setModelProgress(msg.progress);
        setModelMessage(`Loading Bio-Core... ${msg.progress}%`);
      } else if (msg.type === 'model_ready') {
        setModelState('ready');
        setModelProgress(100);
        setModelMessage(`${msg.device.toUpperCase()} · ${msg.dtype}`);
      } else if (msg.type === 'phonemes') {
        setIpaPreview(msg.ipa);
      } else if (msg.type === 'generate_progress') {
        setGenProgress({ current: msg.current, total: msg.total });
      } else if (msg.type === 'error') {
        setIsGenerating(false);
        setGenProgress(null);
        setError(msg.message || 'Generation failed');
        if (modelState === 'loading') setModelState('error');
      }
    };

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, [user, engineMode]);

  const pendingMetaRef = useRef(null);

  useEffect(() => {
    if (engineMode !== 'browser') return;
    const worker = workerRef.current;
    if (!worker) return;

    const handler = async (event) => {
      const msg = event.data;
      if (msg.type === 'generate_chunk') {
        const meta = pendingMetaRef.current || {};
        const samples = msg.audio;
        const rawWavBlob = encodeWav(samples, msg.sampleRate || 24000);
        const rawBuffer = await rawWavBlob.arrayBuffer();
        const masteredBlob = await renderMasteredWavBlob(rawBuffer, meta.fx || fx);
        const masteredBuffer = await masteredBlob.arrayBuffer();
        const url = URL.createObjectURL(masteredBlob);
        const duration = samples.length / (msg.sampleRate || 24000);
        const peaks = extractPeaksFromWavBuffer(masteredBuffer, 48);

        setCurrentTrack({
          id: `${msg.id}-preview`,
          url,
          duration,
          byteSize: masteredBuffer.byteLength,
          peaks,
          text: meta.text || '',
          voice: meta.voice || selectedVoice,
          speed: meta.speed || speed,
          fxLabel: `${meta.fxLabel || 'Natural'} · Streaming`,
          phonemes: msg.phonemes || '',
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        });
        return;
      }
      if (msg.type === 'generate_done') {
        const meta = pendingMetaRef.current || {};
        const samples = msg.audio;
        const rawWavBlob = encodeWav(samples, msg.sampleRate || 24000);
        const rawBuffer = await rawWavBlob.arrayBuffer();
        const masteredBlob = await renderMasteredWavBlob(rawBuffer, meta.fx || fx);
        const masteredBuffer = await masteredBlob.arrayBuffer();

        const url = URL.createObjectURL(masteredBlob);
        const duration = samples.length / (msg.sampleRate || 24000);
        const peaks = extractPeaksFromWavBuffer(masteredBuffer, 48);

        const newTrack = {
          id: msg.id,
          url,
          duration,
          byteSize: masteredBuffer.byteLength,
          peaks,
          text: meta.text || '',
          voice: meta.voice || selectedVoice,
          speed: meta.speed || speed,
          fxLabel: meta.fxLabel || 'Natural',
          phonemes: msg.phonemes || '',
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };

        setCurrentTrack(newTrack);
        setHistory((prev) => [newTrack, ...prev]);
        setIpaPreview(msg.phonemes || '');
        setIsGenerating(false);
        setGenProgress(null);
      }
    };

    worker.addEventListener('message', handler);
    return () => worker.removeEventListener('message', handler);
  }, [engineMode, selectedVoice, speed, fx]);

  const currentFxLabel = useMemo(() => {
    const preset = EFFECT_PRESETS.find((p) => p.id === activePreset);
    if (preset) return preset.label;
    return isFxActive(fx) ? 'Custom FX' : 'Natural';
  }, [activePreset, fx]);

  const handleGenerate = async () => {
    if (!text.trim() || isGenerating) return;
    setError(null);
    setIsGenerating(true);
    setGenProgress(null);

    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    if (engineMode === 'server') {
      try {
        const res = await fetch(`${apiBase}/api/tts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: text.trim(),
            voice: selectedVoice.id,
            espeakVoice: selectedVoice.espeakVoice,
            speed,
          }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || `Server error (${res.status})`);
        }

        const rawBuffer = await res.arrayBuffer();
        const masteredBlob = await renderMasteredWavBlob(rawBuffer, fx);
        const masteredBuffer = await masteredBlob.arrayBuffer();

        const url = URL.createObjectURL(masteredBlob);
        const peaks = extractPeaksFromWavBuffer(masteredBuffer, 48);
        const headerDuration = parseFloat(res.headers.get('X-Duration') || '0');
        const duration =
          Number.isFinite(headerDuration) && headerDuration > 0
            ? headerDuration
            : Math.max(0, (rawBuffer.byteLength - 44) / (24000 * 2));
        const rawPhonemes = res.headers.get('X-Phonemes');
        const phonemes = rawPhonemes ? decodeURIComponent(rawPhonemes) : '';

        const newTrack = {
          id,
          url,
          duration,
          byteSize: masteredBuffer.byteLength,
          peaks,
          text: text.trim(),
          voice: selectedVoice,
          speed,
          fxLabel: currentFxLabel,
          phonemes,
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };

        setCurrentTrack(newTrack);
        setHistory((prev) => [newTrack, ...prev]);
        setIpaPreview(phonemes);
      } catch (err) {
        setError(err?.message || 'Failed to synthesize on server');
      } finally {
        setIsGenerating(false);
        setGenProgress(null);
      }
      return;
    }

    if (!workerRef.current) {
      setIsGenerating(false);
      return;
    }

    pendingMetaRef.current = {
      id,
      text: text.trim(),
      voice: selectedVoice,
      speed,
      fx: { ...fx },
      fxLabel: currentFxLabel,
    };

    workerRef.current.postMessage({
      type: 'generate',
      payload: {
        id,
        text: text.trim(),
        voice: selectedVoice.id,
        espeakVoice: selectedVoice.espeakVoice,
        speed,
      },
    });
  };

  const handlePreviewPhonemes = async () => {
    const next = !showPhonemes;
    setShowPhonemes(next);
    if (!next || !text.trim()) return;

    if (engineMode === 'server') {
      try {
        const res = await fetch(`${apiBase}/api/phonemize`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: text.trim(),
            espeakVoice: selectedVoice.espeakVoice,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          setIpaPreview(data.ipa || '');
        }
      } catch {
        // ignore
      }
      return;
    }

    if (workerRef.current) {
      workerRef.current.postMessage({
        type: 'phonemize',
        payload: {
          text: text.trim(),
          espeakVoice: selectedVoice.espeakVoice,
        },
      });
    }
  };

  const applySample = (sample) => {
    setSelectedVoiceId(sample.voiceId);
    setText(sample.text);
    setActiveTab('studio');
  };

  const applyPreset = (preset) => {
    setActivePreset(preset.id);
    setFx({ ...preset.fx });
  };

  const updateFx = (key, value) => {
    setActivePreset('custom');
    setFx((prev) => ({ ...prev, [key]: value }));
  };

  const filteredLibraryVoices = useMemo(() => {
    if (libraryFilter === 'All') return VOICES;
    if (libraryFilter === 'Hindi') return VOICES.filter((v) => v.language === 'Hindi');
    if (libraryFilter === 'English') return VOICES.filter((v) => v.language.startsWith('English'));
    return VOICES.filter((v) => v.language !== 'Hindi' && !v.language.startsWith('English'));
  }, [libraryFilter]);

  const activeStatus = engineMode === 'server' ? serverState : modelState;

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#00E5FF]" />
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  return (
    <div className="min-h-screen flex flex-col relative overflow-x-hidden">
      {/* Xenosphere Neural Constellation */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <svg className="absolute inset-0 w-full h-full opacity-25" viewBox="0 0 1280 900" preserveAspectRatio="none" fill="none">
          <path d="M80 140 C 320 220, 520 80, 780 180 S 1100 120, 1220 240" stroke="url(#bioLine1)" strokeWidth="1.2" strokeDasharray="4 6" />
          <path d="M40 620 C 280 540, 560 720, 840 600 S 1100 680, 1240 560" stroke="url(#bioLine2)" strokeWidth="1.2" strokeDasharray="3 7" />
          <defs>
            <linearGradient id="bioLine1" x1="0" y1="0" x2="1280" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#00E5FF" />
              <stop offset="50%" stopColor="#A855F7" />
              <stop offset="100%" stopColor="#D9FF00" />
            </linearGradient>
            <linearGradient id="bioLine2" x1="0" y1="0" x2="1280" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#D9FF00" />
              <stop offset="50%" stopColor="#00E5FF" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* Zero-Gravity Orbital Top Bar */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4 sticky top-0 z-30">
        <header className="bio-nav rounded-full px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          {/* Brand Mark */}
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full iridescent-btn flex items-center justify-center shrink-0">
              <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
                <rect x="2" y="8" width="2.5" height="4" rx="1" fill="#030508" />
                <rect x="6.5" y="4" width="2.5" height="12" rx="1" fill="#030508" />
                <rect x="11" y="2" width="2.5" height="16" rx="1" fill="#030508" />
                <rect x="15.5" y="6" width="2.5" height="8" rx="1" fill="#030508" />
              </svg>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-display font-bold text-base tracking-tight text-white">
                ULRION VOICE
              </span>
              <span className="hidden sm:inline-block font-mono text-[10px] font-bold text-[#030508] bg-[#00E5FF] bio-glow-cyan px-2 py-0.5 rounded-full">
                XENO-SPATIAL
              </span>
            </div>
          </div>

          {/* Center Nav Pills */}
          <nav className="flex items-center gap-1 p-1 rounded-full bio-well">
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                    active
                      ? 'bg-[#D9FF00] text-[#030508] font-bold bio-glow-lime'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{tab.label}</span>
                  {tab.id === 'voices' && (
                    <span className={`text-[10px] font-mono ${active ? 'text-[#030508]/75' : 'text-[#00E5FF]'}`}>
                      {VOICES.length}
                    </span>
                  )}
                  {tab.id === 'history' && history.length > 0 && (
                    <span className={`text-[10px] font-mono ${active ? 'text-[#030508]' : 'text-[#D9FF00]'}`}>
                      {history.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Telemetry & Google Account */}
          <div className="flex items-center gap-2.5">
            {installPrompt && (
              <button
                onClick={handleInstallApp}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#D9FF00] text-[#030508] bio-glow-lime text-xs font-bold cursor-pointer"
                title="Install ULRION VOICE on your phone or desktop"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Install App</span>
              </button>
            )}
            <div className="hidden lg:flex items-center gap-2 px-3 py-1 bio-well rounded-full">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  activeStatus === 'ready'
                    ? 'bg-[#D9FF00] bio-glow-lime zg-pulse'
                    : activeStatus === 'loading' || activeStatus === 'checking'
                    ? 'bg-[#00E5FF] animate-pulse'
                    : 'bg-rose-500'
                }`}
              />
              <span className="font-mono text-[11px] text-zinc-200 tabular-nums">
                {engineMode === 'server' ? serverMessage : modelMessage}
              </span>
            </div>

            <div className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full bio-control">
              {user.picture ? (
                <img src={user.picture} alt={user.name} className="w-6 h-6 rounded-full object-cover" />
              ) : (
                <span className="w-6 h-6 rounded-full bg-[#D9FF00] text-[#030508] font-bold text-[11px] flex items-center justify-center">
                  {(user.name || 'U').slice(0, 2).toUpperCase()}
                </span>
              )}
              <span className="hidden sm:inline text-xs font-medium text-white max-w-[110px] truncate">
                {user.name}
              </span>
              <button
                onClick={handleLogout}
                className="text-[#00E5FF] hover:text-white transition cursor-pointer"
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </header>
      </div>

      {/* Main Workspace */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
        {activeTab === 'studio' && (
          <>
            {/* Upper Constellation: Script Chamber (7 cols) + Voice Bio-Nodes (5 cols) */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-enter">
              {/* Module 1 (7 cols): Elevated Script Synthesis Chamber */}
              <article className="lg:col-span-7 bio-panel-primary rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
                <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
                  <div>
                    <h1 className="font-display text-xl font-bold text-white">
                      ULRION — Neural Narration
                    </h1>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Suspended script chamber. Cadence and inflection adapt in real time.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[11px] text-zinc-200 bio-well px-3 py-1 rounded-full tabular-nums">
                      {text.length.toLocaleString()} / ∞ chars
                    </span>
                    <button
                      onClick={() => setText('')}
                      className="inline-flex items-center gap-1 px-3 py-1 bio-control text-zinc-200 hover:text-white rounded-full text-xs cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  </div>
                </header>

                {/* Quick Sample Pills + eSpeak IPA Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {SAMPLE_PROMPTS.map((sample) => (
                      <button
                        key={sample.label}
                        onClick={() => applySample(sample)}
                        className="px-2.5 py-1 rounded-full bio-control text-[11px] font-medium text-zinc-200 cursor-pointer"
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={handlePreviewPhonemes}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-mono border transition cursor-pointer ${
                      showPhonemes
                        ? 'bg-[#00E5FF]/15 border-[#00E5FF]/50 text-[#00E5FF]'
                        : 'bio-control text-zinc-300'
                    }`}
                  >
                    <Languages className="w-3.5 h-3.5" />
                    <span>{showPhonemes ? 'Hide IPA' : 'eSpeak IPA'}</span>
                  </button>
                </div>

                {error && (
                  <div className="px-4 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center justify-between">
                    <span>{error}</span>
                    <button onClick={() => setError(null)} className="text-rose-200 hover:text-white cursor-pointer">
                      Dismiss
                    </button>
                  </div>
                )}

                {/* Bio-Well Textarea */}
                <textarea
                  rows={6}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Type or paste Hindi (देवनागरी), English, or multilingual text..."
                  className="w-full bio-well rounded-xl p-4 text-[15px] leading-relaxed text-zinc-100 placeholder:text-zinc-500 resize-y focus:outline-none focus:border-[#00E5FF]/60"
                />

                {showPhonemes && (
                  <div className="bio-well rounded-xl p-3.5">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#00E5FF] mb-1">
                      eSpeak NG IPA ({selectedVoice.espeakVoice})
                    </div>
                    <p className="text-xs font-mono text-zinc-300 break-words leading-relaxed">
                      {ipaPreview || 'Generating IPA phonemes...'}
                    </p>
                  </div>
                )}

                {/* Footer: Pace + Est + Iridescent Generate CTA */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 bio-well px-3 py-1 rounded-full">
                      <span className="text-[11px] font-mono text-zinc-400">Pace</span>
                      <span className="text-xs font-mono text-[#D9FF00] font-bold">
                        {speed.toFixed(2)}x
                      </span>
                    </div>
                    <span className="font-mono text-xs text-zinc-400">
                      Est. 00:{estSeconds.toString().padStart(2, '0')}
                    </span>
                  </div>

                  <button
                    onClick={handleGenerate}
                    disabled={!text.trim() || isGenerating}
                    className="px-6 py-2.5 rounded-full iridescent-btn font-bold text-sm flex items-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>
                          {genProgress
                            ? `Generating ${genProgress.current}/${genProgress.total}`
                            : modelState === 'loading' && engineMode === 'browser'
                            ? `Loading ${modelProgress}%`
                            : 'Generating...'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Generate Speech</span>
                      </>
                    )}
                  </button>
                </div>
              </article>

              {/* Module 2 (5 cols): Voice Bio-Nodes & Resonance */}
              <article className="lg:col-span-5 bio-panel-secondary rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-white">Voice Bio-Nodes</h2>
                  <span className="font-mono text-[10px] font-bold text-[#030508] bg-[#00E5FF] bio-glow-cyan px-2.5 py-0.5 rounded-full">
                    {VOICES.length} IRIDESCENT
                  </span>
                </div>

                {/* Voice Profile Selector */}
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-zinc-300">Voice Profile</span>
                  <button
                    onClick={() => setIsVoiceModalOpen(true)}
                    className="w-full bio-well hover:border-[#00E5FF]/50 rounded-xl px-3.5 py-2.5 flex items-center gap-3 transition cursor-pointer group"
                  >
                    <div
                      className={`w-9 h-9 rounded-full bg-gradient-to-br ${selectedVoice.color} flex items-center justify-center text-base shrink-0`}
                    >
                      {selectedVoice.flag}
                    </div>
                    <div className="text-left flex-1 min-w-0">
                      <div className="text-sm font-semibold text-white truncate">
                        {selectedVoice.name} · {selectedVoice.language}
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {selectedVoice.traits} ({selectedVoice.id})
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#00E5FF] group-hover:translate-x-0.5 transition shrink-0" />
                  </button>
                </div>

                {/* Pace Slider */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-zinc-300 flex items-center gap-1.5">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[#00E5FF]" />
                      Speech Pace
                    </span>
                    <span className="font-mono text-[#D9FF00]">{speed.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.05"
                    value={speed}
                    onChange={(e) => setSpeed(parseFloat(e.target.value))}
                    className="w-full accent-[#00E5FF] cursor-pointer"
                  />
                </div>

                {/* Resonance Mode (Studio Effects) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                      <Wand2 className="w-3.5 h-3.5 text-[#A855F7]" />
                      Resonance Mode
                    </span>
                    <button
                      onClick={() => setShowCustomFx((s) => !s)}
                      className="text-[11px] font-mono text-[#00E5FF] hover:underline cursor-pointer"
                    >
                      {showCustomFx ? 'Hide EQ' : 'Tune EQ'}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {EFFECT_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        onClick={() => applyPreset(preset)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                          activePreset === preset.id
                            ? 'bg-[#D9FF00] text-[#030508] font-bold bio-glow-lime'
                            : 'bio-control text-zinc-300'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  {showCustomFx && (
                    <div className="bio-well rounded-xl p-3 space-y-2.5 mt-1 animate-enter">
                      <label className="block space-y-1">
                        <div className="flex justify-between text-[11px] text-zinc-400">
                          <span>Warmth</span>
                          <span className="font-mono text-[#00E5FF]">
                            {fx.warmth > 0 ? `+${fx.warmth}` : fx.warmth} dB
                          </span>
                        </div>
                        <input
                          type="range"
                          min="-6"
                          max="12"
                          step="1"
                          value={fx.warmth}
                          onChange={(e) => updateFx('warmth', Number(e.target.value))}
                          className="w-full accent-[#00E5FF] cursor-pointer"
                        />
                      </label>
                      <label className="block space-y-1">
                        <div className="flex justify-between text-[11px] text-zinc-400">
                          <span>Clarity</span>
                          <span className="font-mono text-[#00E5FF]">
                            {fx.clarity > 0 ? `+${fx.clarity}` : fx.clarity} dB
                          </span>
                        </div>
                        <input
                          type="range"
                          min="-6"
                          max="12"
                          step="1"
                          value={fx.clarity}
                          onChange={(e) => updateFx('clarity', Number(e.target.value))}
                          className="w-full accent-[#00E5FF] cursor-pointer"
                        />
                      </label>
                      <label className="block space-y-1">
                        <div className="flex justify-between text-[11px] text-zinc-400">
                          <span>Reverb</span>
                          <span className="font-mono text-[#00E5FF]">{Math.round(fx.reverb * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="0.7"
                          step="0.02"
                          value={fx.reverb}
                          onChange={(e) => updateFx('reverb', Number(e.target.value))}
                          className="w-full accent-[#00E5FF] cursor-pointer"
                        />
                      </label>
                      <button
                        onClick={() => updateFx('compressor', !fx.compressor)}
                        className={`w-full py-1.5 px-3 rounded-lg text-[11px] font-mono border transition cursor-pointer flex items-center justify-between ${
                          fx.compressor
                            ? 'bg-[#00E5FF]/15 border-[#00E5FF]/50 text-[#00E5FF]'
                            : 'bio-control text-zinc-400'
                        }`}
                      >
                        <span>Broadcast Compressor</span>
                        <span>{fx.compressor ? 'ON' : 'OFF'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Runtime Switcher */}
                <div className="pt-2 border-t border-white/10 space-y-2">
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bio-well">
                    <button
                      onClick={() => setEngineMode('server')}
                      className={`py-1 rounded-full text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        engineMode === 'server'
                          ? 'bg-[#00E5FF] text-[#030508]'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      <Server className="w-3 h-3" />
                      Server API
                    </button>
                    <button
                      onClick={() => setEngineMode('browser')}
                      className={`py-1 rounded-full text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        engineMode === 'browser'
                          ? 'bg-[#A855F7] text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      <Cpu className="w-3 h-3" />
                      In-Browser
                    </button>
                  </div>

                  {engineMode === 'server' && (
                    <input
                      type="text"
                      value={serverUrl}
                      onChange={(e) => setServerUrl(e.target.value)}
                      placeholder="Custom server URL (default: same origin)"
                      className="w-full px-3 py-1.5 rounded-lg bio-well text-[11px] font-mono text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-[#00E5FF]/50"
                    />
                  )}

                  {engineMode === 'browser' && (
                    <button
                      onClick={handleDownloadAllVoices}
                      disabled={Boolean(packProgress)}
                      className={`w-full py-2 px-3 rounded-xl text-[11px] font-mono border transition cursor-pointer flex items-center justify-between ${
                        packReady
                          ? 'bg-[#D9FF00]/10 border-[#D9FF00]/40 text-[#D9FF00]'
                          : 'bio-control text-zinc-200'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <Download className="w-3.5 h-3.5" />
                        {packProgress
                          ? `Caching Voices ${packProgress.done}/${packProgress.total}...`
                          : packReady
                          ? '54-Voice Offline Pack Ready'
                          : 'Download All 54 Voices'}
                      </span>
                      <span className="text-[10px] opacity-80">
                        {packReady ? 'CACHED' : '~27 MB'}
                      </span>
                    </button>
                  )}
                </div>
              </article>
            </section>

            {/* Lower Constellation: Bioluminescent Waveform + Quick Export Pod */}
            <WaveformPlayer track={currentTrack} isGenerating={isGenerating} />
          </>
        )}

        {/* VOICES TAB */}
        {activeTab === 'voices' && (
          <section className="space-y-5 animate-enter">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-xl font-bold text-white">
                  ULRION Voice Bio-Nodes · {VOICES.length} Voices
                </h1>
                <p className="text-xs text-zinc-400">
                  Hindi (eSpeak NG), English (US &amp; UK), Japanese, Mandarin, Spanish, Portuguese, Italian &amp; French
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {['All', 'Hindi', 'English', 'Other'].map((f) => (
                  <button
                    key={f}
                    onClick={() => setLibraryFilter(f)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                      libraryFilter === f
                        ? 'bg-[#D9FF00] text-[#030508] font-bold bio-glow-lime'
                        : 'bio-control text-zinc-300'
                    }`}
                  >
                    {f === 'Hindi' ? '🇮🇳 Hindi' : f}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredLibraryVoices.map((voice) => {
                const active = voice.id === selectedVoiceId;
                return (
                  <div
                    key={voice.id}
                    className={`p-4 rounded-2xl flex flex-col justify-between gap-3.5 ${
                      active ? 'bio-panel-primary' : 'bio-panel-secondary'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-10 h-10 rounded-full bg-gradient-to-br ${voice.color} flex items-center justify-center text-base shrink-0`}
                      >
                        {voice.flag}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-white truncate">{voice.name}</h3>
                          <span className="text-[10px] font-mono text-[#00E5FF]">{voice.id}</span>
                        </div>
                        <p className="text-xs text-zinc-400 mt-0.5">
                          {voice.language} · {voice.gender}
                        </p>
                        <p className="text-[11px] text-zinc-500 mt-1">{voice.traits}</p>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        setSelectedVoiceId(voice.id);
                        setActiveTab('studio');
                      }}
                      className={`w-full py-2 rounded-full text-xs font-bold transition cursor-pointer ${
                        active
                          ? 'bg-[#D9FF00] text-[#030508] bio-glow-lime'
                          : 'bio-control text-zinc-200'
                      }`}
                    >
                      {active ? 'Selected Bio-Node' : 'Activate Voice'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* HISTORY TAB */}
        {activeTab === 'history' && (
          <section className="max-w-4xl w-full mx-auto space-y-4 animate-enter">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="font-display text-xl font-bold text-white">Voice History</h1>
                <p className="text-xs text-zinc-400">Session audio clips ready for playback or WAV export</p>
              </div>
              {history.length > 0 && (
                <button
                  onClick={() => setHistory([])}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bio-control text-xs text-zinc-300 hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <div className="p-12 rounded-2xl bio-panel-primary text-center text-xs text-zinc-400">
                No audio generated yet.
              </div>
            ) : (
              <div className="space-y-3">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-2xl bio-panel-primary flex items-center gap-4"
                  >
                    <button
                      onClick={() => {
                        setCurrentTrack({ ...item });
                        setActiveTab('studio');
                      }}
                      className="w-10 h-10 rounded-full bg-[#D9FF00] text-[#030508] bio-glow-lime flex items-center justify-center shrink-0 cursor-pointer"
                      title="Play"
                    >
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-400">
                        <span className="font-semibold text-[#00E5FF]">
                          {item.voice?.flag} {item.voice?.name}
                        </span>
                        <span>·</span>
                        <span>{item.fxLabel || 'Natural'}</span>
                        <span>·</span>
                        <span>{formatTime(item.duration)}</span>
                        <span>·</span>
                        <span>{item.createdAt}</span>
                      </div>
                      <p className="text-xs text-zinc-200 truncate mt-1">{item.text}</p>
                    </div>
                    <a
                      href={item.url}
                      download={`ulrion-voice-${item.voice?.id}-${item.id}.wav`}
                      className="p-2.5 rounded-full bio-control text-[#00E5FF] shrink-0"
                      title="Download WAV"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <VoicePickerModal
        isOpen={isVoiceModalOpen}
        onClose={() => setIsVoiceModalOpen(false)}
        voices={VOICES}
        selectedVoiceId={selectedVoiceId}
        onSelect={setSelectedVoiceId}
      />
    </div>
  );
}
