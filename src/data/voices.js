export const VOICES = [
  // Hindi (eSpeak NG) - 4 voices
  { id: 'hf_alpha', name: 'Alpha', language: 'Hindi', langCode: 'hi', espeakVoice: 'hi', flag: '🇮🇳', gender: 'Female', accent: 'Hindi', traits: 'Warm, Clear, Expressive', grade: 'A', color: 'from-amber-500 to-orange-600' },
  { id: 'hf_beta', name: 'Beta', language: 'Hindi', langCode: 'hi', espeakVoice: 'hi', flag: '🇮🇳', gender: 'Female', accent: 'Hindi', traits: 'Crisp, Conversational', grade: 'A-', color: 'from-rose-500 to-pink-600' },
  { id: 'hm_omega', name: 'Omega', language: 'Hindi', langCode: 'hi', espeakVoice: 'hi', flag: '🇮🇳', gender: 'Male', accent: 'Hindi', traits: 'Deep, Authoritative, Narration', grade: 'A', color: 'from-indigo-500 to-violet-600' },
  { id: 'hm_psi', name: 'Psi', language: 'Hindi', langCode: 'hi', espeakVoice: 'hi', flag: '🇮🇳', gender: 'Male', accent: 'Hindi', traits: 'Balanced, Natural, Calm', grade: 'B+', color: 'from-emerald-500 to-teal-600' },

  // American English - 20 voices
  { id: 'af_heart', name: 'Heart', language: 'English (US)', langCode: 'a', espeakVoice: 'en-us', flag: '🇺🇸', gender: 'Female', accent: 'American', traits: 'Warm, Natural, Flagship', grade: 'A', color: 'from-violet-500 to-fuchsia-600' },
  { id: 'af_bella', name: 'Bella', language: 'English (US)', langCode: 'a', espeakVoice: 'en-us', flag: '🇺🇸', gender: 'Female', accent: 'American', traits: 'Expressive, Storytelling', grade: 'A-', color: 'from-pink-500 to-rose-600' },
  { id: 'af_nicole', name: 'Nicole', language: 'English (US)', langCode: 'a', espeakVoice: 'en-us', flag: '🇺🇸', gender: 'Female', accent: 'American', traits: 'Smooth, ASMR / Studio', grade: 'B-', color: 'from-cyan-500 to-blue-600' },
  { id: 'af_aoede', name: 'Aoede', language: 'English (US)', langCode: 'a', espeakVoice: 'en-us', flag: '🇺🇸', gender: 'Female', accent: 'American', traits: 'Melodic, Poetic', grade: 'C+', color: 'from-fuchsia-500 to-purple-600' },
  { id: 'af_kore', name: 'Kore', language: 'English (US)', langCode: 'a', espeakVoice: 'en-us', flag: '🇺🇸', gender: 'Female', accent: 'American', traits: 'Soft, Gentle', grade: 'C+', color: 'from-rose-400 to-orange-500' },
  { id: 'af_sarah', name: 'Sarah', language: 'English (US)', langCode: 'a', espeakVoice: 'en-us', flag: '🇺🇸', gender: 'Female', accent: 'American', traits: 'Clear, News Anchor', grade: 'C+', color: 'from-blue-400 to-indigo-600' },
  { id: 'af_alloy', name: 'Alloy', language: 'English (US)', langCode: 'a', espeakVoice: 'en-us', flag: '🇺🇸', gender: 'Female', accent: 'American', traits: 'Neutral, Versatile', grade: 'C', color: 'from-zinc-400 to-slate-600' },
  { id: 'af_nova', name: 'Nova', language: 'English (US)', langCode: 'a', espeakVoice: 'en-us', flag: '🇺🇸', gender: 'Female', accent: 'American', traits: 'Bright, Energetic', grade: 'C', color: 'from-sky-500 to-indigo-600' },
  { id: 'af_sky', name: 'Sky', language: 'English (US)', langCode: 'a', espeakVoice: 'en-us', flag: '🇺🇸', gender: 'Female', accent: 'American', traits: 'Airy, Friendly', grade: 'C-', color: 'from-teal-400 to-cyan-600' },
  { id: 'af_jessica', name: 'Jessica', language: 'English (US)', langCode: 'a', espeakVoice: 'en-us', flag: '🇺🇸', gender: 'Female', accent: 'American', traits: 'Crisp, Direct', grade: 'D', color: 'from-amber-400 to-red-500' },
  { id: 'af_river', name: 'River', language: 'English (US)', langCode: 'a', espeakVoice: 'en-us', flag: '🇺🇸', gender: 'Female', accent: 'American', traits: 'Calm, Flowing', grade: 'D', color: 'from-emerald-400 to-cyan-600' },
  { id: 'am_michael', name: 'Michael', language: 'English (US)', langCode: 'a', espeakVoice: 'en-us', flag: '🇺🇸', gender: 'Male', accent: 'American', traits: 'Rich, Documentary', grade: 'C+', color: 'from-blue-500 to-indigo-700' },
  { id: 'am_fenrir', name: 'Fenrir', language: 'English (US)', langCode: 'a', espeakVoice: 'en-us', flag: '🇺🇸', gender: 'Male', accent: 'American', traits: 'Strong, Dramatic', grade: 'C+', color: 'from-slate-500 to-zinc-700' },
  { id: 'am_puck', name: 'Puck', language: 'English (US)', langCode: 'a', espeakVoice: 'en-us', flag: '🇺🇸', gender: 'Male', accent: 'American', traits: 'Upbeat, Dynamic', grade: 'C+', color: 'from-lime-500 to-emerald-600' },
  { id: 'am_echo', name: 'Echo', language: 'English (US)', langCode: 'a', espeakVoice: 'en-us', flag: '🇺🇸', gender: 'Male', accent: 'American', traits: 'Resonant, Steady', grade: 'D', color: 'from-indigo-400 to-blue-700' },
  { id: 'am_eric', name: 'Eric', language: 'English (US)', langCode: 'a', espeakVoice: 'en-us', flag: '🇺🇸', gender: 'Male', accent: 'American', traits: 'Casual, Conversational', grade: 'D', color: 'from-sky-500 to-blue-700' },
  { id: 'am_liam', name: 'Liam', language: 'English (US)', langCode: 'a', espeakVoice: 'en-us', flag: '🇺🇸', gender: 'Male', accent: 'American', traits: 'Warm, Youthful', grade: 'D', color: 'from-teal-500 to-emerald-700' },
  { id: 'am_onyx', name: 'Onyx', language: 'English (US)', langCode: 'a', espeakVoice: 'en-us', flag: '🇺🇸', gender: 'Male', accent: 'American', traits: 'Deep, Serious', grade: 'D', color: 'from-neutral-600 to-zinc-800' },
  { id: 'am_santa', name: 'Santa', language: 'English (US)', langCode: 'a', espeakVoice: 'en-us', flag: '🇺🇸', gender: 'Male', accent: 'American', traits: 'Jolly, Booming', grade: 'D-', color: 'from-red-500 to-rose-700' },
  { id: 'am_adam', name: 'Adam', language: 'English (US)', langCode: 'a', espeakVoice: 'en-us', flag: '🇺🇸', gender: 'Male', accent: 'American', traits: 'Classic, Narration', grade: 'F+', color: 'from-stone-500 to-neutral-700' },

  // British English - 8 voices
  { id: 'bf_emma', name: 'Emma', language: 'English (UK)', langCode: 'b', espeakVoice: 'en-gb', flag: '🇬🇧', gender: 'Female', accent: 'British', traits: 'Poised, Crisp', grade: 'B-', color: 'from-purple-500 to-indigo-600' },
  { id: 'bf_isabella', name: 'Isabella', language: 'English (UK)', langCode: 'b', espeakVoice: 'en-gb', flag: '🇬🇧', gender: 'Female', accent: 'British', traits: 'Refined, Gentle', grade: 'C', color: 'from-pink-500 to-purple-600' },
  { id: 'bf_alice', name: 'Alice', language: 'English (UK)', langCode: 'b', espeakVoice: 'en-gb', flag: '🇬🇧', gender: 'Female', accent: 'British', traits: 'Articulate, Bright', grade: 'D', color: 'from-violet-400 to-indigo-600' },
  { id: 'bf_lily', name: 'Lily', language: 'English (UK)', langCode: 'b', espeakVoice: 'en-gb', flag: '🇬🇧', gender: 'Female', accent: 'British', traits: 'Soft, Storytelling', grade: 'D', color: 'from-rose-400 to-pink-600' },
  { id: 'bm_george', name: 'George', language: 'English (UK)', langCode: 'b', espeakVoice: 'en-gb', flag: '🇬🇧', gender: 'Male', accent: 'British', traits: 'Classic, Refined', grade: 'C', color: 'from-amber-600 to-stone-700' },
  { id: 'bm_fable', name: 'Fable', language: 'English (UK)', langCode: 'b', espeakVoice: 'en-gb', flag: '🇬🇧', gender: 'Male', accent: 'British', traits: 'Theatrical, Narrative', grade: 'C', color: 'from-fuchsia-600 to-purple-700' },
  { id: 'bm_daniel', name: 'Daniel', language: 'English (UK)', langCode: 'b', espeakVoice: 'en-gb', flag: '🇬🇧', gender: 'Male', accent: 'British', traits: 'Composed, Formal', grade: 'D', color: 'from-blue-600 to-slate-700' },
  { id: 'bm_lewis', name: 'Lewis', language: 'English (UK)', langCode: 'b', espeakVoice: 'en-gb', flag: '🇬🇧', gender: 'Male', accent: 'British', traits: 'Steady, Clear', grade: 'D+', color: 'from-emerald-600 to-teal-700' },

  // Japanese - 5 voices
  { id: 'jf_alpha', name: 'Alpha (JP)', language: 'Japanese', langCode: 'j', espeakVoice: 'ja', flag: '🇯🇵', gender: 'Female', accent: 'Japanese', traits: 'Clear, Natural', grade: 'B', color: 'from-red-500 to-rose-600' },
  { id: 'jf_gongitsune', name: 'Gongitsune', language: 'Japanese', langCode: 'j', espeakVoice: 'ja', flag: '🇯🇵', gender: 'Female', accent: 'Japanese', traits: 'Narrative, Gentle', grade: 'B', color: 'from-orange-500 to-red-600' },
  { id: 'jf_nezumi', name: 'Nezumi', language: 'Japanese', langCode: 'j', espeakVoice: 'ja', flag: '🇯🇵', gender: 'Female', accent: 'Japanese', traits: 'Light, Expressive', grade: 'B', color: 'from-pink-500 to-rose-500' },
  { id: 'jf_tebukuro', name: 'Tebukuro', language: 'Japanese', langCode: 'j', espeakVoice: 'ja', flag: '🇯🇵', gender: 'Female', accent: 'Japanese', traits: 'Warm, Storytelling', grade: 'B', color: 'from-amber-500 to-rose-600' },
  { id: 'jm_kumo', name: 'Kumo', language: 'Japanese', langCode: 'j', espeakVoice: 'ja', flag: '🇯🇵', gender: 'Male', accent: 'Japanese', traits: 'Calm, Deep', grade: 'B', color: 'from-slate-600 to-zinc-800' },

  // Mandarin Chinese - 8 voices
  { id: 'zf_xiaoxiao', name: 'Xiaoxiao', language: 'Mandarin', langCode: 'z', espeakVoice: 'cmn', flag: '🇨🇳', gender: 'Female', accent: 'Mandarin', traits: 'Gentle, Clear', grade: 'B', color: 'from-red-600 to-amber-500' },
  { id: 'zf_xiaobei', name: 'Xiaobei', language: 'Mandarin', langCode: 'z', espeakVoice: 'cmn', flag: '🇨🇳', gender: 'Female', accent: 'Mandarin', traits: 'Bright, Cheerful', grade: 'B', color: 'from-rose-500 to-amber-500' },
  { id: 'zf_xiaoni', name: 'Xiaoni', language: 'Mandarin', langCode: 'z', espeakVoice: 'cmn', flag: '🇨🇳', gender: 'Female', accent: 'Mandarin', traits: 'Soft, Natural', grade: 'B', color: 'from-pink-500 to-red-500' },
  { id: 'zf_xiaoyi', name: 'Xiaoyi', language: 'Mandarin', langCode: 'z', espeakVoice: 'cmn', flag: '🇨🇳', gender: 'Female', accent: 'Mandarin', traits: 'Poised, Conversational', grade: 'B', color: 'from-orange-500 to-rose-600' },
  { id: 'zm_yunjian', name: 'Yunjian', language: 'Mandarin', langCode: 'z', espeakVoice: 'cmn', flag: '🇨🇳', gender: 'Male', accent: 'Mandarin', traits: 'Rich, Broadcast', grade: 'B', color: 'from-amber-600 to-red-700' },
  { id: 'zm_yunxi', name: 'Yunxi', language: 'Mandarin', langCode: 'z', espeakVoice: 'cmn', flag: '🇨🇳', gender: 'Male', accent: 'Mandarin', traits: 'Youthful, Dynamic', grade: 'B', color: 'from-sky-500 to-indigo-600' },
  { id: 'zm_yunxia', name: 'Yunxia', language: 'Mandarin', langCode: 'z', espeakVoice: 'cmn', flag: '🇨🇳', gender: 'Male', accent: 'Mandarin', traits: 'Calm, Narrative', grade: 'B', color: 'from-emerald-500 to-teal-700' },
  { id: 'zm_yunyang', name: 'Yunyang', language: 'Mandarin', langCode: 'z', espeakVoice: 'cmn', flag: '🇨🇳', gender: 'Male', accent: 'Mandarin', traits: 'Authoritative, News', grade: 'B', color: 'from-indigo-600 to-slate-800' },

  // Spanish - 3 voices
  { id: 'ef_dora', name: 'Dora (ES)', language: 'Spanish', langCode: 'e', espeakVoice: 'es', flag: '🇪🇸', gender: 'Female', accent: 'Spanish', traits: 'Warm, Fluent', grade: 'B', color: 'from-yellow-500 to-red-600' },
  { id: 'em_alex', name: 'Alex (ES)', language: 'Spanish', langCode: 'e', espeakVoice: 'es', flag: '🇪🇸', gender: 'Male', accent: 'Spanish', traits: 'Clear, Natural', grade: 'B', color: 'from-orange-500 to-red-700' },
  { id: 'em_santa', name: 'Santa (ES)', language: 'Spanish', langCode: 'e', espeakVoice: 'es', flag: '🇪🇸', gender: 'Male', accent: 'Spanish', traits: 'Deep, Expressive', grade: 'B', color: 'from-red-600 to-rose-800' },

  // Portuguese - 3 voices
  { id: 'pf_dora', name: 'Dora (PT)', language: 'Portuguese', langCode: 'p', espeakVoice: 'pt', flag: '🇧🇷', gender: 'Female', accent: 'Portuguese', traits: 'Vibrant, Clear', grade: 'B', color: 'from-green-500 to-yellow-500' },
  { id: 'pm_alex', name: 'Alex (PT)', language: 'Portuguese', langCode: 'p', espeakVoice: 'pt', flag: '🇧🇷', gender: 'Male', accent: 'Portuguese', traits: 'Smooth, Conversational', grade: 'B', color: 'from-emerald-500 to-teal-700' },
  { id: 'pm_santa', name: 'Santa (PT)', language: 'Portuguese', langCode: 'p', espeakVoice: 'pt', flag: '🇧🇷', gender: 'Male', accent: 'Portuguese', traits: 'Warm, Deep', grade: 'B', color: 'from-teal-600 to-green-800' },

  // Italian - 2 voices
  { id: 'if_sara', name: 'Sara', language: 'Italian', langCode: 'i', espeakVoice: 'it', flag: '🇮🇹', gender: 'Female', accent: 'Italian', traits: 'Expressive, Warm', grade: 'B', color: 'from-emerald-500 to-red-500' },
  { id: 'im_nicola', name: 'Nicola', language: 'Italian', langCode: 'i', espeakVoice: 'it', flag: '🇮🇹', gender: 'Male', accent: 'Italian', traits: 'Rich, Melodic', grade: 'B', color: 'from-green-600 to-rose-600' },

  // French - 1 voice
  { id: 'ff_siwis', name: 'Siwis', language: 'French', langCode: 'f', espeakVoice: 'fr', flag: '🇫🇷', gender: 'Female', accent: 'French', traits: 'Soft, Melodic', grade: 'B-', color: 'from-blue-500 to-rose-500' },
];

