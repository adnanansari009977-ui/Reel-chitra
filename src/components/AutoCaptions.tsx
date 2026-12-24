import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Film,
  Gauge,
  Loader2,
  Palette,
  Play,
  Smile,
  Sparkles,
  Square,
  Subtitles,
  Type as TypeIcon,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import { AutoCaptionCue } from '../types/creator';
import {
  MatchedCaptionContextVisual,
  selectContextVisualsForCues,
} from '../utils/captionContextVisuals';
import {
  ActiveCaptionMatch,
  BRIGHT_COLOR_SWATCHES,
  DEFAULT_VIDEO_CAPTION_SETTINGS,
  findActiveCaptionCueFast,
  formatSecondsToCueTimestamp,
  getCaptionStyleVisualSpec,
  getDefaultFocusWordIndex,
  getWordProgressFast,
  MULTI_POP_PALETTE,
  normalizeCuesToDuration,
  parseTimestampToSeconds,
  precomputeCaptionWindows,
  remapWordTimings,
  resolveCaptionWordColors,
  VIDEO_CAPTION_STYLES,
  VIDEO_ENHANCE_FILTER,
  VideoCaptionPosition,
  VideoCaptionSettings,
  VideoCaptionStyleId,
  WordByWordCueState,
} from '../utils/videoCaptionConfig';
import { exportCaptionedVideo } from '../utils/videoExporter';

interface AutoCaptionsProps {
  videoUrl: string | null;
  cues: AutoCaptionCue[];
  onUpdateCues: (updatedCues: AutoCaptionCue[]) => void;
}

type PlaybackSyncMode = 'auto' | 1 | 1.5 | 2 | 3;

const PLAYBACK_SYNC_OPTIONS: Array<{ value: PlaybackSyncMode; label: string }> = [
  { value: 'auto', label: 'Auto Sync' },
  { value: 1, label: '1x' },
  { value: 1.5, label: '1.5x' },
  { value: 2, label: '2x' },
  { value: 3, label: '3x' },
];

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

async function copyTextSafely(text: string): Promise<boolean> {
  if (!text) return false;
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to textarea fallback on mobile / restricted webviews
    }
  }
  if (typeof document === 'undefined') return false;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  textarea.style.pointerEvents = 'none';
  document.body.appendChild(textarea);
  textarea.select();
  textarea.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(textarea);
  return ok;
}

interface CaptionStyleSelectorGridProps {
  selectedStyle: VideoCaptionStyleId;
  onSelectStyle: (
    styleId: VideoCaptionStyleId,
    defaultTextColor: string,
    defaultHighlightColor: string,
    defaultBackgroundBox: boolean,
  ) => void;
}

