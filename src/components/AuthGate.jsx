import { useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import { auth, googleProvider, signInWithPopup } from '../firebase';

export default function AuthGate() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleSignIn = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/unauthorized-domain') {
        setError(
          `Domain "${window.location.hostname}" is not authorized in Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (code === 'auth/popup-closed-by-user') {
        setError('Sign-in popup was closed. Please try again.');
      } else {
        setError(err?.message || 'Google sign-in failed. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between px-4 py-8 relative overflow-hidden">
      {/* Xenosphere Neural Constellation */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <svg className="absolute inset-0 w-full h-full opacity-25" viewBox="0 0 1280 900" preserveAspectRatio="none" fill="none">
          <path d="M60 180 C 300 260, 480 120, 760 220 S 1100 140, 1240 280" stroke="url(#loginLine1)" strokeWidth="1.2" strokeDasharray="4 6" />
          <path d="M40 660 C 280 560, 560 740, 840 620 S 1100 700, 1240 580" stroke="url(#loginLine2)" strokeWidth="1.2" strokeDasharray="3 7" />
          <defs>
            <linearGradient id="loginLine1" x1="0" y1="0" x2="1280" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#00E5FF" />
              <stop offset="50%" stopColor="#A855F7" />
              <stop offset="100%" stopColor="#D9FF00" />
            </linearGradient>
            <linearGradient id="loginLine2" x1="0" y1="0" x2="1280" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#D9FF00" />
              <stop offset="50%" stopColor="#00E5FF" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* Top Orbital Brand Header */}
      <div className="relative z-10 flex justify-center">
        <div className="bio-nav rounded-full px-5 py-2.5 flex items-center gap-3">
          <div className="w-7 h-7 rounded-full iridescent-btn flex items-center justify-center shrink-0">
            <svg width="14" height="14" viewBox="0 0 20 20" fill="none">
              <rect x="2" y="8" width="2.5" height="4" rx="1" fill="#030508" />
              <rect x="6.5" y="4" width="2.5" height="12" rx="1" fill="#030508" />
              <rect x="11" y="2" width="2.5" height="16" rx="1" fill="#030508" />
              <rect x="15.5" y="6" width="2.5" height="8" rx="1" fill="#030508" />
            </svg>
          </div>
          <span className="font-display font-bold text-sm tracking-tight text-white">
            ULRION VOICE
          </span>
          <span className="font-mono text-[10px] font-bold text-[#030508] bg-[#00E5FF] bio-glow-cyan px-2.5 py-0.5 rounded-full">
            XENO-ACCESS
          </span>
        </div>
      </div>

      {/* Center Auth Card */}
      <div className="relative z-10 flex items-center justify-center my-auto py-8 animate-enter">
        <div className="w-full max-w-md bio-panel-primary rounded-2xl p-7 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Enter the studio
            </h1>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Sign in with Google to access your voice bio-nodes, Resonance Mode, and 24 kHz exports.
            </p>
          </div>

          {error && (
            <div className="px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 leading-relaxed">
              {error}
            </div>
          )}

          <button
            onClick={handleGoogleSignIn}
            disabled={busy}
            className="w-full py-3.5 px-5 rounded-full iridescent-btn font-bold text-sm flex items-center justify-center gap-3 disabled:opacity-60 cursor-pointer"
          >
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Connecting Google Account...</span>
              </>
            ) : (
              <>
                <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center shrink-0 shadow-sm">
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                    <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                  </svg>
                </span>
                <span>Continue with Google</span>
              </>
            )}
          </button>

          <div className="bio-well rounded-xl px-4 py-3 text-[11px] font-mono text-zinc-400 flex items-center justify-between">
            <span>54 Neural Bio-Nodes</span>
            <span className="text-[#D9FF00]">Hindi · English · Multi</span>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="relative z-10 flex items-center justify-center gap-2 text-[11px] font-mono text-zinc-500">
        <ShieldCheck className="w-3.5 h-3.5 text-[#00E5FF]" />
        <span>Firebase Auth · Google OAuth 2.0</span>
      </div>
    </div>
  );
}
