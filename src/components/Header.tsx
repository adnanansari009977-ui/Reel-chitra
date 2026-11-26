import React from 'react';
import { Clapperboard, RotateCcw, Upload } from 'lucide-react';
import { SubscriptionState } from '../utils/subscription';

interface HeaderProps {
  trialRemaining: number;
  subscription: SubscriptionState;
  onNavigateSection: (sectionId: string) => void;
  onSelectJsonView: () => void;
  onTriggerUpload: () => void;
  onOpenPlanModal: () => void;
  onResetTrial: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  trialRemaining,
  subscription,
  onNavigateSection,
  onSelectJsonView,
  onTriggerUpload,
  onOpenPlanModal,
  onResetTrial,
}) => {
  const { isPro, isExpired, daysRemaining } = subscription;

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B0F1E]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 sm:gap-8 px-4 sm:px-6 py-3">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex items-center gap-2.5 font-display text-lg sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-400"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 via-orange-500 to-purple-600 text-white shadow-md shadow-orange-500/30"
          >
            <Clapperboard className="h-4 w-4" />
          </span>
          <span>ReelChitra</span>
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-300"
        >
          <button
            type="button"
            onClick={() => onNavigateSection('cover-studio')}
            className="hover:text-amber-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Cover Studio
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('auto-captions')}
            className="hover:text-amber-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Auto Captions
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('caption-packs')}
            className="hover:text-amber-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Captions
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('hashtags-tip')}
            className="hover:text-amber-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Hashtags
          </button>
          <button
            type="button"
            onClick={onSelectJsonView}
            className="hover:text-amber-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Mobile JSON
          </button>
        </nav>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenPlanModal}
            className={`rounded-full border px-3 py-1.5 text-[11px] sm:text-xs font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isPro
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                : isExpired
                  ? 'border-rose-400/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                  : trialRemaining === 0
                    ? 'border-amber-400/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                    : 'border-indigo-300/25 bg-white/10 text-slate-100 hover:bg-white/15'
            }`}
          >
            {isPro
              ? `Creator Plan: ${daysRemaining}d left`
              : isExpired
                ? 'Creator Plan: Expired'
                : `Free Trial: ${trialRemaining}/3 videos left`}
          </button>

          <button
            type="button"
            onClick={onResetTrial}
            title="Reset free trial to 3/3 videos and clear lock state"
            aria-label="Reset free trial to 3/3 videos"
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] sm:text-xs font-semibold text-slate-200 hover:border-amber-400/50 hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={onTriggerUpload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-orange-500 via-rose-500 to-purple-600 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-md shadow-orange-500/25 hover:brightness-110 active:scale-[0.99] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
          >
            <Upload className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Upload Video</span>
            <span className="sm:hidden">Upload</span>
          </button>
        </div>
      </div>
    </header>
  );
};
