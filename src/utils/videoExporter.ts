import { AutoCaptionCue } from '../types/creator';
import {
  findActiveCaptionCue,
  getWordByWordCueState,
  VideoCaptionSettings,
} from './videoCaptionConfig';

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function drawCaptionOnCanvas(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  cue: AutoCaptionCue,
  settings: VideoCaptionSettings,
  currentTimeSeconds: number,
) {
  const wordState = getWordByWordCueState(
    cue,
    currentTimeSeconds,
    settings.wordByWord,
    false,
  );
  if (wordState.visibleWords.length === 0) return;

  const {
    textColor,
    highlightColor,
    showBackgroundBox,
    wordByWord,
    fontSize,
    position,
  } = settings;
  const scaledFontSize = Math.max(16, Math.round(canvasHeight * (fontSize / 480)));
  const fontFamily = '"Bricolage Grotesque", "Noto Sans Devanagari", system-ui, sans-serif';

  ctx.save();
  ctx.font = `800 ${scaledFontSize}px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const maxLineWidth = canvasWidth * 0.86;
  const indexedWords = wordState.visibleWords.map((word, idx) => ({
    text: word,
    isActive: wordByWord && idx === wordState.activeWordIndex,
  }));

  type WordToken = { text: string; isActive: boolean };
  const lines: WordToken[][] = [];
  let currentLine: WordToken[] = [];

  for (const token of indexedWords) {
    const candidateText = [...currentLine.map((w) => w.text), token.text].join(' ');
    if (ctx.measureText(candidateText).width > maxLineWidth && currentLine.length > 0) {
      lines.push(currentLine);
      currentLine = [token];
    } else {
      currentLine.push(token);
    }
  }
  if (currentLine.length > 0) lines.push(currentLine);

  const lineHeight = scaledFontSize * 1.32;
  const totalHeight = lines.length * lineHeight;

  let blockCenterY: number;
  if (position === 'top') {
    blockCenterY = canvasHeight * 0.12 + totalHeight / 2;
  } else if (position === 'middle') {
    blockCenterY = canvasHeight * 0.5;
  } else {
    blockCenterY = canvasHeight * 0.86 - totalHeight / 2;
  }

  const startY = blockCenterY - totalHeight / 2;
  const spaceWidth = ctx.measureText(' ').width;
  const outlineWidth = Math.max(3, scaledFontSize * 0.16);

  lines.forEach((lineTokens, idx) => {
    const y = startY + idx * lineHeight + lineHeight / 2;
    const lineText = lineTokens.map((t) => t.text).join(' ');
    const lineMetrics = ctx.measureText(lineText);

    // Draw optional background box ONLY when user explicitly toggles Background Box ON
    if (showBackgroundBox) {
      const padX = scaledFontSize * 0.42;
      const padY = scaledFontSize * 0.2;
      const boxW = lineMetrics.width + padX * 2;
      const boxH = scaledFontSize * 1.18 + padY * 2;
      const boxX = canvasWidth / 2 - boxW / 2;
      const boxY = y - boxH / 2;

      ctx.fillStyle = highlightColor;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
      ctx.shadowBlur = Math.round(scaledFontSize * 0.2);
      ctx.shadowOffsetY = Math.round(scaledFontSize * 0.06);
      drawRoundRect(ctx, boxX, boxY, boxW, boxH, scaledFontSize * 0.24);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
    }

    const tokenWidths = lineTokens.map((t) => ctx.measureText(t.text).width);
    const totalLineWidth =
      tokenWidths.reduce((sum, w) => sum + w, 0) +
      Math.max(0, lineTokens.length - 1) * spaceWidth;
    let cursorX = canvasWidth / 2 - totalLineWidth / 2;

    lineTokens.forEach((token, tokenIdx) => {
      const wWidth = tokenWidths[tokenIdx];
      const wordCenterX = cursorX + wWidth / 2;

      ctx.save();
      ctx.translate(wordCenterX, y);
      if (token.isActive) {
        ctx.scale(1.06, 1.06);
      }

      // Crisp dark black outline + soft drop shadow behind text fill
      ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
      ctx.shadowBlur = Math.round(scaledFontSize * 0.24);
      ctx.shadowOffsetY = Math.round(scaledFontSize * 0.08);
      ctx.lineWidth = outlineWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#000000';
      ctx.strokeText(token.text, 0, 0);

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = textColor;
      ctx.fillText(token.text, 0, 0);
      ctx.restore();

      cursorX += wWidth + spaceWidth;
    });
  });

  ctx.restore();
}

function selectSupportedMimeType(): { mimeType: string; extension: 'webm' | 'mp4' } {
  const candidates: Array<{ mimeType: string; extension: 'webm' | 'mp4' }> = [
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp9', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
    { mimeType: 'video/mp4', extension: 'mp4' },
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: '', extension: 'webm' };
}

export interface ExportCaptionedVideoOptions {
  videoUrl: string;
  cues: AutoCaptionCue[];
  settings: VideoCaptionSettings;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

export async function exportCaptionedVideo(
  options: ExportCaptionedVideoOptions,
): Promise<{ blob: Blob; filename: string }> {
  const { videoUrl, cues, settings, onProgress, signal } = options;

  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Video export is not supported in this browser. Try Chrome or Edge.');
  }

  const video = document.createElement('video');
  video.src = videoUrl;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.crossOrigin = 'anonymous';
  video.preload = 'auto';

  await new Promise<void>((resolve, reject) => {
    const onReady = () => {
      cleanupListeners();
      resolve();
    };
    const onErr = () => {
      cleanupListeners();
      reject(new Error('Could not load source video for export.'));
    };
    const cleanupListeners = () => {
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('error', onErr);
    };
    video.addEventListener('loadeddata', onReady);
    video.addEventListener('error', onErr);
    video.load();
  });

  const rawW = video.videoWidth || 720;
  const rawH = video.videoHeight || 1280;
  const maxEdge = 1080;
  const scale = Math.min(1, maxEdge / Math.max(rawW, rawH));
  const width = Math.max(2, Math.round((rawW * scale) / 2) * 2);
  const height = Math.max(2, Math.round((rawH * scale) / 2) * 2);
  const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 10;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  const canvasStream = canvas.captureStream(30);
  const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

  // Capture audio silently via Web Audio API so exported file preserves original sound without speaker echo
  let audioCtx: AudioContext | null = null;
  try {
    const AudioCtxClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtxClass) {
      audioCtx = new AudioCtxClass();
      const source = audioCtx.createMediaElementSource(video);
      const dest = audioCtx.createMediaStreamDestination();
      source.connect(dest);
      const audioTracks = dest.stream.getAudioTracks();
      if (audioTracks.length > 0) {
        combinedTracks.push(...audioTracks);
      }
    }
  } catch {
    // Proceed with video-only stream if audio routing is unsupported
    video.muted = true;
  }

  const combinedStream = new MediaStream(combinedTracks);
  const { mimeType, extension } = selectSupportedMimeType();
  const recorder = mimeType
    ? new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: 3_500_000 })
    : new MediaRecorder(combinedStream);

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  return new Promise<{ blob: Blob; filename: string }>((resolve, reject) => {
    let rafId = 0;
    let finished = false;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      video.pause();
      video.removeAttribute('src');
      video.load();
      combinedTracks.forEach((t) => t.stop());
      if (audioCtx && audioCtx.state !== 'closed') {
        void audioCtx.close().catch(() => undefined);
      }
      signal?.removeEventListener('abort', handleAbort);
    };

    const handleAbort = () => {
      if (finished) return;
      finished = true;
      if (recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      }
      cleanup();
      reject(new Error('Export cancelled.'));
    };

    if (signal?.aborted) {
      handleAbort();
      return;
    }
    signal?.addEventListener('abort', handleAbort);

    recorder.onstop = () => {
      if (finished) return;
      finished = true;
      const outBlob = new Blob(chunks, {
        type: mimeType || 'video/webm',
      });
      cleanup();
      onProgress?.(100);
      resolve({
        blob: outBlob,
        filename: `reelchitra-captioned.${extension}`,
      });
    };

    recorder.onerror = () => {
      if (finished) return;
      finished = true;
      cleanup();
      reject(new Error('Failed while recording captioned video.'));
    };

    const renderFrame = () => {
      if (finished) return;
      ctx.drawImage(video, 0, 0, width, height);
      const active = findActiveCaptionCue(cues, video.currentTime);
      if (active) {
        drawCaptionOnCanvas(
          ctx,
          width,
          height,
          active.cue,
          settings,
          video.currentTime,
        );
      }
      const pct = Math.min(99, Math.round((video.currentTime / duration) * 100));
      onProgress?.(pct);

      if (video.ended || video.currentTime >= duration - 0.03) {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }
      rafId = requestAnimationFrame(renderFrame);
    };

    video.currentTime = 0;
    video.onended = () => {
      if (!finished && recorder.state !== 'inactive') {
        ctx.drawImage(video, 0, 0, width, height);
        const active = findActiveCaptionCue(cues, duration);
        if (active) {
          drawCaptionOnCanvas(ctx, width, height, active.cue, settings, duration);
        }
        recorder.stop();
      }
    };

    recorder.start(250);
    void video
      .play()
      .then(() => {
        if (audioCtx && audioCtx.state === 'suspended') {
          void audioCtx.resume().catch(() => undefined);
        }
        rafId = requestAnimationFrame(renderFrame);
      })
      .catch(() => {
        // Retry muted playback if unmuted playback was blocked
        video.muted = true;
        void video
          .play()
          .then(() => {
            rafId = requestAnimationFrame(renderFrame);
          })
          .catch((playErr) => {
            if (!finished) {
              finished = true;
              if (recorder.state !== 'inactive') recorder.stop();
              cleanup();
              reject(
                new Error(
                  playErr instanceof Error
                    ? playErr.message
                    : 'Browser blocked video playback for export.',
                ),
              );
            }
          });
      });
  });
}
