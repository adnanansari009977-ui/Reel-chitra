import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Film,
  LayoutGrid,
  Loader2,
  RotateCcw,
  Smartphone,
  Upload,
  Video,
} from 'lucide-react';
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

const MAX_LOCAL_VIDEO_BYTES = 200 * 1024 * 1024; // Processed locally in browser; only 4 small JPEGs are uploaded
const TRIAL_STORAGE_KEY = 'reelchitra_trial_remaining';
const PRO_STORAGE_KEY = 'reelchitra_pro_active';
const PRO_UTR_STORAGE_KEY = 'reelchitra_pro_utr';
const DEFAULT_TRIAL_COUNT = 3;

const NICHES: CreatorNiche[] = [
  'Auto Detect',
  'Vlog / Lifestyle',
  'Comedy / Skit',
  'Fitness / Gym',
  'Travel / Aesthetic',
  'Shayari / Motivation',
];

function readStoredTrialCount(): number {
  try {
    const raw = window.localStorage.getItem(TRIAL_STORAGE_KEY);
    if (raw === null) return DEFAULT_TRIAL_COUNT;
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed)) return DEFAULT_TRIAL_COUNT;
    return Math.min(DEFAULT_TRIAL_COUNT, Math.max(0, parsed));
  } catch {
    return DEFAULT_TRIAL_COUNT;
  }
}