const CaptionStyleSelectorGrid = React.memo<CaptionStyleSelectorGridProps>(
  ({ selectedStyle, onSelectStyle }) => (
    <div className="grid grid-cols-2 gap-2">
      {VIDEO_CAPTION_STYLES.slice(0, 8).map((styleOpt) => {
        const selected = selectedStyle === styleOpt.id;
        const cardSpec = getCaptionStyleVisualSpec(styleOpt.id);
        const cardFontSize = Math.round(13.5 * cardSpec.sizeMultiplier);
        const cardStroke = Math.max(1.5, Number((cardFontSize * cardSpec.strokeRatio).toFixed(1)));
        const isHighContrastBox = styleOpt.id === 'high_contrast_box';
        return (
          <button
            key={styleOpt.id}
            type="button"
            aria-pressed={selected}
            onClick={() =>
              onSelectStyle(
                styleOpt.id,
                styleOpt.defaultTextColor,
                styleOpt.defaultHighlightColor,
                styleOpt.defaultBackgroundBox,
              )
            }
            className={`group relative flex flex-col overflow-hidden rounded-xl border text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
              selected
                ? 'border-slate-900 ring-2 ring-slate-900 shadow-sm'
                : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs'
            }`}
          >
            <div className="relative flex h-12 w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#070B14] via-slate-950 to-[#0B1120] px-1.5">
              {selected && (
                <span
                  className="absolute right-1.5 top-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-orange-600 text-white shadow-xs"
                  aria-hidden="true"
                >
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                </span>
              )}
              <div
                className={`flex items-baseline justify-center gap-1 select-none whitespace-nowrap ${
                  isHighContrastBox
                    ? 'rounded-md border border-slate-700/80 bg-[#0F172A] px-2 py-1 shadow-xs'
                    : ''
                }`}
                style={{
                  fontFamily: cardSpec.fontFamily,
                  fontWeight: cardSpec.fontWeight,
                  fontStyle: cardSpec.fontStyle,
                  textTransform: cardSpec.uppercase ? 'uppercase' : 'none',
                  fontSize: `${cardFontSize}px`,
                  lineHeight: 1.08,
                  letterSpacing: cardSpec.letterSpacing,
                  paintOrder: 'stroke fill',
                  WebkitTextStroke: `${cardStroke}px #000000`,
                  textShadow: cardSpec.neonBloom
                    ? `0 2px 5px rgba(0,0,0,0.96), 0 0 12px ${styleOpt.defaultTextColor}`
                    : '0 2px 5px rgba(0,0,0,0.96)',
                }}
              >
                {styleOpt.id === 'saffron_glow' && (
                  <>
                    <span style={{ color: '#FFFFFF' }}>ASLI</span>
                    <span
                      style={{
                        color: '#FFB800',
                        textShadow: '0 2px 6px rgba(0,0,0,0.98), 0 0 14px rgba(255,184,0,0.88)',
                      }}
                    >
                      GOLD
                    </span>
                  </>
                )}
                {styleOpt.id === 'bold_punchy' && (
                  <span
                    style={{
                      color: '#65FF3B',
                      textShadow: '0 2px 5px rgba(0,0,0,0.96), 0 0 10px rgba(101,255,59,0.5)',
                    }}
                  >
                    WALA HU
                  </span>
                )}
                {styleOpt.id === 'neon_pop' && (
                  <>
                    <span style={{ color: '#FFFFFF' }}>FAST</span>
                    <span
                      style={{
                        color: '#00F5FF',
                        textShadow: '0 2px 6px rgba(0,0,0,0.98), 0 0 14px rgba(0,245,255,0.88)',
                      }}
                    >
                      TRACK
                    </span>
                  </>
                )}
                {styleOpt.id === 'desi_viral' && (
                  <>
                    <span style={{ color: '#FFFFFF' }}>SUNO</span>
                    <span
                      style={{
                        color: '#FF7A1A',
                        textShadow: '0 2px 6px rgba(0,0,0,0.98), 0 0 12px rgba(255,122,26,0.82)',
                      }}
                    >
                      YAAR
                    </span>
                  </>
                )}
                {styleOpt.id === 'high_contrast_box' && (
                  <>
                    <span style={{ color: '#FFFFFF' }}>Real</span>
                    <span style={{ color: '#FFD000' }}>Story</span>
                  </>
                )}
                {styleOpt.id === 'multi_pop' && (
                  <>
                    <span
                      style={{
                        color: '#65FF3B',
                        textShadow: '0 2px 5px rgba(0,0,0,0.96), 0 0 10px rgba(101,255,59,0.55)',
                      }}
                    >
                      LOG
                    </span>
                    <span
                      style={{
                        color: '#FFFFFF',
                        textShadow: '0 2px 5px rgba(0,0,0,0.96), 0 0 8px rgba(255,255,255,0.45)',
                      }}
                    >
                      CHALO
                    </span>
                    <span
                      style={{
                        color: '#FFD000',
                        textShadow: '0 2px 5px rgba(0,0,0,0.96), 0 0 10px rgba(255,208,0,0.58)',
                      }}
                    >
                      HO
                    </span>
                  </>
                )}
                {styleOpt.id === 'cobalt_story' && (
                  <>
                    <span
                      style={{
                        color: '#FFFFFF',
                        fontWeight: 700,
                        fontSize: '0.78em',
                        textShadow: '0 2px 5px rgba(0,0,0,0.96)',
                      }}
                    >
                      real
                    </span>
                    <span
                      style={{
                        color: '#2F6BFF',
                        fontWeight: 900,
                        fontSize: '1.14em',
                        textShadow: '0 2px 6px rgba(0,0,0,0.98), 0 0 14px rgba(59,130,246,0.9)',
                      }}
                    >
                      STORY
                    </span>
                  </>
                )}
                {styleOpt.id === 'vibe_pink' && (
                  <>
                    <span style={{ color: '#FFFFFF' }}>VIBE</span>
                    <span
                      style={{
                        color: '#FF389C',
                        textShadow: '0 2px 6px rgba(0,0,0,0.96), 0 0 14px rgba(255,56,156,0.82)',
                      }}
                    >
                      CHECK
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex w-full flex-col gap-0.5 border-t border-slate-100 bg-white px-2 py-1.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold text-slate-900 leading-tight truncate">
                  {styleOpt.label}
                </span>
                {selected && (
                  <span className="h-1.5 w-1.5 rounded-full bg-orange-600 shrink-0" aria-hidden="true" />
                )}
              </div>
              <span
                className={`text-[10px] leading-tight truncate ${
                  selected ? 'font-semibold text-orange-600' : 'text-slate-500'
                }`}
              >
                {selected ? 'Active' : styleOpt.badgeLabel}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  ),
);

interface TimedCueRowProps {
  cue: AutoCaptionCue;
  index: number;
  isActive: boolean;
  isCopied: boolean;
  lineVisual: MatchedCaptionContextVisual | null;
  onSeekToCue: (cue: AutoCaptionCue) => void;
  onFocusWhilePaused: (cue: AutoCaptionCue) => void;
  onEditCueText: (index: number, nextText: string) => void;
  onEditCueTiming: (index: number, field: 'start_time' | 'end_time', rawValue: string) => void;
  onCopyLine: (index: number, text: string) => void;
}

const TimedCueRow = React.memo<TimedCueRowProps>(
  ({
    cue,
    index,
    isActive,
    isCopied,
    lineVisual,
    onSeekToCue,
    onFocusWhilePaused,
    onEditCueText,
    onEditCueTiming,
    onCopyLine,
  }) => {
    const [startDraft, setStartDraft] = useState(cue.start_time);
    const [endDraft, setEndDraft] = useState(cue.end_time);

    useEffect(() => {
      setStartDraft(cue.start_time);
    }, [cue.start_time]);

    useEffect(() => {
      setEndDraft(cue.end_time);
    }, [cue.end_time]);

    const commitTiming = (field: 'start_time' | 'end_time', value: string) => {
      const trimmed = value.trim();
      if (!trimmed) {
        if (field === 'start_time') setStartDraft(cue.start_time);
        else setEndDraft(cue.end_time);
        return;
      }
      onEditCueTiming(index, field, trimmed);
    };

    return (
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-5 py-3 transition-colors ${
          isActive ? 'bg-orange-50/60' : 'hover:bg-neutral-50/80'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <div className="inline-flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onSeekToCue(cue)}
              title="Jump video preview to this timestamp"
              aria-label={`Jump to line ${index + 1}`}
              className={`inline-flex h-6 w-6 items-center justify-center rounded-md border text-xs transition-colors cursor-pointer ${
                isActive
                  ? 'border-orange-300 bg-orange-100 text-orange-700'
                  : 'border-slate-200 bg-white text-slate-500 hover:border-orange-300 hover:text-orange-700'
              }`}
            >
              <Play className="h-3 w-3 fill-current" aria-hidden="true" />
            </button>
            <span className="font-mono text-xs tabular-nums text-slate-400 w-5 text-center">
              {String(index + 1).padStart(2, '0')}
            </span>
            <input
              type="text"
              value={startDraft}
              aria-label={`Start time for line ${index + 1}`}
              onFocus={() => onFocusWhilePaused(cue)}
              onChange={(e) => setStartDraft(e.target.value)}
              onBlur={() => commitTiming('start_time', startDraft)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  commitTiming('start_time', startDraft);
                  (e.target as HTMLInputElement).blur();
                }
              }}
              className={`w-[70px] rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums focus:border-orange-500 focus:bg-white focus:outline-none ${
                isActive
                  ? 'border-orange-200 bg-white text-orange-700'
                  : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300'
              }`}
            />
            <span className="text-[11px] text-slate-400 select-none">→</span>
            <input
              type="text"
              value={endDraft}
              aria-label={`End time for line ${index + 1}`}
              onFocus={() => onFocusWhilePaused(cue)}
              onChange={(e) => setEndDraft(e.target.value)}
              onBlur={() => commitTiming('end_time', endDraft)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  commitTiming('end_time', endDraft);
                  (e.target as HTMLInputElement).blur();
                }
              }}
              className={`w-[70px] rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums focus:border-orange-500 focus:bg-white focus:outline-none ${
                isActive
                  ? 'border-orange-200 bg-white text-orange-700'
                  : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300'
              }`}
            />
          </div>

          <div className="flex items-center gap-2 min-w-0 flex-1">
            {lineVisual && (
              <span
                title={lineVisual.label}
                className="shrink-0 text-sm select-none"
                aria-hidden="true"
              >
                {lineVisual.emoji}
              </span>
            )}
            <input
              type="text"
              value={cue.text}
              aria-label={`Edit caption line ${index + 1}`}
              onFocus={() => onFocusWhilePaused(cue)}
              onChange={(e) => onEditCueText(index, e.target.value)}
              className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 text-[15px] font-medium text-slate-900 hover:border-slate-200 hover:bg-white focus:border-orange-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => onCopyLine(index, cue.text)}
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
  },
);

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
  const [playbackSyncMode, setPlaybackSyncMode] = useState<PlaybackSyncMode>('auto');
  const prevSyncModeRef = useRef<PlaybackSyncMode>('auto');
  const [snapshot, setSnapshot] = useState<{
    time: number;
    playbackRate: number;
    match: ActiveCaptionMatch | null;
    wordState: WordByWordCueState | null;
  }>({ time: 0, playbackRate: 1, match: null, wordState: null });
  const [isPlaying, setIsPlaying] = useState(false);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [videoDimensions, setVideoDimensions] = useState<{ width: number; height: number }>({
    width: 720,
    height: 1280,
  });
  const [previewSize, setPreviewSize] = useState<{ width: number; height: number }>({
    width: 250,
    height: 420,
  });

  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportDone, setExportDone] = useState(false);
  const [generatedVideo, setGeneratedVideo] = useState<{
    url: string;
    filename: string;
  } | null>(null);
  const [isGeneratedDirty, setIsGeneratedDirty] = useState(false);
  const generatedUrlRef = useRef<string | null>(null);

  const showingGeneratedVideo = Boolean(generatedVideo && !isGeneratedDirty);
  const activePlayerUrl = showingGeneratedVideo ? generatedVideo!.url : videoUrl;

  const updateSettings = useCallback(
    (updater: (prev: VideoCaptionSettings) => VideoCaptionSettings) => {
      setSettings(updater);
      if (generatedVideo) {
        setIsGeneratedDirty(true);
      }
    },
    [generatedVideo],
  );

  const handleSelectCaptionStyle = useCallback(
    (
      styleId: VideoCaptionStyleId,
      defaultTextColor: string,
      defaultHighlightColor: string,
      defaultBackgroundBox: boolean,
    ) => {
      updateSettings((prev) => ({
        ...prev,
        style: styleId,
        textColor: defaultTextColor,
        highlightColor: defaultHighlightColor,
        showBackgroundBox: defaultBackgroundBox,
      }));
    },
    [updateSettings],
  );

  // Keep previewSize synced with actual rendered video container dimensions for exact 1-2 line font scaling
  useEffect(() => {
    const el = previewBoxRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.height > 40 && rect.width > 40) {
        setPreviewSize({ width: rect.width, height: rect.height });
      }
    };
    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateSize);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [videoUrl, videoDimensions]);

  const normalizedCues = useMemo(
    () => (videoDuration > 0.3 ? normalizeCuesToDuration(cues, videoDuration) : cues),
    [cues, videoDuration],
  );

  const precomputedWindows = useMemo(
    () => precomputeCaptionWindows(normalizedCues),
    [normalizedCues],
  );

  const lastCheckedTickRef = useRef<{ time: number; rate: number }>({ time: -1, rate: 1 });

  const computeSnapshot = useCallback(
    (rawTime: number, playing: boolean, playbackRate = 1) => {
      const safeTime = Math.max(0, Number.isFinite(rawTime) ? rawTime : 0);
      const safeRate =
        Number.isFinite(playbackRate) && playbackRate > 0 ? playbackRate : 1;
      const leadOverride = playing ? undefined : 0;
      const found = findActiveCaptionCueFast(
        precomputedWindows,
        safeTime,
        playing,
        safeRate,
        leadOverride,
      );
      if (!found) {
        return { time: safeTime, playbackRate: safeRate, match: null, wordState: null };
      }
      const { window: win, match } = found;
      const isPausedAtStart = !playing && safeTime < match.startSeconds;
      const { revealedCount, activeWordIndex } = getWordProgressFast(
        win,
        safeTime,
        settings.wordByWord,
        isPausedAtStart,
        safeRate,
        leadOverride,
      );
      const wordState: WordByWordCueState = {
        words: win.words,
        visibleWords:
          revealedCount === win.words.length
            ? win.words
            : win.words.slice(0, revealedCount),
        activeWordIndex,
      };
      return {
        time: safeTime,
        playbackRate: safeRate,
        match,
        wordState,
      };
    },
    [precomputedWindows, settings.wordByWord],
  );

  // Single source of truth: read currentTime, playbackRate, duration & playback state directly from the <video> element
  const syncFromVideoElement = useCallback(
    (videoEl: HTMLVideoElement | null, forceCommit = false) => {
      if (!videoEl) {
        const fallbackRate = playbackSyncMode === 'auto' ? 1 : playbackSyncMode;
        setSnapshot(computeSnapshot(0, false, fallbackRate));
        return;
      }

      if (!showingGeneratedVideo && Number.isFinite(videoEl.duration) && videoEl.duration > 0.3) {
        const realDur = videoEl.duration;
        setVideoDuration((prev) => (Math.abs(prev - realDur) > 0.05 ? realDur : prev));
      }

      const rawTime = Math.max(
        0,
        Number.isFinite(videoEl.currentTime) ? videoEl.currentTime : 0,
      );
      const rate =
        Number.isFinite(videoEl.playbackRate) && videoEl.playbackRate > 0
          ? videoEl.playbackRate
          : 1;
      const playing = !videoEl.paused && !videoEl.ended;

      // Skip redundant computations when video frame time hasn't meaningfully advanced
      if (
        !forceCommit &&
        playing &&
        !videoEl.seeking &&
        Math.abs(rawTime - lastCheckedTickRef.current.time) < 0.012 &&
        Math.abs(rate - lastCheckedTickRef.current.rate) < 0.01
      ) {
        return;
      }
      lastCheckedTickRef.current = { time: rawTime, rate };

      const leadOverride = playing ? undefined : 0;
      const found = findActiveCaptionCueFast(
        precomputedWindows,
        rawTime,
        playing,
        rate,
        leadOverride,
      );

      if (!found) {
        setSnapshot((prev) => {
          if (
            !forceCommit &&
            playing &&
            !videoEl.seeking &&
            prev.match === null &&
            Math.abs(prev.playbackRate - rate) < 0.01
          ) {
            return prev;
          }
          return { time: rawTime, playbackRate: rate, match: null, wordState: null };
        });
        return;
      }

      const { window: win, match } = found;
      const isPausedAtStart = !playing && rawTime < match.startSeconds;
      const { revealedCount, activeWordIndex } = getWordProgressFast(
        win,
        rawTime,
        settings.wordByWord,
        isPausedAtStart,
        rate,
        leadOverride,
      );

      setSnapshot((prev) => {
        if (!forceCommit && !videoEl.seeking && playing) {
          const sameRate = Math.abs(prev.playbackRate - rate) < 0.01;
          const sameCue = (prev.match?.index ?? -1) === match.index;
          const sameCount = (prev.wordState?.visibleWords.length ?? 0) === revealedCount;
          const sameWord = (prev.wordState?.activeWordIndex ?? -1) === activeWordIndex;
          if (sameRate && sameCue && sameCount && sameWord) {
            return prev;
          }
        }
        return {
          time: rawTime,
          playbackRate: rate,
          match,
          wordState: {
            words: win.words,
            visibleWords:
              revealedCount === win.words.length
                ? win.words
                : win.words.slice(0, revealedCount),
            activeWordIndex,
          },
        };
      });
    },
    [
      computeSnapshot,
      playbackSyncMode,
      precomputedWindows,
      settings.wordByWord,
      showingGeneratedVideo,
    ],
  );

  // Track playback on animation frames for responsive caption and word highlighting.
  useEffect(() => {
    if (!isPlaying || showingGeneratedVideo) return;
    let rafId = 0;
    const tick = () => {
      const v = videoRef.current;
      if (!document.hidden && v && !v.paused && !v.ended) {
        syncFromVideoElement(v, false);
      }
      if (v && !v.paused && !v.ended) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, showingGeneratedVideo, syncFromVideoElement]);

  // Refresh live caption overlay immediately whenever timed cues, style, or sync settings change
  useEffect(() => {
    if (showingGeneratedVideo) return;
    syncFromVideoElement(videoRef.current, true);
  }, [
    showingGeneratedVideo,
    precomputedWindows,
    settings.wordByWord,
    settings.style,
    settings.textColor,
    settings.highlightColor,
    settings.showBackgroundBox,
    settings.fontSize,
    settings.position,
    syncFromVideoElement,
  ]);

  useEffect(() => {
    const v = videoRef.current;
    const prevMode = prevSyncModeRef.current;
    prevSyncModeRef.current = playbackSyncMode;

    if (v) {
      if (playbackSyncMode !== 'auto') {
        v.defaultPlaybackRate = playbackSyncMode;
        if (Math.abs(v.playbackRate - playbackSyncMode) > 0.01) {
          v.playbackRate = playbackSyncMode;
        }
      } else if (prevMode !== 'auto') {
        v.defaultPlaybackRate = 1;
        v.playbackRate = 1;
      }
    }
    syncFromVideoElement(v, true);
  }, [playbackSyncMode, activePlayerUrl, syncFromVideoElement]);

  useEffect(() => {
    // Clear previous generated captioned video if source video changes
    if (generatedUrlRef.current) {
      URL.revokeObjectURL(generatedUrlRef.current);
      generatedUrlRef.current = null;
    }
    setGeneratedVideo(null);
    setIsGeneratedDirty(false);
    setIsPlaying(false);
    setVideoDuration(0);
    setPlaybackSyncMode('auto');
    setSnapshot({ time: 0, playbackRate: 1, match: null, wordState: null });
  }, [videoUrl]);

  useEffect(() => {
    return () => {
      exportAbortRef.current?.abort();
      if (generatedUrlRef.current) {
        URL.revokeObjectURL(generatedUrlRef.current);
        generatedUrlRef.current = null;
      }
    };
  }, []);

  const activeMatch = snapshot.match;
  const activeCueIndex = activeMatch?.index ?? 0;
  const wordState = snapshot.wordState;

  const isMultiPop = settings.style === 'multi_pop';
  const isCobaltStory = settings.style === 'cobalt_story';
  const isDualAccentStyle =
    settings.style === 'saffron_glow' ||
    settings.style === 'neon_pop' ||
    settings.style === 'desi_viral' ||
    settings.style === 'high_contrast_box' ||
    isCobaltStory ||
    settings.style === 'vibe_pink';
  const displayWords = useMemo(
    () => (wordState ? wordState.visibleWords : []),
    [wordState],
  );

  const contextVisualsByIndex = useMemo(
    () => (settings.showContextVisuals ? selectContextVisualsForCues(normalizedCues) : []),
    [normalizedCues, settings.showContextVisuals],
  );

  const contextVisual =
    activeMatch && settings.showContextVisuals
      ? (contextVisualsByIndex[activeMatch.index] ?? null)
      : null;

  const visualSpec = getCaptionStyleVisualSpec(settings.style);
  const baseScaledFontSize = Math.max(
    13,
    Math.round(previewSize.height * (settings.fontSize / 480) * visualSpec.sizeMultiplier),
  );
  const scaledPreviewFontSize = (() => {
    const textLen = activeMatch?.cue.text.trim().length ?? 0;
    if (textLen === 0) return baseScaledFontSize;
    const widthFactor = visualSpec.uppercase ? 0.76 : 0.68;
    const usableWidth = previewSize.width * (settings.showBackgroundBox ? 0.78 : 0.88);
    const charsPerLine = Math.max(6, usableWidth / (baseScaledFontSize * widthFactor));
    const twoLineCharBudget = charsPerLine * 1.65;
    if (textLen <= twoLineCharBudget) return baseScaledFontSize;
    const fitRatio = Math.sqrt(twoLineCharBudget / textLen);
    return Math.max(11, Math.floor(baseScaledFontSize * Math.min(1, fitRatio)));
  })();
  const strokeWidthPx = Math.max(
    visualSpec.minStrokePx,
    Math.round(scaledPreviewFontSize * visualSpec.strokeRatio),
  );
  const wordPalette = resolveCaptionWordColors(settings);

  const handleSeekToCue = useCallback(
    (cue: AutoCaptionCue) => {
      const sec = parseTimestampToSeconds(cue.start_time);
      const targetSec = Math.max(0, sec);
      if (videoRef.current) {
        videoRef.current.currentTime = targetSec;
        const rate =
          Number.isFinite(videoRef.current.playbackRate) && videoRef.current.playbackRate > 0
            ? videoRef.current.playbackRate
            : 1;
        const playing = !videoRef.current.paused && !videoRef.current.ended;
        setSnapshot(computeSnapshot(targetSec, playing, rate));
      } else {
        setSnapshot(
          computeSnapshot(targetSec, false, playbackSyncMode === 'auto' ? 1 : playbackSyncMode),
        );
      }
    },
    [computeSnapshot, playbackSyncMode],
  );

  const handleFocusCueWhilePaused = useCallback(
    (cue: AutoCaptionCue) => {
      const v = videoRef.current;
      if (!v || v.paused || v.ended) {
        handleSeekToCue(cue);
      }
    },
    [handleSeekToCue],
  );

  const handleEditCueText = useCallback(
    (index: number, nextText: string) => {
      const updated = normalizedCues.map((cue, idx) => {
        if (idx !== index) return cue;
        const startSec = parseTimestampToSeconds(cue.start_time);
        const endSec = parseTimestampToSeconds(cue.end_time);
        return {
          ...cue,
          text: nextText,
          words: remapWordTimings(nextText, startSec, endSec),
        };
      });
      if (generatedVideo) {
        setIsGeneratedDirty(true);
      }
      onUpdateCues(updated);
    },
    [generatedVideo, normalizedCues, onUpdateCues],
  );

  const handleEditCueTiming = useCallback(
    (index: number, field: 'start_time' | 'end_time', rawValue: string) => {
      const parsedSec = parseTimestampToSeconds(rawValue);
      if (!Number.isFinite(parsedSec) || parsedSec < 0) return;

      const updated = normalizedCues.map((cue, idx) => {
        if (idx !== index) return cue;
        let startSec = parseTimestampToSeconds(cue.start_time);
        let endSec = parseTimestampToSeconds(cue.end_time);
        const maxDur = videoDuration > 0.3 ? videoDuration : 3600;

        if (field === 'start_time') {
          startSec = Math.min(Math.max(0, maxDur - 0.16), Math.max(0, parsedSec));
          if (endSec < startSec + 0.16) {
            endSec = Math.min(maxDur, startSec + 0.16);
          }
        } else {
          endSec = Math.min(maxDur, Math.max(startSec + 0.16, parsedSec));
        }

        return {
          ...cue,
          start_time: formatSecondsToCueTimestamp(startSec),
          end_time: formatSecondsToCueTimestamp(endSec),
          words: remapWordTimings(cue.text, startSec, endSec),
        };
      });
      if (generatedVideo) {
        setIsGeneratedDirty(true);
      }
      onUpdateCues(updated);
    },
    [generatedVideo, normalizedCues, onUpdateCues, videoDuration],
  );

  const handleCopyAll = async () => {
    if (normalizedCues.length === 0) return;
    const allLines = normalizedCues.map((cue) => cue.text.trim()).filter(Boolean).join('\n');
    const copied = await copyTextSafely(allLines);
    if (copied) {
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 1600);
    }
  };

  const handleCopyLine = useCallback(async (index: number, text: string) => {
    const copied = await copyTextSafely(text);
    if (copied) {
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex((prev) => (prev === index ? null : prev)), 1500);
    }
  }, []);

  const handleDownloadSrt = () => {
    if (normalizedCues.length === 0) return;
    const srtText = buildSrtContent(normalizedCues);
    const blob = new Blob([srtText], { type: 'application/x-subrip;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'reelchitra-auto-captions.srt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const triggerBlobDownload = (url: string, filename: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportCaptionedVideo = async () => {
    if (!videoUrl || cues.length === 0 || exporting) return;

    // If an up-to-date generated captioned video already exists, download directly from it
    if (generatedVideo && !isGeneratedDirty) {
      triggerBlobDownload(generatedVideo.url, generatedVideo.filename);
      setExportDone(true);
      setTimeout(() => setExportDone(false), 2500);
      return;
    }

    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
      setIsPlaying(false);
    }

    setExportError(null);
    setExportDone(false);
    setExporting(true);
    setExportProgress(0);

    const controller = new AbortController();
    exportAbortRef.current = controller;

    try {
      const { blob, filename } = await exportCaptionedVideo({
        videoUrl,
        cues: normalizedCues,
        settings,
        onProgress: (pct) => setExportProgress(pct),
        signal: controller.signal,
      });

      const nextGeneratedUrl = URL.createObjectURL(blob);
      if (generatedUrlRef.current) {
        URL.revokeObjectURL(generatedUrlRef.current);
      }
      generatedUrlRef.current = nextGeneratedUrl;

      setGeneratedVideo({ url: nextGeneratedUrl, filename });
      setIsGeneratedDirty(false);
      setIsPlaying(false);
      setSnapshot(computeSnapshot(0, false, 1));

      triggerBlobDownload(nextGeneratedUrl, filename);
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

  const baseOverlayTextStyle = useMemo<React.CSSProperties>(
    () => ({
      fontSize: `${scaledPreviewFontSize}px`,
      lineHeight: visualSpec.lineHeight,
      fontWeight: visualSpec.fontWeight,
      fontStyle: visualSpec.fontStyle,
      textTransform: visualSpec.uppercase ? 'uppercase' : 'none',
      letterSpacing: visualSpec.letterSpacing,
      color: settings.textColor,
      fontFamily: visualSpec.fontFamily,
      paintOrder: 'stroke fill',
      WebkitTextStroke: `${strokeWidthPx}px #000000`,
      textShadow: visualSpec.neonBloom
        ? `0 2px 4px rgba(0,0,0,0.94), 0 0 14px ${wordPalette.activeGlow}`
        : '0 3px 5px rgba(0,0,0,0.94)',
    }),
    [
      scaledPreviewFontSize,
      settings.textColor,
      strokeWidthPx,
      visualSpec.fontFamily,
      visualSpec.fontStyle,
      visualSpec.fontWeight,
      visualSpec.letterSpacing,
      visualSpec.lineHeight,
      visualSpec.neonBloom,
      visualSpec.uppercase,
      wordPalette.activeGlow,
    ],
  );

  // Explicit box style reset so toggling OFF guarantees zero residual box on any segment
  const maxTwoLineHeightPx = Math.ceil(
    scaledPreviewFontSize * visualSpec.lineHeight * 2 +
      (settings.showBackgroundBox ? Math.max(8, Math.round(scaledPreviewFontSize * 0.36)) : 4),
  );
  const boxContainerStyle = useMemo<React.CSSProperties>(
    () =>
      settings.showBackgroundBox
        ? {
            backgroundColor: settings.highlightColor,
            padding: `${Math.max(4, Math.round(scaledPreviewFontSize * 0.16))}px ${Math.max(10, Math.round(scaledPreviewFontSize * 0.4))}px`,
            borderRadius: `${Math.round(scaledPreviewFontSize * 0.24)}px`,
            boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
            maxHeight: `${maxTwoLineHeightPx}px`,
            overflow: 'hidden',
          }
        : {
            backgroundColor: 'transparent',
            padding: 0,
            borderRadius: 0,
            boxShadow: 'none',
            maxHeight: `${maxTwoLineHeightPx}px`,
            overflow: 'hidden',
          },
    [maxTwoLineHeightPx, scaledPreviewFontSize, settings.highlightColor, settings.showBackgroundBox],
  );

  return (
    <section id="auto-captions" className="scroll-mt-20">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Auto Captions Studio
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Synced verbatim captions with instant style presets, bright custom colors, inline line editing, and .SRT or video export.
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-500">
          {cues.length} timed lines · Synced & .SRT Ready
        </span>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Left Column: Live Video Player + Customization Panel Directly Below */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-600 min-w-0">
              <Play className="h-3.5 w-3.5 shrink-0 text-orange-600" aria-hidden="true" />
              <span className="truncate font-mono tabular-nums">
                {showingGeneratedVideo
                  ? 'Final Captioned Video Ready'
                  : activeMatch
                    ? `Line ${String(activeCueIndex + 1).padStart(2, '0')} · ${activeMatch.cue.start_time} → ${activeMatch.cue.end_time}`
                    : 'Live Caption Preview'}
              </span>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
              {videoDimensions.width}×{videoDimensions.height}
            </span>
          </div>

          {/* Single Primary Video Player (replaces source directly with generated captioned video once exported) */}
          <div className="flex justify-center rounded-lg bg-slate-950 p-3">
            {activePlayerUrl ? (
              <div
                ref={previewBoxRef}
                className={`relative overflow-hidden rounded-md bg-black ${
                  isPortrait
                    ? 'aspect-[9/16] max-h-[440px] w-auto'
                    : 'aspect-video w-full max-h-[320px]'
                }`}
              >
                <video
                  key={activePlayerUrl}
                  ref={videoRef}
                  src={activePlayerUrl}
                  controls
                  playsInline
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    if (v.videoWidth && v.videoHeight) {
                      setVideoDimensions({ width: v.videoWidth, height: v.videoHeight });
                    }
                    if (!showingGeneratedVideo && Number.isFinite(v.duration) && v.duration > 0.3) {
                      setVideoDuration(v.duration);
                    }
                    if (playbackSyncMode !== 'auto') {
                      v.defaultPlaybackRate = playbackSyncMode;
                      v.playbackRate = playbackSyncMode;
                    }
                    syncFromVideoElement(v, true);
                  }}
                  onDurationChange={(e) => {
                    const v = e.currentTarget;
                    if (!showingGeneratedVideo && Number.isFinite(v.duration) && v.duration > 0.3) {
                      setVideoDuration(v.duration);
                    }
                    syncFromVideoElement(v, true);
                  }}
                  onTimeUpdate={(e) => {
                    const v = e.currentTarget;
                    const playingNow = !v.paused && !v.ended;
                    if (playingNow !== isPlaying) {
                      setIsPlaying(playingNow);
                    }
                    syncFromVideoElement(v, v.paused || v.seeking);
                  }}
                  onRateChange={(e) => {
                    const v = e.currentTarget;
                    const actualRate =
                      Number.isFinite(v.playbackRate) && v.playbackRate > 0
                        ? v.playbackRate
                        : 1;
                    if (playbackSyncMode !== 'auto' && Math.abs(actualRate - playbackSyncMode) > 0.01) {
                      const matchingMode = ([1, 1.5, 2, 3] as const).find(
                        (r) => Math.abs(r - actualRate) < 0.01,
                      );
                      setPlaybackSyncMode(matchingMode ?? 'auto');
                    }
                    syncFromVideoElement(v, true);
                  }}
                  onSeeking={(e) => {
                    syncFromVideoElement(e.currentTarget, true);
                  }}
                  onSeeked={(e) => {
                    syncFromVideoElement(e.currentTarget, true);
                  }}
                  onPlay={(e) => {
                    const v = e.currentTarget;
                    if (v.ended || (Number.isFinite(v.duration) && v.duration > 0.3 && v.currentTime >= v.duration - 0.05)) {
                      v.currentTime = 0;
                    }
                    if (playbackSyncMode !== 'auto' && Math.abs(v.playbackRate - playbackSyncMode) > 0.01) {
                      v.defaultPlaybackRate = playbackSyncMode;
                      v.playbackRate = playbackSyncMode;
                    }
                    setIsPlaying(true);
                    syncFromVideoElement(v, true);
                  }}
                  onPlaying={(e) => {
                    setIsPlaying(true);
                    syncFromVideoElement(e.currentTarget, true);
                  }}
                  onPause={(e) => {
                    setIsPlaying(false);
                    syncFromVideoElement(e.currentTarget, true);
                  }}
                  onEnded={(e) => {
                    setIsPlaying(false);
                    syncFromVideoElement(e.currentTarget, true);
                  }}
                  style={{
                    filter:
                      !showingGeneratedVideo && settings.videoEnhance
                        ? VIDEO_ENHANCE_FILTER
                        : undefined,
                  }}
                  className="h-full w-full object-contain transition-[filter] duration-200"
                />

                {/* Live synced overlay renders only before burn-in or when editing; generated video already has captions burned in */}
                {!showingGeneratedVideo && displayWords.length > 0 && (
                  <div
                    aria-live="polite"
                    style={{ contain: 'layout style' }}
                    className={`pointer-events-none absolute inset-x-3 flex flex-col items-center gap-1 text-center max-w-full overflow-hidden ${
                      settings.position === 'top'
                        ? 'top-[6%]'
                        : settings.position === 'middle'
                          ? 'top-1/2 -translate-y-1/2'
                          : 'bottom-[21%]'
                    }`}
                  >
                    {/* Subtle context-matched emoji stacked cleanly above active chunk without heavy GPU filter layers */}
                    {contextVisual && !contextVisual.textAlreadyHasEmoji && (
                      <div
                        key={`context-emoji-${activeCueIndex}-${contextVisual.category}`}
                        aria-hidden="true"
                        title={contextVisual.label}
                        className="rc-emoji-pop inline-flex items-center justify-center shrink-0 select-none"
                        style={{
                          fontSize: `${Math.max(20, Math.round(scaledPreviewFontSize * 1.18))}px`,
                          lineHeight: 1,
                          textShadow: '0 2px 6px rgba(0,0,0,0.85)',
                        }}
                      >
                        {contextVisual.emoji}
                      </div>
                    )}

                    <div
                      className="inline-flex max-w-[94%] flex-wrap items-baseline justify-center gap-x-[0.34em] gap-y-[0.06em] break-words"
                      style={boxContainerStyle}
                    >
                      {(() => {
                        const fallbackFocusIdx = getDefaultFocusWordIndex(displayWords);
                        const useDualStyling = settings.wordByWord || isDualAccentStyle || isMultiPop;
                        return displayWords.map((word, wIdx) => {
                          const isLatestWord = settings.wordByWord
                            ? wordState !== null && wIdx === wordState.activeWordIndex
                            : (isDualAccentStyle || isMultiPop) && wIdx === fallbackFocusIdx;
                          const multiSwatch = isMultiPop
                            ? MULTI_POP_PALETTE[(activeCueIndex + wIdx) % MULTI_POP_PALETTE.length]
                            : null;
                          const wordColor = multiSwatch
                            ? multiSwatch.color
                            : useDualStyling
                              ? isLatestWord
                                ? wordPalette.activeColor
                                : wordPalette.restingColor
                              : settings.textColor;
                          const wordScale = useDualStyling
                            ? isLatestWord
                              ? visualSpec.activeScale
                              : visualSpec.restingScale
                            : undefined;
                          const renderedWord =
                            isCobaltStory && isLatestWord ? word.toUpperCase() : word;
                          const resolvedWeight = isCobaltStory
                            ? isLatestWord
                              ? 900
                              : 700
                            : baseOverlayTextStyle.fontWeight;
                          const glowColor = multiSwatch ? multiSwatch.glow : wordPalette.activeGlow;
                          const activeShadow =
                            isLatestWord || visualSpec.neonBloom || isMultiPop
                              ? `0 2px 5px rgba(0,0,0,0.96), 0 0 ${visualSpec.neonBloom ? 14 : 10}px ${glowColor}`
                              : baseOverlayTextStyle.textShadow;
                          return (
                            <span
                              key={`${activeCueIndex}-${wIdx}-${word}`}
                              className="inline-block origin-center"
                              style={{
                                ...baseOverlayTextStyle,
                                fontWeight: resolvedWeight,
                                color: wordColor,
                                opacity:
                                  !isMultiPop && useDualStyling && !isLatestWord
                                    ? wordPalette.restingOpacity
                                    : 1,
                                transform:
                                  wordScale !== undefined ? `scale(${wordScale})` : undefined,
                                textShadow: activeShadow,
                              }}
                            >
                              {renderedWord}
                            </span>
                          );
                        });
                      })()}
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
            {/* 1. Visual Caption Style Cards */}
            <div>
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 shrink-0">
                  <TypeIcon className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
                  <span>Caption Style</span>
                </span>
                <span className="text-[11px] text-slate-500 text-right truncate">
                  {VIDEO_CAPTION_STYLES.find((s) => s.id === settings.style)?.description}
                </span>
              </div>
              <CaptionStyleSelectorGrid
                selectedStyle={settings.style}
                onSelectStyle={handleSelectCaptionStyle}
              />
            </div>

            {/* Video Enhance compact premium pill control */}
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-800">Video Enhance</div>
                <p className="text-[11px] text-slate-500 truncate">
                  Balanced brightness, contrast & color clarity
                </p>
              </div>
              <button
                type="button"
                aria-pressed={settings.videoEnhance}
                onClick={() =>
                  updateSettings((prev) => ({
                    ...prev,
                    videoEnhance: !prev.videoEnhance,
                  }))
                }
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-[transform,background-color,border-color,box-shadow,color] duration-150 ease-out hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 focus-visible:ring-offset-1 ${
                  settings.videoEnhance
                    ? 'border-emerald-500/75 bg-slate-900 text-white shadow-[0_4px_14px_-3px_rgba(16,185,129,0.45)] hover:border-emerald-400 hover:bg-slate-800'
                    : 'border-slate-200 bg-slate-50 text-slate-700 shadow-xs hover:border-slate-300 hover:bg-white hover:text-slate-900'
                }`}
              >
                <Wand2
                  className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
                    settings.videoEnhance ? 'text-[#65FF3B]' : 'text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                <span>Enhance</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none tracking-wide uppercase ${
                    settings.videoEnhance
                      ? 'bg-[#65FF3B] font-bold text-slate-950'
                      : 'bg-slate-200/80 font-semibold text-slate-600'
                  }`}
                >
                  {settings.videoEnhance ? 'On' : 'Off'}
                </span>
              </button>
            </div>

            {/* Playback Speed & Sync selector (Auto Sync + 1x / 1.5x / 2x / 3x) */}
            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-neutral-50/70 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <Gauge className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
                  <span>Speed & Sync</span>
                </span>
                <span className="font-mono text-[11px] tabular-nums text-slate-500">
                  {playbackSyncMode === 'auto'
                    ? `Auto (${snapshot.playbackRate}x)`
                    : `${playbackSyncMode}x Locked`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Playback speed and caption sync">
                {PLAYBACK_SYNC_OPTIONS.map((opt) => {
                  const selected = playbackSyncMode === opt.value;
                  return (
                    <button
                      key={String(opt.value)}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setPlaybackSyncMode(opt.value);
                        const v = videoRef.current;
                        if (v) {
                          const targetRate = opt.value === 'auto' ? 1 : opt.value;
                          v.defaultPlaybackRate = targetRate;
                          if (Math.abs(v.playbackRate - targetRate) > 0.01) {
                            v.playbackRate = targetRate;
                          }
                          syncFromVideoElement(v, true);
                        }
                      }}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        selected
                          ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Background Box, Word Sync, and Icons/Emoji toggles */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={settings.showBackgroundBox}
                onClick={() =>
                  updateSettings((prev) => ({
                    ...prev,
                    showBackgroundBox: !prev.showBackgroundBox,
                  }))
                }
                className={`flex-1 min-w-[140px] inline-flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  settings.showBackgroundBox
                    ? 'border-orange-600 bg-orange-50 text-orange-800'
                    : 'border-slate-200 bg-neutral-50 text-slate-700 hover:bg-white hover:border-slate-300'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Square className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
                  updateSettings((prev) => ({
                    ...prev,
                    wordByWord: !prev.wordByWord,
                  }))
                }
                className={`flex-1 min-w-[130px] inline-flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  settings.wordByWord
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-neutral-50 text-slate-700 hover:bg-white hover:border-slate-300'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Word Sync</span>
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

              <button
                type="button"
                aria-pressed={settings.showContextVisuals}
                onClick={() =>
                  updateSettings((prev) => ({
                    ...prev,
                    showContextVisuals: !prev.showContextVisuals,
                  }))
                }
                className={`flex-1 min-w-[130px] inline-flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  settings.showContextVisuals
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                    : 'border-slate-200 bg-neutral-50 text-slate-700 hover:bg-white hover:border-slate-300'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Smile className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Icons/Emoji</span>
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                    settings.showContextVisuals
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {settings.showContextVisuals ? 'On' : 'Off'}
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
                        updateSettings((prev) => ({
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

              {/* Custom Color Pickers (changing Box Color does NOT force Background Box ON) */}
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
                      updateSettings((prev) => ({ ...prev, textColor: val }));
                    }}
                    onChange={(e) => {
                      const val = e.target.value;
                      updateSettings((prev) => ({ ...prev, textColor: val }));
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
                      updateSettings((prev) => ({
                        ...prev,
                        highlightColor: val,
                      }));
                    }}
                    onChange={(e) => {
                      const val = e.target.value;
                      updateSettings((prev) => ({
                        ...prev,
                        highlightColor: val,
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
                  min={20}
                  max={56}
                  step={1}
                  value={settings.fontSize}
                  onChange={(e) =>
                    updateSettings((prev) => ({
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
                      onClick={() => updateSettings((prev) => ({ ...prev, position: pos }))}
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
                  Exports your word-by-word captions, context icons & emojis, style, font size & position directly onto the video.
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
                  ) : showingGeneratedVideo ? (
                    <>
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Download Captioned Video</span>
                    </>
                  ) : generatedVideo && isGeneratedDirty ? (
                    <>
                      <Video className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Regenerate & Download Video</span>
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
          {normalizedCues.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No subtitle lines generated for this clip.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {normalizedCues.map((cue, idx) => (
                <TimedCueRow
                  key={idx}
                  cue={cue}
                  index={idx}
                  isActive={idx === activeCueIndex && activeMatch !== null}
                  isCopied={copiedIndex === idx}
                  lineVisual={
                    settings.showContextVisuals
                      ? (contextVisualsByIndex[idx] ?? null)
                      : null
                  }
                  onSeekToCue={handleSeekToCue}
                  onFocusWhilePaused={handleFocusCueWhilePaused}
                  onEditCueText={handleEditCueText}
                  onEditCueTiming={handleEditCueTiming}
                  onCopyLine={handleCopyLine}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
