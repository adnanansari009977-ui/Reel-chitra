import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  Code2,
  Copy,
  Crown,
  ExternalLink,
  Film,
  Hash,
  LayoutGrid,
  Loader2,
  Music,
  RotateCcw,
  Smartphone,
  Sparkles,
  Subtitles,
  Upload,
  Video,
} from 'lucide-react';
import { AutoCaptions } from './components/AutoCaptions';
import { CaptionPacks } from './components/CaptionPacks';
import { CoverStudio } from './components/CoverStudio';
import { HashtagsAndTip } from './components/HashtagsAndTip';
import { Header } from './components/Header';
import { JsonOutputView } from './components/JsonOutputView';
import { PaywallModal } from './components/PaywallModal';
import {
  CreatorAnalysisResult,
  CreatorNiche,
  ExtractedFrame,
} from './types/creator';
import {
  extractEvenlySpacedKeyframes,
  formatSecondsToTimestamp,
  readVideoMetadata,
  VideoMeta,
} from './utils/videoFrames';
import {
  alignCaptionsToAudioProfile,
  extractCompressedAudioWav,
} from './utils/videoAudio';
import { normalizeCuesToDuration } from './utils/videoCaptionConfig';

import {
  activateProSubscription,
  formatSubscriptionDate,
  readStoredTrialCount,
  readSubscriptionState,
  saveTrialCount,
  SubscriptionState,
} from './utils/subscription';
import {
  CaptionColorThemeId,
  CaptionStylePresetId,
} from './utils/captionStyles';
import { ensureAutoCaptions } from './utils/autoCaptionsFallback';
import {
  buildUpiIntentUrl,
  MASKED_UPI_ID,
  UPI_ID,
  UPI_PRIVACY_NOTE,
} from './config/payment';

const MAX_LOCAL_VIDEO_BYTES = 200 * 1024 * 1024; // Processed locally in browser; only 4 small JPEGs are uploaded
const CONFIGURED_GITHUB_REPO_URL = (
  (import.meta.env.VITE_GITHUB_REPO_URL as string | undefined) || ''
).trim();
const REPOSITORY_URL = CONFIGURED_GITHUB_REPO_URL || 'https://github.com';

