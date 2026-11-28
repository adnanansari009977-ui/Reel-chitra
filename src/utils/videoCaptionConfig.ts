import { AutoCaptionCue, WordTiming } from '../types/creator';

export type VideoCaptionStyleId =
  | 'bold_green'
  | 'multi_pop'
  | 'cobalt_white'
  | 'fire_orange'
  | 'slant_cyan'
  | 'podcast_gold'
  | 'punch_highlight'
  | 'neon_pink';

export type VideoCaptionPosition = 'top' | 'middle' | 'bottom';

export interface VideoCaptionSettings {
  style: VideoCaptionStyleId;
  textColor: string;
  highlightColor: string;
  showBackgroundBox: boolean;
  wordByWord: boolean;
  showContextVisuals: boolean;
  videoEnhance: boolean;
  fontSize: number; // Base reference px on 480px preview height (range 20..56)
  position: VideoCaptionPosition;
}

export const VIDEO_ENHANCE_FILTER = 'brightness(1.06) contrast(1.1) saturate(1.07)';

export interface VideoCaptionStyleOption {
  id: VideoCaptionStyleId;
  label: string;
  badgeLabel: string;
  description: string;
  defaultTextColor: string;
  defaultHighlightColor: string;
}

export const VIDEO_CAPTION_STYLES: VideoCaptionStyleOption[] = [
  {
    id: 'bold_green',
    label: 'Bold Green',
    badgeLabel: 'Wide Block',
    description: 'Big chunky neon green display text + crisp black stroke',
    defaultTextColor: '#65FF3B',
    defaultHighlightColor: '#0F172A',
  },
  {
    id: 'multi_pop',
    label: 'Multi Pop',
    badgeLabel: '1-by-1 Pop',
    description: 'One spoken word at a time in ultra-bright cycling colors',
    defaultTextColor: '#65FF3B',
    defaultHighlightColor: '#0F172A',
  },
  {
    id: 'cobalt_white',
    label: 'Cobalt Blue',
    badgeLabel: 'Small + Blue',
    description: 'Small crisp white words + bright royal dark-blue highlight',
    defaultTextColor: '#2F6BFF',
    defaultHighlightColor: '#0F172A',
  },
  {
    id: 'fire_orange',
    label: 'Blaze Orange',
    badgeLabel: 'Tall Flame',
    description: 'Tall condensed crisp white & fiery electric orange display',
    defaultTextColor: '#FF6B1A',
    defaultHighlightColor: '#0F172A',
  },
  {
    id: 'slant_cyan',
    label: 'Turbo Cyan',
    badgeLabel: 'Italic Pop',
    description: 'Forward-slanted italic display in luminous aqua-cyan glow',
    defaultTextColor: '#00F5FF',
    defaultHighlightColor: '#0F172A',
  },
  {
    id: 'podcast_gold',
    label: 'Podcast Pop',
    badgeLabel: 'Classy Italic',
    description: 'Bold classy editorial italic white + electric mint accent',
    defaultTextColor: '#16F4B8',
    defaultHighlightColor: '#0F172A',
  },
  {
    id: 'punch_highlight',
    label: 'Purple Punch',
    badgeLabel: 'Heavy Combo',
    description: 'Crisp smaller white words + heavy electric purple highlight',
    defaultTextColor: '#9E54FF',
    defaultHighlightColor: '#0F172A',
  },
  {
    id: 'neon_pink',
    label: 'Neon Glow',
    badgeLabel: 'Wide Bloom',
    description: 'Wide-spaced electric pink neon bloom with crisp border',
    defaultTextColor: '#FF389C',
    defaultHighlightColor: '#0F172A',
  },
];

export interface CaptionStyleVisualSpec {
  fontFamily: string;
  fontWeight: number;
  fontStyle: 'normal' | 'italic';
  uppercase: boolean;
  letterSpacing: string;
  lineHeight: number;
  sizeMultiplier: number;
  strokeRatio: number;
  minStrokePx: number;
  shadowBlurRatio: number;
  neonBloom: boolean;
  restingScale: number;
  activeScale: number;
}

