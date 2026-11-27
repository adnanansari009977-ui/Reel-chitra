import { AutoCaptionCue } from '../types/creator';
import {
  getCaptionContextVisual,
  MatchedCaptionContextVisual,
  selectContextVisualsForCues,
} from './captionContextVisuals';
import {
  findActiveCaptionCue,
  getAdaptiveCaptionLeadSeconds,
  getCaptionStyleVisualSpec,
  getDefaultFocusWordIndex,
  getWordByWordCueState,
  MULTI_POP_PALETTE,
  normalizeCuesToDuration,
  resolveCaptionWordColors,
  VIDEO_ENHANCE_FILTER,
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

  const isPunchHighlight = settings.style === 'punch_highlight';
  const isRedWhite = settings.style === 'red_white';
  const useDualStyling = wordByWord || isPunchHighlight || isRedWhite;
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
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
      visualSpec.letterSpacing;
  }

  const maxLineWidth = canvasWidth * 0.86;
  const indexedWords = wordsToRender.map((word, idx) => {
    const isActive = isMultiPop
      ? true
      : wordByWord
        ? idx === wordState.activeWordIndex
        : (isPunchHighlight || isRedWhite) && idx === fallbackFocusIdx;
    const text =
      isPunchHighlight && isActive
        ? word.toUpperCase()
        : visualSpec.uppercase
          ? word.toUpperCase()
          : word;
    const weight = isPunchHighlight ? (isActive ? 900 : 700) : visualSpec.fontWeight;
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
    return ctx.measureText(' ').width * (isPunchHighlight ? 1.3 : 1.15);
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
    lines = wrapWithFontSize(scaledFontSize);
  }
  ctx.font = buildCanvasFont(scaledFontSize);

  const showVisualStrip = Boolean(contextVisual && !contextVisual.textAlreadyHasEmoji);
  const visualStripHeight = showVisualStrip ? scaledFontSize * 1.24 : 0;

  const lineHeight = scaledFontSize * visualSpec.lineHeight;
  const textBlockHeight = lines.length * lineHeight;

  let blockCenterY: number;
  if (position === 'top') {
    blockCenterY = canvasHeight * 0.1 + visualStripHeight + textBlockHeight / 2;
  } else if (position === 'middle') {
    blockCenterY = canvasHeight * 0.5 + visualStripHeight * 0.35;
  } else {
    blockCenterY = canvasHeight * 0.84 - textBlockHeight / 2;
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
    const elapsedInCue = Math.max(
      0,
      currentTimeSeconds + getAdaptiveCaptionLeadSeconds(1) - cueStart,
    );
    const popProgress = Math.min(1, elapsedInCue / 0.18);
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
    const lineText = lineTokens.map((t) => t.text).join(' ');
    const lineMetrics = ctx.measureText(lineText);

    // Draw background box STRICTLY ONLY when settings.showBackgroundBox === true
    if (showBackgroundBox === true) {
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

    const tokenWidths = lineTokens.map((t) => measureTokenWidth(scaledFontSize, t));
    const totalLineWidth =
      tokenWidths.reduce((sum, w) => sum + w, 0) +
      Math.max(0, lineTokens.length - 1) * spaceWidth;
    let cursorX = canvasWidth / 2 - totalLineWidth / 2;

    lineTokens.forEach((token, tokenIdx) => {
      const wWidth = tokenWidths[tokenIdx];
      const wordCenterX = cursorX + wWidth / 2;

      ctx.save();
      ctx.font = buildCanvasFont(scaledFontSize, token.weight);
      ctx.translate(wordCenterX, y);
      if (token.scale !== 1) {
        ctx.scale(token.scale, token.scale);
      }
      if (!isMultiPop && useDualStyling && !token.isActive) {
        ctx.globalAlpha = wordPalette.restingOpacity;
      }

      // Subtle drop shadow + crisp black outline matching style's stroke weight
      ctx.shadowColor = 'rgba(0, 0, 0, 0.88)';
      ctx.shadowBlur = Math.round(scaledFontSize * visualSpec.shadowBlurRatio);
      ctx.shadowOffsetY = Math.round(scaledFontSize * 0.11);
      ctx.lineWidth = outlineWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#000000';
      ctx.strokeText(token.text, 0, 0);

      // Tight high-contrast contact shadow or luminous neon bloom behind crisp fill
      const resolvedGlow = isMultiPop
        ? multiPopSwatch.glow
        : token.isActive || visualSpec.neonBloom
          ? wordPalette.activeGlow
          : 'rgba(0, 0, 0, 0.94)';
      const resolvedFill = isMultiPop
        ? multiPopSwatch.color
        : useDualStyling
          ? token.isActive
            ? wordPalette.activeColor
            : wordPalette.restingColor
          : textColor;
      ctx.shadowColor = resolvedGlow;
      ctx.shadowBlur =
        isMultiPop || token.isActive || visualSpec.neonBloom
          ? Math.round(
              scaledFontSize *
                (isPunchHighlight && token.isActive
                  ? 0.66
                  : settings.style === 'slant_cyan'
                    ? token.isActive
                      ? 0.6
                      : 0.36
                    : visualSpec.neonBloom
                      ? 0.48
                      : 0.34),
            )
          : Math.round(scaledFontSize * 0.14);
      ctx.shadowOffsetY =
        isMultiPop || token.isActive || visualSpec.neonBloom
          ? 0
          : Math.round(scaledFontSize * 0.06);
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
      await Promise.race([
        Promise.all([
          document.fonts.load('600 32px Montserrat'),
          document.fonts.load('700 32px Montserrat'),
          document.fonts.load('900 32px Montserrat'),
          document.fonts.load('italic 900 32px Montserrat'),
          document.fonts.load('400 32px Anton'),
          document.fonts.load('800 32px "Bricolage Grotesque"'),
          document.fonts.load('700 32px Poppins'),
        ]),
        new Promise((r) => setTimeout(r, 800)),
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

    const renderFrame = () => {
      if (finished) return;
      const renderTime = Math.max(
        0,
        Number.isFinite(video.currentTime) ? video.currentTime : 0,
      );
      drawSourceFrame();
      const active = findActiveCaptionCue(exportCues, renderTime, true, 1);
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
      const pct = Math.min(99, Math.round((renderTime / duration) * 100));
      onProgress?.(pct);

      if (video.ended || renderTime >= duration - 0.03) {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }
      rafId = requestAnimationFrame(renderFrame);
    };

    video.defaultPlaybackRate = 1;
    video.playbackRate = 1;
    video.currentTime = 0;
    video.onended = () => {
      if (!finished && recorder.state !== 'inactive') {
        drawSourceFrame();
        const active = findActiveCaptionCue(exportCues, duration, true, 1);
        if (active) {
          drawCaptionOnCanvas(
            ctx,
            width,
            height,
            active.cue,
            settings,
            duration,
            active.effectiveEndSeconds,
            active.startSeconds,
            settings.showContextVisuals ? (contextVisualsByIndex[active.index] ?? null) : null,
            cueWordOffsets[active.index] ?? 0,
            active.index,
          );
        }
        recorder.stop();
      }
    };

    const startSyncedRecording = () => {
      if (finished) return;
      drawSourceFrame();
      if (recorder.state === 'inactive') {
        recorder.start(250);
      }
      rafId = requestAnimationFrame(renderFrame);
    };

    void video
      .play()
      .then(() => {
        if (audioCtx && audioCtx.state === 'suspended') {
          void audioCtx.resume().catch(() => undefined);
        }
        startSyncedRecording();
      })
      .catch(() => {
        // Retry muted playback if unmuted playback was blocked
        video.muted = true;
        void video
          .play()
          .then(() => {
            startSyncedRecording();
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
