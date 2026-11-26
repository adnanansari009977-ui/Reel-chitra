import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Film,
  Loader2,
  Palette,
  Play,
  Sparkles,
  Square,
  Subtitles,
  Type as TypeIcon,
  Video,
  X,
} from 'lucide-react';
import { AutoCaptionCue } from '../types/creator';
import {
  BRIGHT_COLOR_SWATCHES,
  DEFAULT_VIDEO_CAPTION_SETTINGS,
  findActiveCaptionCue,
  getWordByWordCueState,
  parseTimestampToSeconds,
  VIDEO_CAPTION_STYLES,
  VideoCaptionPosition,
  VideoCaptionSettings,
} from '../utils/videoCaptionConfig';
import { exportCaptionedVideo } from '../utils/videoExporter';

interface AutoCaptionsProps {
  videoUrl: string | null;
  cues: AutoCaptionCue[];
  onUpdateCues: (updatedCues: AutoCaptionCue[]) => void;
}

function toSrtTimestamp(raw: string): string {
  const cleaned = raw.trim().replace(',', '.');
  const parts = cleaned.split(':');

  let hours = 0;
  let minutes = 0;
  let secondsFloat = 0;

  if (parts.length === 3) {
    hours = Number(parts[0]) || 0;
    minutes = Number(parts[1]) || 0;
    secondsFloat = Number(parts[2]) || 0;
  } else if (parts.length === 2) {
    minutes = Number(parts[0]) || 0;
    secondsFloat = Number(parts[1]) || 0;
  } else if (parts.length === 1) {
    secondsFloat = Number(parts[0]) || 0;
  }

  const totalMs = Math.max(0, Math.round((hours * 3600 + minutes * 60 + secondsFloat) * 1000));
  const h = Math.floor(totalMs / 3_600_000);
  const m = Math.floor((totalMs % 3_600_000) / 60_000);
  const s = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;

  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function buildSrtContent(cues: AutoCaptionCue[]): string {
  return cues
    .map((cue, index) => {
      const start = toSrtTimestamp(cue.start_time);
      const end = toSrtTimestamp(cue.end_time);
      return `${index + 1}\n${start} --> ${end}\n${cue.text.trim()}`;
    })
    .join('\n\n')
    .concat('\n');
}

export const AutoCaptions: React.FC<AutoCaptionsProps> = ({
  videoUrl,
  cues,
  onUpdateCues,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewBoxRef = useRef<HTMLDivElement | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);

  const [settings, setSettings] = useState<VideoCaptionSettings>(
    DEFAULT_VIDEO_CAPTION_SETTINGS,
  );
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [videoDimensions, setVideoDimensions] = useState<{ width: number; height: number }>({
    width: 720,
    height: 1280,
  });
  const [previewHeight, setPreviewHeight] = useState(420);

  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportDone, setExportDone] = useState(false);

  // Keep previewHeight synced with actual rendered video container height for exact font scaling
  useEffect(() => {
    const el = previewBoxRef.current;
    if (!el) return;

    const updateHeight = () => {
      const rect = el.getBoundingClientRect();
      if (rect.height > 40) {
        setPreviewHeight(rect.height);
      }
    };
    updateHeight();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateHeight);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, [videoUrl, videoDimensions]);

  // Smooth 60fps time sync while video plays so word-by-word captions track audio tightly
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = () => {
      if (videoRef.current) {
        setCurrentTime(videoRef.current.currentTime);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  useEffect(() => {
    return () => {
      exportAbortRef.current?.abort();
    };
  }, []);

  const activeMatch = findActiveCaptionCue(cues, currentTime);
  const activeCueIndex = activeMatch?.index ?? 0;
  const wordState = activeMatch
    ? getWordByWordCueState(
        activeMatch.cue,
        currentTime,
        settings.wordByWord,
        !isPlaying && currentTime <= 0.08,
      )
    : null;

  const scaledPreviewFontSize = Math.max(
    12,
    Math.round(previewHeight * (settings.fontSize / 480)),
  );
  const strokeWidthPx = Math.max(2, Math.round(scaledPreviewFontSize * 0.14));

  const handleSeekToCue = (cue: AutoCaptionCue) => {
    const sec = parseTimestampToSeconds(cue.start_time);
    const targetSec = Math.max(0, sec + 0.05);
    setCurrentTime(targetSec);
    if (videoRef.current) {
      videoRef.current.currentTime = targetSec;
    }
  };

  const handleEditCueText = (index: number, nextText: string) => {
    const updated = cues.map((cue, idx) =>
      idx === index ? { ...cue, text: nextText } : cue,
    );
    onUpdateCues(updated);
  };

  const handleCopyAll = async () => {
    if (cues.length === 0) return;
    const allLines = cues.map((cue) => cue.text.trim()).filter(Boolean).join('\n');
    await navigator.clipboard.writeText(allLines);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 1600);
  };

  const handleCopyLine = async (index: number, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex((prev) => (prev === index ? null : prev)), 1500);
  };

  const handleDownloadSrt = () => {
    if (cues.length === 0) return;
    const srtText = buildSrtContent(cues);
    const blob = new Blob([srtText], { type: 'application/x-subrip;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'reelchitra-auto-captions.srt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportCaptionedVideo = async () => {
    if (!videoUrl || cues.length === 0 || exporting) return;
    setExportError(null);
    setExportDone(false);
    setExporting(true);
    setExportProgress(0);

    const controller = new AbortController();
    exportAbortRef.current = controller;

    try {
      const { blob, filename } = await exportCaptionedVideo({
        videoUrl,
        cues,
        settings,
        onProgress: (pct) => setExportProgress(pct),
        signal: controller.signal,
      });

      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 4000);
      setExportDone(true);
      setTimeout(() => setExportDone(false), 3000);
    } catch (err) {
      if (err instanceof Error && err.message === 'Export cancelled.') {
        setExportError(null);
      } else {
        setExportError(
          err instanceof Error
            ? err.message
            : 'Unable to export captioned video in this browser.',
        );
      }
    } finally {
      setExporting(false);
      exportAbortRef.current = null;
    }
  };

  const isPortrait = videoDimensions.height >= videoDimensions.width;

  const baseOverlayTextStyle: React.CSSProperties = {
    fontSize: `${scaledPreviewFontSize}px`,
    lineHeight: 1.24,
    fontWeight: 800,
    letterSpacing: '-0.01em',
    color: settings.textColor,
    fontFamily: '"Bricolage Grotesque", "Noto Sans Devanagari", system-ui, sans-serif',
    paintOrder: 'stroke fill',
    WebkitTextStroke: `${strokeWidthPx}px #000000`,
    textShadow: '0 3px 10px rgba(0,0,0,0.92), 0 1px 3px rgba(0,0,0,0.95)',
  };

  const boxContainerStyle: React.CSSProperties | undefined = settings.showBackgroundBox
    ? {
        backgroundColor: settings.highlightColor,
        padding: `${Math.max(4, Math.round(scaledPreviewFontSize * 0.16))}px ${Math.max(10, Math.round(scaledPreviewFontSize * 0.4))}px`,
        borderRadius: `${Math.round(scaledPreviewFontSize * 0.24)}px`,
        boxShadow: '0 4px 14px rgba(0,0,0,0.42)',
      }
    : undefined;

  return (
    <section id="auto-captions" className="scroll-mt-20">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Auto Captions Studio
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Word-by-word viral captions synced directly to your spoken audio, with clean box-free Bold Green text and instant .SRT & video export.
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-500">
          {cues.length} timed lines · Word-by-Word Sync & .SRT
        </span>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Left Column: Live Video Player + Customization Panel Directly Below */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <Play className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
              <span className="font-mono tabular-nums">
                {activeMatch
                  ? `Line ${String(activeCueIndex + 1).padStart(2, '0')} · ${activeMatch.cue.start_time} → ${activeMatch.cue.end_time}`
                  : 'Live Caption Preview'}
              </span>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              {videoDimensions.width}×{videoDimensions.height}
            </span>
          </div>

          {/* Video Player with Synced Box-Free Word-by-Word Overlay */}
          <div className="flex justify-center rounded-lg bg-slate-950 p-3">
            {videoUrl ? (
              <div
                ref={previewBoxRef}
                className={`relative overflow-hidden rounded-md bg-black ${
                  isPortrait
                    ? 'aspect-[9/16] max-h-[440px] w-auto'
                    : 'aspect-video w-full max-h-[320px]'
                }`}
              >
                <video
                  ref={videoRef}
                  src={videoUrl}
                  controls
                  playsInline
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    if (v.videoWidth && v.videoHeight) {
                      setVideoDimensions({ width: v.videoWidth, height: v.videoHeight });
                    }
                  }}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  onSeeked={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => setIsPlaying(false)}
                  className="h-full w-full object-contain"
                />

                {/* Real-time Synced Caption Overlay (NO blur box / rectangular container by default) */}
                {wordState && wordState.visibleWords.length > 0 && (
                  <div
                    aria-live="polite"
                    className={`pointer-events-none absolute inset-x-3 flex justify-center text-center ${
                      settings.position === 'top'
                        ? 'top-[8%]'
                        : settings.position === 'middle'
                          ? 'top-1/2 -translate-y-1/2'
                          : 'bottom-[15%]'
                    }`}
                  >
                    <div
                      className="inline-flex max-w-[92%] flex-wrap items-baseline justify-center gap-x-[0.26em] gap-y-[0.06em]"
                      style={boxContainerStyle}
                    >
                      {wordState.visibleWords.map((word, wIdx) => {
                        const isLatestWord =
                          settings.wordByWord && wIdx === wordState.activeWordIndex;
                        return (
                          <span
                            key={`${activeCueIndex}-${wIdx}-${word}`}
                            className={settings.wordByWord ? 'rc-word-pop' : 'inline-block'}
                            style={{
                              ...baseOverlayTextStyle,
                              transform: isLatestWord ? 'scale(1.06)' : undefined,
                              transition: 'transform 100ms ease-out',
                            }}
                          >
                            {word}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex h-[320px] w-full flex-col items-center justify-center gap-2 text-center text-slate-400">
                <Film className="h-7 w-7" aria-hidden="true" />
                <span className="text-xs">Upload a video to preview live captions</span>
              </div>
            )}
          </div>

          {/* Live Customization Panel Directly Below the Video */}
          <div className="space-y-4 border-t border-slate-100 pt-4">
            {/* 1. Caption Styles (Bold Green default, Clean White, Warm Yellow) */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <TypeIcon className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
                  <span>Caption Style</span>
                </span>
                <span className="text-[11px] text-slate-500">
                  {VIDEO_CAPTION_STYLES.find((s) => s.id === settings.style)?.description}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {VIDEO_CAPTION_STYLES.map((styleOpt) => {
                  const selected = settings.style === styleOpt.id;
                  return (
                    <button
                      key={styleOpt.id}
                      type="button"
                      onClick={() =>
                        setSettings((prev) => ({
                          ...prev,
                          style: styleOpt.id,
                          textColor: styleOpt.defaultTextColor,
                          highlightColor: styleOpt.defaultHighlightColor,
                        }))
                      }
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        selected
                          ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                          : 'border-slate-200 bg-neutral-50 text-slate-800 hover:bg-white hover:border-slate-300'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-black/30 shrink-0"
                        style={{ backgroundColor: styleOpt.defaultTextColor }}
                        aria-hidden="true"
                      />
                      <span>{styleOpt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Background Box (OFF by default) & Word-by-Word toggles */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={settings.showBackgroundBox}
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    showBackgroundBox: !prev.showBackgroundBox,
                  }))
                }
                className={`inline-flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  settings.showBackgroundBox
                    ? 'border-orange-600 bg-orange-50 text-orange-800'
                    : 'border-slate-200 bg-neutral-50 text-slate-700 hover:bg-white hover:border-slate-300'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Square className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Background Box</span>
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                    settings.showBackgroundBox
                      ? 'bg-orange-600 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {settings.showBackgroundBox ? 'On' : 'Off'}
                </span>
              </button>

              <button
                type="button"
                aria-pressed={settings.wordByWord}
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    wordByWord: !prev.wordByWord,
                  }))
                }
                className={`inline-flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  settings.wordByWord
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-neutral-50 text-slate-700 hover:bg-white hover:border-slate-300'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Word-by-Word</span>
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                    settings.wordByWord
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {settings.wordByWord ? 'On' : 'Off'}
                </span>
              </button>
            </div>

            {/* 2. Bright Color Swatches + Custom Color Pickers */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Palette className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
                <span>Colors & Custom Text Tint</span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {BRIGHT_COLOR_SWATCHES.map((swatch) => {
                  const isActive =
                    settings.textColor.toLowerCase() === swatch.textColor.toLowerCase();
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      onClick={() =>
                        setSettings((prev) => ({
                          ...prev,
                          textColor: swatch.textColor,
                        }))
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-neutral-50'
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-sm border border-black/25 shrink-0"
                        style={{ backgroundColor: swatch.textColor }}
                        aria-hidden="true"
                      />
                      <span>{swatch.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Custom Color Pickers */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-neutral-50 px-3 py-2 cursor-pointer hover:border-slate-300">
                  <div className="min-w-0">
                    <span className="block text-[11px] font-medium text-slate-500">
                      Text Color
                    </span>
                    <span className="font-mono text-xs font-semibold uppercase text-slate-800">
                      {settings.textColor}
                    </span>
                  </div>
                  <input
                    type="color"
                    aria-label="Custom text color"
                    value={settings.textColor}
                    onInput={(e) => {
                      const val = (e.target as HTMLInputElement).value;
                      setSettings((prev) => ({ ...prev, textColor: val }));
                    }}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSettings((prev) => ({ ...prev, textColor: val }));
                    }}
                    className="h-7 w-7 shrink-0 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                  />
                </label>

                <label
                  className={`flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-neutral-50 px-3 py-2 cursor-pointer hover:border-slate-300 ${
                    settings.showBackgroundBox ? '' : 'opacity-65'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="block text-[11px] font-medium text-slate-500">
                      {settings.showBackgroundBox ? 'Box Color' : 'Box Color (Off)'}
                    </span>
                    <span className="font-mono text-xs font-semibold uppercase text-slate-800">
                      {settings.highlightColor}
                    </span>
                  </div>
                  <input
                    type="color"
                    aria-label="Custom background box color"
                    value={settings.highlightColor}
                    onInput={(e) => {
                      const val = (e.target as HTMLInputElement).value;
                      setSettings((prev) => ({
                        ...prev,
                        highlightColor: val,
                        showBackgroundBox: true,
                      }));
                    }}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSettings((prev) => ({
                        ...prev,
                        highlightColor: val,
                        showBackgroundBox: true,
                      }));
                    }}
                    className="h-7 w-7 shrink-0 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                  />
                </label>
              </div>
            </div>

            {/* 3. Font Size Slider + Position Controls */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 items-center border-t border-slate-100 pt-3">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label htmlFor="caption-font-size" className="font-semibold text-slate-800">
                    Font Size
                  </label>
                  <span className="font-mono tabular-nums text-slate-600">
                    {settings.fontSize}px
                  </span>
                </div>
                <input
                  id="caption-font-size"
                  type="range"
                  min={16}
                  max={44}
                  step={1}
                  value={settings.fontSize}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      fontSize: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-orange-600 cursor-pointer"
                />
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold text-slate-800">
                  Position
                </span>
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                  {(['top', 'middle', 'bottom'] as VideoCaptionPosition[]).map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setSettings((prev) => ({ ...prev, position: pos }))}
                      className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap cursor-pointer ${
                        settings.position === pos
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Inline Caption Editor + Copy / SRT / Captioned Video Export */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Subtitles className="h-4 w-4 text-orange-600" aria-hidden="true" />
              <span>Edit Timed Lines</span>
              <span className="text-xs font-normal text-slate-500">
                · Click any line to preview & edit
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyAll}
                disabled={cues.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-neutral-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedAll ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span className="text-emerald-700">Copied All</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy All</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDownloadSrt}
                disabled={cues.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-neutral-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download .SRT</span>
              </button>
            </div>
          </div>

          {/* Captioned Video Render & Download Action Bar */}
          <div className="border-b border-slate-100 bg-neutral-50/70 px-5 py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900">
                  Burn-in Captioned Video Export
                </p>
                <p className="text-[11px] text-slate-500">
                  Exports your word-by-word captions, selected style, custom colors, font size & position directly onto the video.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {exporting && (
                  <button
                    type="button"
                    onClick={() => exportAbortRef.current?.abort()}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Cancel</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={!videoUrl || cues.length === 0 || exporting}
                  onClick={() => void handleExportCaptionedVideo()}
                  className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {exporting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      <span className="tabular-nums">
                        Rendering Video... {exportProgress}%
                      </span>
                    </>
                  ) : exportDone ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Captioned Video Downloaded</span>
                    </>
                  ) : (
                    <>
                      <Video className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Generate & Download Captioned Video</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {exporting && (
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full bg-orange-600 transition-all duration-150"
                  style={{ width: `${Math.max(4, exportProgress)}%` }}
                />
              </div>
            )}

            {exportError && (
              <div
                role="alert"
                className="mt-2.5 flex items-center gap-2 text-xs text-red-700"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{exportError}</span>
              </div>
            )}
          </div>

          {/* Inline Editable Caption Lines */}
          {cues.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No subtitle lines generated for this clip.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {cues.map((cue, idx) => {
                const isCopied = copiedIndex === idx;
                const isActive = idx === activeCueIndex && activeMatch !== null;
                return (
                  <div
                    key={`${cue.start_time}-${idx}`}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-5 py-3 transition-colors ${
                      isActive ? 'bg-orange-50/60' : 'hover:bg-neutral-50/80'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3.5 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => handleSeekToCue(cue)}
                        title="Jump video preview to this timestamp"
                        className="inline-flex items-center gap-2.5 shrink-0 text-left cursor-pointer group"
                      >
                        <span className="font-mono text-xs tabular-nums text-slate-400">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums transition-colors ${
                            isActive
                              ? 'text-orange-700 underline underline-offset-2'
                              : 'text-slate-600 group-hover:text-orange-700'
                          }`}
                        >
                          {cue.start_time} → {cue.end_time}
                        </span>
                      </button>

                      <input
                        type="text"
                        value={cue.text}
                        aria-label={`Edit caption line ${idx + 1}`}
                        onFocus={() => {
                          if (!isPlaying) {
                            handleSeekToCue(cue);
                          }
                        }}
                        onChange={(e) => handleEditCueText(idx, e.target.value)}
                        className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 text-[15px] font-medium text-slate-900 hover:border-slate-200 hover:bg-white focus:border-orange-500 focus:bg-white focus:outline-none"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopyLine(idx, cue.text)}
                      className="inline-flex items-center self-end sm:self-center gap-1.5 rounded-md bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-neutral-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                          <span className="text-emerald-700">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
