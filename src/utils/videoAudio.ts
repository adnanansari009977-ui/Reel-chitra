import { AutoCaptionCue, WordTiming } from '../types/creator';
import { parseTimestampToSeconds } from './videoCaptionConfig';

const MAX_SOURCE_BYTES_FOR_AUDIO = 95 * 1024 * 1024;
const MAX_AUDIO_DURATION_SECONDS = 65;
const TARGET_SAMPLE_RATE = 16000;
const ENERGY_FRAME_DURATION_SEC = 0.02;

function writeAsciiString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

function encodeMonoWavBase64(samples: Float32Array, sampleRate: number): string {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  writeAsciiString(view, 0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeAsciiString(view, 8, 'WAVE');
  writeAsciiString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeAsciiString(view, 36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function hasAudibleSignal(samples: Float32Array): boolean {
  let peak = 0;
  const step = Math.max(1, Math.floor(samples.length / 4000));
  for (let i = 0; i < samples.length; i += step) {
    const abs = Math.abs(samples[i]);
    if (abs > peak) peak = abs;
    if (peak > 0.004) return true;
  }
  return false;
}

export interface SpeechSegment {
  startSec: number;
  endSec: number;
  peakRms: number;
}

export interface AudioEnergyProfile {
  frameDurationSec: number;
  durationSec: number;
  rmsFrames: number[];
  noiseFloor: number;
  peakRms: number;
  speechThresh: number;
  firstSpeechSec: number | null;
  speechSegments: SpeechSegment[];
}

export interface ExtractedAudioPayload {
  mimeType: 'audio/wav';
  base64: string;
  durationSeconds: number;
  profile: AudioEnergyProfile;
}

function detectSpeechSegments(
  rmsFrames: number[],
  speechThresh: number,
  frameDurationSec: number,
): SpeechSegment[] {
  if (rmsFrames.length === 0) return [];

  const active = rmsFrames.map((rms) => rms >= speechThresh);

  // Bridge brief consonant/plosive micro-gaps <= 140ms
  const bridgeMaxFrames = Math.max(1, Math.round(0.14 / frameDurationSec));
  let gapStart = -1;
  for (let i = 0; i < active.length; i++) {
    if (!active[i]) {
      if (gapStart === -1) gapStart = i;
    } else {
      if (gapStart > 0 && i - gapStart <= bridgeMaxFrames) {
        for (let g = gapStart; g < i; g++) active[g] = true;
      }
      gapStart = -1;
    }
  }

  // Group contiguous active islands >= 100ms
  const minFrames = Math.max(4, Math.round(0.1 / frameDurationSec));
  const segments: SpeechSegment[] = [];
  let segStart = -1;
  let segPeak = 0;

  for (let i = 0; i <= active.length; i++) {
    const isOn = i < active.length && active[i];
    if (isOn) {
      if (segStart === -1) {
        segStart = i;
        segPeak = rmsFrames[i];
      } else if (rmsFrames[i] > segPeak) {
        segPeak = rmsFrames[i];
      }
    } else if (segStart !== -1) {
      if (i - segStart >= minFrames) {
        let onset = segStart;
        for (let j = segStart - 1; j >= Math.max(0, segStart - 2); j--) {
          if (rmsFrames[j] >= Math.max(0.006, speechThresh * 0.5)) {
            onset = j;
          } else {
            break;
          }
        }
        segments.push({
          startSec: Number((onset * frameDurationSec).toFixed(3)),
          endSec: Number((i * frameDurationSec).toFixed(3)),
          peakRms: segPeak,
        });
      }
      segStart = -1;
      segPeak = 0;
    }
  }

  return segments;
}

export function computeAudioEnergyProfile(
  samples: Float32Array,
  sampleRate: number,
  frameDurationSec = ENERGY_FRAME_DURATION_SEC,
): AudioEnergyProfile {
  const samplesPerFrame = Math.max(1, Math.round(sampleRate * frameDurationSec));
  const rmsFrames: number[] = [];

  for (let start = 0; start < samples.length; start += samplesPerFrame) {
    const end = Math.min(samples.length, start + samplesPerFrame);
    let sumSq = 0;
    for (let i = start; i < end; i++) {
      const s = samples[i];
      sumSq += s * s;
    }
    const count = Math.max(1, end - start);
    rmsFrames.push(Math.sqrt(sumSq / count));
  }

  const durationSec = Number((samples.length / sampleRate).toFixed(3));
  if (rmsFrames.length === 0) {
    return {
      frameDurationSec,
      durationSec,
      rmsFrames: [],
      noiseFloor: 0,
      peakRms: 0,
      speechThresh: 0.015,
      firstSpeechSec: null,
      speechSegments: [],
    };
  }

  const sorted = [...rmsFrames].sort((a, b) => a - b);
  const noiseFloor = sorted[Math.floor(sorted.length * 0.18)] ?? 0;
  const peakRms = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
  const speechThresh = Math.max(
    0.012,
    noiseFloor * 1.9,
    noiseFloor + (peakRms - noiseFloor) * 0.14,
  );

  const speechSegments =
    peakRms > Math.max(0.015, noiseFloor * 1.5)
      ? detectSpeechSegments(rmsFrames, speechThresh, frameDurationSec)
      : [];
  const firstSpeechSec = speechSegments.length > 0 ? speechSegments[0].startSec : null;

  return {
    frameDurationSec,
    durationSec,
    rmsFrames,
    noiseFloor,
    peakRms,
    speechThresh,
    firstSpeechSec,
    speechSegments,
  };
}

function formatSecondsPrecise(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = safe - mins * 60;
  const secsFormatted = secs.toFixed(2).padStart(5, '0');
  return `${String(mins).padStart(2, '0')}:${secsFormatted}`;
}

/**
 * Only snaps a cue start when there is an unmistakable quiet dip (>= 80ms) immediately
 * preceding a speech onset within a tight [-0.24s, +0.16s] window.
 * Never steals timestamps during continuous speech.
 */
function findTightOnsetAcrossPause(
  profile: AudioEnergyProfile,
  targetSec: number,
  minAllowedSec: number,
): number | null {
  const { rmsFrames, frameDurationSec, noiseFloor, peakRms, speechThresh } = profile;
  if (rmsFrames.length < 8) return null;

  // Allow up to -0.55s backward snap onto unmistakable pause-to-speech onset without crossing earlier words
  const minFrame = Math.max(
    4,
    Math.ceil(minAllowedSec / frameDurationSec),
    Math.floor((targetSec - 0.55) / frameDurationSec),
  );
  const maxFrame = Math.min(
    rmsFrames.length - 4,
    Math.ceil((targetSec + 0.06) / frameDurationSec),
  );
  if (minFrame > maxFrame) return null;

  const quietCeiling = Math.max(noiseFloor * 1.6, peakRms * 0.08, speechThresh * 0.6);
  let bestFrame: number | null = null;
  let bestDist = Infinity;

  for (let f = minFrame; f <= maxFrame; f++) {
    const isQuietBefore =
      rmsFrames[f - 4] <= quietCeiling &&
      rmsFrames[f - 3] <= quietCeiling &&
      rmsFrames[f - 2] <= quietCeiling &&
      rmsFrames[f - 1] <= quietCeiling;
    if (!isQuietBefore) continue;

    const isVoicedAfter =
      rmsFrames[f] >= speechThresh &&
      rmsFrames[f + 1] >= speechThresh &&
      rmsFrames[f + 2] >= speechThresh;
    if (!isVoicedAfter) continue;

    const dist = Math.abs(f * frameDurationSec - targetSec);
    if (dist < bestDist) {
      bestDist = dist;
      bestFrame = f;
    }
  }

  if (bestFrame === null) return null;
  return Math.max(minAllowedSec, bestFrame * frameDurationSec);
}

/**
 * Maps words deterministically across the active voiced span of [cueStartSec, cueEndSec].
 * Ensures every word appears while spoken rather than dragging out into trailing silence.
 */
export function buildAudioAlignedWords(
  text: string,
  cueStartSec: number,
  cueEndSec: number,
  profile?: AudioEnergyProfile,
): WordTiming[] {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  const safeStart = Math.max(0, cueStartSec);
  const safeEnd = Math.max(safeStart + 0.14, cueEndSec);

  if (tokens.length === 1) {
    return [{ word: tokens[0], start: Number(safeStart.toFixed(3)), end: Number(safeEnd.toFixed(3)) }];
  }

  const dur = safeEnd - safeStart;
  const charWeights = tokens.map((w) => {
    const cleanLen = w.replace(/[^\p{L}\p{N}]/gu, '').length;
    return Math.max(1.5, cleanLen + 1.0);
  });
  const totalCharWeight = charWeights.reduce((acc, w) => acc + w, 0);

  let effectiveStart = safeStart;
  let effectiveVoicedSpan = Math.min(
    dur * 0.94,
    Math.max(0.16, dur * 0.84, totalCharWeight * 0.062, tokens.length * 0.26),
  );

  const canInspectAudio =
    Boolean(profile) &&
    profile!.rmsFrames.length > 0 &&
    dur >= 0.36 &&
    safeStart < profile!.durationSec - 0.06;

  if (canInspectAudio && profile) {
    const { rmsFrames, frameDurationSec, noiseFloor, peakRms, speechThresh } = profile;
    const fStart = Math.max(0, Math.floor(safeStart / frameDurationSec));
    const fEnd = Math.min(rmsFrames.length - 1, Math.ceil(safeEnd / frameDurationSec));
    const quietFloor = Math.max(noiseFloor * 1.45, peakRms * 0.06, speechThresh * 0.56);

    // Find both first and last active voiced frame inside this cue so leading/trailing pauses don't skew word sync
    let firstVoicedFrame = -1;
    let lastVoicedFrame = fStart;
    let silentRun = 0;
    let hasRealPause = false;
    const minPauseFrames = Math.round(0.12 / frameDurationSec);
    const frameMask: number[] = [];

    for (let f = fStart; f <= fEnd; f++) {
      const voiced = rmsFrames[f] > quietFloor;
      if (voiced) {
        if (firstVoicedFrame === -1) firstVoicedFrame = f;
        lastVoicedFrame = f;
        silentRun = 0;
        frameMask.push(Math.max(0.45, Math.min(1.4, rmsFrames[f] / Math.max(0.01, peakRms * 0.45))));
      } else {
        silentRun++;
        if (silentRun >= minPauseFrames) hasRealPause = true;
        frameMask.push(0.06);
      }
    }

    if (firstVoicedFrame > fStart + 2) {
      const candidateStart = firstVoicedFrame * frameDurationSec;
      if (candidateStart < safeEnd - 0.22) {
        effectiveStart = candidateStart;
      }
    }

    const lastVoicedSec = Math.min(safeEnd, (lastVoicedFrame + 1) * frameDurationSec);
    if (lastVoicedSec >= effectiveStart + 0.16) {
      const activeAudioSpan = lastVoicedSec - effectiveStart;
      if (lastVoicedSec < safeEnd - 0.1) {
        effectiveVoicedSpan = Math.max(0.16, activeAudioSpan);
      } else {
        effectiveVoicedSpan = Math.min(safeEnd - effectiveStart, Math.max(effectiveVoicedSpan, activeAudioSpan * 0.94));
      }
    }

    if (hasRealPause && dur >= 0.65 && frameMask.length >= 4) {
      const cumMass: number[] = [0];
      for (let i = 0; i < frameMask.length; i++) {
        cumMass.push(cumMass[i] + frameMask[i]);
      }
      const totalMass = cumMass[cumMass.length - 1] || 1;

      const timeAtFraction = (frac: number): number => {
        const target = Math.max(0, Math.min(1, frac)) * totalMass;
        for (let i = 1; i < cumMass.length; i++) {
          if (cumMass[i] >= target) {
            const prev = cumMass[i - 1];
            const seg = Math.max(1e-6, cumMass[i] - prev);
            const sub = (target - prev) / seg;
            return Math.max(safeStart, Math.min(safeEnd, (fStart + i - 1 + sub) * frameDurationSec));
          }
        }
        return safeEnd;
      };

      const mapped: WordTiming[] = [];
      let cumChar = 0;
      for (let i = 0; i < tokens.length; i++) {
        const startFrac = cumChar / totalCharWeight;
        cumChar += charWeights[i];
        const endFrac = i === tokens.length - 1 ? 1 : cumChar / totalCharWeight;
        let wStart = i === 0 ? Math.max(safeStart, effectiveStart) : timeAtFraction(startFrac);
        if (i > 0) {
          wStart = Math.max(mapped[i - 1].start + 0.04, wStart);
        }
        const wEnd = i === tokens.length - 1 ? safeEnd : Math.max(wStart + 0.04, timeAtFraction(endFrac));
        mapped.push({
          word: tokens[i],
          start: Number(wStart.toFixed(3)),
          end: Number(Math.min(safeEnd, wEnd).toFixed(3)),
        });
      }
      for (let i = 0; i < mapped.length - 1; i++) {
        mapped[i].end = Number(Math.max(mapped[i].start + 0.04, mapped[i + 1].start).toFixed(3));
      }
      return mapped;
    }
  }

  let cum = 0;
  const result: WordTiming[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const startFrac = cum / totalCharWeight;
    cum += charWeights[i];
    const endFrac = cum / totalCharWeight;
    const wStart = i === 0 ? effectiveStart : effectiveStart + startFrac * effectiveVoicedSpan;
    const wEnd = i === tokens.length - 1 ? safeEnd : effectiveStart + endFrac * effectiveVoicedSpan;
    result.push({
      word: tokens[i],
      start: Number(wStart.toFixed(3)),
      end: Number(Math.max(wStart + 0.04, wEnd).toFixed(3)),
    });
  }
  return result;
}

/**
 * Aligns AI-returned caption cues cleanly to the real video/audio timeline:
 * - Sorts cues chronologically so timestamps never jump backward.
 * - Eliminates late AI startup lag (never pushes cues later with a positive delay).
 * - Corrects slower cumulative AI time-scaling against video duration & speech offset.
 * - Refines cue boundaries backward across pauses onto real spoken onsets.
 */
export function alignCaptionsToAudioProfile(
  cues: AutoCaptionCue[],
  profile: AudioEnergyProfile,
  totalDurationSeconds: number,
): AutoCaptionCue[] {
  if (!cues || cues.length === 0 || profile.rmsFrames.length === 0) {
    return cues;
  }

  const maxDuration =
    Number.isFinite(totalDurationSeconds) && totalDurationSeconds > 0
      ? totalDurationSeconds
      : profile.durationSec;

  // Step 1: Chronological sort
  const sorted = cues
    .map((cue, idx) => {
      const start = Math.max(0, parseTimestampToSeconds(cue.start_time));
      const end = Math.max(start + 0.18, parseTimestampToSeconds(cue.end_time));
      return { cue, idx, start, end };
    })
    .sort((a, b) => (a.start !== b.start ? a.start - b.start : a.idx - b.idx));

  // Step 2: Remove any late startup offset (NEVER apply a positive offset that pushes captions late)
  const aiFirst = sorted[0].start;
  const aiLast = sorted[sorted.length - 1].end;
  let globalOffset = 0;

  if (profile.firstSpeechSec !== null && aiFirst > profile.firstSpeechSec + 0.02) {
    // Pull late AI start back to detected speech onset
    globalOffset = Math.max(-3.0, profile.firstSpeechSec - aiFirst);
  } else if (aiFirst > 0.16) {
    // Even with background music/ambience, detect if audible signal already starts near 0s
    const activeThresh = Math.max(0.008, profile.noiseFloor * 1.45, profile.peakRms * 0.06);
    const maxCheckFrame = Math.min(
      profile.rmsFrames.length - 2,
      Math.ceil(aiFirst / profile.frameDurationSec),
    );
    for (let f = 0; f <= maxCheckFrame; f++) {
      if (profile.rmsFrames[f] >= activeThresh && profile.rmsFrames[f + 1] >= activeThresh) {
        const detectedSec = f * profile.frameDurationSec;
        if (detectedSec < aiFirst - 0.04) {
          globalOffset = Math.max(-3.0, detectedSec - aiFirst);
        }
        break;
      }
    }
  }

  let anchorStart = Math.max(0, aiFirst + globalOffset);
  // Only anchor cue 0 to 0s when speech onset starts immediately (<= 80ms)
  if (anchorStart > 0 && anchorStart <= 0.08 && (profile.firstSpeechSec === null || profile.firstSpeechSec <= 0.08)) {
    globalOffset -= anchorStart;
    anchorStart = 0;
  }

  // Step 3: Prevent lagging AI timestamps from overflowing real speech/video end without stretching into trailing music
  const shiftedLast = Math.max(anchorStart + 0.18, aiLast + globalOffset);
  let targetLast = shiftedLast;
  if (shiftedLast > maxDuration + 0.03) {
    targetLast = maxDuration;
  }
  if (profile.speechSegments.length > 0) {
    const speechEnd = profile.speechSegments[profile.speechSegments.length - 1].endSec;
    if (shiftedLast > speechEnd + 0.12 && speechEnd > anchorStart + 0.6) {
      targetLast = Math.min(targetLast, speechEnd + 0.04);
    } else if (shiftedLast < speechEnd * 0.62 && speechEnd > anchorStart + 0.6) {
      targetLast = Math.min(maxDuration, speechEnd + 0.04);
    }
  } else if (shiftedLast < maxDuration * 0.62 && maxDuration > 1.0) {
    targetLast = maxDuration * 0.94;
  }

  let timeScale = 1;
  const shiftedSpan = shiftedLast - anchorStart;
  if (Math.abs(targetLast - shiftedLast) > 0.04 && shiftedSpan > 0.4) {
    timeScale = Math.max(0.4, Math.min(2.4, (targetLast - anchorStart) / shiftedSpan));
  }

  const mapTime = (rawSec: number): number =>
    Math.max(0, anchorStart + (rawSec + globalOffset - anchorStart) * timeScale);

  // Step 4: Eliminate mid-video drift across pauses and speech segments without pulling cues ahead into earlier words
  const aligned: Array<{ text: string; start: number; end: number }> = [];
  for (let i = 0; i < sorted.length; i++) {
    const item = sorted[i];
    const baseStart = mapTime(item.start);
    const anchoredEnd = Math.max(baseStart + 0.18, mapTime(item.end));
    const spokenDuration = Math.max(0.18, anchoredEnd - baseStart);
    const prevEnd = i > 0 ? aligned[i - 1].end : 0;
    const minAllowedStart = i > 0 ? Math.max(aligned[i - 1].start + 0.14, prevEnd - 0.04) : 0;

    let start = Math.max(minAllowedStart, baseStart);
    if (start < profile.durationSec - 0.1) {
      const snapped = findTightOnsetAcrossPause(profile, start, minAllowedStart);
      if (snapped !== null && snapped <= start + 0.06 && start - snapped <= 0.55) {
        start = snapped;
      } else if (profile.speechSegments.length > 1) {
        // Snap onto an uncovered mid-video speech segment onset if AI drifted behind it
        const uncoveredSeg = profile.speechSegments.find(
          (seg) =>
            seg.startSec >= Math.max(minAllowedStart, prevEnd - 0.04) &&
            seg.startSec <= start - 0.08 &&
            start - seg.startSec <= 0.75,
        );
        if (uncoveredSeg) {
          start = Math.max(minAllowedStart, uncoveredSeg.startSec);
        }
      }
    }

    start = Math.min(Math.max(0, maxDuration - 0.18), Math.max(minAllowedStart, start));
    const shiftedEnd = start < baseStart ? start + spokenDuration : anchoredEnd;
    const end = Math.min(maxDuration, Math.max(start + 0.18, shiftedEnd));

    aligned.push({
      text: item.cue.text,
      start,
      end,
    });
  }

  // Step 5: Enforce strict monotonic non-overlapping progression
  for (let i = 0; i < aligned.length; i++) {
    if (i > 0) {
      aligned[i].start = Math.max(aligned[i].start, aligned[i - 1].start + 0.14);
      aligned[i].start = Math.min(Math.max(0, maxDuration - 0.14), aligned[i].start);
      aligned[i - 1].end = Math.min(aligned[i - 1].end, aligned[i].start);
      aligned[i - 1].end = Math.max(aligned[i - 1].start + 0.14, aligned[i - 1].end);
    }
    aligned[i].end = Math.min(maxDuration, Math.max(aligned[i].start + 0.16, aligned[i].end));
  }

  return aligned.map((item) => ({
    start_time: formatSecondsPrecise(item.start),
    end_time: formatSecondsPrecise(item.end),
    text: item.text,
    words: buildAudioAlignedWords(item.text, item.start, item.end, profile),
  }));
}

/**
 * Extracts and downsamples spoken audio from a video file into a tiny mono WAV
 * so Gemini can produce strict verbatim Hindi/Hinglish/English captions with tight timing.
 * Returns null gracefully if the video is silent, oversized, or unsupported by AudioContext.
 */
export async function extractCompressedAudioWav(
  file: File,
): Promise<ExtractedAudioPayload | null> {
  if (!file || file.size === 0 || file.size > MAX_SOURCE_BYTES_FOR_AUDIO) {
    return null;
  }

  const AudioCtxClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  const OfflineCtxClass =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
      .webkitOfflineAudioContext;

  if (!AudioCtxClass || !OfflineCtxClass) {
    return null;
  }

  let audioCtx: AudioContext | null = null;
  try {
    const arrayBuffer = await file.arrayBuffer();
    audioCtx = new AudioCtxClass();
    const decoded = await audioCtx.decodeAudioData(arrayBuffer);

    if (!decoded || decoded.duration <= 0.25 || decoded.numberOfChannels === 0) {
      return null;
    }

    const clipDuration = Math.min(decoded.duration, MAX_AUDIO_DURATION_SECONDS);
    const frameCount = Math.max(1, Math.ceil(clipDuration * TARGET_SAMPLE_RATE));

    const offlineCtx = new OfflineCtxClass(1, frameCount, TARGET_SAMPLE_RATE);
    const source = offlineCtx.createBufferSource();
    source.buffer = decoded;
    source.connect(offlineCtx.destination);
    source.start(0, 0, clipDuration);

    const rendered = await offlineCtx.startRendering();
    const channelData = rendered.getChannelData(0);

    if (!hasAudibleSignal(channelData)) {
      return null;
    }

    const profile = computeAudioEnergyProfile(channelData, TARGET_SAMPLE_RATE);
    const base64 = encodeMonoWavBase64(channelData, TARGET_SAMPLE_RATE);
    if (!base64 || base64.length > 4_200_000) {
      return null;
    }

    return {
      mimeType: 'audio/wav',
      base64,
      durationSeconds: clipDuration,
      profile,
    };
  } catch {
    // Gracefully fall back to visual keyframe captions if audio track cannot be decoded
    return null;
  } finally {
    if (audioCtx && audioCtx.state !== 'closed') {
      void audioCtx.close().catch(() => undefined);
    }
  }
}
