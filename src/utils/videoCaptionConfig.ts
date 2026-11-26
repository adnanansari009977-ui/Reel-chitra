import { AutoCaptionCue } from '../types/creator';

export type VideoCaptionStyleId =
  | 'bold_green'
  | 'clean_white'
  | 'warm_yellow';

export type VideoCaptionPosition = 'top' | 'middle' | 'bottom';

export interface VideoCaptionSettings {
  style: VideoCaptionStyleId;
  textColor: string;
  highlightColor: string;
  showBackgroundBox: boolean;
  wordByWord: boolean;
  fontSize: number; // Base reference px on 480px preview height (range 16..44)
  position: VideoCaptionPosition;
}

export interface VideoCaptionStyleOption {
  id: VideoCaptionStyleId;
  label: string;
  description: string;
  defaultTextColor: string;
  defaultHighlightColor: string;
}

export const VIDEO_CAPTION_STYLES: VideoCaptionStyleOption[] = [
  {
    id: 'bold_green',
    label: 'Bold Green',
    description: 'Viral neon lime bold text + crisp black outline',
    defaultTextColor: '#65FF3B',
    defaultHighlightColor: '#0F172A',
  },
  {
    id: 'clean_white',
    label: 'Clean White',
    description: 'Pure bright white bold text + dark outline',
    defaultTextColor: '#FFFFFF',
    defaultHighlightColor: '#0F172A',
  },
  {
    id: 'warm_yellow',
    label: 'Warm Yellow',
    description: 'High-contrast golden yellow + black outline',
    defaultTextColor: '#FACC15',
    defaultHighlightColor: '#0F172A',
  },
];

export interface BrightColorSwatch {
  id: string;
  label: string;
  textColor: string;
  highlightColor: string;
}

export const BRIGHT_COLOR_SWATCHES: BrightColorSwatch[] = [
  {
    id: 'viral-green',
    label: 'Viral Green',
    textColor: '#65FF3B',
    highlightColor: '#0F172A',
  },
  {
    id: 'clean-white',
    label: 'Crisp White',
    textColor: '#FFFFFF',
    highlightColor: '#0F172A',
  },
  {
    id: 'warm-yellow',
    label: 'Warm Yellow',
    textColor: '#FACC15',
    highlightColor: '#0F172A',
  },
  {
    id: 'saffron-orange',
    label: 'Desi Orange',
    textColor: '#FB923C',
    highlightColor: '#0F172A',
  },
  {
    id: 'electric-cyan',
    label: 'Electric Cyan',
    textColor: '#22D3EE',
    highlightColor: '#0F172A',
  },
  {
    id: 'hot-pink',
    label: 'Hot Pink',
    textColor: '#FB7185',
    highlightColor: '#0F172A',
  },
];

export const DEFAULT_VIDEO_CAPTION_SETTINGS: VideoCaptionSettings = {
  style: 'bold_green',
  textColor: '#65FF3B',
  highlightColor: '#0F172A',
  showBackgroundBox: false,
  wordByWord: true,
  fontSize: 28,
  position: 'bottom',
};

export function parseTimestampToSeconds(raw: string): number {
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

export function findActiveCaptionCue(
  cues: AutoCaptionCue[],
  currentTimeSeconds: number,
): { cue: AutoCaptionCue; index: number } | null {
  if (cues.length === 0) return null;

  const t = Math.max(0, currentTimeSeconds);
  for (let i = 0; i < cues.length; i++) {
    const start = parseTimestampToSeconds(cues[i].start_time);
    const end = parseTimestampToSeconds(cues[i].end_time);
    const isLast = i === cues.length - 1;
    if (t >= start && (t <= end || (isLast && t <= end + 0.45))) {
      return { cue: cues[i], index: i };
    }
  }

  const firstStart = parseTimestampToSeconds(cues[0].start_time);
  if (t < firstStart) {
    // Show first cue right at 0s pause so creator immediately sees live caption styling
    if (t <= 0.08) {
      return { cue: cues[0], index: 0 };
    }
    return null;
  }

  // Allow tiny bridge between adjacent cues to avoid flicker, but clear during real silent pauses
  for (let i = cues.length - 1; i >= 0; i--) {
    const end = parseTimestampToSeconds(cues[i].end_time);
    if (t > end && t - end <= 0.3) {
      return { cue: cues[i], index: i };
    }
  }

  return null;
}

export interface WordByWordCueState {
  words: string[];
  visibleWords: string[];
  activeWordIndex: number;
}

export function getWordByWordCueState(
  cue: AutoCaptionCue,
  currentTimeSeconds: number,
  wordByWordEnabled: boolean,
  isPausedAtStart = false,
): WordByWordCueState {
  const words = cue.text
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) {
    return { words: [], visibleWords: [], activeWordIndex: -1 };
  }

  if (!wordByWordEnabled || words.length === 1 || isPausedAtStart) {
    return {
      words,
      visibleWords: words,
      activeWordIndex: words.length - 1,
    };
  }

  const startSec = parseTimestampToSeconds(cue.start_time);
  const rawEndSec = parseTimestampToSeconds(cue.end_time);
  const duration = Math.max(0.32, rawEndSec - startSec);
  // Reveal all words over 88% of the cue window so the final word stays readable before switching
  const revealWindow = Math.max(0.24, duration * 0.88);
  const elapsed = Math.max(0, currentTimeSeconds - startSec);
  const progress = Math.min(1, elapsed / revealWindow);

  const revealedCount = Math.min(
    words.length,
    Math.max(1, Math.floor(progress * words.length) + 1),
  );

  return {
    words,
    visibleWords: words.slice(0, revealedCount),
    activeWordIndex: revealedCount - 1,
  };
}
