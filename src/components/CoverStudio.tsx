import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Film, Play, Sparkles, Type as TypeIcon } from 'lucide-react';
import { ExtractedFrame, HookPosition, HookStyle } from '../types/creator';
import { renderCoverPhotoPng } from '../utils/videoFrames';

interface CoverStudioProps {
  videoUrl: string | null;
  frames: ExtractedFrame[];
  hooks: string[];
  extractingFrames: boolean;
}

export const CoverStudio: React.FC<CoverStudioProps> = ({
  videoUrl,
  frames,
  hooks,
  extractingFrames,
}) => {
  const [selectedFrameIndex, setSelectedFrameIndex] = useState(0);
  const [selectedHook, setSelectedHook] = useState<string>(hooks[0] ?? '');
  const [hookPosition, setHookPosition] = useState<HookPosition>('bottom');
  const [hookStyle, setHookStyle] = useState<HookStyle>('bold-saffron');
  const [downloading, setDownloading] = useState(false);
  const [copiedHook, setCopiedHook] = useState(false);
  const videoPlayerRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setSelectedFrameIndex(0);
  }, [frames]);

  useEffect(() => {
    setSelectedHook(hooks[0] ?? '');
  }, [hooks]);

  const activeFrame = frames[selectedFrameIndex] ?? null;

  const handleSelectFrame = (index: number) => {
    setSelectedFrameIndex(index);
    const frame = frames[index];
    if (frame && videoPlayerRef.current) {
      videoPlayerRef.current.currentTime = frame.seconds;
    }
  };

  const handleDownloadCover = async () => {
    if (!activeFrame) return;
    setDownloading(true);
    try {
      const pngDataUrl = await renderCoverPhotoPng({
        frameDataUrl: activeFrame.dataUrl,
        hookText: selectedHook,
        position: hookPosition,
        style: hookStyle,
      });
      const link = document.createElement('a');
      link.href = pngDataUrl;
      link.download = `reelchitra-cover-${activeFrame.timestamp.replace(':', '-')}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyHook = async () => {
    if (!selectedHook.trim()) return;
    await navigator.clipboard.writeText(selectedHook);
    setCopiedHook(true);
    setTimeout(() => setCopiedHook(false), 1600);
  };

  const isPortrait = activeFrame ? activeFrame.height > activeFrame.width : true;

  return (
    <section
      id="cover-studio"
      className="scroll-mt-20 rounded-2xl border border-indigo-400/25 bg-[#12182D]/95 p-5 sm:p-7 shadow-[0_20px_50px_-24px_rgba(249,115,22,0.22)]"
    >
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Structured Thumbnail Builder</span>
          </div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-white">
            Cover Photo Studio
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            Select one of the 4 AI-detected peak frames, pair it with a catchy 2–4 word hook, and export as PNG.
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-300">
          <span className="text-amber-300 font-semibold">{frames.length} best moments</span>
          <span aria-hidden="true" className="mx-2 text-slate-500">·</span>
          <span className="text-purple-300 font-semibold">{hooks.length} hooks ready</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Left: Live Cover Preview + Export Controls */}
        <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#0D1224] p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-slate-300">
              {activeFrame ? (
                <span className="font-mono tabular-nums">
                  Frame {selectedFrameIndex + 1} · {activeFrame.timestamp} ({activeFrame.width}×{activeFrame.height})
                </span>
              ) : (
                'Cover Preview'
              )}
            </span>
            <button
              type="button"
              disabled={!activeFrame || downloading}
              onClick={handleDownloadCover}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:brightness-110 disabled:opacity-40 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{downloading ? 'Exporting...' : 'Download PNG'}</span>
            </button>
          </div>

          {/* Preview Canvas Box */}
          <div className="flex justify-center rounded-lg bg-slate-950 p-3 border border-white/5">
            {extractingFrames ? (
              <div className="flex h-[420px] w-full max-w-[260px] flex-col items-center justify-center gap-3 text-slate-300">
                <Film className="h-7 w-7 animate-pulse text-orange-400" aria-hidden="true" />
                <span className="text-xs font-medium">Extracting high-res frames...</span>
              </div>
            ) : activeFrame && activeFrame.dataUrl ? (
              <div
                className={`relative overflow-hidden rounded-md bg-black ${
                  isPortrait ? 'aspect-[9/16] max-h-[460px]' : 'aspect-video w-full max-h-[340px]'
                }`}
              >
                <img
                  src={activeFrame.dataUrl}
                  alt={`Cover frame at ${activeFrame.timestamp}: ${activeFrame.description}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />

                {selectedHook.trim() && (
                  <>
                    <div
                      className={`pointer-events-none absolute inset-x-0 ${
                        hookPosition === 'top'
                          ? 'top-0 h-2/5 bg-gradient-to-b from-black/70 to-transparent'
                          : hookPosition === 'bottom'
                            ? 'bottom-0 h-2/5 bg-gradient-to-t from-black/75 to-transparent'
                            : 'inset-y-1/4 bg-gradient-to-b from-transparent via-black/60 to-transparent'
                      }`}
                    />
                    <div
                      className={`pointer-events-none absolute inset-x-4 flex justify-center text-center ${
                        hookPosition === 'top'
                          ? 'top-6'
                          : hookPosition === 'bottom'
                            ? 'bottom-6'
                            : 'top-1/2 -translate-y-1/2'
                      }`}
                    >
                      <span
                        className={`font-display text-lg sm:text-xl font-bold leading-snug tracking-tight px-3 py-1.5 rounded-md ${
                          hookStyle === 'bold-saffron'
                            ? 'bg-orange-600 text-white shadow-sm'
                            : hookStyle === 'cinema-dark'
                              ? 'bg-slate-900/90 text-white'
                              : 'text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]'
                        }`}
                      >
                        {selectedHook}
                      </span>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="flex h-[360px] w-full flex-col items-center justify-center gap-2 rounded-md bg-slate-900 p-6 text-center text-slate-300">
                <Film className="h-7 w-7 text-slate-400" aria-hidden="true" />
                <span className="text-sm font-medium">
                  {activeFrame ? `Moment ${selectedFrameIndex + 1} · ${activeFrame.timestamp}` : 'Frame preview unavailable'}
                </span>
                {activeFrame && (
                  <span className="max-w-xs text-xs text-slate-400">
                    {activeFrame.description}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Overlay Customization */}
          <div className="mt-5 space-y-4 border-t border-white/10 pt-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="custom-hook-input" className="text-xs font-medium text-slate-300">
                  Cover Hook Text
                </label>
                <button
                  type="button"
                  onClick={handleCopyHook}
                  disabled={!selectedHook.trim()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
                >
                  {copiedHook ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      <span className="text-emerald-300">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy text</span>
                    </>
                  )}
                </button>
              </div>
              <div className="relative">
                <TypeIcon
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="custom-hook-input"
                  type="text"
                  value={selectedHook}
                  onChange={(e) => setSelectedHook(e.target.value)}
                  placeholder="Type or select a hook below..."
                  className="w-full rounded-lg border border-white/15 bg-white/5 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-400 focus:border-orange-400 focus:bg-white/10 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 rounded-lg bg-white/5 p-1 border border-white/10">
                {(['top', 'center', 'bottom'] as HookPosition[]).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => setHookPosition(pos)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      hookPosition === pos
                        ? 'bg-orange-500 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {pos}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-white/5 p-1 border border-white/10">
                {(
                  [
                    { id: 'bold-saffron', label: 'Saffron' },
                    { id: 'cinema-dark', label: 'Dark' },
                    { id: 'clean-white', label: 'Clean' },
                  ] as Array<{ id: HookStyle; label: string }>
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setHookStyle(st.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      hookStyle === st.id
                        ? 'bg-purple-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right: 4 Best Photo Moments + 5 Hooks + Original Video Player */}
        <div className="lg:col-span-7 space-y-5">
          {/* 4 Best Photo Moments */}
          <div className="rounded-xl border border-white/10 bg-[#0D1224]">
            <div className="border-b border-white/10 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-white">
                4 Best Photo Moments
              </h3>
            </div>
            <div className="divide-y divide-white/10">
              {frames.map((frame, index) => {
                const isSelected = index === selectedFrameIndex;
                return (
                  <button
                    key={`${frame.timestamp}-${index}`}
                    type="button"
                    onClick={() => handleSelectFrame(index)}
                    className={`flex w-full items-center gap-4 px-5 py-3.5 text-left transition-colors cursor-pointer ${
                      isSelected ? 'bg-orange-500/15' : 'hover:bg-white/5'
                    }`}
                  >
                    <div className="relative h-16 w-12 shrink-0 overflow-hidden rounded-md border border-white/15 bg-slate-900 flex items-center justify-center">
                      {frame.dataUrl ? (
                        <img
                          src={frame.dataUrl}
                          alt={`Thumbnail at ${frame.timestamp}`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Film className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            isSelected ? 'text-amber-300' : 'text-slate-200'
                          }`}
                        >
                          {frame.timestamp}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Moment {index + 1}</span>
                      </div>
                      <p className="mt-1 text-sm leading-snug text-slate-200">
                        {frame.description}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-xs font-semibold ${
                        isSelected ? 'text-amber-300' : 'text-slate-400'
                      }`}
                    >
                      {isSelected ? 'Selected' : 'Preview'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5 Thumbnail Text Hooks */}
          <div className="rounded-xl border border-white/10 bg-[#0D1224] p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                5 Thumbnail Text Hooks
              </h3>
              <button
                type="button"
                onClick={() => setSelectedHook('')}
                className="text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
              >
                Clear overlay
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {hooks.map((hook, idx) => {
                const active = selectedHook === hook;
                return (
                  <button
                    key={`${hook}-${idx}`}
                    type="button"
                    onClick={() => setSelectedHook(hook)}
                    className={`rounded-full border px-3.5 py-2 text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-amber-400/60 bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-sm'
                        : 'border-white/15 bg-white/5 text-slate-200 hover:border-white/30 hover:bg-white/10'
                    }`}
                  >
                    {hook}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Original Video Playback Reference */}
          {videoUrl && (
            <div className="rounded-xl border border-white/10 bg-[#0D1224] p-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Play className="h-4 w-4 text-amber-300" aria-hidden="true" />
                  <span>Source Video Scrubbing</span>
                </div>
                <span className="text-xs text-slate-400">
                  Clicking any moment above seeks directly to that timestamp
                </span>
              </div>
              <video
                ref={videoPlayerRef}
                src={videoUrl}
                controls
                playsInline
                className="max-h-[260px] w-full rounded-lg bg-black"
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
