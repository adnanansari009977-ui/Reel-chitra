import {
  AutoCaptionCue,
  CreatorCaptions,
  CreatorNiche,
  PhotoMoment,
} from '../types/creator';

const VIBE_DEFAULT_CAPTIONS: Record<string, string[]> = {
  'Story / Facts': [
    '99% logon ko yeh baat nahi pata thi 🤯',
    'Iske peeche ki asli kahani suno ✨',
    'End wala fact sabse shocking hai!',
    'Save karo aur kisi ek dost ko bhejo 📌',
    'Aisi aur real stories ke liye follow karo',
  ],
  'Comedy / Skit': [
    'Wait for the twist at the end 😂',
    'Har dost ke saath yahi scene hota hai!',
    'Sach bolo, tumhare saath bhi hua hai na?',
    'Reaction miss mat karna bhai 💀',
    'Tag karo apne us dost ko abhi!',
  ],
  'Shayari / Motivation': [
    'Waqt badalta hai, bas rukna mat ✨',
    'Khamoshi se mehnat karo, shor khud machega',
    'Har girawat ek nayi udaan sikhati hai 🕊️',
    'Dil ki baat seedhi alfaazon mein ❤️',
    'Agar feel aaya toh share zaroor karna',
  ],
  'Vlog / Lifestyle': [
    'Aaj ka din kuch khaas tha ✨',
    'Choti khushiyan hi life banati hain',
    'Behind the scenes real moments 🎥',
    'Aise hi vibes ke liye follow karo',
    'End part sabse best hai, miss mat karna!',
  ],
  'Auto Detect': [
    'First second se end tak vibe check ✨',
    'Yeh moment bilkul miss mat karna 🔥',
    'Real energy, zero filter, pure feel 💯',
    'Dekho kaise har frame story bolta hai',
    'Save & share karo agar pasand aaya ❤️',
  ],
};

export function formatSecondsMmSs(totalSeconds: number): string {
  const clamped = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function shortenToSubtitleLine(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  if (cleaned.length <= 72) return cleaned;
  const firstClause = cleaned.split(/[.!?|]/)[0]?.trim() ?? '';
  if (firstClause.length >= 12 && firstClause.length <= 72) {
    return firstClause;
  }
  return `${cleaned.slice(0, 68).trim()}...`;
}

export interface EnsureAutoCaptionsInput {
  rawAutoCaptions?: unknown;
  hooks?: unknown;
  moments?: Array<Partial<PhotoMoment>> | unknown;
  captions?: Partial<CreatorCaptions> | unknown;
  niche?: CreatorNiche | string;
  durationSeconds?: number;
}

export function ensureAutoCaptions(input: EnsureAutoCaptionsInput): AutoCaptionCue[] {
  const totalSec =
    typeof input.durationSeconds === 'number' &&
    Number.isFinite(input.durationSeconds) &&
    input.durationSeconds > 0
      ? Math.max(12, Math.min(3600, Math.round(input.durationSeconds)))
      : 18;

  const rawList = Array.isArray(input.rawAutoCaptions) ? input.rawAutoCaptions : [];
  const parsedCues: AutoCaptionCue[] = [];

  rawList.slice(0, 36).forEach((item, idx) => {
    const fallbackStep = Math.max(2, Math.floor(totalSec / Math.max(4, rawList.length || 6)));
    const fallbackStart = formatSecondsMmSs(idx * fallbackStep);
    const fallbackEnd = formatSecondsMmSs((idx + 1) * fallbackStep);

    if (typeof item === 'string') {
      const text = item.trim();
      if (text) {
        parsedCues.push({ start_time: fallbackStart, end_time: fallbackEnd, text });
      }
      return;
    }

    if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      const textRaw = obj.text ?? obj.line ?? obj.caption ?? obj.subtitle ?? '';
      const text = typeof textRaw === 'string' ? textRaw.trim() : '';
      if (!text) return;

      const startRaw = obj.start_time ?? obj.startTime ?? obj.start;
      const endRaw = obj.end_time ?? obj.endTime ?? obj.end;

      parsedCues.push({
        start_time:
          typeof startRaw === 'string' && startRaw.trim() ? startRaw.trim() : fallbackStart,
        end_time:
          typeof endRaw === 'string' && endRaw.trim() ? endRaw.trim() : fallbackEnd,
        text,
      });
    }
  });

  if (parsedCues.length >= 2) {
    return parsedCues;
  }

  // Build clean fallback lines from hooks, captions, moments, and selected vibe
  const candidates: string[] = [];
  const seen = new Set<string>(parsedCues.map((c) => c.text.toLowerCase()));

  const addCandidate = (raw: unknown) => {
    if (typeof raw !== 'string') return;
    const line = shortenToSubtitleLine(raw);
    if (!line) return;
    const key = line.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push(line);
  };

  if (Array.isArray(input.hooks)) {
    input.hooks.slice(0, 3).forEach(addCandidate);
  }

  if (input.captions && typeof input.captions === 'object') {
    const cap = input.captions as Record<string, unknown>;
    if (Array.isArray(cap.hinglish)) cap.hinglish.slice(0, 3).forEach(addCandidate);
    if (Array.isArray(cap.hindi)) cap.hindi.slice(0, 2).forEach(addCandidate);
    if (Array.isArray(cap.english)) cap.english.slice(0, 2).forEach(addCandidate);
  }

  if (Array.isArray(input.moments)) {
    input.moments.slice(0, 3).forEach((m) => {
      if (m && typeof m === 'object') {
        addCandidate((m as Record<string, unknown>).description);
      }
    });
  }

  const vibeKey =
    typeof input.niche === 'string' && input.niche in VIBE_DEFAULT_CAPTIONS
      ? input.niche
      : 'Auto Detect';
  VIBE_DEFAULT_CAPTIONS[vibeKey].forEach(addCandidate);

  const combinedTexts = [
    ...parsedCues.map((c) => c.text),
    ...candidates,
  ].slice(0, 6);

  const step = totalSec / Math.max(1, combinedTexts.length);
  return combinedTexts.map((text, idx) => ({
    start_time: formatSecondsMmSs(idx * step),
    end_time: formatSecondsMmSs(Math.max(idx * step + 1, (idx + 1) * step)),
    text,
  }));
}