export const EFFECT_PRESETS = [
  {
    id: 'natural',
    label: 'Natural',
    fx: { pitch: 0, warmth: 0, clarity: 0, reverb: 0, compressor: false },
  },
  {
    id: 'podcast',
    label: 'Podcast Pro',
    fx: { pitch: 0, warmth: 4, clarity: 5, reverb: 0.06, compressor: true },
  },
  {
    id: 'cinematic',
    label: 'Cinematic',
    fx: { pitch: -1.5, warmth: 7, clarity: 3, reverb: 0.28, compressor: true },
  },
  {
    id: 'radio',
    label: 'Radio Broadcast',
    fx: { pitch: 0, warmth: 2, clarity: 8, reverb: 0.04, compressor: true },
  },
  {
    id: 'hall',
    label: 'Dreamy Hall',
    fx: { pitch: 0, warmth: 3, clarity: 2, reverb: 0.52, compressor: false },
  },
  {
    id: 'deep',
    label: 'Deep Bass',
    fx: { pitch: -3, warmth: 10, clarity: 2, reverb: 0.08, compressor: true },
  },
  {
    id: 'crystal',
    label: 'Crystal Clear',
    fx: { pitch: 1, warmth: -1, clarity: 9, reverb: 0.02, compressor: true },
  },
  {
    id: 'lofi',
    label: 'Lo-Fi Warmth',
    fx: { pitch: -0.5, warmth: 6, clarity: -4, reverb: 0.18, compressor: true },
  },
];

