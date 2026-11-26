const MAX_SOURCE_BYTES_FOR_AUDIO = 95 * 1024 * 1024;
const MAX_AUDIO_DURATION_SECONDS = 75;
const TARGET_SAMPLE_RATE = 14000;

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

export interface ExtractedAudioPayload {
  mimeType: 'audio/wav';
  base64: string;
  durationSeconds: number;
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
    const decoded = await audioCtx.decodeAudioData(arrayBuffer.slice(0));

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

    const base64 = encodeMonoWavBase64(channelData, TARGET_SAMPLE_RATE);
    if (!base64 || base64.length > 4_200_000) {
      return null;
    }

    return {
      mimeType: 'audio/wav',
      base64,
      durationSeconds: clipDuration,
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
