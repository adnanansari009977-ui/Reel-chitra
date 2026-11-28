import {
  AutoCaptionCue,
  CreatorCaptions,
  CreatorNiche,
  PhotoMoment,
} from '../types/creator';

const VIBE_DEFAULT_CAPTIONS: Record<string, string[]> = {
  'Story / Facts': [
    '99% log nahi jaante 🤯',
    'Asli kahani suno ab',
    'End fact shocking hai!',
    'Save aur share karo 📌',
    'Aisi stories ke liye follow',
  ],
  'Comedy / Skit': [
    'End ka twist dekho 😂',
    'Har dost ka scene!',
    'Sach bolo hua na?',
    'Reaction miss mat karna 💀',
    'Dost ko tag karo!',
  ],
  'Shayari / Motivation': [
    'Waqt badalta zaroor hai',
    'Khamoshi se mehnat karo',
    'Har girawat nayi udaan 🕊️',
    'Dil ki seedhi baat ❤️',
    'Feel aaye toh share',
  ],
  'Vlog / Lifestyle': [
    'Aaj ka din khaas',
    'Choti khushiyan real hain',
    'Behind the scenes 🎥',
    'Daily vibes ke liye follow',
    'End part best hai!',
  ],
  'Auto Detect': [
    'Start se end vibe',
    'Yeh moment miss mat 🔥',
    'Real energy zero filter 💯',
    'Har frame story bolta',
    'Pasand aaye toh share ❤️',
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
  const words = cleaned.split(' ').filter(Boolean);
  const picked: string[] = [];
  for (const w of words) {
    const next = [...picked, w].join(' ');
    if (picked.length >= 4 || (picked.length >= 2 && next.length > 25)) {
      break;
    }
    picked.push(w);
  }
  const result = picked.join(' ').trim();
  if (result.length <= 26) return result;
  return result.slice(0, 25).trim();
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
  nhi: 'nahi',
  kyaa: 'kya',
  bhaai: 'bhai',
  bhaiyaa: 'bhaiya',
  aapkaa: 'aapka',
  tumhaaraa: 'tumhara',
  humaaraa: 'humara',
  hamaara: 'humara',
  achhaa: 'accha',
  acchaa: 'accha',
  achha: 'accha',
  zyaadaa: 'zyada',
  jyaadaa: 'zyada',
  jyada: 'zyada',
  kyoon: 'kyun',
  kyon: 'kyun',
  kyoonki: 'kyunki',
  kyonki: 'kyunki',
  paanii: 'paani',
  pani: 'paani',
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
  hun: 'hoon',
  haii: 'hai',
  hainn: 'hain',
  yaaar: 'yaar',
  bahoot: 'bahut',
  bohot: 'bahut',
  bhut: 'bahut',
  doost: 'dost',
  fir: 'phir',
  pehli: 'pehli',
  pahle: 'pehle',
  yahaan: 'yahan',
  wahaan: 'wahan',
  kahaan: 'kahan',
  jahaan: 'jahan',
  kahaani: 'kahani',
  zindagii: 'zindagi',
  matlabb: 'matlab',
  suno0: 'suno',
  dekhoo: 'dekho',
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
    .replace(/([,!?])([^\s\d])/g, '$1 $2')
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
  const MAX_WORDS_PER_CUE = 4;
  const MAX_CHARS_PER_CUE = 25;

  const joinedAll = words.join(' ');
  if (words.length <= MAX_WORDS_PER_CUE && joinedAll.length <= MAX_CHARS_PER_CUE) {
    return [words];
  }

  // Strictly pack segments to max 3-4 words and <=25 chars so live & exported captions stay 1-2 lines max
  const groups: string[][] = [];
  let current: string[] = [];

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const nextCandidate = current.length === 0 ? word : `${current.join(' ')} ${word}`;
    const exceedsWordCap = current.length >= MAX_WORDS_PER_CUE;
    const exceedsCharCap = current.length > 0 && nextCandidate.length > MAX_CHARS_PER_CUE;

    if (exceedsWordCap || exceedsCharCap) {
      groups.push(current);
      current = [word];
    } else {
      current.push(word);
    }
  }
  if (current.length > 0) {
    // Rebalance if last chunk is a tiny 1-word orphan and previous chunk has <=3 words and fits within 25 chars
    if (groups.length > 0 && current.length === 1) {
      const prev = groups[groups.length - 1];
      if (prev.length >= 3) {
        const moved = prev[prev.length - 1];
        const candidatePrev = prev.slice(0, -1);
        const candidateLast = [moved, ...current];
        if (candidateLast.join(' ').length <= MAX_CHARS_PER_CUE && candidatePrev.length >= 2) {
          groups[groups.length - 1] = candidatePrev;
          current = candidateLast;
        }
      }
    }
    groups.push(current);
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

  if (parsedCues.length >= 4) {
    return parsedCues;
  }

  // Build clean fallback lines from hooks, captions, moments, and selected vibe (guarantee 4-6 lines)
  const candidates: string[] = [];
  const seen = new Set<string>(parsedCues.map((c) => c.text.toLowerCase()));

  const addCandidate = (raw: unknown) => {
    if (typeof raw !== 'string') return;
    const line = normalizeNaturalHinglishSpelling(shortenToSubtitleLine(raw));
    if (!line) return;
    const key = line.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push(line);
  };

  if (Array.isArray(input.hooks)) {
    input.hooks.slice(0, 4).forEach(addCandidate);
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

  // If still fewer than 4 unique lines, guarantee from Auto Detect defaults
  if (parsedCues.length + candidates.length < 4) {
    VIBE_DEFAULT_CAPTIONS['Auto Detect'].forEach(addCandidate);
  }

  const targetCount = Math.max(4, Math.min(6, parsedCues.length + candidates.length));
  const combinedTexts = [
    ...parsedCues.map((c) => c.text),
    ...candidates,
  ].slice(0, targetCount);

  const step = totalSec / Math.max(1, combinedTexts.length);
  return combinedTexts.map((text, idx) => {
    const startSec = idx * step;
    const endSec = Math.min(totalSec, Math.max(startSec + 0.25, (idx + 1) * step));
    return {
      start_time: formatCueSecondsPrecise(startSec),
      end_time: formatCueSecondsPrecise(endSec),
      text,
    };
  });
}
