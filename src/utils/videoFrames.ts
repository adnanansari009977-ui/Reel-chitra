import { HookPosition, HookStyle, KeyframeInput } from '../types/creator';

export function formatSecondsToTimestamp(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface VideoMeta {
  duration: number;
  width: number;
  height: number;
}

export async function readVideoMetadata(objectUrl: string): Promise<VideoMeta> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');

    let settled = false;
    const timeoutId = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(
          new Error(
            'Timed out reading video metadata. Please try a standard MP4 or WebM clip.',
          ),
        );
      }
    }, 10000);

    const cleanup = () => {
      window.clearTimeout(timeoutId);
      video.onloadedmetadata = null;
      video.onerror = null;
      video.removeAttribute('src');
      video.load();
    };

    video.onloadedmetadata = () => {
      if (settled) return;
      settled = true;
      const meta: VideoMeta = {
        duration: Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0,
        width: video.videoWidth || 1080,
        height: video.videoHeight || 1920,
      };
      cleanup();
      resolve(meta);
    };

    video.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(
        new Error(
          'Could not read this video file in your browser. Please use an MP4 (H.264), WebM, or MOV video.',
        ),
      );
    };

    video.src = objectUrl;
  });
}

/**
 * Extracts 4 evenly spaced compressed JPEG keyframes directly in the browser.
 * Optimized for mobile Safari & Chrome (playsInline, muted, bounded resolution, seek timeout).
 */
export async function extractEvenlySpacedKeyframes(
  objectUrl: string,
  knownDuration?: number,
): Promise<{ keyframes: KeyframeInput[]; duration: number; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');

    let settled = false;

    const cleanup = () => {
      video.onloadeddata = null;
      video.oncanplay = null;
      video.onerror = null;
      video.removeAttribute('src');
      video.load();
    };

    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(loadTimeout);
      cleanup();
      reject(new Error(message));
    };

    const loadTimeout = window.setTimeout(() => {
      fail('Video took too long to load in the browser. Please check the file and retry.');
    }, 15000);

    const startExtraction = async () => {
      if (settled) return;
      window.clearTimeout(loadTimeout);

      try {
        // Mobile Safari sometimes needs a silent prime before seeking works reliably
        try {
          await video.play();
          video.pause();
        } catch {
          // Ignore autoplay rejection; seeking still works on most browsers
        }

        const rawDuration =
          Number.isFinite(video.duration) && video.duration > 0
            ? video.duration
            : knownDuration && knownDuration > 0
              ? knownDuration
              : 12;

        const origWidth = video.videoWidth || 720;
        const origHeight = video.videoHeight || 1280;

        // Downscale so the longest edge is max 720px to keep payload tiny & fast on mobile networks
        const maxEdge = 720;
        const scale = Math.min(1, maxEdge / Math.max(origWidth, origHeight));
        const targetWidth = Math.max(2, Math.round(origWidth * scale));
        const targetHeight = Math.max(2, Math.round(origHeight * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Browser canvas 2D context is unavailable.');
        }

        // 4 evenly spaced fractions avoiding pure black 0s fade-in and end fade-out
        const fractions = [0.12, 0.37, 0.62, 0.87];
        const keyframes: KeyframeInput[] = [];

        for (const frac of fractions) {
          const rawSec = rawDuration * frac;
          const clampedSec = Math.min(
            Math.max(0.05, rawSec),
            Math.max(0.05, rawDuration - 0.1),
          );

          await seekVideoWithTimeout(video, clampedSec, 5000);
          ctx.drawImage(video, 0, 0, targetWidth, targetHeight);

          const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
          const base64 = dataUrl.split(',')[1] || '';
          if (!base64) {
            throw new Error('Failed to encode extracted video frame.');
          }

          keyframes.push({
            timestamp: formatSecondsToTimestamp(clampedSec),
            seconds: Number(clampedSec.toFixed(2)),
            mimeType: 'image/jpeg',
            base64,
            dataUrl,
            width: targetWidth,
            height: targetHeight,
          });
        }

        settled = true;
        cleanup();
        resolve({
          keyframes,
          duration: rawDuration,
          width: origWidth,
          height: origHeight,
        });
      } catch (err) {
        fail(
          err instanceof Error
            ? err.message
            : 'Failed to extract frames from this video.',
        );
      }
    };

    video.onloadeddata = () => {
      void startExtraction();
    };

    video.onerror = () => {
      fail('Browser could not decode this video format. Please try an MP4 or WebM clip.');
    };

    video.src = objectUrl;
    video.load();
  });
}

