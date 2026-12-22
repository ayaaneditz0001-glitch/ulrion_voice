import { useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';

const LANG_FILTERS = ['All', 'Hindi', 'English (US)', 'English (UK)', 'Japanese', 'Mandarin', 'European'];
const EUROPEAN_LANGS = ['Spanish', 'Portuguese', 'Italian', 'French'];

export default function VoicePickerModal({ isOpen, onClose, voices, selectedVoiceId, onSelect }) {
  const [query, setQuery] = useState('');
  const [langFilter, setLangFilter] = useState('All');
  const [genderFilter, setGenderFilter] = useState('All');

  const filtered = useMemo(() => {
    return voices.filter((v) => {
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        v.name.toLowerCase().includes(q) ||
        v.language.toLowerCase().includes(q) ||
        v.traits.toLowerCase().includes(q) ||
        v.id.toLowerCase().includes(q);

      if (!matchesQuery) return false;
      if (genderFilter !== 'All' && v.gender !== genderFilter) return false;

      if (langFilter === 'All') return true;
      if (langFilter === 'European') return EUROPEAN_LANGS.includes(v.language);
      return v.language === langFilter;
    });
  }, [voices, query, langFilter, genderFilter]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <div className="w-full max-w-2xl bg-[#101013] border border-white/[0.08] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
        <div className="px-5 py-4 border-b border-white/[0.06] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white tracking-tight">
              ULRION VOICE · {voices.length} Bio-Nodes
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Browse voices by language and style.
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-center text-zinc-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-white/[0.06] space-y-2.5 bg-[#0c0c0e]">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search voices..."
                className="w-full bg-white/[0.04] border border-white/[0.08] rounded-xl pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
              />
            </div>
            <div className="flex rounded-xl bg-white/[0.04] border border-white/[0.08] p-0.5">
              {['All', 'Female', 'Male'].map((g) => (
                <button
                  key={g}
                  onClick={() => setGenderFilter(g)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                    genderFilter === g ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {LANG_FILTERS.map((f) => (
              <button
                key={f}
                onClick={() => setLangFilter(f)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                  langFilter === f
                    ? 'bg-white text-zinc-950'
                    : 'bg-white/[0.04] text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-200'
                }`}
              >
                {f === 'Hindi' ? '🇮🇳 Hindi' : f}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2">
          {filtered.map((voice) => {
            const active = voice.id === selectedVoiceId;
            return (
              <button
                key={voice.id}
                onClick={() => {
                  onSelect(voice.id);
                  onClose();
                }}
                className={`text-left p-3 rounded-xl border transition flex items-center gap-3 cursor-pointer ${
                  active
                    ? 'bg-white/[0.08] border-white/30'
                    : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.05] hover:border-white/15'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-full bg-gradient-to-br ${voice.color} flex items-center justify-center text-base shrink-0`}
                >
                  {voice.flag}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white truncate">{voice.name}</span>
                    {active ? (
                      <Check className="w-3.5 h-3.5 text-white shrink-0" />
                    ) : (
                      <span className="text-[10px] font-mono text-zinc-500">{voice.grade}</span>
                    )}
                  </div>
                  <div className="text-[11px] text-zinc-400 truncate">
                    {voice.language} · {voice.gender}
                  </div>
                  <div className="text-[10px] text-zinc-500 truncate">{voice.traits}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