export function getCaptionStyleVisualSpec(
  style: VideoCaptionStyleId,
): CaptionStyleVisualSpec {
  switch (style) {
    case 'cobalt_white':
      return {
        fontFamily: '"Montserrat", "Noto Sans Devanagari", system-ui, sans-serif',
        fontWeight: 900,
        fontStyle: 'normal',
        uppercase: false,
        letterSpacing: '-0.015em',
        lineHeight: 1.18,
        sizeMultiplier: 0.92,
        strokeRatio: 0.19,
        minStrokePx: 4,
        shadowBlurRatio: 0.56,
        neonBloom: true,
        restingScale: 0.76,
        activeScale: 1.18,
      };
    case 'fire_orange':
      return {
        fontFamily: '"Anton", "Noto Sans Devanagari", Impact, sans-serif',
        fontWeight: 400,
        fontStyle: 'normal',
        uppercase: true,
        letterSpacing: '0.03em',
        lineHeight: 1.08,
        sizeMultiplier: 1.02,
        strokeRatio: 0.18,
        minStrokePx: 4,
        shadowBlurRatio: 0.46,
        neonBloom: true,
        restingScale: 0.98,
        activeScale: 1.08,
      };
    case 'slant_cyan':
      return {
        fontFamily: '"Montserrat", "Noto Sans Devanagari", system-ui, sans-serif',
        fontWeight: 900,
        fontStyle: 'italic',
        uppercase: true,
        letterSpacing: '0.01em',
        lineHeight: 1.12,
        sizeMultiplier: 0.98,
        strokeRatio: 0.19,
        minStrokePx: 4,
        shadowBlurRatio: 0.56,
        neonBloom: true,
        restingScale: 0.98,
        activeScale: 1.09,
      };
    case 'podcast_gold':
      return {
        fontFamily: '"Playfair Display", "Noto Sans Devanagari", Georgia, serif',
        fontWeight: 800,
        fontStyle: 'italic',
        uppercase: false,
        letterSpacing: '0em',
        lineHeight: 1.15,
        sizeMultiplier: 0.96,
        strokeRatio: 0.14,
        minStrokePx: 3,
        shadowBlurRatio: 0.46,
        neonBloom: true,
        restingScale: 0.98,
        activeScale: 1.09,
      };
    case 'punch_highlight':
      return {
        fontFamily: '"Montserrat", "Noto Sans Devanagari", system-ui, sans-serif',
        fontWeight: 900,
        fontStyle: 'normal',
        uppercase: false,
        letterSpacing: '-0.015em',
        lineHeight: 1.18,
        sizeMultiplier: 0.94,
        strokeRatio: 0.2,
        minStrokePx: 4,
        shadowBlurRatio: 0.62,
        neonBloom: true,
        restingScale: 0.76,
        activeScale: 1.24,
      };
    case 'neon_pink':
      return {
        fontFamily: '"Montserrat", "Noto Sans Devanagari", system-ui, sans-serif',
        fontWeight: 800,
        fontStyle: 'normal',
        uppercase: true,
        letterSpacing: '0.06em',
        lineHeight: 1.15,
        sizeMultiplier: 0.9,
        strokeRatio: 0.12,
        minStrokePx: 3,
        shadowBlurRatio: 0.58,
        neonBloom: true,
        restingScale: 0.98,
        activeScale: 1.08,
      };
    case 'multi_pop':
      return {
        fontFamily: '"Montserrat", "Noto Sans Devanagari", system-ui, sans-serif',
        fontWeight: 900,
        fontStyle: 'normal',
        uppercase: true,
        letterSpacing: '-0.015em',
        lineHeight: 1.12,
        sizeMultiplier: 1.0,
        strokeRatio: 0.22,
        minStrokePx: 5,
        shadowBlurRatio: 0.42,
        neonBloom: true,
        restingScale: 1.0,
        activeScale: 1.05,
      };
    case 'bold_green':
    default:
      return {
        fontFamily: '"Montserrat", "Noto Sans Devanagari", system-ui, sans-serif',
        fontWeight: 900,
        fontStyle: 'normal',
        uppercase: true,
        letterSpacing: '-0.015em',
        lineHeight: 1.12,
        sizeMultiplier: 1.0,
        strokeRatio: 0.22,
        minStrokePx: 5,
        shadowBlurRatio: 0.4,
        neonBloom: false,
        restingScale: 1.0,
        activeScale: 1.08,
      };
  }
}

