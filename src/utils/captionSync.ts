export interface CaptionSyncCue {
  id?: string | number;
  start: number | string;
  end: number | string;
  text?: string;
}

export interface NormalizedCaptionCue {
  id: string | number;
  start: number;
  end: number;
  text: string;
}

interface CaptionControllerOptions {
  mediaEl: HTMLMediaElement | null;
  cues: CaptionSyncCue[];
  onCueChange?: (activeCue: NormalizedCaptionCue | null) => void;
  offsetSec?: number;
}

export function parseTimeToSeconds(value: number | string): number {
  if (typeof value === 'number') return value;
  const str = String(value).trim().replace(',', '.');
  const parts = str.split(':').map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return Number(str) || 0;
}

export function normalizeCues(cues: CaptionSyncCue[] = []): NormalizedCaptionCue[] {
  return cues
    .map((cue, index) => ({
      id: cue.id ?? index,
      start: parseTimeToSeconds(cue.start),
      end: parseTimeToSeconds(cue.end),
      text: cue.text ?? '',
    }))
    .filter(
      (cue) =>
        Number.isFinite(cue.start) &&
        Number.isFinite(cue.end) &&
        cue.end > cue.start,
    )
    .sort((a, b) => a.start - b.start);
}

export function createCaptionController({
  mediaEl,
  cues,
  onCueChange,
  offsetSec = 0,
}: CaptionControllerOptions) {
  const normalized = normalizeCues(cues);
  let rafId: number | null = null;
  let lastCue: NormalizedCaptionCue | null = null;
  let hasRenderedInitialCue = false;
  let currentOffset = Number.isFinite(offsetSec) ? offsetSec : 0;

  function findActiveCue(time: number): NormalizedCaptionCue | null {
    let low = 0;
    let high = normalized.length;

    while (low < high) {
      const mid = (low + high) >>> 1;
      if (normalized[mid].start <= time) low = mid + 1;
      else high = mid;
    }

    for (let index = low - 1; index >= 0; index -= 1) {
      const cue = normalized[index];
      if (cue.end < time) break;
      if (time >= cue.start && time <= cue.end) return cue;
    }
    return null;
  }

  function tick() {
    if (!mediaEl) return;

    const active = findActiveCue(mediaEl.currentTime + currentOffset);
    if (!hasRenderedInitialCue || active !== lastCue) {
      hasRenderedInitialCue = true;
      lastCue = active;
      onCueChange?.(active);
    }

    if (!mediaEl.paused && !mediaEl.ended) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  }

  function start() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
    tick();
  }

  function stop() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
  }

  function setOffset(sec: number) {
    currentOffset = Number.isFinite(sec) ? sec : 0;
    hasRenderedInitialCue = false;
    start();
  }

  mediaEl?.addEventListener('play', start);
  mediaEl?.addEventListener('playing', start);
  mediaEl?.addEventListener('seeked', start);
  mediaEl?.addEventListener('ratechange', start);
  mediaEl?.addEventListener('pause', stop);
  mediaEl?.addEventListener('ended', stop);

  tick();

  return {
    setOffset,
    destroy() {
      stop();
      mediaEl?.removeEventListener('play', start);
      mediaEl?.removeEventListener('playing', start);
      mediaEl?.removeEventListener('seeked', start);
      mediaEl?.removeEventListener('ratechange', start);
      mediaEl?.removeEventListener('pause', stop);
      mediaEl?.removeEventListener('ended', stop);
    },
  };
}
