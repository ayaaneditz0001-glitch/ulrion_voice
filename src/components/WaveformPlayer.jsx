import { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, RotateCcw } from 'lucide-react';
import { formatTime } from '../utils/wav';

const IDLE_BARS = [
  0.28, 0.42, 0.56, 0.78, 0.48, 0.88, 0.94, 0.62, 0.38, 0.74, 0.92, 0.66, 0.50, 0.82, 0.60, 0.36,
  0.48, 0.76, 0.90, 0.58, 0.42, 0.70, 0.86, 0.52, 0.32, 0.64, 0.80, 0.46, 0.34, 0.56, 0.72, 0.40,
  0.28, 0.52, 0.68, 0.44, 0.60, 0.84, 0.54, 0.34, 0.46, 0.70, 0.50, 0.30,
];

export default function WaveformPlayer({ track, selectedVoice, isGenerating }) {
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
  const displayVoice = track?.voice || selectedVoice;

  return (
    <section
      className={`studio-card rounded-2xl p-4 sm:p-5 space-y-4 ${
        isGenerating || isPlaying ? 'studio-card-active' : ''
      }`}
    >
      <audio ref={audioRef} preload="auto" />

      {/* Top Metadata Row */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`w-2 h-2 rounded-full ${
              isGenerating
                ? 'bg-[#8B5CF6] animate-pulse'
                : isPlaying
                ? 'bg-[#22C55E]'
                : 'bg-[#3B82F6]'
            }`}
          />
          <span className="text-xs font-semibold studio-text-primary">
            {isGenerating ? 'Generating' : isPlaying ? 'Playing' : 'Ready'} · {displayVoice?.name}
          </span>
          <span className="hidden sm:inline-block px-2 py-0.5 rounded-md studio-surface font-mono text-[10px] studio-text-secondary">
            24kHz · PCM
          </span>
        </div>

        <span className="font-mono text-xs studio-text-secondary tabular-nums">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>
      </div>

      {/* Blue-Purple Bar Waveform */}
      <div
        onClick={handleSeek}
        className="studio-surface rounded-xl h-20 px-4 py-3 flex items-center gap-1 cursor-pointer group overflow-hidden"
        title={track ? 'Click to seek' : 'Generate speech to play'}
      >
        {peaks.map((peak, idx) => {
          const barProgress = idx / peaks.length;
          const isPlayed = track ? barProgress <= progress : idx < peaks.length * 0.45;
          const isPurple = idx % 3 === 1;
          return (
            <div
              key={idx}
              className={`flex-1 rounded-full transition-all duration-150 ${
                isPlaying ? 'wave-bar-playing' : ''
              } ${
                isPlayed
                  ? isPurple
                    ? 'bg-[#8B5CF6]'
                    : 'bg-[#3B82F6]'
                  : 'bg-[var(--bar-idle)] opacity-80 group-hover:opacity-100'
              }`}
              style={{
                height: `${Math.max(18, Math.round(peak * 100))}%`,
                animationDelay: `${(idx % 7) * 65}ms`,
              }}
            />
          );
        })}
      </div>

      {/* Bottom Transport & Export */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={togglePlay}
            disabled={!track?.url}
            className="w-9 h-9 rounded-full btn-electric flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          {track?.url && (
            <button
              onClick={restart}
              className="w-8 h-8 rounded-full bg-[#0E1017] border border-[#1E2233] text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer transition"
              title="Restart"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}

          <span className="text-xs studio-text-secondary truncate">
            {track
              ? `${track.fxLabel || 'Natural'} · ${track.speed}x`
              : 'Click play to audition live waveform'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {track?.url ? (
            <a
              href={track.url}
              download={`ulrion-voice-${track.voice?.id || 'speech'}-${Date.now()}.wav`}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg studio-surface studio-surface-hover text-xs font-medium studio-text-primary transition"
            >
              <Download className="w-3.5 h-3.5 text-[#3B82F6]" />
              <span>WAV</span>
            </a>
          ) : (
            <button
              disabled
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg studio-surface text-xs font-medium studio-text-muted opacity-50 cursor-not-allowed"
            >
              <Download className="w-3.5 h-3.5" />
              <span>WAV</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
