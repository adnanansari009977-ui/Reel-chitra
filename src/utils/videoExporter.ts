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
  const wordsToRender = wordState.visibleWords;
  if (wordsToRender.length === 0) return;

  const isMultiPop = settings.style === 'multi_pop';
  const isCobaltStory = settings.style === 'cobalt_story';
  const isDualAccentStyle =
    settings.style === 'saffron_glow' ||
    settings.style === 'neon_pop' ||
    settings.style === 'desi_viral' ||
    settings.style === 'high_contrast_box' ||
    isCobaltStory ||
    settings.style === 'vibe_pink';
  const useDualStyling = wordByWord || isDualAccentStyle || isMultiPop;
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
    const isActive = wordByWord
      ? idx === wordState.activeWordIndex
      : (isDualAccentStyle || isMultiPop) && idx === fallbackFocusIdx;
    const text =
      isCobaltStory && isActive
        ? word.toUpperCase()
        : visualSpec.uppercase
          ? word.toUpperCase()
          : word;
    const weight = isCobaltStory ? (isActive ? 900 : 700) : visualSpec.fontWeight;
    const scale = useDualStyling
      ? isActive
        ? visualSpec.activeScale
        : visualSpec.restingScale
      : 1;
    return { text, isActive, weight, scale, wordIndex: idx };
  });

  type WordToken = {
    text: string;
    isActive: boolean;
    weight: number;
    scale: number;
    wordIndex: number;
  };
  const measureTokenWidth = (baseSize: number, token: WordToken) => {
    ctx.font = buildCanvasFont(baseSize, token.weight);
    return ctx.measureText(token.text).width * token.scale;
  };
  const spaceMeasure = (baseSize: number) => {
    ctx.font = buildCanvasFont(baseSize);
    return ctx.measureText(' ').width * 1.18;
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
  for (let step = 0; step < 12 && lines.length > 2 && scaledFontSize > 10; step++) {
    scaledFontSize = Math.max(10, Math.floor(scaledFontSize * 0.88));
    applyLetterSpacing(scaledFontSize);
    lines = wrapWithFontSize(scaledFontSize);
  }
  if (lines.length > 2) {
    lines = lines.slice(0, 2);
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

      const multiSwatch = isMultiPop
        ? MULTI_POP_PALETTE[(cueIndex + token.wordIndex) % MULTI_POP_PALETTE.length]
        : null;
      const resolvedGlow = multiSwatch
        ? multiSwatch.glow
        : token.isActive || visualSpec.neonBloom
          ? wordPalette.activeGlow
          : 'rgba(0, 0, 0, 0.94)';
      const resolvedFill = multiSwatch
        ? multiSwatch.color
        : useDualStyling
          ? token.isActive
            ? wordPalette.activeColor
            : wordPalette.restingColor
          : textColor;
      const glowRadius = Math.round(
        scaledFontSize * (visualSpec.neonBloom || isMultiPop ? 0.5 : 0.36),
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

function readEbmlVint(
  bytes: Uint8Array,
  offset: number,
  keepMarkerBit = false,
): { value: number; length: number } | null {
  if (offset >= bytes.length) return null;
  const first = bytes[offset];
  if (first === 0) return null;

  let length = 1;
  let mask = 0x80;
  while (length <= 8 && (first & mask) === 0) {
    mask >>= 1;
    length += 1;
  }
  if (length > 8 || offset + length > bytes.length) return null;

  if (keepMarkerBit) {
    let val = first;
    for (let i = 1; i < length; i++) {
      val = val * 256 + bytes[offset + i];
    }
    return { value: val, length };
  }

  let val = first & (mask - 1);
  let allOnes = val === mask - 1;
  for (let i = 1; i < length; i++) {
    const b = bytes[offset + i];
    if (b !== 0xff) allOnes = false;
    val = val * 256 + b;
  }
  return { value: allOnes ? -1 : val, length };
}

function encodeEbmlSizeVint(size: number, byteLength: number): Uint8Array {
  const out = new Uint8Array(byteLength);
  let v = size;
  for (let i = byteLength - 1; i >= 0; i--) {
    out[i] = v & 0xff;
    v = Math.floor(v / 256);
  }
  const marker = 1 << (8 - byteLength);
  out[0] |= marker;
  return out;
}

export async function patchWebmDuration(blob: Blob, durationMs: number): Promise<Blob> {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return blob;
  try {
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    // Quick check for EBML header (0x1A 0x45 0xDF 0xA3)
    if (
      bytes.length < 32 ||
      bytes[0] !== 0x1a ||
      bytes[1] !== 0x45 ||
      bytes[2] !== 0xdf ||
      bytes[3] !== 0xa3
    ) {
      return blob;
    }

    const ebmlSize = readEbmlVint(bytes, 4, false);
    if (!ebmlSize || ebmlSize.value < 0) return blob;
    let cursor = 4 + ebmlSize.length + ebmlSize.value;

    // Expect Segment (0x18 0x53 0x80 0x67)
    const segId = readEbmlVint(bytes, cursor, true);
    if (!segId || segId.value !== 0x18538067) return blob;
    const segSizeOffset = cursor + segId.length;
    const segSize = readEbmlVint(bytes, segSizeOffset, false);
    if (!segSize) return blob;
    const segDataStart = segSizeOffset + segSize.length;

    // Scan Segment top-level children inside header area for Info (0x1549A966)
    const scanLimit = Math.min(bytes.length, segDataStart + 16384);
    let pos = segDataStart;
    while (pos < scanLimit) {
      const childId = readEbmlVint(bytes, pos, true);
      if (!childId) break;
      const childSizeOffset = pos + childId.length;
      const childSize = readEbmlVint(bytes, childSizeOffset, false);
      if (!childSize || childSize.value < 0) break;
      const childDataStart = childSizeOffset + childSize.length;
      const childDataEnd = childDataStart + childSize.value;

      if (childId.value === 0x1549a966) {
        // Inspect Info children for TimecodeScale (0x2AD7B1) & Duration (0x4489)
        let timecodeScaleNs = 1_000_000;
        let durationOffset = -1;
        let durationLen = 0;

        let infoPos = childDataStart;
        while (infoPos < childDataEnd && infoPos < bytes.length) {
          const subId = readEbmlVint(bytes, infoPos, true);
          if (!subId) break;
          const subSizeOffset = infoPos + subId.length;
          const subSize = readEbmlVint(bytes, subSizeOffset, false);
          if (!subSize || subSize.value < 0) break;
          const subDataStart = subSizeOffset + subSize.length;
          const subDataEnd = subDataStart + subSize.value;

          if (subId.value === 0x2ad7b1 && subSize.value >= 1 && subSize.value <= 8) {
            let scaleVal = 0;
            for (let i = 0; i < subSize.value; i++) {
              scaleVal = scaleVal * 256 + bytes[subDataStart + i];
            }
            if (scaleVal > 0) timecodeScaleNs = scaleVal;
          } else if (subId.value === 0x4489 && (subSize.value === 4 || subSize.value === 8)) {
            durationOffset = subDataStart;
            durationLen = subSize.value;
          }
          infoPos = subDataEnd;
        }

        const durationUnits = (durationMs * 1_000_000) / timecodeScaleNs;
        if (durationOffset >= 0) {
          const patched = new Uint8Array(bytes);
          const view = new DataView(patched.buffer);
          if (durationLen === 4) {
            view.setFloat32(durationOffset, durationUnits, false);
          } else {
            view.setFloat64(durationOffset, durationUnits, false);
          }
          return new Blob([patched], { type: blob.type || 'video/webm' });
        }

        // Insert Duration element (0x44 0x89 0x88 + 8-byte Float64) at end of Info
        const durEl = new Uint8Array(11);
        durEl[0] = 0x44;
        durEl[1] = 0x89;
        durEl[2] = 0x88;
        new DataView(durEl.buffer).setFloat64(3, durationUnits, false);

        const newInfoSize = childSize.value + durEl.length;
        const maxForCurrentVint = Math.pow(2, 7 * childSize.length) - 2;
        const newInfoVintLen =
          newInfoSize <= maxForCurrentVint ? childSize.length : 8;
        const newInfoSizeBytes = encodeEbmlSizeVint(newInfoSize, newInfoVintLen);
        const headerGrowth = newInfoVintLen - childSize.length;
        const totalGrowth = durEl.length + headerGrowth;

        const out = new Uint8Array(bytes.length + totalGrowth);
        out.set(bytes.subarray(0, childSizeOffset), 0);
        if (segSize.value >= 0) {
          const updatedSegBytes = encodeEbmlSizeVint(
            segSize.value + totalGrowth,
            segSize.length,
          );
          out.set(updatedSegBytes, segSizeOffset);
        }
        let writePtr = childSizeOffset;
        out.set(newInfoSizeBytes, writePtr);
        writePtr += newInfoSizeBytes.length;
        out.set(bytes.subarray(childDataStart, childDataEnd), writePtr);
        writePtr += childSize.value;
        out.set(durEl, writePtr);
        writePtr += durEl.length;
        out.set(bytes.subarray(childDataEnd), writePtr);

        return new Blob([out], { type: blob.type || 'video/webm' });
      }

      if (childId.value === 0x1f43b675) {
        // Reached first Cluster without finding Info
        break;
      }
      pos = childDataEnd;
    }

    return blob;
  } catch {
    return blob;
  }
}

function selectSupportedMimeType(): { mimeType: string; extension: 'webm' | 'mp4' } {
  const candidates: Array<{ mimeType: string; extension: 'webm' | 'mp4' }> = [
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp9', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4' },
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

  // Initialize AudioContext synchronously inside user click call stack so autoplay/WebAudio never stays suspended
  let audioCtx: AudioContext | null = null;
  let audioDest: MediaStreamAudioDestinationNode | null = null;
  try {
    const AudioCtxClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtxClass) {
      audioCtx = new AudioCtxClass();
      void audioCtx.resume().catch(() => undefined);
      audioDest = audioCtx.createMediaStreamDestination();
    }
  } catch {
    audioCtx = null;
    audioDest = null;
  }

  // Mount hidden export <video> inside DOM viewport (tiny 2x2 low-opacity) so hardware frame decoding never stalls
  const hostContainer = document.createElement('div');
  hostContainer.setAttribute('aria-hidden', 'true');
  hostContainer.style.cssText =
    'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.001;pointer-events:none;z-index:-1;overflow:hidden;';

  const exportVideo = document.createElement('video');
  exportVideo.playsInline = true;
  exportVideo.setAttribute('playsinline', '');
  exportVideo.setAttribute('webkit-playsinline', '');
  if (!videoUrl.startsWith('blob:') && !videoUrl.startsWith('data:')) {
    exportVideo.crossOrigin = 'anonymous';
  }
  exportVideo.preload = 'auto';
  exportVideo.muted = false;
  exportVideo.volume = 1;
  exportVideo.src = videoUrl;

  hostContainer.appendChild(exportVideo);
  document.body.appendChild(hostContainer);

  const removeHostElement = () => {
    exportVideo.pause();
    exportVideo.removeAttribute('src');
    exportVideo.load();
    if (hostContainer.parentNode) {
      hostContainer.parentNode.removeChild(hostContainer);
    }
  };

  try {
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      let loadedDataSeen = exportVideo.readyState >= 2;
      let canPlaySeen = exportVideo.readyState >= 3;
      let fallbackTimer: number | null = null;

      const finish = () => {
        if (settled) return;
        settled = true;
        cleanupListeners();
        resolve();
      };
      const maybeResolve = () => {
        if (exportVideo.readyState >= 3 || (loadedDataSeen && canPlaySeen)) {
          finish();
          return;
        }
        if (loadedDataSeen && fallbackTimer === null) {
          fallbackTimer = window.setTimeout(finish, 350);
        }
      };
      const onLoadedData = () => {
        loadedDataSeen = true;
        maybeResolve();
      };
      const onCanPlay = () => {
        canPlaySeen = true;
        maybeResolve();
      };
      const onErr = () => {
        if (settled) return;
        settled = true;
        cleanupListeners();
        reject(new Error('Could not load source video for export.'));
      };
      const cleanupListeners = () => {
        if (fallbackTimer !== null) {
          window.clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
        exportVideo.removeEventListener('loadeddata', onLoadedData);
        exportVideo.removeEventListener('canplay', onCanPlay);
        exportVideo.removeEventListener('error', onErr);
      };

      exportVideo.addEventListener('loadeddata', onLoadedData);
      exportVideo.addEventListener('canplay', onCanPlay);
      exportVideo.addEventListener('error', onErr);

      if (exportVideo.readyState >= 3) {
        finish();
      } else {
        exportVideo.load();
      }
    });
  } catch (loadErr) {
    removeHostElement();
    if (audioCtx && audioCtx.state !== 'closed') {
      void audioCtx.close().catch(() => undefined);
    }
    throw loadErr;
  }

  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await Promise.race([
        Promise.all([
          document.fonts.ready,
          document.fonts.load('700 32px Montserrat'),
          document.fonts.load('800 32px Montserrat'),
          document.fonts.load('900 32px Montserrat'),
          document.fonts.load('italic 900 32px Montserrat'),
          document.fonts.load('700 32px "Noto Sans Devanagari"'),
        ]),
        new Promise((r) => setTimeout(r, 2000)),
      ]);
    } catch {
      // Proceed cleanly with fallback display font if font preload fails
    }
  }

  const isMobileBrowser =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const rawW = exportVideo.videoWidth || 720;
  const rawH = exportVideo.videoHeight || 1280;
  const maxEdge = isMobileBrowser ? 1080 : 1920;
  const scale = Math.min(1, maxEdge / Math.max(rawW, rawH));
  const width = Math.max(2, Math.round((rawW * scale) / 2) * 2);
  const height = Math.max(2, Math.round((rawH * scale) / 2) * 2);
  const knownDuration =
    Number.isFinite(exportVideo.duration) && exportVideo.duration > 0
      ? exportVideo.duration
      : 0;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    removeHostElement();
    if (audioCtx && audioCtx.state !== 'closed') {
      void audioCtx.close().catch(() => undefined);
    }
    throw new Error('Canvas 2D context is unavailable.');
  }
  if (typeof canvas.captureStream !== 'function') {
    removeHostElement();
    if (audioCtx && audioCtx.state !== 'closed') {
      void audioCtx.close().catch(() => undefined);
    }
    throw new Error('Canvas video capture is not supported in this browser.');
  }

  const canvasStream = canvas.captureStream(30);
  const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

  type VideoWithCapture = HTMLVideoElement & {
    captureStream?: () => MediaStream;
    mozCaptureStream?: () => MediaStream;
  };
  const capturableVideo = exportVideo as VideoWithCapture;

  let keepAliveOsc: OscillatorNode | null = null;
  let fallbackAudioNode: AudioBufferSourceNode | null = null;
  let hasAudioRoute = false;

  // Primary audio capture via Web Audio API so speaker stays silent while original audio records cleanly
  if (audioCtx && audioDest) {
    try {
      const source = audioCtx.createMediaElementSource(exportVideo);
      source.connect(audioDest);

      // Keep MediaStreamAudioDestinationNode clock running continuously across silent segments
      const osc = audioCtx.createOscillator();
      const silentGain = audioCtx.createGain();
      silentGain.gain.value = 0;
      osc.connect(silentGain);
      silentGain.connect(audioDest);
      osc.start();
      keepAliveOsc = osc;

      const audioTracks = audioDest.stream.getAudioTracks();
      if (audioTracks.length > 0) {
        combinedTracks.push(...audioTracks);
        hasAudioRoute = true;
      }
    } catch {
      hasAudioRoute = false;
    }
  }

  // Secondary audio capture via captureStream() / mozCaptureStream() if Web Audio node routing failed
  if (!hasAudioRoute) {
    try {
      const elStream =
        typeof capturableVideo.captureStream === 'function'
          ? capturableVideo.captureStream()
          : typeof capturableVideo.mozCaptureStream === 'function'
            ? capturableVideo.mozCaptureStream()
            : null;
      if (elStream) {
        const audioTracks = elStream.getAudioTracks();
        if (audioTracks.length > 0) {
          combinedTracks.push(...audioTracks);
          hasAudioRoute = true;
        }
      }
    } catch {
      // Proceed with video-only stream if browser prevents audio stream capture
    }
  }

  const combinedStream = new MediaStream(combinedTracks);
  const { mimeType, extension } = selectSupportedMimeType();
  let recorder: MediaRecorder;
  try {
    recorder = mimeType
      ? new MediaRecorder(combinedStream, {
          mimeType,
          videoBitsPerSecond: isMobileBrowser ? 3_000_000 : 5_500_000,
        })
      : new MediaRecorder(combinedStream);
  } catch {
    try {
      recorder = mimeType
        ? new MediaRecorder(combinedStream, { mimeType })
        : new MediaRecorder(combinedStream);
    } catch {
      recorder = new MediaRecorder(combinedStream);
    }
  }

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  return new Promise<{ blob: Blob; filename: string }>((resolve, reject) => {
    let rafId = 0;
    let finished = false;
    let stopScheduled = false;
    let recordingStartedAtMs = 0;
    let maxObservedTimeSec = 0;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (fallbackAudioNode) {
        try {
          fallbackAudioNode.stop();
          fallbackAudioNode.disconnect();
        } catch {
          // ignore
        }
        fallbackAudioNode = null;
      }
      if (keepAliveOsc) {
        try {
          keepAliveOsc.stop();
          keepAliveOsc.disconnect();
        } catch {
          // ignore
        }
        keepAliveOsc = null;
      }
      removeHostElement();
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

    recorder.onstop = async () => {
      if (finished) return;
      finished = true;

      const rawType = mimeType || recorder.mimeType || 'video/webm';
      let outBlob = new Blob(chunks, { type: rawType });
      const wallElapsedMs =
        recordingStartedAtMs > 0 ? performance.now() - recordingStartedAtMs : 0;
      const finalDurationSec =
        knownDuration > 0
          ? knownDuration
          : maxObservedTimeSec > 0
            ? maxObservedTimeSec
            : wallElapsedMs / 1000;

      cleanup();

      if (rawType.includes('webm') && finalDurationSec > 0) {
        outBlob = await patchWebmDuration(outBlob, finalDurationSec * 1000);
      }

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
      if (exportVideo.readyState >= 2) {
        ctx.save();
        if (settings.videoEnhance && 'filter' in ctx) {
          ctx.filter = VIDEO_ENHANCE_FILTER;
        }
        ctx.drawImage(exportVideo, 0, 0, width, height);
        ctx.restore();
      } else {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, width, height);
      }
    };

    const cueTimingDuration = knownDuration > 0 ? knownDuration : 10;
    const exportCues = normalizeCuesToDuration(cues, cueTimingDuration);
    const contextVisualsByIndex = settings.showContextVisuals
      ? selectContextVisualsForCues(exportCues)
      : [];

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
          active.index,
        );
      }
      return renderTime;
    };

    const scheduleStop = () => {
      if (stopScheduled || finished) return;
      stopScheduled = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      const finalSec =
        knownDuration > 0
          ? knownDuration
          : Math.max(maxObservedTimeSec, exportVideo.currentTime || 0);
      paintFrameAtTime(finalSec);

      if (recorder.state === 'recording') {
        try {
          recorder.requestData();
        } catch {
          // ignore if browser does not support manual flush
        }
      }
      window.setTimeout(() => {
        if (!finished && recorder.state !== 'inactive') {
          recorder.stop();
        }
      }, 150);
    };

    const renderFrame = () => {
      if (finished || stopScheduled) return;

      const currentTime = Number.isFinite(exportVideo.currentTime)
        ? exportVideo.currentTime
        : 0;
      maxObservedTimeSec = Math.max(maxObservedTimeSec, currentTime);

      paintFrameAtTime(currentTime);

      const effectiveDuration =
        Number.isFinite(exportVideo.duration) && exportVideo.duration > 0
          ? exportVideo.duration
          : knownDuration;
      if (effectiveDuration > 0) {
        const pct = Math.min(
          99,
          Math.max(0, Math.round((currentTime / effectiveDuration) * 100)),
        );
        onProgress?.(pct);
      }

      if (
        exportVideo.ended ||
        (effectiveDuration > 0 && currentTime >= effectiveDuration && maxObservedTimeSec > 0)
      ) {
        scheduleStop();
        return;
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    exportVideo.defaultPlaybackRate = 1;
    exportVideo.playbackRate = 1;
    exportVideo.addEventListener('timeupdate', () => {
      if (finished || stopScheduled) return;
      const t = Number.isFinite(exportVideo.currentTime) ? exportVideo.currentTime : 0;
      maxObservedTimeSec = Math.max(maxObservedTimeSec, t);
      const effectiveDuration =
        Number.isFinite(exportVideo.duration) && exportVideo.duration > 0
          ? exportVideo.duration
          : knownDuration;
      if (effectiveDuration > 0) {
        onProgress?.(Math.min(99, Math.max(0, Math.round((t / effectiveDuration) * 100))));
      }
    });
    exportVideo.addEventListener('ended', () => {
      scheduleStop();
    });

    const startDecodedAudioFallback = async () => {
      if (!audioCtx || !audioDest || fallbackAudioNode) return;
      try {
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume();
        }
        const resp = await fetch(videoUrl);
        if (!resp.ok) return;
        const arr = await resp.arrayBuffer();
        const decoded = await audioCtx.decodeAudioData(arr);
        if (finished || stopScheduled) return;
        const bufNode = audioCtx.createBufferSource();
        bufNode.buffer = decoded;
        bufNode.connect(audioDest);
        const offset = Math.max(0, exportVideo.currentTime || 0);
        bufNode.start(0, offset);
        fallbackAudioNode = bufNode;
      } catch {
        // Ignore if source has no audio track or browser refuses decoding
      }
    };

    const beginSyncedCapture = async () => {
      if (finished) return;

      // Ensure video is cleanly rewound to t = 0 and has decoded frame data before recording starts
      if (Math.abs(exportVideo.currentTime) > 0.02) {
        await new Promise<void>((resSeek) => {
          let settledSeek = false;
          const finishSeek = () => {
            if (settledSeek) return;
            settledSeek = true;
            exportVideo.removeEventListener('seeked', finishSeek);
            resSeek();
          };
          exportVideo.addEventListener('seeked', finishSeek, { once: true });
          window.setTimeout(finishSeek, 600);
          exportVideo.currentTime = 0;
        });
      }

      // Allow one animation frame if decoder hasn't exposed frame 0 yet
      if (exportVideo.readyState < 2) {
        await new Promise<void>((r) => requestAnimationFrame(() => r()));
      }

      if (audioCtx && audioCtx.state === 'suspended') {
        await Promise.race([
          audioCtx.resume().catch(() => undefined),
          new Promise<void>((r) => setTimeout(r, 300)),
        ]);
      }

      paintFrameAtTime(0);

      const startRecorderAndLoop = () => {
        if (finished) return;
        recordingStartedAtMs = performance.now();
        if (recorder.state === 'inactive') {
          recorder.start(250);
        }
        rafId = requestAnimationFrame(renderFrame);
      };

      try {
        await exportVideo.play();
        startRecorderAndLoop();
      } catch {
        // If browser autoplay policy rejects unmuted play(), mute element and feed decoded audio via Web Audio
        exportVideo.muted = true;
        try {
          await exportVideo.play();
          void startDecodedAudioFallback();
          startRecorderAndLoop();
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
