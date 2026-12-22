import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  Clock,
  Cpu,
  Download,
  Languages,
  Loader2,
  LogOut,
  Moon,
  Play,
  Search,
  Server,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Wand2,
} from 'lucide-react';
import { EFFECT_PRESETS, SAMPLE_PROMPTS, VOICES } from './data/voices';
import { DEFAULT_FX, isFxActive, renderMasteredWavBlob } from './utils/audioFx';
import { encodeWav, extractPeaksFromWavBuffer, formatTime } from './utils/wav';
import WaveformPlayer from './components/WaveformPlayer';
import VoicePickerModal from './components/VoicePickerModal';
import AuthGate from './components/AuthGate';
import { auth, onAuthStateChanged, signOut } from './firebase';

export default function App() {
  const [activeTab, setActiveTab] = useState('studio');
  const [theme, setTheme] = useState(() => localStorage.getItem('ulrion_theme') || 'dark');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
      root.classList.remove('light');
    }
    localStorage.setItem('ulrion_theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  const [selectedVoiceId, setSelectedVoiceId] = useState('hf_alpha');
  const [text, setText] = useState(SAMPLE_PROMPTS[0].text);
  const [speed, setSpeed] = useState(1.0);
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);

  // Firebase Google Sign-In state
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);

  // Studio Effects
  const [fx, setFx] = useState(DEFAULT_FX);
  const [activePreset, setActivePreset] = useState('natural');
  const [showEffects, setShowEffects] = useState(false);

  // Engine mode: 'server' | 'browser' (auto-select 'browser' on static GitHub Pages)
  const [engineMode, setEngineMode] = useState(() =>
    typeof window !== 'undefined' && window.location.hostname.endsWith('github.io')
      ? 'browser'
      : 'server'
  );
  const [serverUrl, setServerUrl] = useState('');
  const [serverState, setServerState] = useState('checking');
  const [serverMessage, setServerMessage] = useState('Connecting...');

  // Worker & Model state (In-Browser)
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

  // Audio player, history & library
  const [currentTrack, setCurrentTrack] = useState(null);
  const [history, setHistory] = useState([]);
  const [libraryFilter, setLibraryFilter] = useState('All');
  const [libraryQuery, setLibraryQuery] = useState('');
  const [installPrompt, setInstallPrompt] = useState(null);
  const [packProgress, setPackProgress] = useState(null);
  const [packReady, setPackReady] = useState(
    () => localStorage.getItem('ulrion_54_pack_ready') === '1'
  );

  const selectedVoice = useMemo(
    () => VOICES.find((v) => v.id === selectedVoiceId) || VOICES[0],
    [selectedVoiceId]
  );

  const apiBase = useMemo(() => serverUrl.trim().replace(/\/+$/, ''), [serverUrl]);

  const wordCount = useMemo(() => {
    const t = text.trim();
    return t ? t.split(/\s+/).length : 0;
  }, [text]);

  const estSeconds = useMemo(() => {
    return Math.max(0, Math.round(wordCount / 2.4 / (speed || 1)));
  }, [wordCount, speed]);

  // PWA Install listener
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

  // Poll server health when in server mode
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
          setServerMessage(`24kHz · ${data.dtype || 'q8'}`);
        } else if (data.status === 'loading') {
          setServerState('loading');
          setServerMessage('Loading engine...');
        } else {
          setServerState('error');
          setServerMessage(data.error || 'Server error');
        }
      } catch {
        if (cancelled) return;
        setServerState('offline');
        setServerMessage('Offline');
      }
    };

    checkHealth();
    const timer = setInterval(checkHealth, 4000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [engineMode, apiBase]);

  const pendingMetaRef = useRef(null);
  const userUid = user?.uid || null;

  // Initialize Web Worker & pre-warm in background once authenticated
  useEffect(() => {
    if (!userUid || engineMode !== 'browser') return;
    const worker = new Worker(new URL('./workers/tts.worker.js', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;

    // Pre-warm smallest q8 model (~92MB) immediately
    worker.postMessage({ type: 'init', payload: { dtype: 'q8' } });

    worker.onmessage = async (event) => {
      const msg = event.data;
      if (msg.type === 'status') {
        setModelState('loading');
        setModelMessage(msg.message);
      } else if (msg.type === 'model_progress') {
        setModelState('loading');
        setModelProgress(msg.progress);
        setModelMessage(`Loading ${msg.progress}%`);
      } else if (msg.type === 'model_ready') {
        setModelState('ready');
        setModelProgress(100);
        setModelMessage(`Ready · ${msg.device.toUpperCase()}`);
      } else if (msg.type === 'phonemes') {
        setIpaPreview(msg.ipa);
      } else if (msg.type === 'generate_progress') {
        setGenProgress({ current: msg.current, total: msg.total });
      } else if (msg.type === 'generate_chunk') {
        const meta = pendingMetaRef.current || {};
        const samples = msg.audio;
        const rawWavBlob = encodeWav(samples, msg.sampleRate || 24000);
        const rawBuffer = await rawWavBlob.arrayBuffer();
        const masteredBlob = await renderMasteredWavBlob(rawBuffer, meta.fx || DEFAULT_FX);
        const masteredBuffer = await masteredBlob.arrayBuffer();
        const url = URL.createObjectURL(masteredBlob);
        const duration = samples.length / (msg.sampleRate || 24000);
        const peaks = extractPeaksFromWavBuffer(masteredBuffer, 44);

        setCurrentTrack({
          id: `${msg.id}-preview`,
          url,
          duration,
          byteSize: masteredBuffer.byteLength,
          peaks,
          text: meta.text || '',
          voice: meta.voice,
          speed: meta.speed || 1.0,
          fxLabel: `${meta.fxLabel || 'Natural'} · Streaming`,
          phonemes: msg.phonemes || '',
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        });
      } else if (msg.type === 'generate_done') {
        const meta = pendingMetaRef.current || {};
        const samples = msg.audio;
        const rawWavBlob = encodeWav(samples, msg.sampleRate || 24000);
        const rawBuffer = await rawWavBlob.arrayBuffer();
        const masteredBlob = await renderMasteredWavBlob(rawBuffer, meta.fx || DEFAULT_FX);
        const masteredBuffer = await masteredBlob.arrayBuffer();

        const url = URL.createObjectURL(masteredBlob);
        const duration = samples.length / (msg.sampleRate || 24000);
        const peaks = extractPeaksFromWavBuffer(masteredBuffer, 44);

        const newTrack = {
          id: msg.id,
          url,
          duration,
          byteSize: masteredBuffer.byteLength,
          peaks,
          text: meta.text || '',
          voice: meta.voice,
          speed: meta.speed || 1.0,
          fxLabel: meta.fxLabel || 'Natural',
          phonemes: msg.phonemes || '',
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };

        setCurrentTrack(newTrack);
        setHistory((prev) => [newTrack, ...prev]);
        setIpaPreview(msg.phonemes || '');
        setIsGenerating(false);
        setGenProgress(null);
      } else if (msg.type === 'error') {
        setIsGenerating(false);
        setGenProgress(null);
        setError(msg.message || 'Generation failed');
        setModelState((prev) => (prev === 'loading' ? 'error' : prev));
      }
    };

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, [userUid, engineMode]);

  const currentFxLabel = useMemo(() => {
    const preset = EFFECT_PRESETS.find((p) => p.id === activePreset);
    if (preset) return preset.label;
    return isFxActive(fx) ? 'Custom FX' : 'Natural';
  }, [activePreset, fx]);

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

      workerRef.current?.postMessage({ type: 'init', payload: { dtype: 'q8' } });
      localStorage.setItem('ulrion_54_pack_ready', '1');
      setPackReady(true);
    } catch (err) {
      setError(err?.message || 'Failed to cache voice pack');
    } finally {
      setPackProgress(null);
    }
  };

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
        const peaks = extractPeaksFromWavBuffer(masteredBuffer, 44);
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
        setError(err?.message || 'Failed to generate audio');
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
    const q = libraryQuery.trim().toLowerCase();
    return VOICES.filter((v) => {
      if (
        q &&
        !v.name.toLowerCase().includes(q) &&
        !v.language.toLowerCase().includes(q) &&
        !v.traits.toLowerCase().includes(q) &&
        !v.id.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (libraryFilter === 'All') return true;
      if (libraryFilter === 'Hindi') return v.language === 'Hindi';
      if (libraryFilter === 'English') return v.language.startsWith('English');
      return v.language !== 'Hindi' && !v.language.startsWith('English');
    });
  }, [libraryFilter, libraryQuery]);

  if (authChecking) {
    return (
      <div className="min-h-screen studio-page flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#2563EB]" />
      </div>
    );
  }

  if (!user) {
    return <AuthGate theme={theme} onToggleTheme={toggleTheme} />;
  }

  const activeStatus = engineMode === 'server' ? serverState : modelState;
  const initials = (user.name || 'UV')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen flex flex-col studio-page overflow-x-hidden">
      {/* Subtle Ambient Studio Spotlight */}
      <div className="pointer-events-none fixed inset-0 studio-ambient" aria-hidden="true" />
      {/* Top Navigation Bar */}
      <header className="border-b studio-border studio-page/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg studio-surface flex items-center justify-center shrink-0">
              <svg width="15" height="15" viewBox="0 0 20 20" fill="none">
                <rect x="2" y="8" width="2.2" height="4" rx="1" fill="#3B82F6" />
                <rect x="6.5" y="4" width="2.2" height="12" rx="1" fill="#8B5CF6" />
                <rect x="11" y="2" width="2.2" height="16" rx="1" fill="#3B82F6" />
                <rect x="15.5" y="6" width="2.2" height="8" rx="1" fill="#8B5CF6" />
              </svg>
            </div>
            <span className="font-display font-bold text-sm tracking-wide studio-text-primary">
              ULRION VOICE
            </span>
          </div>

          {/* Center Tabs */}
          <nav className="flex items-center gap-1">
            <button
              onClick={() => setActiveTab('studio')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                activeTab === 'studio'
                  ? 'btn-electric'
                  : 'studio-text-secondary hover:opacity-80'
              }`}
            >
              Studio
            </button>
            <button
              onClick={() => setActiveTab('voices')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                activeTab === 'voices'
                  ? 'btn-electric'
                  : 'studio-text-secondary hover:opacity-80'
              }`}
            >
              54 Voices
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'history'
                  ? 'btn-electric'
                  : 'studio-text-secondary hover:opacity-80'
              }`}
            >
              <span>History</span>
              {history.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-white/15 font-mono text-[10px]">
                  {history.length}
                </span>
              )}
            </button>
          </nav>

          {/* Right: Theme Toggle + Install + User */}
          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className="w-8 h-8 rounded-full studio-surface studio-surface-hover flex items-center justify-center studio-text-secondary hover:studio-text-primary transition cursor-pointer"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle Light/Dark Mode"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {installPrompt && (
              <button
                onClick={handleInstallApp}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full studio-surface studio-surface-hover text-xs font-medium text-[#3B82F6] cursor-pointer transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Install</span>
              </button>
            )}

            <div className="flex items-center gap-2">
              {user.picture ? (
                <img
                  src={user.picture}
                  alt={user.name}
                  className="w-8 h-8 rounded-full border studio-border object-cover"
                  title={user.name}
                />
              ) : (
                <div
                  className="w-8 h-8 rounded-full studio-surface flex items-center justify-center font-mono text-xs font-bold studio-text-primary"
                  title={user.name}
                >
                  {initials}
                </div>
              )}
              <button
                onClick={handleLogout}
                className="w-8 h-8 rounded-lg studio-surface studio-surface-hover flex items-center justify-center studio-text-secondary hover:studio-text-primary transition cursor-pointer"
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-7 space-y-5">
        {/* STUDIO TAB */}
        {activeTab === 'studio' && (
          <div className="space-y-5 animate-enter">
            {/* Title & Quick Sample Pills */}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight studio-text-primary">
                  Text to Speech
                </h1>
                <p className="text-xs sm:text-sm studio-text-secondary mt-1">
                  Free voice studio across 54 natural voices · Hindi eSpeak NG
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {SAMPLE_PROMPTS.slice(0, 3).map((sample) => (
                  <button
                    key={sample.label}
                    onClick={() => applySample(sample)}
                    className="px-3 py-1.5 rounded-full studio-surface studio-surface-hover text-xs font-medium studio-text-primary hover:studio-text-primary transition cursor-pointer"
                  >
                    {sample.label}
                  </button>
                ))}
                <button
                  onClick={() => setText('')}
                  className="px-3 py-1.5 rounded-full studio-surface studio-surface-hover text-xs font-medium studio-text-secondary hover:studio-text-primary transition cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            {/* Waveform Player Card */}
            <WaveformPlayer
              track={currentTrack}
              selectedVoice={selectedVoice}
              isGenerating={isGenerating}
            />

            {/* Controls & Script Card */}
            <section className="studio-card rounded-2xl p-4 sm:p-5 space-y-4">
              {/* Control Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b studio-border">
                {/* Voice Selector Pill */}
                <button
                  onClick={() => setIsVoiceModalOpen(true)}
                  className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full studio-surface studio-surface-hover text-xs font-medium studio-text-primary transition cursor-pointer"
                >
                  <span className="w-2 h-2 rounded-full bg-[#3B82F6]" />
                  <span>{selectedVoice.name}</span>
                  <span className="studio-text-secondary">· {selectedVoice.language}</span>
                  <ChevronRight className="w-3.5 h-3.5 studio-text-muted" />
                </button>

                {/* Speed, Pitch & Effects */}
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2 text-xs">
                    <span className="studio-text-secondary">Speed</span>
                    <input
                      type="range"
                      min="0.5"
                      max="2.0"
                      step="0.05"
                      value={speed}
                      onChange={(e) => setSpeed(parseFloat(e.target.value))}
                      className="w-20 accent-[#3B82F6] cursor-pointer"
                    />
                    <span className="font-mono studio-text-primary w-8 text-right">{speed.toFixed(1)}x</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs">
                    <span className="studio-text-secondary">Pitch</span>
                    <input
                      type="range"
                      min="-6"
                      max="6"
                      step="0.5"
                      value={fx.pitch || 0}
                      onChange={(e) => updateFx('pitch', parseFloat(e.target.value))}
                      className="w-20 accent-[#8B5CF6] cursor-pointer"
                    />
                    <span className="font-mono studio-text-primary w-7 text-right">
                      {(fx.pitch || 0) > 0 ? `+${fx.pitch}` : fx.pitch || 0}
                    </span>
                  </label>

                  <button
                    onClick={() => setShowEffects((s) => !s)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition cursor-pointer ${
                      showEffects || isFxActive(fx)
                        ? 'bg-[#8B5CF6]/15 border-[#8B5CF6]/60 text-[#C4B5FD]'
                        : 'bg-[#0E1017] studio-border studio-text-secondary hover:text-white'
                    }`}
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>Effects ({currentFxLabel})</span>
                  </button>

                  <button
                    onClick={handlePreviewPhonemes}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition cursor-pointer ${
                      showPhonemes
                        ? 'bg-[#2563EB]/15 border-[#2563EB]/60 text-[#93C5FD]'
                        : 'bg-[#0E1017] studio-border studio-text-secondary hover:text-white'
                    }`}
                  >
                    <Languages className="w-3.5 h-3.5" />
                    <span>IPA</span>
                  </button>
                </div>
              </div>

              {/* Collapsible Effects Bar */}
              {showEffects && (
                <div className="studio-surface rounded-xl p-4 space-y-3 animate-enter">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold studio-text-primary flex items-center gap-1.5">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[#8B5CF6]" />
                      Studio Mastering
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {EFFECT_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          onClick={() => applyPreset(preset)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                            activePreset === preset.id
                              ? 'bg-[#8B5CF6] text-white'
                              : 'studio-card studio-text-secondary hover:text-white'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <label className="space-y-1">
                      <div className="flex justify-between text-[11px] studio-text-secondary">
                        <span>Warmth</span>
                        <span className="font-mono studio-text-primary">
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
                        className="w-full accent-[#8B5CF6] cursor-pointer"
                      />
                    </label>
                    <label className="space-y-1">
                      <div className="flex justify-between text-[11px] studio-text-secondary">
                        <span>Clarity</span>
                        <span className="font-mono studio-text-primary">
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
                        className="w-full accent-[#8B5CF6] cursor-pointer"
                      />
                    </label>
                    <label className="space-y-1">
                      <div className="flex justify-between text-[11px] studio-text-secondary">
                        <span>Reverb</span>
                        <span className="font-mono studio-text-primary">{Math.round(fx.reverb * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="0.7"
                        step="0.02"
                        value={fx.reverb}
                        onChange={(e) => updateFx('reverb', Number(e.target.value))}
                        className="w-full accent-[#8B5CF6] cursor-pointer"
                      />
                    </label>
                    <div className="flex items-end">
                      <button
                        onClick={() => updateFx('compressor', !fx.compressor)}
                        className={`w-full py-1.5 px-3 rounded-lg text-[11px] font-mono border transition cursor-pointer ${
                          fx.compressor
                            ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-white'
                            : 'bg-[#0A0B10] studio-border studio-text-secondary'
                        }`}
                      >
                        Compressor: {fx.compressor ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {error && (
                <div className="px-4 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center justify-between">
                  <span>{error}</span>
                  <button onClick={() => setError(null)} className="text-rose-200 hover:text-white cursor-pointer">
                    Dismiss
                  </button>
                </div>
              )}

              {/* Script Textarea */}
              <textarea
                rows={6}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Type or paste Hindi (देवनागरी), English, or multilingual text..."
                className="w-full studio-surface rounded-xl p-4 sm:p-5 text-sm sm:text-base leading-relaxed studio-text-primary placeholder:text-[#475569] resize-y focus:outline-none focus:border-[#2563EB]"
              />

              {showPhonemes && (
                <div className="studio-surface rounded-xl px-4 py-3">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#3B82F6] mb-1">
                    eSpeak NG IPA ({selectedVoice.espeakVoice})
                  </div>
                  <p className="text-xs font-mono studio-text-primary break-words leading-relaxed">
                    {ipaPreview || 'Generating IPA phonemes...'}
                  </p>
                </div>
              )}

              {/* Bottom Meta + Runtime + Generate CTA */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-3 text-xs font-mono studio-text-muted">
                  <span>{text.length.toLocaleString()} chars</span>
                  <span>·</span>
                  <span>{wordCount} words</span>
                  <span>·</span>
                  <span className="text-[#3B82F6]">~00:{estSeconds.toString().padStart(2, '0')}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1.5 studio-text-secondary">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        activeStatus === 'ready'
                          ? 'bg-[#22C55E]'
                          : activeStatus === 'loading' || activeStatus === 'checking'
                          ? 'bg-[#3B82F6] animate-pulse'
                          : 'bg-rose-500'
                      }`}
                    />
                    {engineMode === 'server' ? serverMessage : modelMessage}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 ml-auto">
                  {engineMode === 'browser' && (
                    <button
                      onClick={handleDownloadAllVoices}
                      disabled={Boolean(packProgress)}
                      className={`px-3 py-2 rounded-xl text-[11px] font-mono border transition cursor-pointer inline-flex items-center gap-1.5 ${
                        packReady
                          ? 'bg-[#22C55E]/10 border-[#22C55E]/40 text-[#4ADE80]'
                          : 'bg-[#0E1017] studio-border studio-text-secondary hover:text-white'
                      }`}
                      title="Download all 54 voices for offline use"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        {packProgress
                          ? `${packProgress.done}/${packProgress.total}`
                          : packReady
                          ? '54 Cached'
                          : 'Cache 54 Voices'}
                      </span>
                    </button>
                  )}

                  <button
                    onClick={() => setEngineMode((m) => (m === 'browser' ? 'server' : 'browser'))}
                    className="px-3 py-2 rounded-xl studio-surface text-[11px] font-mono studio-text-secondary hover:studio-text-primary transition cursor-pointer inline-flex items-center gap-1.5"
                    title="Switch between In-Browser and Server API"
                  >
                    {engineMode === 'server' ? (
                      <Server className="w-3.5 h-3.5 text-[#3B82F6]" />
                    ) : (
                      <Cpu className="w-3.5 h-3.5 text-[#8B5CF6]" />
                    )}
                    <span>{engineMode === 'server' ? 'Server' : 'Browser'}</span>
                  </button>

                  <button
                    onClick={handleGenerate}
                    disabled={!text.trim() || isGenerating}
                    className="px-5 py-2.5 rounded-full btn-electric font-semibold text-xs sm:text-sm flex items-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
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
              </div>

              {engineMode === 'server' && (
                <div className="pt-2 border-t studio-border">
                  <input
                    type="text"
                    value={serverUrl}
                    onChange={(e) => setServerUrl(e.target.value)}
                    placeholder="Custom Server API URL (optional, e.g. https://your-server.com)"
                    className="w-full px-3.5 py-2 rounded-xl studio-surface text-xs font-mono studio-text-primary placeholder:text-[#475569] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              )}
            </section>
          </div>
        )}

        {/* 54 VOICES TAB */}
        {activeTab === 'voices' && (
          <div className="space-y-5 animate-enter">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight studio-text-primary">
                  54-Voice Library
                </h1>
                <p className="text-xs sm:text-sm studio-text-secondary mt-1">
                  Select any voice and send it straight to your studio.
                </p>
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 studio-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={libraryQuery}
                  onChange={(e) => setLibraryQuery(e.target.value)}
                  placeholder="Search voice, language, or style..."
                  className="w-full studio-surface rounded-full pl-9 pr-4 py-2 text-xs studio-text-primary placeholder:studio-text-muted focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>

            {/* Telemetry Bar */}
            <div className="studio-card rounded-xl px-4 py-2.5 flex flex-wrap items-center gap-4 text-[11px] font-mono studio-text-secondary">
              <span className="inline-flex items-center gap-2 studio-text-primary">
                <span className="w-2 h-2 rounded-full bg-[#3B82F6]" />
                {VOICES.length} VOICES ONLINE
              </span>
              <span>SAMPLE RATE: <strong className="studio-text-primary">24kHz</strong></span>
              <span>HINDI: <strong className="studio-text-primary">eSpeak NG</strong></span>
              <span>ACCESS: <strong className="text-[#3B82F6]">FREE</strong></span>
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap gap-2">
              {['All', 'Hindi', 'English', 'Other'].map((f) => (
                <button
                  key={f}
                  onClick={() => setLibraryFilter(f)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                    libraryFilter === f
                      ? 'btn-electric'
                      : 'studio-surface studio-text-secondary hover:text-white'
                  }`}
                >
                  {f === 'All' ? `All ${VOICES.length} Voices` : f === 'Hindi' ? '🇮🇳 Hindi (4)' : f}
                </button>
              ))}
            </div>

            {/* 3-Col Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredLibraryVoices.map((voice) => {
                const active = voice.id === selectedVoiceId;
                return (
                  <div
                    key={voice.id}
                    className={`rounded-2xl p-4 flex flex-col justify-between gap-4 border transition ${
                      active
                        ? 'bg-[#0A0B10] border-[#2563EB] shadow-[0_0_24px_-8px_rgba(37,99,235,0.45)]'
                        : 'studio-card hover:border-[#334155]'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {active && <span className="w-2 h-2 rounded-full bg-[#3B82F6]" />}
                          <h3 className="font-display text-sm font-bold studio-text-primary">
                            {voice.flag} {voice.name}
                          </h3>
                        </div>
                        {active ? (
                          <span className="px-2 py-0.5 rounded-full bg-[#2563EB]/15 border border-[#2563EB]/40 font-mono text-[10px] text-[#93C5FD]">
                            ACTIVE · 24kHz
                          </span>
                        ) : (
                          <span className="font-mono text-[10px] studio-text-muted">24kHz</span>
                        )}
                      </div>
                      <p className="text-[11px] studio-text-secondary">
                        {voice.language} · {voice.gender}
                      </p>
                      <p className="text-xs studio-text-primary leading-relaxed">{voice.traits}</p>
                    </div>

                    <button
                      onClick={() => {
                        setSelectedVoiceId(voice.id);
                        setActiveTab('studio');
                      }}
                      className="w-full py-2 rounded-full btn-electric text-xs font-semibold cursor-pointer"
                    >
                      {active ? 'Selected in Studio' : 'Use Voice'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* HISTORY TAB */}
        {activeTab === 'history' && (
          <div className="space-y-4 animate-enter">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="font-display text-2xl font-bold studio-text-primary">Voice History</h1>
                <p className="text-xs studio-text-secondary mt-0.5">
                  Session audio clips ready for playback or WAV export
                </p>
              </div>
              {history.length > 0 && (
                <button
                  onClick={() => setHistory([])}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg studio-surface text-xs studio-text-secondary hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <div className="studio-card rounded-2xl p-12 text-center text-xs studio-text-muted">
                No audio generated yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="studio-card rounded-2xl p-4 flex items-center gap-4"
                  >
                    <button
                      onClick={() => {
                        setCurrentTrack({ ...item });
                        setActiveTab('studio');
                      }}
                      className="w-9 h-9 rounded-full btn-electric flex items-center justify-center shrink-0 cursor-pointer"
                      title="Play"
                    >
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-[11px] font-mono studio-text-secondary">
                        <span className="font-semibold studio-text-primary">
                          {item.voice?.flag} {item.voice?.name}
                        </span>
                        <span>·</span>
                        <span>{item.fxLabel || 'Natural'}</span>
                        <span>·</span>
                        <span>{formatTime(item.duration)}</span>
                        <span>·</span>
                        <span>{item.createdAt}</span>
                      </div>
                      <p className="text-xs studio-text-primary truncate mt-1">{item.text}</p>
                    </div>
                    <a
                      href={item.url}
                      download={`ulrion-voice-${item.voice?.id}-${item.id}.wav`}
                      className="p-2 rounded-lg studio-surface text-[#3B82F6] hover:text-white shrink-0"
                      title="Download WAV"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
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
