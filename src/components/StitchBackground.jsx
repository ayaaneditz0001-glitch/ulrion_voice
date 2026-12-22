const SPARKLES = [
  { top: '8%', left: '12%', size: 14, delay: '0s', dur: '3.8s', color: '#3B82F6' },
  { top: '14%', left: '78%', size: 18, delay: '0.7s', dur: '4.4s', color: '#8B5CF6' },
  { top: '22%', left: '34%', size: 10, delay: '1.4s', dur: '3.4s', color: '#60A5FA' },
  { top: '28%', left: '90%', size: 12, delay: '2.1s', dur: '4.2s', color: '#A78BFA' },
  { top: '38%', left: '7%', size: 16, delay: '1.1s', dur: '4.8s', color: '#38BDF8' },
  { top: '46%', left: '64%', size: 10, delay: '2.6s', dur: '3.6s', color: '#8B5CF6' },
  { top: '54%', left: '84%', size: 15, delay: '0.4s', dur: '4.5s', color: '#3B82F6' },
  { top: '62%', left: '18%', size: 12, delay: '1.9s', dur: '3.9s', color: '#A78BFA' },
  { top: '70%', left: '48%', size: 14, delay: '0.9s', dur: '4.6s', color: '#60A5FA' },
  { top: '78%', left: '74%', size: 11, delay: '2.3s', dur: '3.5s', color: '#38BDF8' },
  { top: '84%', left: '10%', size: 14, delay: '1.5s', dur: '4.1s', color: '#3B82F6' },
  { top: '88%', left: '92%', size: 16, delay: '0.2s', dur: '4.7s', color: '#8B5CF6' },
];

const MICRO_DOTS = [
  { top: '11%', left: '52%', delay: '0.3s' },
  { top: '19%', left: '22%', delay: '1.6s' },
  { top: '26%', left: '68%', delay: '0.8s' },
  { top: '35%', left: '44%', delay: '2.2s' },
  { top: '44%', left: '93%', delay: '1.0s' },
  { top: '52%', left: '28%', delay: '2.5s' },
  { top: '66%', left: '86%', delay: '0.5s' },
  { top: '74%', left: '36%', delay: '1.8s' },
  { top: '82%', left: '60%', delay: '1.2s' },
  { top: '91%', left: '24%', delay: '2.7s' },
];

export default function StitchBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
      {/* Subtle Dot-Matrix Grid */}
      <div className="absolute inset-0 stitch-dot-grid" />

      {/* Drifting Aurora Nebula Blobs */}
      <div className="aurora-blob-a absolute -top-36 -left-24 w-[520px] h-[520px] rounded-full bg-[#2563EB]/[0.14] blur-[120px]" />
      <div className="aurora-blob-b absolute top-1/4 -right-32 w-[480px] h-[480px] rounded-full bg-[#8B5CF6]/[0.14] blur-[130px]" />
      <div className="aurora-blob-a absolute -bottom-40 left-1/3 w-[440px] h-[440px] rounded-full bg-[#38BDF8]/[0.10] blur-[120px]" />

      {/* Twinkling 4-Point Sparkles (Google Stitch style) */}
      {SPARKLES.map((s, idx) => (
        <svg
          key={idx}
          viewBox="0 0 24 24"
          className="absolute stitch-sparkle"
          style={{
            top: s.top,
            left: s.left,
            width: `${s.size}px`,
            height: `${s.size}px`,
            animationDelay: s.delay,
            animationDuration: s.dur,
          }}
        >
          <path
            d="M12 0 L14.5 9.5 L24 12 L14.5 14.5 L12 24 L9.5 14.5 L0 12 L9.5 9.5 Z"
            fill={s.color}
          />
        </svg>
      ))}

      {/* Subtle Micro Starlight Particles */}
      {MICRO_DOTS.map((d, idx) => (
        <span
          key={idx}
          className="absolute w-1 h-1 rounded-full bg-[#60A5FA] stitch-dot-twinkle"
          style={{
            top: d.top,
            left: d.left,
            animationDelay: d.delay,
          }}
        />
      ))}
    </div>
  );
}
