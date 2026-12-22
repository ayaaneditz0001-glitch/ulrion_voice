import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, KeyRound, Lock, Mail, ShieldCheck, X } from 'lucide-react';

export default function AuthModal({
  isOpen,
  onClose,
  apiBase,
  serverClientId,
  onAuthenticated,
}) {
  const googleBtnRef = useRef(null);
  const [customClientId, setCustomClientId] = useState(
    () => localStorage.getItem('ulrion_google_client_id') || ''
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const activeClientId = serverClientId || customClientId.trim();

  useEffect(() => {
    if (!isOpen || !activeClientId) return;
    setError('');

    let cancelled = false;
    const initGoogle = () => {
      if (cancelled || !window.google?.accounts?.id || !googleBtnRef.current) return;

      window.google.accounts.id.initialize({
        client_id: activeClientId,
        callback: async (response) => {
          if (!response?.credential) return;
          setBusy(true);
          setError('');
          try {
            const res = await fetch(`${apiBase}/api/auth/google`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify({
                credential: response.credential,
                clientId: activeClientId,
              }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Google sign-in failed');
            onAuthenticated(data.user);
            onClose();
          } catch (err) {
            setError(err?.message || 'Google authentication failed');
          } finally {
            setBusy(false);
          }
        },
      });

      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'filled_black',
        size: 'large',
        shape: 'pill',
        width: 340,
        text: 'continue_with',
      });
    };

    const timer = setInterval(() => {
      if (window.google?.accounts?.id) {
        clearInterval(timer);
        initGoogle();
      }
    }, 150);

    initGoogle();
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isOpen, activeClientId, apiBase, onAuthenticated, onClose]);

  if (!isOpen) return null;

  const saveClientId = () => {
    localStorage.setItem('ulrion_google_client_id', customClientId.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030508]/85 backdrop-blur-xl animate-enter">
      <div className="w-full max-w-md bio-panel-primary rounded-2xl p-6 sm:p-7 space-y-5 relative">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 w-8 h-8 rounded-full bio-control flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
          title="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="space-y-1.5 pr-8">
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-[#00E5FF]/10 border border-[#00E5FF]/30 text-[11px] font-mono text-[#00E5FF] mb-1">
            XENO-ACCESS
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-white font-display">
            Enter the studio
          </h2>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Access your voice bio-nodes, saved scripts, and 24 kHz exports.
          </p>
        </div>

        {error && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
            {error}
          </div>
        )}

        {/* Google Sign-In Section */}
        {activeClientId ? (
          <div className="space-y-2.5">
            <div className="flex justify-center">
              <div ref={googleBtnRef} className={busy ? 'opacity-50 pointer-events-none' : ''} />
            </div>
            <div className="flex items-center justify-center gap-1.5 text-[11px] font-mono text-[#00E5FF]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Google Identity Services Active</span>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl bio-well space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <KeyRound className="w-3.5 h-3.5 text-[#00E5FF]" />
              <span>Enable Google Sign-In</span>
            </div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              Add <code className="text-[#D9FF00]">GOOGLE_CLIENT_ID</code> to <code className="text-[#D9FF00]">.env</code> or paste your OAuth Web Client ID below:
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={customClientId}
                onChange={(e) => setCustomClientId(e.target.value)}
                placeholder="123456789-xxxx.apps.googleusercontent.com"
                className="flex-1 px-3 py-2 rounded-lg bg-black/60 border border-[#00E5FF]/25 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-[#00E5FF]"
              />
              <button
                onClick={saveClientId}
                disabled={!customClientId.trim()}
                className="px-3.5 py-2 rounded-lg bg-[#00E5FF] text-[#030508] text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        )}

        <div className="relative flex items-center py-0.5">
          <div className="flex-1 border-t border-white/10" />
          <span className="px-3 text-[10px] font-mono uppercase tracking-widest text-zinc-500">
            or continue
          </span>
          <div className="flex-1 border-t border-white/10" />
        </div>

        {/* Continue to Studio */}
        <button
          onClick={onClose}
          className="w-full py-3 rounded-full iridescent-btn font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>Continue to ULRION VOICE</span>
          <ArrowRight className="w-4 h-4" />
        </button>

        <div className="flex items-center justify-center gap-2 text-[11px] font-mono text-zinc-500 pt-1">
          <ShieldCheck className="w-3.5 h-3.5 text-[#00E5FF]" />
          <span>TLS 1.3 · Signed HTTP-Only Session</span>
        </div>
      </div>
    </div>
  );
}