export interface MultiPopSwatch {
  color: string;
  glow: string;
}

export const MULTI_POP_PALETTE: MultiPopSwatch[] = [
  { color: '#65FF3B', glow: 'rgba(101, 255, 59, 0.55)' },
  { color: '#FFFFFF', glow: 'rgba(255, 255, 255, 0.45)' },
  { color: '#FFD000', glow: 'rgba(255, 208, 0, 0.58)' },
  { color: '#00F5FF', glow: 'rgba(0, 245, 255, 0.58)' },
  { color: '#FF7A1A', glow: 'rgba(255, 122, 26, 0.55)' },
];

export interface ResolvedCaptionWordColors {
  activeColor: string;
  restingColor: string;
  restingOpacity: number;
  activeGlow: string;
}

export function resolveCaptionWordColors(
  settings: VideoCaptionSettings,
): ResolvedCaptionWordColors {
  const tint = settings.textColor.toLowerCase();

  if (settings.style === 'bold_green') {
    const isDefaultGreen = tint === '#65ff3b';
    return {
      activeColor: settings.textColor,
      restingColor: settings.textColor,
      restingOpacity: 1,
      activeGlow: isDefaultGreen
        ? 'rgba(101, 255, 59, 0.44)'
        : 'rgba(255, 255, 255, 0.34)',
    };
  }

  if (settings.style === 'cobalt_white') {
    return {
      activeColor: settings.textColor,
      restingColor: '#FFFFFF',
      restingOpacity: 1,
      activeGlow:
        tint === '#2f6bff' || tint === '#2563eb'
          ? 'rgba(59, 130, 246, 0.9)'
          : 'rgba(255, 255, 255, 0.58)',
    };
  }

  if (settings.style === 'fire_orange') {
    return {
      activeColor: settings.textColor,
      restingColor: '#FFFFFF',
      restingOpacity: 1,
      activeGlow:
        tint === '#ff6b1a' || tint === '#fb923c'
          ? 'rgba(255, 107, 26, 0.8)'
          : 'rgba(255, 255, 255, 0.45)',
    };
  }

  if (
    settings.style === 'slant_cyan' &&
    (tint === '#00f5ff' || tint === '#00f0ff' || tint === '#22d3ee')
  ) {
    return {
      activeColor: '#00F5FF',
      restingColor: '#FFFFFF',
      restingOpacity: 1,
      activeGlow: 'rgba(0, 245, 255, 0.86)',
    };
  }

  if (settings.style === 'podcast_gold') {
    return {
      activeColor: settings.textColor,
      restingColor: '#FFFFFF',
      restingOpacity: 1,
      activeGlow:
        tint === '#16f4b8' || tint === '#ffd000' || tint === '#ffe633'
          ? 'rgba(22, 244, 184, 0.78)'
          : 'rgba(255, 255, 255, 0.46)',
    };
  }

  if (settings.style === 'punch_highlight') {
    return {
      activeColor: settings.textColor,
      restingColor: '#FFFFFF',
      restingOpacity: 1,
      activeGlow:
        tint === '#9e54ff' || tint === '#8b5cf6'
          ? 'rgba(158, 84, 255, 0.9)'
          : 'rgba(255, 255, 255, 0.68)',
    };
  }

  if (settings.style === 'neon_pink' && (tint === '#ff389c' || tint === '#ff4fa3')) {
    return {
      activeColor: '#FF389C',
      restingColor: '#FFFFFF',
      restingOpacity: 1,
      activeGlow: 'rgba(255, 56, 156, 0.78)',
    };
  }

  return {
    activeColor: settings.textColor,
    restingColor: '#FFFFFF',
    restingOpacity: 1,
    activeGlow: 'rgba(255, 255, 255, 0.38)',
  };
}