export const SAMPLE_PROMPTS = [
  {
    label: 'Hindi · हिंदी',
    voiceId: 'hf_alpha',
    text: 'नमस्ते! उल्रिऑन वॉइस स्टूडियो में आपका स्वागत है। यहाँ आप बिना किसी सीमा के, बिल्कुल मुफ़्त और प्राकृतिक हिंदी आवाज़ में कोई भी टेक्स्ट सुन सकते हैं।',
  },
  {
    label: 'Hindi Story',
    voiceId: 'hm_omega',
    text: 'एक समय की बात है, हिमालय की शांत वादियों में एक छोटा सा गाँव था। सुबह की पहली किरणों के साथ जब ठंडी हवा चलती, तो पूरा गाँव पक्षियों के मधुर गीतों से गूँज उठता था।',
  },
  {
    label: 'Hinglish',
    voiceId: 'hf_beta',
    text: 'आज हम आर्टिफ़िशियल इंटेलिजेंस की मदद से हाई-क्वालिटी वॉइस जेनरेट कर रहे हैं, वो भी बिना किसी पेड एपीआई या कैरेक्टर लिमिट के।',
  },
  {
    label: 'English Studio',
    voiceId: 'af_heart',
    text: 'Welcome to ULRION Voice Studio. Create speech from your scripts, select a voice, and export your audio as a WAV file.',
  },
];
