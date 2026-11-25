import React, { useState } from 'react';
import { Check, Copy, Music } from 'lucide-react';

interface HashtagsAndTipProps {
  hashtags: string[];
  viralTip: string;
}

export const HashtagsAndTip: React.FC<HashtagsAndTipProps> = ({ hashtags, viralTip }) => {
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedSingle, setCopiedSingle] = useState<string | null>(null);
  const [copiedTip, setCopiedTip] = useState(false);

  const handleCopyAll = async () => {
    await navigator.clipboard.writeText(hashtags.join(' '));
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 1600);
  };

  const handleCopySingle = async (tag: string) => {
    await navigator.clipboard.writeText(tag);
    setCopiedSingle(tag);
    setTimeout(() => setCopiedSingle((prev) => (prev === tag ? null : prev)), 1400);
  };

  const handleCopyTip = async () => {
    await navigator.clipboard.writeText(viralTip);
    setCopiedTip(true);
    setTimeout(() => setCopiedTip(false), 1600);
  };

  return (
    <section id="hashtags-tip" className="scroll-mt-20">
      <div className="mb-5 border-b border-slate-200 pb-4">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
          Reach & Timing
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          15 high-reach Indian Reels & Shorts hashtags paired with an audio mood and posting window recommendation.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        {/* 15 Trending Hashtags */}
        <div className="lg:col-span-7 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
          <div>
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Trending Indian Hashtags
                </h3>
                <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                  {hashtags.length} tags · Click any tag to copy individually
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyAll}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedAll ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Copied All</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy All {hashtags.length}</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {hashtags.map((tag, idx) => {
                const isCopied = copiedSingle === tag;
                return (
                  <button
                    key={`${tag}-${idx}`}
                    type="button"
                    onClick={() => handleCopySingle(tag)}
                    title={`Copy ${tag}`}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-mono transition-colors cursor-pointer ${
                      isCopied
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-neutral-50 text-slate-800 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <span className="truncate">{tag}</span>
                    {isCopied && <Check className="h-3 w-3 shrink-0 text-emerald-600" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Viral Tip */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Music className="h-4 w-4 text-orange-600" aria-hidden="true" />
                <span>Viral Music & Posting Tip</span>
              </div>
              <span className="text-xs font-medium text-slate-500">IST Growth Strategy</span>
            </div>
            <p className="text-[15px] leading-relaxed text-slate-800">
              {viralTip}
            </p>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
            <span className="text-xs text-slate-500">Tailored to this video's visuals & audio</span>
            <button
              type="button"
              onClick={handleCopyTip}
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedTip ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span className="text-emerald-700">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy tip</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
