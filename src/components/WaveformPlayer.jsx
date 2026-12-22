import { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, RotateCcw } from 'lucide-react';
import { formatTime } from '../utils/wav';

const IDLE_BARS = [
  0.22, 0.35, 0.55, 0.72, 0.48, 0.85, 0.92, 0.64, 0.40, 0.78, 0.95, 0.68, 0.50, 0.82, 0.60, 0.35,
  0.48, 0.76, 0.90, 0.58, 0.42, 0.70, 0.88, 0.52, 0.30, 0.65, 0.80, 0.45, 0.32, 0.58, 0.74, 0.40,
  0.28, 0.52, 0.68, 0.44, 0.62, 0.84, 0.54, 0.34, 0.46, 0.72, 0.50, 0.28,
];

export default function WaveformPlayer({ track, isGenerating }) {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !track?.url) return;

    audio.src = track.url;
    audio.load();
    setCurrentTime(0);
    setDuration(track.duration || 0);

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }, [track]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };
    const onPause = () => setIsPlaying(false);
    const onPlay = () => setIsPlaying(true);

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('play', onPlay);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('play', onPlay);
    };
  }, []);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !track?.url) return;
    if (isPlaying) audio.pause();
    else audio.play();
  };

  const restart = () => {
    const audio = audioRef.current;
    if (!audio || !track?.url) return;
    audio.currentTime = 0;
    audio.play();
  };

  const handleSeek = (e) => {
    const audio = audioRef.current;
    if (!audio || !duration || !track?.url) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * duration;
    setCurrentTime(audio.currentTime);
  };

  const progress = duration > 0 ? currentTime / duration : 0;
  const peaks = track?.peaks?.length ? track.peaks : IDLE_BARS;
  const sizeLabel = track?.byteSize
    ? `${(track.byteSize / (1024 * 1024)).toFixed(2)} MB`
    : '24 kHz PCM';

  return (
    <section
      aria-label="Waveform playback and export"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch animate-enter"
    >
      <audio ref={audioRef} preload="auto" />

      {/* Left 8 cols: Bioluminescent Waveform */}
      <article className="lg:col-span-8 bio-panel-primary rounded-2xl p-5 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-semibold text-white font-display">
              Bioluminescent Waveform
            </h2>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono border ${
                isGenerating
                  ? 'border-[#00E5FF]/50 text-[#00E5FF] bg-[#00E5FF]/10 animate-pulse'
                  : isPlaying
                  ? 'border-[#D9FF00]/60 text-[#D9FF00] bg-[#D9FF00]/10'
                  : 'border-[#D9FF00]/35 text-[#D9FF00]/80 bg-[#D9FF00]/5'
              }`}
            >
              {isGenerating ? 'GENERATING' : isPlaying ? 'ACTIVE' : track ? 'READY' : 'IDLE'}
            </span>
          </div>
          <span className="font-mono text-xs text-zinc-300 tabular-nums">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
        </div>

        {/* Waveform Well */}
        <div
          onClick={handleSeek}
          className="bio-well rounded-xl h-28 px-4 py-3 flex items-center gap-[3px] relative cursor-pointer group overflow-hidden"
          title={track ? 'Click to seek' : 'Generate speech to play'}
        >
          {peaks.map((peak, idx) => {
            const barProgress = idx / peaks.length;
            const isPlayed = track ? barProgress <= progress : idx < peaks.length * 0.38;
            return (
              <div
                key={idx}
                className={`flex-1 rounded-full transition-all duration-150 ${
                  isPlaying ? 'wave-bar-playing' : ''
                } ${
                  isPlayed
                    ? 'bg-gradient-to-t from-[#00E5FF] via-[#60A5FA] to-[#A855F7] shadow-[0_0_10px_rgba(0,229,255,0.4)]'
                    : 'bg-white/15 group-hover:bg-white/25'
                }`}
                style={{
                  height: `${Math.round(peak * 92)}%`,
                  animationDelay: `${(idx % 8) * 70}ms`,
                }}
              />
            );
          })}

          {/* Glowing Lime Playhead */}
          {track && (
            <div
              className="absolute top-2 bottom-2 w-[2px] bg-[#D9FF00] shadow-[0_0_14px_#D9FF00] pointer-events-none transition-all duration-75"
              style={{ left: `${Math.max(2, Math.min(98, progress * 100))}%` }}
            />
          )}
        </div>

        {/* Transport Controls */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              onClick={togglePlay}
              disabled={!track?.url}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#D9FF00] text-[#030508] bio-glow-lime font-bold text-xs disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition hover:brightness-105"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
            <button
              onClick={restart}
              disabled={!track?.url}
              className="w-8 h-8 rounded-full bio-control flex items-center justify-center text-zinc-300 hover:text-white disabled:opacity-40 cursor-pointer"
              title="Restart"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <span className="font-mono text-[11px] text-zinc-400 truncate">
            {track
              ? `${track.voice?.flag || ''} ${track.voice?.name || ''} · ${track.fxLabel || 'Natural'} · ${track.speed}x`
              : 'Peak -1.2 dBFS · Iridescent'}
          </span>
        </div>
      </article>

      {/* Right 4 cols: Quick Export Pod */}
      <article className="lg:col-span-4 bio-panel-tertiary rounded-2xl p-5 flex flex-col justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-white font-display">Quick Export Pod</h2>
          <p className="text-xs text-zinc-400 mt-0.5 font-mono">
            {sizeLabel} · 24 kHz Mastered
          </p>
        </div>

        <div className="space-y-2">
          <span className="text-[11px] font-semibold text-zinc-300 block">Audio Format</span>
          <div className="bio-well rounded-lg px-3 py-2 text-xs text-zinc-200 font-mono flex items-center justify-between">
            <span>WAV — 24 kHz PCM</span>
            <span className="text-[#D9FF00] text-[10px]">LOSSLESS</span>
          </div>
        </div>

        {track?.url ? (
          <a
            href={track.url}
            download={`ulrion-voice-${track.voice?.id || 'speech'}-${Date.now()}.wav`}
            className="w-full py-2.5 rounded-full bg-[#00E5FF] text-[#030508] bio-glow-cyan font-bold text-xs flex items-center justify-center gap-2 transition hover:brightness-110"
          >
            <Download className="w-4 h-4" />
            <span>Export WAV</span>
          </a>
        ) : (
          <button
            disabled
            className="w-full py-2.5 rounded-full bg-[#00E5FF]/30 text-[#030508]/60 font-bold text-xs flex items-center justify-center gap-2 cursor-not-allowed"
          >
            <Download className="w-4 h-4" />
            <span>Export WAV</span>
          </button>
        )}
      </article>
    </section>
  );
}
