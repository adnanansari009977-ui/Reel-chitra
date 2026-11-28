import { AutoCaptionCue } from '../types/creator';
import {
  getCaptionContextVisual,
  MatchedCaptionContextVisual,
  selectContextVisualsForCues,
} from './captionContextVisuals';
import {
  findActiveCaptionCue,
  getCaptionStyleVisualSpec,
  getDefaultFocusWordIndex,
  getWordByWordCueState,
  MULTI_POP_PALETTE,
  normalizeCuesToDuration,
  resolveCaptionWordColors,
  VIDEO_ENHANCE_FILTER,
  VideoCaptionSettings,
} from './videoCaptionConfig';

function formatCanvasLetterSpacing(raw: string, fontSizePx: number): string {
  const trimmed = raw.trim();
  if (trimmed.endsWith('em')) {
    const emVal = Number.parseFloat(trimmed.slice(0, -2));
    if (Number.isFinite(emVal)) {
      return `${(emVal * fontSizePx).toFixed(2)}px`;
    }
  }
  return trimmed;
}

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
  effectiveEndSeconds?: number,
  startSecondsOverride?: number,
  contextVisualOverride?: MatchedCaptionContextVisual | null,
  globalWordOffset = 0,
  cueIndex = 0,
) {
  const wordState = getWordByWordCueState(
    cue,
    currentTimeSeconds,
    settings.wordByWord,
    false,
    effectiveEndSeconds,
    startSecondsOverride,
    1,
    0,
  );
  if (wordState.words.length === 0) return;

  const {
    textColor,
    highlightColor,
    showBackgroundBox,
    wordByWord,
    showContextVisuals,
    fontSize,
    position,
  } = settings;
  const isMultiPop = settings.style === 'multi_pop';
  const activeMultiWordIdx = wordByWord
    ? Math.max(0, Math.min(wordState.words.length - 1, wordState.activeWordIndex))
    : 0;
  const wordsToRender = isMultiPop
    ? wordByWord
      ? [wordState.words[activeMultiWordIdx]]
      : wordState.words.slice(0, 2)
    : wordState.visibleWords;
  if (wordsToRender.length === 0) return;

  const multiPopStepIndex = wordByWord ? globalWordOffset + activeMultiWordIdx : cueIndex;
  const multiPopSwatch = MULTI_POP_PALETTE[multiPopStepIndex % MULTI_POP_PALETTE.length];

  const isComboFocus =
    settings.style === 'punch_highlight' || settings.style === 'cobalt_white';
  const isPodcastOrFire =
    settings.style === 'podcast_gold' || settings.style === 'fire_orange';
  const useDualStyling = wordByWord || isComboFocus || isPodcastOrFire;
  const fallbackFocusIdx = getDefaultFocusWordIndex(wordsToRender);

  const visualSpec = getCaptionStyleVisualSpec(settings.style);
  let scaledFontSize = Math.max(
    16,
    Math.round(canvasHeight * (fontSize / 480) * visualSpec.sizeMultiplier),
  );
  const fontFamily = visualSpec.fontFamily;
  const fontStylePrefix = visualSpec.fontStyle === 'italic' ? 'italic ' : '';
  const buildCanvasFont = (size: number, weight = visualSpec.fontWeight) =>
    `${fontStylePrefix}${weight} ${size}px ${fontFamily}`;
  const wordPalette = resolveCaptionWordColors(settings);

  const contextVisual = showContextVisuals
    ? contextVisualOverride !== undefined
      ? contextVisualOverride
      : getCaptionContextVisual(cue.text)
    : null;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const applyLetterSpacing = (sizePx: number) => {
    if ('letterSpacing' in ctx) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
        formatCanvasLetterSpacing(visualSpec.letterSpacing, sizePx);
    }
  };
  applyLetterSpacing(scaledFontSize);

  const maxLineWidth = canvasWidth * 0.86;
  const indexedWords = wordsToRender.map((word, idx) => {
    const isActive = isMultiPop
      ? true
      : wordByWord
        ? idx === wordState.activeWordIndex
        : (isComboFocus || isPodcastOrFire) && idx === fallbackFocusIdx;
    const text =
      isComboFocus && isActive
        ? word.toUpperCase()
        : visualSpec.uppercase
          ? word.toUpperCase()
          : word;
    const weight = isComboFocus ? (isActive ? 900 : 700) : visualSpec.fontWeight;
    const scale = isMultiPop
      ? visualSpec.activeScale
      : useDualStyling
        ? isActive
          ? visualSpec.activeScale
          : visualSpec.restingScale
        : 1;
    return { text, isActive, weight, scale };
  });

  type WordToken = { text: string; isActive: boolean; weight: number; scale: number };
  const measureTokenWidth = (baseSize: number, token: WordToken) => {
    ctx.font = buildCanvasFont(baseSize, token.weight);
    return ctx.measureText(token.text).width * token.scale;
  };
  const spaceMeasure = (baseSize: number) => {
    ctx.font = buildCanvasFont(baseSize);
    return ctx.measureText(' ').width * (isComboFocus ? 1.3 : 1.15);
  };
  const wrapWithFontSize = (size: number): WordToken[][] => {
    const sp = spaceMeasure(size);
    const wrapped: WordToken[][] = [];
    let currentLine: WordToken[] = [];
    let currentWidth = 0;
    for (const token of indexedWords) {
      const tokenW = measureTokenWidth(size, token);
      const nextWidth = currentLine.length === 0 ? tokenW : currentWidth + sp + tokenW;
      if (nextWidth > maxLineWidth && currentLine.length > 0) {
        wrapped.push(currentLine);
        currentLine = [token];
        currentWidth = tokenW;
      } else {
        currentLine.push(token);
        currentWidth = nextWidth;
      }
    }
    if (currentLine.length > 0) wrapped.push(currentLine);
    return wrapped;
  };

  let lines = wrapWithFontSize(scaledFontSize);
  for (let step = 0; step < 4 && lines.length > 2 && scaledFontSize > 16; step++) {
    scaledFontSize = Math.max(16, Math.floor(scaledFontSize * 0.86));
    applyLetterSpacing(scaledFontSize);
    lines = wrapWithFontSize(scaledFontSize);
  }
  ctx.font = buildCanvasFont(scaledFontSize);

  const showVisualStrip = Boolean(contextVisual && !contextVisual.textAlreadyHasEmoji);
  const visualStripHeight = showVisualStrip ? scaledFontSize * 1.24 : 0;

  const lineHeight = scaledFontSize * visualSpec.lineHeight;
  const textBlockHeight = lines.length * lineHeight;

  let blockCenterY: number;
  if (position === 'top') {
    blockCenterY = canvasHeight * 0.07 + visualStripHeight + textBlockHeight / 2;
  } else if (position === 'middle') {
    blockCenterY = canvasHeight * 0.5 + visualStripHeight * 0.35;
  } else {
    blockCenterY = canvasHeight * 0.80 - textBlockHeight / 2;
  }

  // Clamp vertically so text + context emoji NEVER leaves top or bottom edge of the video frame
  const minCenterY = canvasHeight * 0.06 + visualStripHeight + textBlockHeight / 2;
  const maxCenterY = canvasHeight * 0.92 - textBlockHeight / 2;
  if (minCenterY <= maxCenterY) {
    blockCenterY = Math.max(minCenterY, Math.min(maxCenterY, blockCenterY));
  }

  const startY = blockCenterY - textBlockHeight / 2;
  const spaceWidth = spaceMeasure(scaledFontSize);
  const outlineWidth = Math.max(
    visualSpec.minStrokePx + 1,
    scaledFontSize * visualSpec.strokeRatio,
  );

  // Draw context-matched emoji cleanly above active chunk with subtle smooth pop-in animation
  if (contextVisual && !contextVisual.textAlreadyHasEmoji) {
    const emojiFontSize = Math.round(scaledFontSize * 1.18);
    const cueStart =
      typeof startSecondsOverride === 'number' && Number.isFinite(startSecondsOverride)
        ? startSecondsOverride
        : 0;
    const elapsedInCue = Math.max(0, currentTimeSeconds - cueStart);
    const popProgress = Math.min(1, elapsedInCue / 0.14);
    const popScale =
      popProgress < 0.7
        ? 0.74 + (popProgress / 0.7) * 0.32
        : 1.06 - ((popProgress - 0.7) / 0.3) * 0.06;
    const popOffsetY = (1 - popProgress) * scaledFontSize * 0.18;
    const stripY = startY - scaledFontSize * 0.68 + popOffsetY;

    ctx.save();
    ctx.translate(canvasWidth / 2, stripY);
    ctx.scale(popScale, popScale);
    ctx.globalAlpha = Math.min(1, 0.2 + popProgress * 0.8);
    ctx.font = `600 ${emojiFontSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = Math.round(scaledFontSize * 0.28);
    ctx.shadowOffsetY = Math.round(scaledFontSize * 0.08);
    ctx.fillText(contextVisual.emoji, 0, 0);
    ctx.restore();
  }

  lines.forEach((lineTokens, idx) => {
    const y = startY + idx * lineHeight + lineHeight / 2;
    const tokenWidths = lineTokens.map((t) => measureTokenWidth(scaledFontSize, t));
    const totalLineWidth =
      tokenWidths.reduce((sum, w) => sum + w, 0) +
      Math.max(0, lineTokens.length - 1) * spaceWidth;

    // Draw background box STRICTLY ONLY when settings.showBackgroundBox === true
    if (showBackgroundBox === true) {
      const padX = scaledFontSize * 0.42;
      const padY = scaledFontSize * 0.2;
      const boxW = totalLineWidth + padX * 2;
      const boxH = scaledFontSize * 1.18 + padY * 2;
      const boxX = canvasWidth / 2 - boxW / 2;
      const boxY = y - boxH / 2;

      ctx.fillStyle = highlightColor;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
      ctx.shadowBlur = Math.round(scaledFontSize * 0.22);
      ctx.shadowOffsetY = Math.round(scaledFontSize * 0.06);
      drawRoundRect(ctx, boxX, boxY, boxW, boxH, scaledFontSize * 0.24);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
    }

    let cursorX = canvasWidth / 2 - totalLineWidth / 2;

    lineTokens.forEach((token, tokenIdx) => {
      const wWidth = tokenWidths[tokenIdx];
      const wordCenterX = cursorX + wWidth / 2;

      ctx.save();
      ctx.font = buildCanvasFont(scaledFontSize, token.weight);
      applyLetterSpacing(scaledFontSize);
      ctx.translate(wordCenterX, y);
      if (token.scale !== 1) {
        ctx.scale(token.scale, token.scale);
      }
      if (!isMultiPop && useDualStyling && !token.isActive) {
        ctx.globalAlpha = wordPalette.restingOpacity;
      }

      const resolvedGlow = isMultiPop
        ? multiPopSwatch.glow
        : token.isActive || visualSpec.neonBloom
          ? settings.style === 'slant_cyan' && !token.isActive
            ? 'rgba(0, 245, 255, 0.5)'
            : wordPalette.activeGlow
          : 'rgba(0, 0, 0, 0.94)';
      const resolvedFill = isMultiPop
        ? multiPopSwatch.color
        : useDualStyling
          ? token.isActive
            ? wordPalette.activeColor
            : wordPalette.restingColor
          : textColor;
      const glowRadius = Math.round(
        scaledFontSize *
          (isComboFocus && token.isActive
            ? 0.68
            : settings.style === 'slant_cyan'
              ? token.isActive
                ? 0.62
                : 0.38
              : visualSpec.neonBloom
                ? 0.5
                : 0.36),
      );

      ctx.lineWidth = outlineWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.miterLimit = 2;

      // Pass 1: Luminous outer bloom radiating outside the outline (matching CSS text-shadow glow)
      if (isMultiPop || token.isActive || visualSpec.neonBloom) {
        ctx.shadowColor = resolvedGlow;
        ctx.shadowBlur = glowRadius;
        ctx.shadowOffsetY = 0;
        ctx.strokeStyle = '#000000';
        ctx.strokeText(token.text, 0, 0);
      }

      // Pass 2: Crisp solid black outline + deep contact drop shadow
      ctx.shadowColor = 'rgba(0, 0, 0, 0.96)';
      ctx.shadowBlur = Math.round(scaledFontSize * visualSpec.shadowBlurRatio);
      ctx.shadowOffsetY = Math.round(scaledFontSize * 0.11);
      ctx.strokeStyle = '#000000';
      ctx.strokeText(token.text, 0, 0);

      // Pass 3: Pure, vibrant un-muddied color fill matching live CSS preview
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = resolvedFill;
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

  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      const activeSpec = getCaptionStyleVisualSpec(settings.style);
      const activePrefix = activeSpec.fontStyle === 'italic' ? 'italic ' : '';
      await Promise.race([
        Promise.all([
          document.fonts.ready,
          document.fonts.load(`${activePrefix}${activeSpec.fontWeight} 36px ${activeSpec.fontFamily}`),
          document.fonts.load('600 32px Montserrat'),
          document.fonts.load('700 32px Montserrat'),
          document.fonts.load('800 32px Montserrat'),
          document.fonts.load('900 32px Montserrat'),
          document.fonts.load('italic 900 32px Montserrat'),
          document.fonts.load('400 32px Anton'),
          document.fonts.load('italic 800 32px "Playfair Display"'),
          document.fonts.load('700 32px "Noto Sans Devanagari"'),
          document.fonts.load('700 32px Poppins'),
        ]),
        new Promise((r) => setTimeout(r, 2500)),
      ]);
    } catch {
      // Proceed cleanly with fallback display font if font preload fails
    }
  }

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
    ? new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: 5_000_000 })
    : new MediaRecorder(combinedStream);

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  return new Promise<{ blob: Blob; filename: string }>((resolve, reject) => {
    type VideoWithVfc = HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number }) => void) => number;
      cancelVideoFrameCallback?: (id: number) => void;
    };
    const typedVideo = video as VideoWithVfc;
    let rafId = 0;
    let vfcId: number | null = null;
    let finished = false;
    let stopScheduled = false;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (vfcId !== null && typeof typedVideo.cancelVideoFrameCallback === 'function') {
        typedVideo.cancelVideoFrameCallback(vfcId);
      }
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

    const drawSourceFrame = () => {
      if ('filter' in ctx) {
        ctx.filter = settings.videoEnhance ? VIDEO_ENHANCE_FILTER : 'none';
      }
      ctx.drawImage(video, 0, 0, width, height);
      if ('filter' in ctx) {
        ctx.filter = 'none';
      }
    };

    const exportCues = normalizeCuesToDuration(cues, duration);
    const contextVisualsByIndex = settings.showContextVisuals
      ? selectContextVisualsForCues(exportCues)
      : [];
    const cueWordOffsets: number[] = [];
    let runningWordCount = 0;
    for (const cue of exportCues) {
      cueWordOffsets.push(runningWordCount);
      runningWordCount += cue.text.trim().split(/\s+/).filter(Boolean).length;
    }

    const paintFrameAtTime = (frameTimeSec: number) => {
      const renderTime = Math.max(0, Number.isFinite(frameTimeSec) ? frameTimeSec : 0);
      drawSourceFrame();
      const active = findActiveCaptionCue(exportCues, renderTime, true, 1, 0);
      if (active) {
        drawCaptionOnCanvas(
          ctx,
          width,
          height,
          active.cue,
          settings,
          renderTime,
          active.effectiveEndSeconds,
          active.startSeconds,
          settings.showContextVisuals ? (contextVisualsByIndex[active.index] ?? null) : null,
          cueWordOffsets[active.index] ?? 0,
          active.index,
        );
      }
      return renderTime;
    };

    const scheduleStop = () => {
      if (stopScheduled || finished) return;
      stopScheduled = true;
      paintFrameAtTime(duration);
      window.setTimeout(() => {
        if (!finished && recorder.state !== 'inactive') {
          recorder.stop();
        }
      }, 60);
    };

    const renderFrame = (exactMediaTime?: number) => {
      if (finished || stopScheduled) return;
      const candidateTime =
        typeof exactMediaTime === 'number' && Number.isFinite(exactMediaTime)
          ? exactMediaTime
          : video.currentTime;
      const renderTime = paintFrameAtTime(candidateTime);
      const pct = Math.min(99, Math.round((renderTime / duration) * 100));
      onProgress?.(pct);

      if (video.ended || renderTime >= duration - 0.03) {
        scheduleStop();
        return;
      }
      rafId = requestAnimationFrame(() => renderFrame());
    };

    const hookVideoFrameCallback = () => {
      if (typeof typedVideo.requestVideoFrameCallback !== 'function') return;
      const onVfc = (_now: number, meta: { mediaTime: number }) => {
        if (finished || stopScheduled) return;
        paintFrameAtTime(meta.mediaTime);
        const pct = Math.min(99, Math.round((meta.mediaTime / duration) * 100));
        onProgress?.(pct);
        if (video.ended || meta.mediaTime >= duration - 0.03) {
          scheduleStop();
          return;
        }
        vfcId = typedVideo.requestVideoFrameCallback!(onVfc);
      };
      vfcId = typedVideo.requestVideoFrameCallback(onVfc);
    };

    video.defaultPlaybackRate = 1;
    video.playbackRate = 1;
    video.onended = () => {
      scheduleStop();
    };

    const beginSyncedCapture = async () => {
      if (finished) return;

      // Ensure video is cleanly rewound to frame 0 before starting MediaRecorder
      if (Math.abs(video.currentTime) > 0.02) {
        await new Promise<void>((resSeek) => {
          let settledSeek = false;
          const finishSeek = () => {
            if (settledSeek) return;
            settledSeek = true;
            video.removeEventListener('seeked', finishSeek);
            resSeek();
          };
          video.addEventListener('seeked', finishSeek, { once: true });
          window.setTimeout(finishSeek, 500);
          video.currentTime = 0;
        });
      }

      // Resume AudioContext BEFORE video.play() so audio and video tracks start aligned at t=0
      if (audioCtx && audioCtx.state === 'suspended') {
        await Promise.race([
          audioCtx.resume().catch(() => undefined),
          new Promise<void>((r) => setTimeout(r, 300)),
        ]);
      }

      paintFrameAtTime(0);

      const startPlaybackLoops = () => {
        if (finished) return;
        if (recorder.state === 'inactive') {
          recorder.start(100);
        }
        if (typeof typedVideo.requestVideoFrameCallback === 'function') {
          hookVideoFrameCallback();
        } else {
          rafId = requestAnimationFrame(() => renderFrame());
        }
      };

      try {
        await video.play();
        startPlaybackLoops();
      } catch {
        video.muted = true;
        try {
          await video.play();
          startPlaybackLoops();
        } catch (playErr) {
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
        }
      }
    };

    void beginSyncedCapture();
  });
}