const VIBE_OPTIONS: Array<{
  id: CreatorNiche;
  activeClass: string;
  dotClass: string;
}> = [
  {
    id: 'Auto Detect',
    activeClass: 'border-orange-400/70 bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-sm shadow-orange-500/25',
    dotClass: 'bg-orange-400',
  },
  {
    id: 'Vlog / Lifestyle',
    activeClass: 'border-cyan-400/70 bg-gradient-to-r from-sky-500 to-cyan-500 text-slate-950 shadow-sm shadow-cyan-500/25',
    dotClass: 'bg-cyan-400',
  },
  {
    id: 'Comedy / Skit',
    activeClass: 'border-amber-300/80 bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-sm shadow-amber-400/25',
    dotClass: 'bg-amber-400',
  },
  {
    id: 'Shayari / Motivation',
    activeClass: 'border-purple-400/70 bg-gradient-to-r from-purple-500 to-fuchsia-500 text-white shadow-sm shadow-purple-500/25',
    dotClass: 'bg-purple-400',
  },
  {
    id: 'Story / Facts',
    activeClass: 'border-emerald-400/70 bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 shadow-sm shadow-emerald-500/25',
    dotClass: 'bg-emerald-400',
  },
];

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoMeta, setVideoMeta] = useState<VideoMeta | null>(null);
  const [niche, setNiche] = useState<CreatorNiche>('Auto Detect');
  const [isDragging, setIsDragging] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysisStep, setAnalysisStep] = useState<'idle' | 'extracting' | 'generating'>('idle');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const [result, setResult] = useState<CreatorAnalysisResult | null>(null);
  const [frames, setFrames] = useState<ExtractedFrame[]>([]);
  const [activeView, setActiveView] = useState<'studio' | 'json'>('studio');

  const [trialRemaining, setTrialRemaining] = useState<number>(() => readStoredTrialCount());
  const [subscription, setSubscription] = useState<SubscriptionState>(() => readSubscriptionState());
  const [captionStyle, setCaptionStyle] = useState<CaptionStylePresetId>(() =>
    readSubscriptionState().isPro ? 'bold_punchy' : 'clean',
  );
  const [captionColorTheme, setCaptionColorTheme] = useState<CaptionColorThemeId>('saffron');
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [copiedInlineUpi, setCopiedInlineUpi] = useState(false);

  const syncSubscription = useCallback((): SubscriptionState => {
    const latest = readSubscriptionState();
    setSubscription(latest);
    return latest;
  }, []);

  useEffect(() => {
    saveTrialCount(trialRemaining);
  }, [trialRemaining]);

  useEffect(() => {
    const handleCheck = () => {
      syncSubscription();
    };
    const intervalId = window.setInterval(handleCheck, 30_000);
    window.addEventListener('focus', handleCheck);
    document.addEventListener('visibilitychange', handleCheck);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleCheck);
      document.removeEventListener('visibilitychange', handleCheck);
    };
  }, [syncSubscription]);

  useEffect(() => {
    return () => {
      if (videoUrl) {
        URL.revokeObjectURL(videoUrl);
      }
    };
  }, [videoUrl]);

  const isAccessLocked = (sub: SubscriptionState, remaining: number) =>
    sub.isExpired || (!sub.isPro && remaining <= 0);

  const handleFileSelected = useCallback(
    async (file: File) => {
      const latestSub = syncSubscription();
      if (isAccessLocked(latestSub, trialRemaining)) {
        setPaywallOpen(true);
        return;
      }

      setError(null);

      const lowerName = file.name.toLowerCase();
      const looksLikeVideo =
        file.type.startsWith('video/') ||
        /\.(mp4|mov|webm|mkv|m4v|3gp)$/i.test(lowerName);

      if (!looksLikeVideo) {
        setError('Please select a valid video file (MP4, MOV, WebM, or MKV).');
        return;
      }

      if (file.size > MAX_LOCAL_VIDEO_BYTES) {
        setError('Video exceeds 200 MB. Please select a shorter clip.');
        return;
      }

      if (videoUrl) {
        URL.revokeObjectURL(videoUrl);
      }

      const nextUrl = URL.createObjectURL(file);
      setVideoFile(file);
      setVideoUrl(nextUrl);
      setResult(null);
      setFrames([]);
      setVideoMeta(null);

      try {
        const meta = await readVideoMetadata(nextUrl);
        setVideoMeta(meta);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to read video properties. You can still tap Analyze to retry.',
        );
      }
    },
    [videoUrl, syncSubscription, trialRemaining],
  );

  const handleAnalyze = async () => {
    if (!videoFile || !videoUrl) {
      setError('Upload a video clip first.');
      return;
    }

    const latestSub = syncSubscription();
    // Block if 30-day plan expired or 3-video free trial finished
    if (isAccessLocked(latestSub, trialRemaining)) {
      setPaywallOpen(true);
      return;
    }

    setAnalyzing(true);
    setError(null);
    setAnalysisStep('extracting');
    setStatusMessage('Extracting frames & audio...');

    try {
      // Step 1: Extract 4 compressed JPEG keyframes + optional compact mono WAV audio in browser
      const [extracted, audioPayload] = await Promise.all([
        extractEvenlySpacedKeyframes(videoUrl, videoMeta?.duration),
        extractCompressedAudioWav(videoFile),
      ]);

      if (!videoMeta || videoMeta.duration === 0) {
        setVideoMeta({
          duration: extracted.duration,
          width: extracted.width,
          height: extracted.height,
        });
      }

      // Step 2: Send lightweight JPEG frames + optional audio + niche + duration to Gemini API
      setAnalysisStep('generating');
      setStatusMessage(
        audioPayload
          ? 'Transcribing audio & generating captions...'
          : 'Generating captions...',
      );

      const controller = new AbortController();
      const fetchTimeout = window.setTimeout(() => controller.abort(), 105000);

      let parsedResult: CreatorAnalysisResult | null = null;
      try {
        const response = await fetch('/api/analyze?stream=1', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            niche,
            durationSeconds: extracted.duration,
            keyframes: extracted.keyframes.map((kf) => ({
              timestamp: kf.timestamp,
              mimeType: kf.mimeType,
              base64: kf.base64,
            })),
            ...(audioPayload
              ? {
                  audio: {
                    mimeType: audioPayload.mimeType,
                    base64: audioPayload.base64,
                  },
                }
              : {}),
          }),
        });

        const contentType = response.headers.get('content-type') || '';

        if (!response.ok && contentType.includes('application/json')) {
          const errPayload = (await response.json().catch(() => null)) as { error?: string } | null;
          throw new Error(
            errPayload?.error || `Analysis failed with status ${response.status}.`,
          );
        }

        if (contentType.includes('application/x-ndjson') && response.body) {
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });

            const lines = buffer.split('\n');
            buffer = lines.pop() ?? '';

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed) continue;
              const event = JSON.parse(trimmed) as {
                type?: string;
                message?: string;
                data?: CreatorAnalysisResult;
                error?: string;
              };

              if (event.type === 'status' && event.message) {
                setStatusMessage(event.message);
              } else if (event.type === 'error') {
                throw new Error(event.error || 'Analysis failed. Please tap Retry.');
              } else if (event.type === 'result' && event.data) {
                parsedResult = event.data;
              }
            }
          }

          if (buffer.trim()) {
            const event = JSON.parse(buffer.trim()) as {
              type?: string;
              data?: CreatorAnalysisResult;
              error?: string;
            };
            if (event.type === 'error') {
              throw new Error(event.error || 'Analysis failed. Please tap Retry.');
            }
            if (event.type === 'result' && event.data) {
              parsedResult = event.data;
            }
          }
        } else {
          const payload = (await response.json()) as CreatorAnalysisResult & { error?: string };
          if (!response.ok) {
            throw new Error(payload?.error || `Analysis failed with status ${response.status}.`);
          }
          parsedResult = payload;
        }
      } catch (fetchErr) {
        if (fetchErr instanceof DOMException && fetchErr.name === 'AbortError') {
          throw new Error(
            'Request timed out while waiting for the AI model. Please check your connection and tap Retry.',
          );
        }
        if (fetchErr instanceof Error) {
          throw fetchErr;
        }
        throw new Error(
          'Network error while reaching the server. Please check your connection and tap Retry.',
        );
      } finally {
        window.clearTimeout(fetchTimeout);
      }

      if (
        !parsedResult ||
        !Array.isArray(parsedResult.best_photo_moments) ||
        parsedResult.best_photo_moments.length === 0
      ) {
        throw new Error('Incomplete analysis returned. Please tap Retry.');
      }

      // Pair each returned moment with its corresponding browser-extracted keyframe preview
      const pairedFrames: ExtractedFrame[] = extracted.keyframes.map((kf, idx) => {
        const moment = parsedResult.best_photo_moments[idx];
        return {
          timestamp: moment?.timestamp || kf.timestamp,
          seconds: kf.seconds,
          description:
            moment?.description || 'High-contrast frame ideal for your video cover.',
          dataUrl: kf.dataUrl,
          width: kf.width,
          height: kf.height,
        };
      });

      const guaranteedAutoCaptions = ensureAutoCaptions({
        rawAutoCaptions:
          parsedResult.auto_captions ??
          (parsedResult as { autoCaptions?: unknown }).autoCaptions,
        hooks: parsedResult.thumbnail_text_hooks,
        moments: parsedResult.best_photo_moments,
        captions: parsedResult.captions,
        niche,
        durationSeconds: extracted.duration,
      });

      const syncedAutoCaptions = audioPayload?.profile
        ? alignCaptionsToAudioProfile(
            guaranteedAutoCaptions,
            audioPayload.profile,
            extracted.duration,
          )
        : normalizeCuesToDuration(
            guaranteedAutoCaptions,
            extracted.duration,
            undefined,
            true,
          );

      const normalizedResult: CreatorAnalysisResult = {
        ...parsedResult,
        auto_captions: syncedAutoCaptions,
      };

      setResult(normalizedResult);
      setFrames(pairedFrames);

      // Deduct 1 free trial count ONLY after a valid analysis result succeeds
      if (!latestSub.isPro) {
        setTrialRemaining((prev) => Math.max(0, prev - 1));
      }
    } catch (err) {
      // Keep video and UI intact; surface exact readable error with Retry button
      setError(
        err instanceof Error
          ? err.message
          : 'Could not analyze video. Please tap Retry.',
      );
    } finally {
      setAnalyzing(false);
      setAnalysisStep('idle');
      setStatusMessage('');
    }
  };

  const handleReset = () => {
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
    }
    setVideoFile(null);
    setVideoUrl(null);
    setVideoMeta(null);
    setResult(null);
    setFrames([]);
    setError(null);
    setActiveView('studio');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleNavigateSection = (sectionId: string) => {
    setActiveView('studio');
    requestAnimationFrame(() => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  };

  const triggerFilePicker = () => {
    const latestSub = syncSubscription();
    if (isAccessLocked(latestSub, trialRemaining)) {
      setPaywallOpen(true);
      return;
    }
    fileInputRef.current?.click();
  };

  return (
    <div id="top" className="relative min-h-screen flex flex-col bg-[#0B0F1E] text-slate-100 overflow-x-hidden">
      {/* Lightweight Ambient Studio Glows (radial gradients avoid heavy mobile blur layer spikes) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden bg-[radial-gradient(circle_at_10%_5%,rgba(249,115,22,0.14),transparent_38%),radial-gradient(circle_at_90%_8%,rgba(147,51,234,0.16),transparent_40%),radial-gradient(circle_at_45%_95%,rgba(245,158,11,0.09),transparent_36%)]"
      />

      <Header
        trialRemaining={trialRemaining}
        subscription={subscription}
        onNavigateSection={handleNavigateSection}
        onSelectJsonView={() => {
          setActiveView('json');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onTriggerUpload={triggerFilePicker}
        onOpenPlanModal={() => {
          syncSubscription();
          setPaywallOpen(true);
        }}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,video/x-matroska,.mp4,.mov,.webm,.mkv"
        className="hidden"
        onChange={(e) => {
          const selected = e.target.files?.[0];
          if (selected) {
            void handleFileSelected(selected);
          }
        }}
      />

      <main className="relative z-10 mx-auto w-full max-w-[1280px] flex-1 px-4 sm:px-6 py-6 sm:py-9 space-y-10">
        {/* Studio Header & Upload Workspace */}
        <section aria-label="Video upload and analysis workspace">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <div className="mb-3 inline-flex flex-wrap items-center gap-2 rounded-full border border-amber-400/25 bg-white/[0.06] px-3.5 py-1.5 text-xs text-slate-200 backdrop-blur-xs">
                <span className="font-semibold text-amber-300">₹49/mo Creator Plan</span>
                <span aria-hidden="true" className="text-slate-500">•</span>
                <span>On-Device Frame Extraction</span>
                <span aria-hidden="true" className="text-slate-500">•</span>
                <span>Hindi, Hinglish & English</span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white text-balance leading-[1.15]">
                Turn raw reels into{' '}
                <span className="bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 bg-clip-text text-transparent">
                  scroll-stopping covers
                </span>{' '}
                and{' '}
                <span className="bg-gradient-to-r from-orange-400 via-pink-400 to-purple-400 bg-clip-text text-transparent">
                  viral captions.
                </span>
              </h1>
            </div>

            {result && (
              <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 p-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveView('studio')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeView === 'studio'
                      ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Studio View</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('json')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeView === 'json'
                      ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Mobile App JSON</span>
                </button>
              </div>
            )}
          </div>

          {/* Clear Error Banner with Retry button */}
          {error && (
            <div
              role="alert"
              className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-3.5 text-sm text-rose-100"
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
                <span className="break-words">{error}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {videoFile && (
                  <button
                    type="button"
                    onClick={() => void handleAnalyze()}
                    disabled={analyzing}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setError(null)}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/20 transition-colors cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Prominent Post-Trial / Expired Fallback Banner on Main Screen */}
          {isAccessLocked(subscription, trialRemaining) && (
            <div
              role="region"
              aria-label="Subscription required notice"
              className="mb-6 rounded-2xl border-2 border-amber-400/70 bg-gradient-to-r from-[#1A1530] via-[#22152C] to-[#26161C] p-5 sm:p-6 shadow-[0_0_32px_-8px_rgba(245,158,11,0.35)]"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-2">
                  <p className="font-display text-lg sm:text-xl font-bold tracking-tight text-amber-300">
                    {subscription.isExpired
                      ? '30-DAY PLAN EXPIRED — SUBSCRIBE FOR ₹49/MONTH TO CONTINUE'
                      : '3 FREE TRIAL VIDEOS OVER — SUBSCRIBE FOR ₹49/MONTH TO CONTINUE'}
                  </p>
                  <p className="text-sm text-slate-200">
                    {subscription.isExpired
                      ? `Your 30-day Creator Plan ended on ${formatSubscriptionDate(subscription.expiresAt)}. `
                      : ''}
                    Pay ₹49 via UPI (<span className="font-mono font-semibold text-amber-300">{MASKED_UPI_ID}</span>) and enter your UTR number to unlock 30 days of unlimited videos.
                  </p>
                  <p className="text-xs text-slate-400">
                    {UPI_PRIVACY_NOTE}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <a
                    href={buildUpiIntentUrl('upi://pay')}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:brightness-110 transition-all whitespace-nowrap shrink-0"
                  >
                    <Smartphone className="h-4 w-4" aria-hidden="true" />
                    <span>Pay ₹49 via UPI</span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(UPI_ID);
                      setCopiedInlineUpi(true);
                      setTimeout(() => setCopiedInlineUpi(false), 1600);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-white/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedInlineUpi ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                        <span className="text-emerald-300">Copied UPI ID</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy UPI ID</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaywallOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Confirm UTR & Unlock</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Upload / Active Clip Control Bar */}
          {!videoFile ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) {
                  void handleFileSelected(dropped);
                }
              }}
              className={`grid grid-cols-1 gap-8 rounded-2xl border p-5 sm:p-8 lg:grid-cols-12 items-stretch transition-all shadow-[0_24px_60px_-24px_rgba(15,23,42,0.95)] ${
                isDragging
                  ? 'border-orange-400 bg-[#171F3A]'
                  : 'border-indigo-400/25 bg-[#12182E]/95'
              }`}
            >
              <div className="lg:col-span-7 flex flex-col justify-center rounded-xl border border-dashed border-orange-400/35 bg-gradient-to-b from-[#171F3B] to-[#101529] p-6 sm:p-8 text-center">
                <div className="mx-auto mb-4 flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400/20 via-orange-500/25 to-purple-600/25 border border-orange-400/35 text-amber-300 shadow-lg shadow-orange-500/10">
                  <Upload className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="font-display text-xl font-bold text-white">
                  Drop your Reel, Short, or clip here
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-slate-300">
                  4 keyframes are extracted directly in your browser for fast, zero-timeout mobile analysis. Supports MP4, MOV, WebM, and MKV.
                </p>
                <div className="mt-6 flex justify-center">
                  <button
                    type="button"
                    onClick={triggerFilePicker}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 via-rose-500 to-purple-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-orange-500/25 hover:brightness-110 active:scale-[0.99] transition-all whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Video className="h-4 w-4" aria-hidden="true" />
                    <span>Select Video File</span>
                  </button>
                </div>
              </div>

              {/* Structured Cover Photo Studio & AI Output Feature Card */}
              <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-white/10 bg-[#0D1224]/90 p-5 sm:p-6">
                <div>
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-amber-300" aria-hidden="true" />
                      <h3 className="font-display text-base font-bold text-white">
                        Cover Photo Studio
                      </h3>
                    </div>
                    <span className="text-[11px] font-mono text-amber-300">
                      6-in-1 Output
                    </span>
                  </div>

                  <ul className="mt-4 space-y-2.5 text-sm">
                    <li className="flex items-center justify-between gap-3 rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2">
                      <span className="inline-flex items-center gap-2 font-medium text-slate-100">
                        <Camera className="h-3.5 w-3.5 text-orange-400 shrink-0" aria-hidden="true" />
                        <span>01. Cover Photo Moments</span>
                      </span>
                      <span className="font-mono text-xs tabular-nums text-amber-300">4 keyframe previews</span>
                    </li>
                    <li className="flex items-center justify-between gap-3 rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2">
                      <span className="inline-flex items-center gap-2 font-medium text-slate-100">
                        <Sparkles className="h-3.5 w-3.5 text-rose-400 shrink-0" aria-hidden="true" />
                        <span>02. Thumbnail Text Hooks</span>
                      </span>
                      <span className="font-mono text-xs tabular-nums text-rose-300">5 Hindi/Hinglish hooks</span>
                    </li>
                    <li className="flex items-center justify-between gap-3 rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2">
                      <span className="inline-flex items-center gap-2 font-medium text-slate-100">
                        <Subtitles className="h-3.5 w-3.5 text-purple-400 shrink-0" aria-hidden="true" />
                        <span>03. Auto Captions</span>
                      </span>
                      <span className="font-mono text-xs tabular-nums text-purple-300">Live overlay + .SRT</span>
                    </li>
                    <li className="flex items-center justify-between gap-3 rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2">
                      <span className="inline-flex items-center gap-2 font-medium text-slate-100">
                        <Film className="h-3.5 w-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                        <span>04. Viral Captions</span>
                      </span>
                      <span className="font-mono text-xs tabular-nums text-cyan-300">4 Hi · 4 Hinglish · 4 En</span>
                    </li>
                    <li className="flex items-center justify-between gap-3 rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2">
                      <span className="inline-flex items-center gap-2 font-medium text-slate-100">
                        <Hash className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                        <span>05. Trending Hashtags</span>
                      </span>
                      <span className="font-mono text-xs tabular-nums text-emerald-300">15 Reels/Shorts tags</span>
                    </li>
                    <li className="flex items-center justify-between gap-3 rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2">
                      <span className="inline-flex items-center gap-2 font-medium text-slate-100">
                        <Music className="h-3.5 w-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                        <span>06. Audio & Posting Tip</span>
                      </span>
                      <span className="font-mono text-xs tabular-nums text-amber-200">1 growth strategy</span>
                    </li>
                  </ul>
                </div>

                <p className="mt-5 border-t border-white/10 pt-3 text-xs text-slate-300">
                  {subscription.isPro
                    ? `Creator Plan active — ${subscription.daysRemaining} days left (valid until ${formatSubscriptionDate(subscription.expiresAt)}).`
                    : subscription.isExpired
                      ? 'Your 30-day Creator Plan has expired — renew for ₹49/month via UPI to continue.'
                      : `Includes 3 free video analyses (${trialRemaining}/3 left), then ₹49/month via UPI.`}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Glowing Video Card + Useful Creator Vibes */}
              <div className="rounded-2xl border border-orange-400/35 bg-[#12182E]/95 p-5 sm:p-6 overflow-hidden shadow-[0_0_36px_-10px_rgba(249,115,22,0.28),0_0_28px_-12px_rgba(168,85,247,0.3)]">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-orange-400/35 bg-gradient-to-br from-orange-500/25 via-rose-500/20 to-purple-600/25 text-amber-300">
                      <Film className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm sm:text-base font-bold text-white">
                        {videoFile.name}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-300">
                        <span>{(videoFile.size / (1024 * 1024)).toFixed(2)} MB</span>
                        {videoMeta && (
                          <>
                            <span aria-hidden="true" className="text-orange-400">•</span>
                            <span>{formatSecondsToTimestamp(videoMeta.duration)}</span>
                            <span aria-hidden="true" className="text-purple-400">•</span>
                            <span>
                              {videoMeta.width}×{videoMeta.height}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 min-w-0 max-w-full sm:shrink-0">
                    <button
                      type="button"
                      onClick={handleReset}
                      disabled={analyzing}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 hover:border-white/30 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Change Video</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAnalyze()}
                      disabled={analyzing}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 via-rose-500 to-purple-600 px-4 sm:px-5 py-2 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-orange-500/25 hover:brightness-110 disabled:opacity-60 transition-all max-w-full overflow-hidden shrink-0 cursor-pointer"
                    >
                      {analyzing ? (
                        <>
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                          <span className="truncate">
                            {analysisStep === 'extracting'
                              ? 'Preparing...'
                              : statusMessage.toLowerCase().includes('switch')
                                ? 'Switching model...'
                                : statusMessage.toLowerCase().includes('retry') ||
                                    statusMessage.toLowerCase().includes('busy')
                                  ? 'Retrying...'
                                  : 'Analyzing...'}
                          </span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">{result ? 'Re-analyze Video' : 'Analyze Video'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Useful Creator Vibes Only (Colorful Interactive Pill Tags) */}
                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <span className="text-xs font-semibold text-slate-300 shrink-0">
                    Content Vibe:
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {VIBE_OPTIONS.map((vibe) => {
                      const active = niche === vibe.id;
                      return (
                        <button
                          key={vibe.id}
                          type="button"
                          disabled={analyzing}
                          onClick={() => setNiche(vibe.id)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? vibe.activeClass
                              : 'border-white/15 bg-white/[0.05] text-slate-200 hover:border-white/30 hover:bg-white/10'
                          }`}
                        >
                          {!active && (
                            <span
                              className={`h-2 w-2 rounded-full ${vibe.dotClass}`}
                              aria-hidden="true"
                            />
                          )}
                          <span>{vibe.id}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Pre-Analysis Structured Cover Photo Studio Feature Card */}
              {!result && !analyzing && videoUrl && (
                <div className="rounded-2xl border border-indigo-400/25 bg-[#12182E]/95 p-5 sm:p-6 shadow-[0_18px_45px_-22px_rgba(139,92,246,0.3)]">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                    <div>
                      <div className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                        <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cover Photo Studio</span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-white">
                        Ready for fast mobile-safe frame analysis
                      </h3>
                    </div>
                    <span className="rounded-full border border-purple-400/30 bg-purple-500/15 px-3 py-1 text-xs font-semibold text-purple-200">
                      4 Keyframes · 6 Outputs
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-center">
                    <div className="lg:col-span-5">
                      <video
                        src={videoUrl}
                        controls
                        playsInline
                        muted
                        className="max-h-[280px] w-full rounded-xl border border-white/10 bg-black"
                      />
                    </div>
                    <div className="lg:col-span-7 space-y-4">
                      <p className="text-sm text-slate-300 leading-relaxed">
                        Tap <span className="font-semibold text-amber-300">Analyze Video</span> above to extract 4 compressed keyframes right on your device and unlock:
                      </p>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
                        <div className="rounded-xl border border-white/10 bg-[#0D1224] p-3">
                          <span className="font-semibold text-orange-300">Cover Photo Studio</span>
                          <p className="mt-0.5 text-slate-400">4 peak frames + PNG cover download</p>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-[#0D1224] p-3">
                          <span className="font-semibold text-rose-300">5 Viral Hooks</span>
                          <p className="mt-0.5 text-slate-400">2–4 word Hindi/Hinglish cover text</p>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-[#0D1224] p-3">
                          <span className="font-semibold text-purple-300">Auto Captions (.SRT)</span>
                          <p className="mt-0.5 text-slate-400">Timed lines + live video burn-in</p>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-[#0D1224] p-3">
                          <span className="font-semibold text-emerald-300">12 Captions + 15 Tags</span>
                          <p className="mt-0.5 text-slate-400">Hindi, Hinglish, English + audio tip</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Step-by-Step Loading State */}
        {analyzing && (
          <section aria-live="polite" className="space-y-6">
            <div className="rounded-xl border border-indigo-400/25 bg-[#12182E] p-4 sm:p-5 overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1 text-sm font-semibold text-white">
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-orange-400 mt-0.5 sm:mt-0" aria-hidden="true" />
                  <span className="min-w-0 flex-1 break-words leading-snug">
                    {statusMessage || 'Working on your captions...'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono shrink-0 max-w-full">
                  <span
                    className={
                      analysisStep === 'extracting'
                        ? 'font-semibold text-amber-300'
                        : 'text-emerald-400'
                    }
                  >
                    1. Frames & audio {analysisStep === 'generating' ? '✓' : '...'}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">
                    /
                  </span>
                  <span
                    className={
                      analysisStep === 'generating'
                        ? 'font-semibold text-amber-300'
                        : 'text-slate-400'
                    }
                  >
                    2. Viral captions
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="lg:col-span-5 h-[440px] rounded-xl border border-white/10 bg-[#12182E] p-5 animate-pulse">
                <div className="h-4 w-32 rounded bg-white/10 mb-4" />
                <div className="h-[340px] w-full rounded-lg bg-white/5" />
              </div>
              <div className="lg:col-span-7 space-y-4">
                {[0, 1, 2, 3].map((row) => (
                  <div
                    key={row}
                    className="h-24 rounded-xl border border-white/10 bg-[#12182E] p-4 animate-pulse flex items-center gap-4"
                  >
                    <div className="h-16 w-12 rounded bg-white/10 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-24 rounded bg-white/10" />
                      <div className="h-3.5 w-3/4 rounded bg-white/5" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Results */}
        {result && !analyzing && (
          activeView === 'json' ? (
            <div className="rounded-2xl bg-slate-50 p-4 sm:p-6 text-slate-900">
              <JsonOutputView result={result} />
            </div>
          ) : (
            <div className="space-y-10">
              <CoverStudio
                frames={frames}
                hooks={result.thumbnail_text_hooks}
                extractingFrames={false}
              />

              {/* Keep untouched Auto Captions, Caption Packs & Hashtags on a high-contrast light studio panel */}
              <div className="rounded-2xl border border-white/10 bg-slate-50 p-5 sm:p-8 text-slate-900 space-y-12 shadow-xl">
                <AutoCaptions
                  videoUrl={videoUrl}
                  cues={result.auto_captions ?? []}
                  onUpdateCues={(updatedCues) => {
                    setResult((prev) =>
                      prev ? { ...prev, auto_captions: updatedCues } : prev,
                    );
                  }}
                />

                <CaptionPacks
                  captions={result.captions}
                  stylePreset={captionStyle}
                  colorTheme={captionColorTheme}
                  isPro={subscription.isPro}
                  onChangeStyle={setCaptionStyle}
                  onChangeColor={setCaptionColorTheme}
                  onRequestUnlock={() => {
                    syncSubscription();
                    setPaywallOpen(true);
                  }}
                />

                <HashtagsAndTip
                  hashtags={result.trending_hashtags}
                  viralTip={result.viral_tip}
                />
              </div>
            </div>
          )
        )}
      </main>

      <footer className="relative z-20 mt-16 border-t border-white/10 bg-[#090D1A] pb-20 sm:pb-8">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-6 py-5 text-xs text-slate-400">
          <span>ReelChitra · Video-to-Photo & Caption Studio for Indian Creators</span>
          <div className="flex flex-wrap items-center gap-3">
            <section
              aria-label="Repository"
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2"
            >
              <span className="font-semibold text-slate-300">Repository</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <a
                href={REPOSITORY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-cyan-300 hover:text-cyan-200 hover:underline underline-offset-2 transition-colors"
              >
                <Code2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{CONFIGURED_GITHUB_REPO_URL ? 'View on GitHub' : 'GitHub'}</span>
                <ExternalLink className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
              </a>
            </section>
            <button
              type="button"
              onClick={() => {
                syncSubscription();
                setPaywallOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-amber-400/35 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 hover:border-amber-400/50 transition-colors cursor-pointer"
            >
              <span>₹49/month Creator Plan</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Floating Bottom-Right Gold/Orange Upgrade Badge (z-50) */}
      <button
        type="button"
        onClick={() => {
          syncSubscription();
          setPaywallOpen(true);
        }}
        aria-label="Open ₹49/month Creator Plan subscription modal"
        className="fixed bottom-4 right-4 z-50 inline-flex items-center gap-2 rounded-full border border-amber-200/70 bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-[0_10px_28px_-6px_rgba(245,158,11,0.55)] hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
      >
        <Crown className="h-4 w-4 text-slate-950" aria-hidden="true" />
        <span>
          {subscription.isPro
            ? `Creator Pro · ${subscription.daysRemaining}d left`
            : subscription.isExpired
              ? 'Renew · ₹49/mo'
              : 'Upgrade · ₹49/mo'}
        </span>
      </button>

      <PaywallModal
        isOpen={paywallOpen}
        trialRemaining={trialRemaining}
        subscription={subscription}
        onClose={() => setPaywallOpen(false)}
        onActivatePro={(utr) => {
          const next = activateProSubscription(utr);
          setSubscription(next);
          setCaptionStyle((prev) => (prev === 'clean' ? 'bold_punchy' : prev));
        }}
      />
    </div>
  );
}