function seekVideoWithTimeout(
  video: HTMLVideoElement,
  seconds: number,
  timeoutMs: number,
): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      video.removeEventListener('seeked', onSeeked);
      requestAnimationFrame(() => resolve());
    };

    const onSeeked = () => finish();
    const timer = window.setTimeout(() => {
      // Fallback: capture current decoded frame if mobile browser delays seeked event
      finish();
    }, timeoutMs);

    video.addEventListener('seeked', onSeeked, { once: true });
    if (Math.abs(video.currentTime - seconds) < 0.03) {
      finish();
    } else {
      video.currentTime = seconds;
    }
  });
}

/**
 * Renders an extracted cover frame with optional hook text onto a high-res PNG data URL for download.
 */
export async function renderCoverPhotoPng(options: {
  frameDataUrl: string;
  hookText: string;
  position: HookPosition;
  style: HookStyle;
}): Promise<string> {
  const { frameDataUrl, hookText, position, style } = options;

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Failed to load frame image.'));
    image.src = frameDataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || 720;
  canvas.height = img.naturalHeight || 1280;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas unavailable.');
  }

  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const trimmedHook = hookText.trim();
  if (trimmedHook) {
    const scrimGrad =
      position === 'top'
        ? ctx.createLinearGradient(0, 0, 0, canvas.height * 0.45)
        : position === 'bottom'
          ? ctx.createLinearGradient(0, canvas.height * 0.55, 0, canvas.height)
          : ctx.createLinearGradient(0, canvas.height * 0.25, 0, canvas.height * 0.75);

    if (position === 'top') {
      scrimGrad.addColorStop(0, 'rgba(0,0,0,0.68)');
      scrimGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = scrimGrad;
      ctx.fillRect(0, 0, canvas.width, canvas.height * 0.45);
    } else if (position === 'bottom') {
      scrimGrad.addColorStop(0, 'rgba(0,0,0,0)');
      scrimGrad.addColorStop(1, 'rgba(0,0,0,0.75)');
      ctx.fillStyle = scrimGrad;
      ctx.fillRect(0, canvas.height * 0.55, canvas.width, canvas.height * 0.45);
    } else {
      scrimGrad.addColorStop(0, 'rgba(0,0,0,0)');
      scrimGrad.addColorStop(0.5, 'rgba(0,0,0,0.58)');
      scrimGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = scrimGrad;
      ctx.fillRect(0, canvas.height * 0.25, canvas.width, canvas.height * 0.5);
    }

    const baseFontSize = Math.round(Math.min(canvas.width, canvas.height) * 0.072);
    ctx.font = `700 ${baseFontSize}px "Bricolage Grotesque", "Noto Sans Devanagari", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const maxTextWidth = canvas.width * 0.82;
    const words = trimmedHook.split(/\s+/);
    const lines: string[] = [];
    let currentLine = '';

    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(testLine).width > maxTextWidth && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) {
      lines.push(currentLine);
    }

    const lineHeight = baseFontSize * 1.24;
    const totalHeight = lines.length * lineHeight;
    const startY =
      position === 'top'
        ? canvas.height * 0.16
        : position === 'bottom'
          ? canvas.height * 0.84 - totalHeight / 2
          : canvas.height * 0.5 - totalHeight / 2;

    lines.forEach((line, idx) => {
      const y = startY + idx * lineHeight + lineHeight / 2;
      const metrics = ctx.measureText(line);
      const padX = baseFontSize * 0.45;
      const padY = baseFontSize * 0.22;
      const boxW = metrics.width + padX * 2;
      const boxH = baseFontSize + padY * 2;
      const boxX = canvas.width / 2 - boxW / 2;
      const boxY = y - boxH / 2;

      if (style === 'bold-saffron') {
        ctx.fillStyle = '#EA580C';
        roundRect(ctx, boxX, boxY, boxW, boxH, baseFontSize * 0.22);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
      } else if (style === 'cinema-dark') {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
        roundRect(ctx, boxX, boxY, boxW, boxH, baseFontSize * 0.22);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
      } else {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
        ctx.shadowBlur = Math.round(baseFontSize * 0.25);
        ctx.shadowOffsetY = Math.round(baseFontSize * 0.06);
        ctx.fillStyle = '#FFFFFF';
      }

      ctx.fillText(line, canvas.width / 2, y);
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
    });
  }

  return canvas.toDataURL('image/png');
}

function roundRect(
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
