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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-2xl studio-card rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
        <div className="px-5 py-4 border-b border-[#1E2233] flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-white">
              54-Voice Library
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Select a voice to send straight to your studio
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-[#0E1017] border border-[#1E2233] flex items-center justify-center text-[#94A3B8] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-[#1E2233] space-y-2.5 bg-[#07080C]">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search voice, language, or style..."
                className="w-full bg-[#0E1017] border border-[#1E2233] rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div className="flex rounded-xl bg-[#0E1017] border border-[#1E2233] p-0.5">
              {['All', 'Female', 'Male'].map((g) => (
                <button
                  key={g}
                  onClick={() => setGenderFilter(g)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                    genderFilter === g ? 'bg-[#2563EB] text-white' : 'text-[#94A3B8] hover:text-white'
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
                className={`px-3 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                  langFilter === f
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#0E1017] border border-[#1E2233] text-[#94A3B8] hover:text-white'
                }`}
              >
                {f === 'Hindi' ? '🇮🇳 Hindi' : f}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {filtered.map((voice) => {
            const active = voice.id === selectedVoiceId;
            return (
              <button
                key={voice.id}
                onClick={() => {
                  onSelect(voice.id);
                  onClose();
                }}
                className={`text-left p-3.5 rounded-xl border transition flex items-center gap-3 cursor-pointer ${
                  active
                    ? 'bg-[#2563EB]/10 border-[#2563EB]'
                    : 'bg-[#0E1017] border-[#1E2233] hover:border-[#334155]'
                }`}
              >
                <span className="text-lg shrink-0">{voice.flag}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white truncate">{voice.name}</span>
                    {active ? (
                      <Check className="w-3.5 h-3.5 text-[#3B82F6] shrink-0" />
                    ) : (
                      <span className="text-[10px] font-mono text-[#64748B]">24kHz</span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#94A3B8] truncate">
                    {voice.language} · {voice.gender}
                  </div>
                  <div className="text-[10px] text-[#64748B] truncate">{voice.traits}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
