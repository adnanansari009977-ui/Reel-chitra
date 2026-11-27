import {
  AutoCaptionCue,
  CreatorCaptions,
  CreatorNiche,
  PhotoMoment,
} from '../types/creator';

const VIBE_DEFAULT_CAPTIONS: Record<string, string[]> = {
  'Story / Facts': [
    '99% logon ko yeh baat nahi pata thi 🤯',
    'Iske peeche ki asli kahani suno',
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
    'Waqt badalta hai, bas rukna mat',
    'Khamoshi se mehnat karo, shor khud machega',
    'Har girawat ek nayi udaan sikhati hai 🕊️',
    'Dil ki baat seedhi alfaazon mein ❤️',
    'Agar feel aaya toh share zaroor karna',
  ],
  'Vlog / Lifestyle': [
    'Aaj ka din kuch khaas tha',
    'Choti khushiyan hi life banati hain',
    'Behind the scenes real moments 🎥',
    'Aise hi vibes ke liye follow karo',
    'End part sabse best hai, miss mat karna!',
  ],
  'Auto Detect': [
    'First second se end tak vibe check',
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

const HINGLISH_SPELLING_MAP: Record<string, string> = {
  gaanv: 'gaon',
  gaav: 'gaon',
  ganv: 'gaon',
  gaanw: 'gaon',
  gaaon: 'gaon',
  gaoun: 'gaon',
  nahin: 'nahi',
  naheen: 'nahi',
  nahee: 'nahi',
  nahii: 'nahi',
  kyaa: 'kya',
  bhaai: 'bhai',
  bhaiyaa: 'bhaiya',
  aapkaa: 'aapka',
  tumhaaraa: 'tumhara',
  humaaraa: 'humara',
  achhaa: 'accha',
  acchaa: 'accha',
  zyaadaa: 'zyada',
  jyaadaa: 'zyada',
  kyoon: 'kyun',
  kyoonki: 'kyunki',
  kyonki: 'kyunki',
  paanii: 'paani',
  khaanaa: 'khaana',
  raastaa: 'raasta',
  ladkaa: 'ladka',
  ladkii: 'ladki',
  paisaa: 'paisa',
  meraa: 'mera',
  teraa: 'tera',
  aisaa: 'aisa',
  waisaa: 'waisa',
  kaisaa: 'kaisa',
  rahaa: 'raha',
  rahii: 'rahi',
  hogaa: 'hoga',
  bolaa: 'bola',
  chalaa: 'chala',
  karnaa: 'karna',
  dekhnaa: 'dekhna',
  samjhaa: 'samjha',
  huun: 'hoon',
  hooon: 'hoon',
  yaaar: 'yaar',
  bahoot: 'bahut',
  doost: 'dost',
};

function applyCasePattern(source: string, target: string): string {
  if (source === source.toUpperCase()) return target.toUpperCase();
  if (source[0] && source[0] === source[0].toUpperCase()) {
    return target[0].toUpperCase() + target.slice(1);
  }
  return target;
}

export function normalizeNaturalHinglishSpelling(text: string): string {
  const sanitized = text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.!?])/g, '$1')
    .trim();

  return sanitized.replace(/\b([a-zA-Z]+)\b/g, (match) => {
    const lower = match.toLowerCase();
    const normalized = HINGLISH_SPELLING_MAP[lower];
    return normalized ? applyCasePattern(match, normalized) : match;
  });
}

function parseRawTimestampSeconds(raw: string): number {
  const cleaned = raw.trim().replace(',', '.');
  const parts = cleaned.split(':');
  if (parts.length === 3) {
    return (Number(parts[0]) || 0) * 3600 + (Number(parts[1]) || 0) * 60 + (Number(parts[2]) || 0);
  }
  if (parts.length === 2) {
    return (Number(parts[0]) || 0) * 60 + (Number(parts[1]) || 0);
  }
  return Number(parts[0]) || 0;
}

