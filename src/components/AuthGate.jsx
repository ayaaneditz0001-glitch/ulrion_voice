import { useState } from 'react';
import { Loader2, Moon, Sun } from 'lucide-react';
import { auth, googleProvider, signInWithPopup } from '../firebase';

export default function AuthGate({ theme, onToggleTheme }) {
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
    <div className="min-h-screen flex flex-col justify-between studio-page relative overflow-hidden">
      {/* Subtle top ambient blue glow */}
      <div
        className="pointer-events-none fixed inset-x-0 -top-40 h-96 bg-[radial-gradient(ellipse_55%_60%_at_50%_0%,rgba(37,99,235,0.16),transparent_75%)]"
        aria-hidden="true"
      />

      {/* Top Bar */}
      <header className="relative z-10 max-w-6xl w-full mx-auto px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg studio-surface flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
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

        <div className="flex items-center gap-2.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full studio-surface text-[11px] font-mono studio-text-secondary">
            <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
            <span>54 Voices · Free</span>
          </div>
          {onToggleTheme && (
            <button
              onClick={onToggleTheme}
              className="w-8 h-8 rounded-full studio-surface studio-surface-hover flex items-center justify-center studio-text-secondary hover:studio-text-primary transition cursor-pointer"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          )}
        </div>
      </header>

      {/* Center Auth Card */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-8 animate-enter">
        <div className="text-center mb-6">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight studio-text-primary">
            Sign in to studio
          </h1>
          <p className="text-sm studio-text-secondary mt-1.5">
            Text-to-speech across 54 natural voices.
          </p>
        </div>

        <div className="w-full max-w-sm studio-card rounded-2xl p-6 space-y-5 shadow-2xl">
          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 leading-relaxed">
              {error}
            </div>
          )}

          <button
            onClick={handleGoogleSignIn}
            disabled={busy}
            className="w-full py-3 px-4 rounded-xl btn-electric font-semibold text-sm flex items-center justify-center gap-3 disabled:opacity-60 cursor-pointer"
          >
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Connecting Google...</span>
              </>
            ) : (
              <>
                <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center shrink-0">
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

          <div className="pt-2 border-t border-[#1E2233] flex items-center justify-between text-[11px] font-mono text-[#64748B]">
            <span>Firebase Auth</span>
            <span>Hindi · English · Multi</span>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 max-w-6xl w-full mx-auto px-6 py-4 border-t border-[#1E2233]/60 flex items-center justify-between text-[11px] text-[#64748B]">
        <span>ULRION VOICE</span>
        <span>54 Neural Voices</span>
      </footer>
    </div>
  );
}