export function getDefaultFocusWordIndex(words: string[]): number {
  if (words.length === 0) return -1;
  let bestIdx = words.length - 1;
  let bestScore = -1;
  words.forEach((w, i) => {
    const cleanLen = w.replace(/[^\p{L}\p{N}]/gu, '').length;
    if (cleanLen >= bestScore) {
      bestScore = cleanLen;
      bestIdx = i;
    }
  });
  return bestIdx;
}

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
    textColor: '#FFB800',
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
    textColor: '#00F5FF',
    highlightColor: '#0F172A',
  },
  {
    id: 'hot-pink',
    label: 'Hot Pink',
    textColor: '#FF389C',
    highlightColor: '#0F172A',
  },
  {
    id: 'royal-blue',
    label: 'Cobalt Blue',
    textColor: '#2F6BFF',
    highlightColor: '#0F172A',
  },
  {
    id: 'royal-purple',
    label: 'Royal Purple',
    textColor: '#9E54FF',
    highlightColor: '#0F172A',
  },
];

export const DEFAULT_VIDEO_CAPTION_SETTINGS: VideoCaptionSettings = {
  style: 'bold_green',
  textColor: '#65FF3B',
  highlightColor: '#0F172A',
  showBackgroundBox: false,
  wordByWord: true,
  showContextVisuals: true,
  videoEnhance: false,
  fontSize: 36,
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

export function formatSecondsToCueTimestamp(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = safe - mins * 60;
  return `${String(mins).padStart(2, '0')}:${secs.toFixed(2).padStart(5, '0')}`;
}

export function remapWordTimings(
  text: string,
  newStartSec: number,
  newEndSec: number,
  existingWords?: WordTiming[],
): WordTiming[] {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  const safeStart = Math.max(0, newStartSec);
  const safeEnd = Math.max(safeStart + 0.16, newEndSec);

  if (
    existingWords &&
    existingWords.length === tokens.length &&
    existingWords.every((w, i) => w.word === tokens[i])
  ) {
    const oldStart = existingWords[0].start;
    const oldEnd = Math.max(oldStart + 0.16, existingWords[existingWords.length - 1].end);
    if (Math.abs(oldStart - safeStart) < 0.01 && Math.abs(oldEnd - safeEnd) < 0.01) {
      return existingWords;
    }
    const oldSpan = oldEnd - oldStart;
    const newSpan = safeEnd - safeStart;
    return existingWords.map((w, i) => {
      const mappedStart =
        i === 0 ? safeStart : safeStart + ((w.start - oldStart) / oldSpan) * newSpan;
      const mappedEnd =
        i === existingWords.length - 1
          ? safeEnd
          : safeStart + ((w.end - oldStart) / oldSpan) * newSpan;
      return {
        word: w.word,
        start: Number(Math.max(safeStart, mappedStart).toFixed(3)),
        end: Number(Math.min(safeEnd, Math.max(mappedStart + 0.04, mappedEnd)).toFixed(3)),
      };
    });
  }

  const weights = tokens.map((w) => {
    const cleanLen = w.replace(/[^\p{L}\p{N}]/gu, '').length;
    return Math.max(2, cleanLen + 1.4);
  });
  const totalWeight = weights.reduce((s, x) => s + x, 0);
  const span = Math.max(0.16, safeEnd - safeStart);
  const spokenSpan = Math.min(span * 0.94, Math.max(0.16, span * 0.84, tokens.length * 0.22));
  let cum = 0;
  return tokens.map((word, idx) => {
    const startFrac = cum / totalWeight;
    cum += weights[idx];
    const endFrac = cum / totalWeight;
    const wStart = idx === 0 ? safeStart : safeStart + startFrac * spokenSpan;
    const wEnd = idx === tokens.length - 1 ? safeEnd : safeStart + endFrac * spokenSpan;
    return {
      word,
      start: Number(wStart.toFixed(3)),
      end: Number(Math.max(wStart + 0.04, wEnd).toFixed(3)),
    };
  });
}

/**
 * Recalculates and normalizes cue & word boundaries monotonically within [0, targetDurationSec].
 * Scales overflowing or mismatched timelines back to video.duration cleanly without letting captions trail behind.
 */
export function normalizeCuesToDuration(
  cues: AutoCaptionCue[],
  targetDurationSec: number,
  sourceDurationSec?: number,
  anchorStartToZero = false,
): AutoCaptionCue[] {
  if (!cues || cues.length === 0) return cues;
  const hasValidTarget = Number.isFinite(targetDurationSec) && targetDurationSec > 0.3;
  const maxDur = hasValidTarget ? targetDurationSec : 3600;

  const sorted = cues
    .map((cue, idx) => {
      const s = Math.max(0, parseTimestampToSeconds(cue.start_time));
      const e = Math.max(s + 0.18, parseTimestampToSeconds(cue.end_time));
      return { cue, idx, start: s, end: e };
    })
    .sort((a, b) => (a.start !== b.start ? a.start - b.start : a.idx - b.idx));

  let scale = 1;
  let offset = 0;

  if (anchorStartToZero && sorted.length > 0 && sorted[0].start > 0 && sorted[0].start <= 2.0) {
    offset = -sorted[0].start;
  }

  if (
    hasValidTarget &&
    typeof sourceDurationSec === 'number' &&
    Number.isFinite(sourceDurationSec) &&
    sourceDurationSec > 0.5
  ) {
    const ratio = targetDurationSec / sourceDurationSec;
    if (Math.abs(ratio - 1) > 0.01 && ratio >= 0.35 && ratio <= 3.0) {
      scale = ratio;
    }
  } else if (hasValidTarget && sorted.length > 0) {
    const firstStart = Math.max(0, sorted[0].start + offset);
    const lastEnd = Math.max(firstStart + 0.18, sorted[sorted.length - 1].end + offset);
    const hasAudioAlignedWords = sorted.some((s) => s.cue.words && s.cue.words.length > 0);
    if (lastEnd > maxDur + 0.04) {
      // Shift back toward 0s if a late start caused overflow, then compress cleanly to fit maxDur
      if (firstStart > 0.15 && lastEnd - firstStart <= maxDur) {
        offset -= Math.min(firstStart, lastEnd - maxDur);
      } else if (lastEnd - firstStart > maxDur) {
        offset -= firstStart <= 0.5 ? firstStart : 0;
        const shiftedSpan = Math.max(0.2, sorted[sorted.length - 1].end + offset);
        scale = Math.max(0.4, Math.min(1, maxDur / shiftedSpan));
      } else {
        scale = Math.max(0.4, Math.min(1, maxDur / lastEnd));
      }
    } else if (
      !hasAudioAlignedWords &&
      sorted.length >= 2 &&
      lastEnd < maxDur * 0.68 &&
      maxDur > 1.2
    ) {
      // Only stretch non-audio-aligned fallback captions when AI timestamps end well short of clip duration
      const targetEnd = maxDur * 0.94;
      const span = Math.max(0.2, lastEnd - firstStart);
      if (firstStart <= 0.6) {
        offset -= firstStart;
        scale = Math.min(2.6, Math.max(1, targetEnd / Math.max(0.2, lastEnd - firstStart)));
      } else {
        scale = Math.min(2.6, Math.max(1, (targetEnd - firstStart) / span));
      }
    }
  }

  const normalized = sorted.map((item) => {
    const s = Math.max(0, (item.start + offset) * scale);
    const e = Math.max(s + 0.18, (item.end + offset) * scale);
    return { cue: item.cue, idx: item.idx, start: s, end: e };
  });

  for (let i = 0; i < normalized.length; i++) {
    if (i > 0) {
      normalized[i].start = Math.max(normalized[i].start, normalized[i - 1].start + 0.14);
    }
    normalized[i].start = Math.min(Math.max(0, maxDur - 0.16), normalized[i].start);
    if (i > 0) {
      normalized[i - 1].end = Math.min(normalized[i - 1].end, normalized[i].start);
      normalized[i - 1].end = Math.max(
        normalized[i - 1].start + 0.14,
        normalized[i - 1].end,
      );
    }
    normalized[i].end = Math.min(maxDur, Math.max(normalized[i].start + 0.16, normalized[i].end));
  }

  return normalized.map((item) => ({
    start_time: formatSecondsToCueTimestamp(item.start),
    end_time: formatSecondsToCueTimestamp(item.end),
    text: item.cue.text,
    words: remapWordTimings(item.cue.text, item.start, item.end, item.cue.words),
  }));
}

export interface ActiveCaptionMatch {
  cue: AutoCaptionCue;
  index: number;
  startSeconds: number;
  effectiveEndSeconds: number;
}

export const CAPTION_ACTIVE_TIME_LEAD_SECONDS = 0.02;

export function getAdaptiveCaptionLeadSeconds(playbackRate = 1): number {
  const safeRate = Number.isFinite(playbackRate) && playbackRate > 0 ? playbackRate : 1;
  return Math.max(0.015, Math.min(0.06, CAPTION_ACTIVE_TIME_LEAD_SECONDS * safeRate));
}

export function findActiveCaptionCue(
  cues: AutoCaptionCue[],
  currentTimeSeconds: number,
  isPlaying = true,
  playbackRate = 1,
  leadSecondsOverride?: number,
): ActiveCaptionMatch | null {
  if (cues.length === 0) return null;

  const rawT = Math.max(0, Number.isFinite(currentTimeSeconds) ? currentTimeSeconds : 0);
  const lead =
    typeof leadSecondsOverride === 'number' && Number.isFinite(leadSecondsOverride)
      ? Math.max(0, leadSecondsOverride)
      : isPlaying
        ? getAdaptiveCaptionLeadSeconds(playbackRate)
        : 0;
  const t = rawT + lead;

  // Build strictly monotonic non-overlapping windows directly from exact cue start/end seconds
  const windows: Array<{
    cue: AutoCaptionCue;
    index: number;
    start: number;
    effectiveEnd: number;
  }> = [];

  let prevStart = 0;
  for (let i = 0; i < cues.length; i++) {
    const rawStart = Math.max(prevStart, parseTimestampToSeconds(cues[i].start_time));
    const rawEnd = Math.max(rawStart + 0.04, parseTimestampToSeconds(cues[i].end_time));
    prevStart = rawStart;

    const nextStart =
      i < cues.length - 1
        ? Math.max(rawStart + 0.04, parseTimestampToSeconds(cues[i + 1].start_time))
        : rawEnd;

    const effectiveEnd = i < cues.length - 1 ? Math.min(rawEnd, nextStart) : rawEnd;

    windows.push({
      cue: cues[i],
      index: i,
      start: rawStart,
      effectiveEnd: Math.max(rawStart + 0.04, effectiveEnd),
    });
  }

  // Direct currentTime match: move immediately to the next cue as soon as end_time passes or next cue starts,
  // while keeping the final cue active until rawT reaches its end so captions never finish early.
  for (let i = windows.length - 1; i >= 0; i--) {
    const w = windows[i];
    const inWindow =
      i === windows.length - 1
        ? t >= w.start && rawT <= w.effectiveEnd
        : t >= w.start && t < w.effectiveEnd;
    if (inWindow) {
      return {
        cue: w.cue,
        index: w.index,
        startSeconds: w.start,
        effectiveEndSeconds: w.effectiveEnd,
      };
    }
  }

  // Bridge micro-gaps (< 80ms) immediately into the upcoming cue so playback never stalls on a dead frame
  for (let i = 0; i < windows.length - 1; i++) {
    const cur = windows[i];
    const next = windows[i + 1];
    if (t >= cur.effectiveEnd && t < next.start && next.start - cur.effectiveEnd <= 0.08) {
      return {
        cue: next.cue,
        index: next.index,
        startSeconds: next.start,
        effectiveEndSeconds: next.effectiveEnd,
      };
    }
  }

  // When paused at 0s before speech begins, preview cue 0 so creator sees live styling immediately
  if (!isPlaying && rawT < 0.05 && windows.length > 0) {
    return {
      cue: windows[0].cue,
      index: 0,
      startSeconds: windows[0].start,
      effectiveEndSeconds: windows[0].effectiveEnd,
    };
  }

  return null;
}

export interface WordByWordCueState {
  words: string[];
  visibleWords: string[];
  activeWordIndex: number;
}

/**
 * Computes direct audio-locked word progression:
 * - Uses per-word acoustic timestamps (`cue.words`) directly when present (remapping cleanly if boundaries shifted).
 * - Falls back to calibrated syllable-weighted timing scaled to playbackRate when audio word timings are unavailable.
 */
export function getWordByWordCueState(
  cue: AutoCaptionCue,
  currentTimeSeconds: number,
  wordByWordEnabled: boolean,
  isPausedAtStart = false,
  effectiveEndSeconds?: number,
  startSecondsOverride?: number,
  playbackRate = 1,
  leadSecondsOverride?: number,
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

  const startSec =
    typeof startSecondsOverride === 'number' && Number.isFinite(startSecondsOverride)
      ? startSecondsOverride
      : parseTimestampToSeconds(cue.start_time);
  const rawEndSec =
    typeof effectiveEndSeconds === 'number' && Number.isFinite(effectiveEndSeconds)
      ? effectiveEndSeconds
      : parseTimestampToSeconds(cue.end_time);
  const duration = Math.max(0.08, rawEndSec - startSec);
  const lead =
    typeof leadSecondsOverride === 'number' && Number.isFinite(leadSecondsOverride)
      ? Math.max(0, leadSecondsOverride)
      : getAdaptiveCaptionLeadSeconds(playbackRate);
  const effectiveTimeSeconds =
    Math.max(0, Number.isFinite(currentTimeSeconds) ? currentTimeSeconds : 0) + lead;

  // Direct audio-to-word timestamp lookup when WordTiming[] matches the cue's words
  if (
    cue.words &&
    cue.words.length === words.length &&
    cue.words.every((w, i) => w.word === words[i])
  ) {
    const origStart = cue.words[0].start;
    const origEnd = Math.max(origStart + 0.16, cue.words[cue.words.length - 1].end);
    const origSpan = origEnd - origStart;
    const needsRemap =
      Math.abs(origStart - startSec) > 0.02 || Math.abs(origEnd - rawEndSec) > 0.04;

    let revealedCount = 1;
    for (let i = 1; i < cue.words.length; i++) {
      const mappedStart = needsRemap
        ? startSec + ((cue.words[i].start - origStart) / origSpan) * duration
        : cue.words[i].start;
      if (effectiveTimeSeconds >= mappedStart) {
        revealedCount = i + 1;
      } else {
        break;
      }
    }

    const clampedCount = Math.min(words.length, Math.max(1, revealedCount));
    return {
      words,
      visibleWords: words.slice(0, clampedCount),
      activeWordIndex: clampedCount - 1,
    };
  }

  // Fallback syllable-weighted progression evenly spread across spoken portion of cue
  const weights = words.map((w) => {
    const cleanLen = w.replace(/[^\p{L}\p{N}]/gu, '').length;
    return Math.max(2, cleanLen + 1.5);
  });
  const totalWeight = weights.reduce((sum, wt) => sum + wt, 0);

  const estimatedSpokenSpan = Math.max(
    0.16,
    totalWeight * 0.055,
    words.length * 0.24,
  );
  const activeSpan = Math.min(
    duration * 0.88,
    Math.max(0.16, duration * 0.58, estimatedSpokenSpan),
  );
  const elapsed = Math.max(0, effectiveTimeSeconds - startSec);
  const normalizedPos = Math.min(1, elapsed / activeSpan);

  let revealedCount = 1;
  let cumulative = 0;
  for (let i = 0; i < weights.length - 1; i++) {
    cumulative += weights[i];
    const nextWordOnset = cumulative / totalWeight;
    if (normalizedPos >= nextWordOnset) {
      revealedCount = i + 2;
    } else {
      break;
    }
  }

  const clampedCount = Math.min(words.length, Math.max(1, revealedCount));
  return {
    words,
    visibleWords: words.slice(0, clampedCount),
    activeWordIndex: clampedCount - 1,
  };
}