function formatCueSecondsPrecise(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = safe - mins * 60;
  return `${String(mins).padStart(2, '0')}:${secs.toFixed(2).padStart(5, '0')}`;
}

function splitWordGroupsForTwoLines(words: string[]): string[][] {
  if (words.length <= 3) {
    return [words];
  }

  // Balanced chunks of 2-3 words (never 4+ words) so big chunky display text fits cleanly
  const groups: string[][] = [];
  let idx = 0;
  while (idx < words.length) {
    const remaining = words.length - idx;
    let take = 3;
    if (remaining <= 3) {
      take = remaining;
    } else if (remaining === 4) {
      take = 2; // 2 + 2
    } else if (remaining === 7) {
      take = 3; // 3 + 2 + 2
    }
    groups.push(words.slice(idx, idx + take));
    idx += take;
  }
  return groups;
}

function splitOversizedCue(cue: AutoCaptionCue): AutoCaptionCue[] {
  const cleanText = normalizeNaturalHinglishSpelling(cue.text.replace(/\s+/g, ' ').trim());
  if (!cleanText) return [];

  const words = cleanText.split(' ').filter(Boolean);
  const groups = splitWordGroupsForTwoLines(words);
  if (groups.length <= 1) {
    return [{ ...cue, text: cleanText }];
  }

  const startSec = Math.max(0, parseRawTimestampSeconds(cue.start_time));
  const endSec = Math.max(startSec + 0.36, parseRawTimestampSeconds(cue.end_time));
  const totalDur = endSec - startSec;

  const groupWeights = groups.map((g) => Math.max(3, g.join(' ').length));
  const totalWeight = groupWeights.reduce((sum, w) => sum + w, 0);

  let cursor = startSec;
  return groups.map((g, idx) => {
    const share = (groupWeights[idx] / totalWeight) * totalDur;
    const chunkStart = cursor;
    const chunkEnd =
      idx === groups.length - 1 ? endSec : Math.min(endSec, chunkStart + share);
    cursor = chunkEnd;
    return {
      start_time: formatCueSecondsPrecise(chunkStart),
      end_time: formatCueSecondsPrecise(Math.max(chunkStart + 0.18, chunkEnd)),
      text: g.join(' '),
    };
  });
}

export function ensureAutoCaptions(input: EnsureAutoCaptionsInput): AutoCaptionCue[] {
  const totalSec =
    typeof input.durationSeconds === 'number' &&
    Number.isFinite(input.durationSeconds) &&
    input.durationSeconds > 0
      ? Math.max(2, Math.min(3600, input.durationSeconds))
      : 18;

  const rawList = Array.isArray(input.rawAutoCaptions) ? input.rawAutoCaptions : [];
  const parsedCues: AutoCaptionCue[] = [];

  rawList.slice(0, 120).forEach((item, idx) => {
    const fallbackStep = totalSec / Math.max(4, rawList.length || 6);
    const fallbackStart = formatCueSecondsPrecise(idx * fallbackStep);
    const fallbackEnd = formatCueSecondsPrecise((idx + 1) * fallbackStep);

    if (typeof item === 'string') {
      const text = item.trim();
      if (text) {
        parsedCues.push(
          ...splitOversizedCue({
            start_time: fallbackStart,
            end_time: fallbackEnd,
            text,
          }),
        );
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

      parsedCues.push(
        ...splitOversizedCue({
          start_time:
            typeof startRaw === 'string' && startRaw.trim() ? startRaw.trim() : fallbackStart,
          end_time:
            typeof endRaw === 'string' && endRaw.trim() ? endRaw.trim() : fallbackEnd,
          text,
        }),
      );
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
  return combinedTexts.flatMap((text, idx) => {
    const startSec = idx * step;
    const endSec = Math.min(totalSec, Math.max(startSec + 0.2, (idx + 1) * step));
    return splitOversizedCue({
      start_time: formatCueSecondsPrecise(startSec),
      end_time: formatCueSecondsPrecise(endSec),
      text,
    });
  });
}