function readStoredProState(): boolean {
  try {
    return window.localStorage.getItem(PRO_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function readStoredProUtr(): string {
  try {
    return window.localStorage.getItem(PRO_UTR_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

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
  const [isPro, setIsPro] = useState<boolean>(() => readStoredProState());
  const [proUtr, setProUtr] = useState<string>(() => readStoredProUtr());
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [copiedInlineUpi, setCopiedInlineUpi] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(TRIAL_STORAGE_KEY, String(trialRemaining));
    } catch {
      // Ignore storage write errors in restricted browsing modes
    }
  }, [trialRemaining]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PRO_STORAGE_KEY, String(isPro));
      window.localStorage.setItem(PRO_UTR_STORAGE_KEY, proUtr);
    } catch {
      // Ignore storage write errors
    }
  }, [isPro, proUtr]);

  useEffect(() => {
    return () => {
      if (videoUrl) {
        URL.revokeObjectURL(videoUrl);
      }
    };
  }, [videoUrl]);

  const handleFileSelected = useCallback(
    async (file: File) => {
      if (!isPro && trialRemaining <= 0) {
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
    [videoUrl, isPro, trialRemaining],
  );

  const handleAnalyze = async () => {
    if (!videoFile || !videoUrl) {
      setError('Upload a video clip first.');
      return;
    }

    // Check 3-video free trial limit before starting 4th analysis
    if (!isPro && trialRemaining <= 0) {
      setPaywallOpen(true);
      return;
    }

    setAnalyzing(true);
    setError(null);
    setAnalysisStep('extracting');
    setStatusMessage('Extracting frames...');

    try {
      // Step 1: Extract 4 evenly spaced compressed JPEG keyframes directly in browser
      const extracted = await extractEvenlySpacedKeyframes(
        videoUrl,
        videoMeta?.duration,
      );

      if (!videoMeta || videoMeta.duration === 0) {
        setVideoMeta({
          duration: extracted.duration,
          width: extracted.width,
          height: extracted.height,
        });
      }

      // Step 2: Send only the 4 lightweight JPEG frames + niche + duration to Gemini API
      setAnalysisStep('generating');
      setStatusMessage('Generating viral captions...');

      const controller = new AbortController();
      const fetchTimeout = window.setTimeout(() => controller.abort(), 75000);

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
            'Request timed out after 75 seconds. Please check your internet connection and tap Retry.',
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

      setResult(parsedResult);
      setFrames(pairedFrames);

      // Deduct 1 free trial count ONLY after a valid analysis result succeeds
      if (!isPro) {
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
    if (!isPro && trialRemaining <= 0) {
      setPaywallOpen(true);
      return;
    }
    fileInputRef.current?.click();
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-neutral-50 text-slate-900">
      <Header
        trialRemaining={trialRemaining}
        isPro={isPro}
        onNavigateSection={handleNavigateSection}
        onSelectJsonView={() => {
          setActiveView('json');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onTriggerUpload={triggerFilePicker}
        onOpenPlanModal={() => setPaywallOpen(true)}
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

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 sm:px-6 py-6 sm:py-8 space-y-10">
        {/* Studio Header & Upload Workspace */}
        <section aria-label="Video upload and analysis workspace">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-medium text-slate-700">₹49/mo Creator Plan</span>
                <span aria-hidden="true">·</span>
                <span>On-Device Frame Extraction</span>
                <span aria-hidden="true">·</span>
                <span>Hindi, Hinglish & English</span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance">
                Turn raw reels into scroll-stopping covers and viral captions.
              </h1>
            </div>

            {result && (
              <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveView('studio')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeView === 'studio'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Studio View</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('json')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeView === 'json'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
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
              className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-900"
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                <span className="break-words">{error}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {videoFile && (
                  <button
                    type="button"
                    onClick={() => void handleAnalyze()}
                    disabled={analyzing}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setError(null)}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-800 hover:bg-red-100 transition-colors cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Prominent Post-Trial Fallback Banner on Main Screen */}
          {!isPro && trialRemaining <= 0 && (
            <div
              role="region"
              aria-label="Free trial ended subscription notice"
              className="mb-6 rounded-2xl border-2 border-orange-600 bg-orange-50 p-5 sm:p-6"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-2">
                  <p className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                    3 FREE TRIAL VIDEOS OVER — SUBSCRIBE FOR ₹49/MONTH TO CONTINUE
                  </p>
                  <p className="text-sm text-slate-700">
                    Pay ₹49 via UPI to <span className="font-mono font-semibold text-slate-900 select-all">9324836783@ybl</span> (ReelChitra) and enter your UTR number to unlock unlimited videos.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <a
                    href="upi://pay?pa=9324836783@ybl&pn=ReelChitra&am=49&cu=INR"
                    className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Smartphone className="h-4 w-4" aria-hidden="true" />
                    <span>Pay ₹49 via UPI</span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText('9324836783@ybl');
                      setCopiedInlineUpi(true);
                      setTimeout(() => setCopiedInlineUpi(false), 1600);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedInlineUpi ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        <span className="text-emerald-700">Copied UPI ID</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy 9324836783@ybl</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaywallOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
              className={`grid grid-cols-1 gap-8 rounded-2xl border bg-white p-5 sm:p-8 lg:grid-cols-12 items-stretch transition-colors ${
                isDragging ? 'border-orange-600 bg-orange-50/40' : 'border-slate-200'
              }`}
            >
              <div className="lg:col-span-7 flex flex-col justify-center rounded-xl border border-dashed border-slate-300 bg-neutral-50/70 p-6 sm:p-8 text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-orange-600">
                  <Upload className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Drop your Reel, Short, or clip here
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
                  4 keyframes are extracted directly in your browser for fast, zero-timeout mobile analysis. Supports MP4, MOV, WebM, and MKV.
                </p>
                <div className="mt-5 flex justify-center">
                  <button
                    type="button"
                    onClick={triggerFilePicker}
                    className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-orange-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Video className="h-4 w-4" aria-hidden="true" />
                    <span>Select Video File</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5 flex flex-col justify-between border-t border-slate-100 pt-6 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    What gets generated in seconds
                  </h3>
                  <ul className="mt-4 space-y-3 text-sm text-slate-600">
                    <li className="flex items-baseline justify-between gap-3 border-b border-slate-100 pb-2.5">
                      <span className="font-medium text-slate-800">01. Cover Photo Moments</span>
                      <span className="font-mono text-xs tabular-nums text-slate-500">4 keyframe previews</span>
                    </li>
                    <li className="flex items-baseline justify-between gap-3 border-b border-slate-100 pb-2.5">
                      <span className="font-medium text-slate-800">02. Thumbnail Text Hooks</span>
                      <span className="font-mono text-xs tabular-nums text-slate-500">5 Hindi/Hinglish hooks</span>
                    </li>
                    <li className="flex items-baseline justify-between gap-3 border-b border-slate-100 pb-2.5">
                      <span className="font-medium text-slate-800">03. Viral Captions</span>
                      <span className="font-mono text-xs tabular-nums text-slate-500">4 Hi · 4 Hinglish · 4 En</span>
                    </li>
                    <li className="flex items-baseline justify-between gap-3 border-b border-slate-100 pb-2.5">
                      <span className="font-medium text-slate-800">04. Trending Hashtags</span>
                      <span className="font-mono text-xs tabular-nums text-slate-500">15 Reels/Shorts tags</span>
                    </li>
                    <li className="flex items-baseline justify-between gap-3">
                      <span className="font-medium text-slate-800">05. Audio & Posting Tip</span>
                      <span className="font-mono text-xs tabular-nums text-slate-500">1 growth strategy</span>
                    </li>
                  </ul>
                </div>
                <p className="mt-6 text-xs text-slate-500">
                  {isPro
                    ? 'Creator Plan active — unlimited analyses enabled.'
                    : `Includes 3 free video analyses (${trialRemaining}/3 left), then ₹49/month via UPI.`}
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-neutral-50 text-slate-700">
                    <Film className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {videoFile.name}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-500">
                      <span>{(videoFile.size / (1024 * 1024)).toFixed(2)} MB</span>
                      {videoMeta && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{formatSecondsToTimestamp(videoMeta.duration)}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {videoMeta.width}×{videoMeta.height}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleReset}
                    disabled={analyzing}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-neutral-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Change Video</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleAnalyze()}
                    disabled={analyzing}
                    className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-5 py-2 text-sm font-medium text-white hover:bg-orange-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {analyzing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>{statusMessage || 'Analyzing...'}</span>
                      </>
                    ) : (
                      <span>{result ? 'Re-analyze Video' : 'Analyze Video'}</span>
                    )}
                  </button>
                </div>
              </div>

              {/* Creator Vibe Selector */}
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <span className="text-xs font-medium text-slate-500 shrink-0">
                  Content Vibe:
                </span>
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
                  {NICHES.map((item) => (
                    <button
                      key={item}
                      type="button"
                      disabled={analyzing}
                      onClick={() => setNiche(item)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        niche === item
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              {/* Local Video Preview before analysis */}
              {!result && !analyzing && videoUrl && (
                <div className="mt-5 grid grid-cols-1 gap-6 border-t border-slate-100 pt-5 lg:grid-cols-12 items-center">
                  <div className="lg:col-span-5">
                    <video
                      src={videoUrl}
                      controls
                      playsInline
                      muted
                      className="max-h-[280px] w-full rounded-lg bg-black"
                    />
                  </div>
                  <div className="lg:col-span-7 space-y-2">
                    <h3 className="font-display text-lg font-semibold text-slate-900">
                      Ready for fast mobile-safe frame analysis
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Tap <span className="font-medium text-slate-900">Analyze Video</span> to extract 4 compressed keyframes right on your device and generate 5 Hindi/Hinglish hooks, 12 captions (4 Hindi, 4 Hinglish, 4 English), 15 hashtags, and your audio posting tip.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Step-by-Step Loading State */}
        {analyzing && (
          <section aria-live="polite" className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 text-sm font-semibold text-slate-900">
                  <Loader2 className="h-4 w-4 animate-spin text-orange-600" aria-hidden="true" />
                  <span>{statusMessage || 'Processing...'}</span>
                </div>
                <div className="flex items-center gap-4 text-xs font-mono">
                  <span
                    className={
                      analysisStep === 'extracting'
                        ? 'font-semibold text-orange-600'
                        : 'text-emerald-700'
                    }
                  >
                    1. Extracting frames {analysisStep === 'generating' ? '✓' : '...'}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    /
                  </span>
                  <span
                    className={
                      analysisStep === 'generating'
                        ? 'font-semibold text-orange-600'
                        : 'text-slate-400'
                    }
                  >
                    2. Generating viral captions
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="lg:col-span-5 h-[440px] rounded-xl border border-slate-200 bg-white p-5 animate-pulse">
                <div className="h-4 w-32 rounded bg-slate-200 mb-4" />
                <div className="h-[340px] w-full rounded-lg bg-slate-100" />
              </div>
              <div className="lg:col-span-7 space-y-4">
                {[0, 1, 2, 3].map((row) => (
                  <div
                    key={row}
                    className="h-24 rounded-xl border border-slate-200 bg-white p-4 animate-pulse flex items-center gap-4"
                  >
                    <div className="h-16 w-12 rounded bg-slate-200 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-24 rounded bg-slate-200" />
                      <div className="h-3.5 w-3/4 rounded bg-slate-100" />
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
            <JsonOutputView result={result} />
          ) : (
            <div className="space-y-12">
              <CoverStudio
                videoUrl={videoUrl}
                frames={frames}
                hooks={result.thumbnail_text_hooks}
                extractingFrames={false}
              />

              <CaptionPacks captions={result.captions} />

              <HashtagsAndTip
                hashtags={result.trending_hashtags}
                viralTip={result.viral_tip}
              />
            </div>
          )
        )}
      </main>

      <footer className="relative z-20 mt-16 border-t border-slate-200 bg-white pb-20 sm:pb-6">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-6 py-5 text-xs text-slate-500">
          <span>ReelChitra · Video-to-Photo & Caption Studio for Indian Creators</span>
          <button
            type="button"
            onClick={() => setPaywallOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-orange-200 bg-orange-50 px-3.5 py-2 text-xs font-semibold text-orange-800 hover:bg-orange-100 hover:border-orange-300 transition-colors cursor-pointer"
          >
            <span>₹49/month Creator Plan</span>
          </button>
        </div>
      </footer>

      {/* Floating Bottom-Right Clickable Subscription Box (z-50) */}
      <button
        type="button"
        onClick={() => setPaywallOpen(true)}
        aria-label="Open ₹49/month Creator Plan subscription modal"
        className="fixed bottom-4 right-4 z-50 inline-flex items-center gap-2 rounded-xl border border-orange-500 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg hover:bg-slate-800 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
      >
        <Smartphone className="h-4 w-4 text-orange-400" aria-hidden="true" />
        <span>{isPro ? 'Creator Pro Active' : '₹49 Plan Box'}</span>
      </button>

      <PaywallModal
        isOpen={paywallOpen}
        trialRemaining={trialRemaining}
        isPro={isPro}
        proUtr={proUtr}
        onClose={() => setPaywallOpen(false)}
        onActivatePro={(utr) => {
          setIsPro(true);
          setProUtr(utr);
        }}
        onResetTrialDemo={() => {
          setIsPro(false);
          setProUtr('');
          setTrialRemaining(DEFAULT_TRIAL_COUNT);
        }}
      />
    </div>
  );
}
