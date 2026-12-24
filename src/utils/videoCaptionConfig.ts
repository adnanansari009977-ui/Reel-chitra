import { AutoCaptionCue, WordTiming } from '../types/creator';

export type VideoCaptionStyleId =
  | 'saffron_glow'
  | 'bold_punchy'
  | 'neon_pop'
  | 'desi_viral'
  | 'high_contrast_box'
  | 'multi_pop'
  | 'cobalt_story'
  | 'vibe_pink';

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
  defaultBackgroundBox: boolean;
}

export const VIDEO_CAPTION_STYLES: VideoCaptionStyleOption[] = [
  {
    id: 'saffron_glow',
    label: 'Saffron Glow',
    badgeLabel: 'Warm Gold',
    description: 'Radiant saffron gold display with crisp white words and dark contrast',
    defaultTextColor: '#FFB800',
    defaultHighlightColor: '#0F172A',
    defaultBackgroundBox: false,
  },
  {
    id: 'bold_punchy',
    label: 'Bold Punchy',
    badgeLabel: 'Heavy Block',
    description: 'Big bold neon green display text with crisp black outline',
    defaultTextColor: '#65FF3B',
    defaultHighlightColor: '#0F172A',
    defaultBackgroundBox: false,
  },
  {
    id: 'neon_pop',
    label: 'Neon Pop',
    badgeLabel: 'Electric Glow',
    description: 'Vibrant electric cyan pop with crisp outline and neon glow',
    defaultTextColor: '#00F5FF',
    defaultHighlightColor: '#0F172A',
    defaultBackgroundBox: false,
  },
  {
    id: 'desi_viral',
    label: 'Desi Viral',
    badgeLabel: 'Slanted Hook',
    description: 'Energetic italic Hinglish style with fiery orange-gold highlight',
    defaultTextColor: '#FF7A1A',
    defaultHighlightColor: '#0F172A',
    defaultBackgroundBox: false,
  },
  {
    id: 'high_contrast_box',
    label: 'High-Contrast Box',
    badgeLabel: 'Solid Backing',
    description: 'Sharp bold caption inside a solid high-contrast backing box',
    defaultTextColor: '#FFFFFF',
    defaultHighlightColor: '#0F172A',
    defaultBackgroundBox: true,
  },
  {
    id: 'multi_pop',
    label: 'Multi-Color Pop',
    badgeLabel: 'Bright Cycle',
    description: 'Dynamic vibrant green, white, gold, cyan & orange pops per word',
    defaultTextColor: '#65FF3B',
    defaultHighlightColor: '#0F172A',
    defaultBackgroundBox: false,
  },
  {
    id: 'cobalt_story',
    label: 'Cobalt Story',
    badgeLabel: 'Mixed Impact',
    description: 'Clean white setup with punchy uppercase cobalt-blue spotlight',
    defaultTextColor: '#2F6BFF',
    defaultHighlightColor: '#0F172A',
    defaultBackgroundBox: false,
  },
  {
    id: 'vibe_pink',
    label: 'Vibe Pink',
    badgeLabel: 'Hot Neon',
    description: 'Expressive slanted hot-pink glow paired with crisp white words',
    defaultTextColor: '#FF389C',
    defaultHighlightColor: '#0F172A',
    defaultBackgroundBox: false,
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
    case 'saffron_glow':
      return {
        fontFamily: '"Montserrat", "Noto Sans Devanagari", system-ui, sans-serif',
        fontWeight: 900,
        fontStyle: 'normal',
        uppercase: true,
        letterSpacing: '0.01em',
        lineHeight: 1.12,
        sizeMultiplier: 0.98,
        strokeRatio: 0.19,
        minStrokePx: 4,
        shadowBlurRatio: 0.5,
        neonBloom: true,
        restingScale: 0.96,
        activeScale: 1.1,
      };
    case 'neon_pop':
      return {
        fontFamily: '"Montserrat", "Noto Sans Devanagari", system-ui, sans-serif',
        fontWeight: 900,
        fontStyle: 'normal',
        uppercase: true,
        letterSpacing: '0.02em',
        lineHeight: 1.14,
        sizeMultiplier: 0.98,
        strokeRatio: 0.18,
        minStrokePx: 4,
        shadowBlurRatio: 0.52,
        neonBloom: true,
        restingScale: 0.96,
        activeScale: 1.1,
      };
    case 'desi_viral':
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
        shadowBlurRatio: 0.46,
        neonBloom: true,
        restingScale: 0.96,
        activeScale: 1.1,
      };
    case 'high_contrast_box':
      return {
        fontFamily: '"Montserrat", "Noto Sans Devanagari", system-ui, sans-serif',
        fontWeight: 800,
        fontStyle: 'normal',
        uppercase: false,
        letterSpacing: '-0.01em',
        lineHeight: 1.2,
        sizeMultiplier: 0.92,
        strokeRatio: 0.1,
        minStrokePx: 2,
        shadowBlurRatio: 0.25,
        neonBloom: false,
        restingScale: 0.98,
        activeScale: 1.06,
      };
    case 'multi_pop':
      return {
        fontFamily: '"Montserrat", "Noto Sans Devanagari", system-ui, sans-serif',
        fontWeight: 900,
        fontStyle: 'normal',
        uppercase: true,
        letterSpacing: '-0.01em',
        lineHeight: 1.12,
        sizeMultiplier: 1.0,
        strokeRatio: 0.2,
        minStrokePx: 4,
        shadowBlurRatio: 0.44,
        neonBloom: true,
        restingScale: 0.96,
        activeScale: 1.09,
      };
    case 'cobalt_story':
      return {
        fontFamily: '"Montserrat", "Noto Sans Devanagari", system-ui, sans-serif',
        fontWeight: 800,
        fontStyle: 'normal',
        uppercase: false,
        letterSpacing: '-0.01em',
        lineHeight: 1.14,
        sizeMultiplier: 0.98,
        strokeRatio: 0.18,
        minStrokePx: 4,
        shadowBlurRatio: 0.48,
        neonBloom: true,
        restingScale: 0.92,
        activeScale: 1.12,
      };
    case 'vibe_pink':
      return {
        fontFamily: '"Montserrat", "Noto Sans Devanagari", system-ui, sans-serif',
        fontWeight: 900,
        fontStyle: 'italic',
        uppercase: true,
        letterSpacing: '0.015em',
        lineHeight: 1.13,
        sizeMultiplier: 0.97,
        strokeRatio: 0.18,
        minStrokePx: 4,
        shadowBlurRatio: 0.5,
        neonBloom: true,
        restingScale: 0.96,
        activeScale: 1.1,
      };
    case 'bold_punchy':
    default:
      return {
        fontFamily: '"Montserrat", "Noto Sans Devanagari", system-ui, sans-serif',
        fontWeight: 900,
        fontStyle: 'normal',
        uppercase: true,
        letterSpacing: '-0.015em',
        lineHeight: 1.12,
        sizeMultiplier: 1.0,
        strokeRatio: 0.21,
        minStrokePx: 4,
        shadowBlurRatio: 0.4,
        neonBloom: false,
        restingScale: 0.98,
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

  if (settings.style === 'neon_pop') {
    return {
      activeColor: settings.textColor,
      restingColor: '#FFFFFF',
      restingOpacity: 0.96,
      activeGlow:
        tint === '#00f5ff'
          ? 'rgba(0, 245, 255, 0.85)'
          : tint === '#ff389c'
            ? 'rgba(255, 56, 156, 0.85)'
            : 'rgba(0, 245, 255, 0.65)',
    };
  }

  if (settings.style === 'desi_viral') {
    return {
      activeColor: settings.textColor,
      restingColor: '#FFFFFF',
      restingOpacity: 0.96,
      activeGlow:
        tint === '#ff7a1a' || tint === '#fb923c'
          ? 'rgba(255, 122, 26, 0.8)'
          : 'rgba(255, 208, 0, 0.68)',
    };
  }

  if (settings.style === 'high_contrast_box') {
    return {
      activeColor: settings.textColor === '#FFFFFF' ? '#FFD000' : settings.textColor,
      restingColor: settings.textColor,
      restingOpacity: 0.96,
      activeGlow: 'rgba(255, 208, 0, 0.48)',
    };
  }

  if (settings.style === 'cobalt_story') {
    return {
      activeColor: settings.textColor,
      restingColor: '#FFFFFF',
      restingOpacity: 0.96,
      activeGlow:
        tint === '#2f6bff' ? 'rgba(59, 130, 246, 0.88)' : 'rgba(59, 130, 246, 0.65)',
    };
  }

  if (settings.style === 'vibe_pink') {
    return {
      activeColor: settings.textColor,
      restingColor: '#FFFFFF',
      restingOpacity: 0.96,
      activeGlow:
        tint === '#ff389c' ? 'rgba(255, 56, 156, 0.86)' : 'rgba(255, 56, 156, 0.65)',
    };
  }

  if (settings.style === 'multi_pop') {
    return {
      activeColor: settings.textColor,
      restingColor: '#FFFFFF',
      restingOpacity: 0.95,
      activeGlow: 'rgba(101, 255, 59, 0.6)',
    };
  }

  if (settings.style === 'saffron_glow') {
    return {
      activeColor: settings.textColor,
      restingColor: '#FFFFFF',
      restingOpacity: 0.96,
      activeGlow:
        tint === '#ffb800' || tint === '#ffd000'
          ? 'rgba(255, 184, 0, 0.86)'
          : 'rgba(255, 184, 0, 0.65)',
    };
  }

  // bold_punchy
  return {
    activeColor: settings.textColor,
    restingColor: settings.textColor,
    restingOpacity: 0.95,
    activeGlow:
      tint === '#65ff3b' ? 'rgba(101, 255, 59, 0.5)' : 'rgba(255, 255, 255, 0.42)',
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
    textColor: '#FF7A1A',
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
  style: 'bold_punchy',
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
  let low = 0;
  let high = windows.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (windows[mid].start <= t) low = mid + 1;
    else high = mid;
  }

  const last = windows[windows.length - 1];
  if (t >= last.start && rawT <= last.effectiveEnd) {
    return {
      cue: last.cue,
      index: last.index,
      startSeconds: last.start,
      effectiveEndSeconds: last.effectiveEnd,
    };
  }

  for (let i = low - 1; i >= 0; i--) {
    const w = windows[i];
    if (w.effectiveEnd < t) break;
    const inWindow = t >= w.start && t < w.effectiveEnd;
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
  const cur = windows[low - 1];
  const next = windows[low];
  if (
    cur &&
    next &&
    t >= cur.effectiveEnd &&
    t < next.start &&
    next.start - cur.effectiveEnd <= 0.08
  ) {
    return {
      cue: next.cue,
      index: next.index,
      startSeconds: next.start,
      effectiveEndSeconds: next.effectiveEnd,
    };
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
    totalWeight * 0.062,
    words.length * 0.26,
  );
  const activeSpan = Math.min(
    duration * 0.94,
    Math.max(0.16, duration * 0.84, estimatedSpokenSpan),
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

export interface PrecomputedCaptionWindow {
  cue: AutoCaptionCue;
  index: number;
  start: number;
  effectiveEnd: number;
  words: string[];
  mappedWordStarts: number[] | null;
  wordOnsets: number[];
  activeSpan: number;
}

export function precomputeCaptionWindows(
  cues: AutoCaptionCue[],
): PrecomputedCaptionWindow[] {
  if (!cues || cues.length === 0) return [];

  const windows: PrecomputedCaptionWindow[] = [];
  let prevStart = 0;

  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i];
    const rawStart = Math.max(prevStart, parseTimestampToSeconds(cue.start_time));
    const rawEnd = Math.max(rawStart + 0.04, parseTimestampToSeconds(cue.end_time));
    prevStart = rawStart;

    const nextStart =
      i < cues.length - 1
        ? Math.max(rawStart + 0.04, parseTimestampToSeconds(cues[i + 1].start_time))
        : rawEnd;

    const effectiveEnd = Math.max(
      rawStart + 0.04,
      i < cues.length - 1 ? Math.min(rawEnd, nextStart) : rawEnd,
    );
    const duration = Math.max(0.08, effectiveEnd - rawStart);

    const words = cue.text.trim().split(/\s+/).filter(Boolean);

    let mappedWordStarts: number[] | null = null;
    if (
      words.length > 1 &&
      cue.words &&
      cue.words.length === words.length &&
      cue.words.every((w, idx) => w.word === words[idx])
    ) {
      const origStart = cue.words[0].start;
      const origEnd = Math.max(origStart + 0.16, cue.words[cue.words.length - 1].end);
      const origSpan = origEnd - origStart;
      const needsRemap =
        Math.abs(origStart - rawStart) > 0.02 || Math.abs(origEnd - effectiveEnd) > 0.04;
      mappedWordStarts = cue.words.map((w) =>
        needsRemap ? rawStart + ((w.start - origStart) / origSpan) * duration : w.start,
      );
    }

    const weights = words.map((w) => {
      const cleanLen = w.replace(/[^\p{L}\p{N}]/gu, '').length;
      return Math.max(2, cleanLen + 1.5);
    });
    const totalWeight = weights.reduce((sum, wt) => sum + wt, 0) || 1;
    const estimatedSpokenSpan = Math.max(
      0.16,
      totalWeight * 0.062,
      words.length * 0.26,
    );
    const activeSpan = Math.min(
      duration * 0.94,
      Math.max(0.16, duration * 0.84, estimatedSpokenSpan),
    );

    const wordOnsets: number[] = [];
    let cumulative = 0;
    for (let j = 0; j < weights.length - 1; j++) {
      cumulative += weights[j];
      wordOnsets.push(cumulative / totalWeight);
    }

    windows.push({
      cue,
      index: i,
      start: rawStart,
      effectiveEnd,
      words,
      mappedWordStarts,
      wordOnsets,
      activeSpan,
    });
  }

  return windows;
}

export function findActiveCaptionCueFast(
  windows: PrecomputedCaptionWindow[],
  currentTimeSeconds: number,
  isPlaying = true,
  playbackRate = 1,
  leadSecondsOverride?: number,
): { window: PrecomputedCaptionWindow; match: ActiveCaptionMatch } | null {
  if (windows.length === 0) return null;

  const rawT = Math.max(0, Number.isFinite(currentTimeSeconds) ? currentTimeSeconds : 0);
  const lead =
    typeof leadSecondsOverride === 'number' && Number.isFinite(leadSecondsOverride)
      ? Math.max(0, leadSecondsOverride)
      : isPlaying
        ? getAdaptiveCaptionLeadSeconds(playbackRate)
        : 0;
  const t = rawT + lead;

  let low = 0;
  let high = windows.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (windows[mid].start <= t) low = mid + 1;
    else high = mid;
  }

  const last = windows[windows.length - 1];
  if (t >= last.start && rawT <= last.effectiveEnd) {
    return {
      window: last,
      match: {
        cue: last.cue,
        index: last.index,
        startSeconds: last.start,
        effectiveEndSeconds: last.effectiveEnd,
      },
    };
  }

  for (let i = low - 1; i >= 0; i--) {
    const w = windows[i];
    if (w.effectiveEnd < t) break;
    const inWindow = t >= w.start && t < w.effectiveEnd;
    if (inWindow) {
      return {
        window: w,
        match: {
          cue: w.cue,
          index: w.index,
          startSeconds: w.start,
          effectiveEndSeconds: w.effectiveEnd,
        },
      };
    }
  }

  const cur = windows[low - 1];
  const next = windows[low];
  if (
    cur &&
    next &&
    t >= cur.effectiveEnd &&
    t < next.start &&
    next.start - cur.effectiveEnd <= 0.08
  ) {
    return {
      window: next,
      match: {
        cue: next.cue,
        index: next.index,
        startSeconds: next.start,
        effectiveEndSeconds: next.effectiveEnd,
      },
    };
  }

  if (!isPlaying && rawT < 0.05) {
    const first = windows[0];
    return {
      window: first,
      match: {
        cue: first.cue,
        index: 0,
        startSeconds: first.start,
        effectiveEndSeconds: first.effectiveEnd,
      },
    };
  }

  return null;
}

export function getWordProgressFast(
  window: PrecomputedCaptionWindow,
  currentTimeSeconds: number,
  wordByWordEnabled: boolean,
  isPausedAtStart: boolean,
  playbackRate = 1,
  leadSecondsOverride?: number,
): { revealedCount: number; activeWordIndex: number } {
  const count = window.words.length;
  if (count === 0) return { revealedCount: 0, activeWordIndex: -1 };
  if (!wordByWordEnabled || count === 1 || isPausedAtStart) {
    return { revealedCount: count, activeWordIndex: count - 1 };
  }

  const lead =
    typeof leadSecondsOverride === 'number' && Number.isFinite(leadSecondsOverride)
      ? Math.max(0, leadSecondsOverride)
      : getAdaptiveCaptionLeadSeconds(playbackRate);
  const effectiveTimeSeconds =
    Math.max(0, Number.isFinite(currentTimeSeconds) ? currentTimeSeconds : 0) + lead;

  if (window.mappedWordStarts) {
    let revealedCount = 1;
    for (let i = 1; i < window.mappedWordStarts.length; i++) {
      if (effectiveTimeSeconds >= window.mappedWordStarts[i]) {
        revealedCount = i + 1;
      } else {
        break;
      }
    }
    const clamped = Math.min(count, Math.max(1, revealedCount));
    return { revealedCount: clamped, activeWordIndex: clamped - 1 };
  }

  const elapsed = Math.max(0, effectiveTimeSeconds - window.start);
  const normalizedPos = Math.min(1, elapsed / window.activeSpan);
  let revealedCount = 1;
  for (let i = 0; i < window.wordOnsets.length; i++) {
    if (normalizedPos >= window.wordOnsets[i]) {
      revealedCount = i + 2;
    } else {
      break;
    }
  }
  const clamped = Math.min(count, Math.max(1, revealedCount));
  return { revealedCount: clamped, activeWordIndex: clamped - 1 };
}
