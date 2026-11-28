import React from 'react';
import { Clapperboard, Upload } from 'lucide-react';
import { SubscriptionState } from '../utils/subscription';

interface HeaderProps {
  trialRemaining: number;
  subscription: SubscriptionState;
  onNavigateSection: (sectionId: string) => void;
  onSelectJsonView: () => void;
  onTriggerUpload: () => void;
  onOpenPlanModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  trialRemaining,
  subscription,
  onNavigateSection,
  onSelectJsonView,
  onTriggerUpload,
  onOpenPlanModal,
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
            onClick={onTriggerUpload}
            className="inline-flex items-center gap-2 rounded-xl border border-white/40 bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 px-4 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm font-bold tracking-tight text-slate-950 shadow-[0_6px_22px_-4px_rgba(45,212,191,0.55)] hover:-translate-y-0.5 hover:brightness-105 hover:shadow-[0_10px_28px_-4px_rgba(45,212,191,0.7)] active:translate-y-0 active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            <Upload className="h-3.5 w-3.5 sm:h-4 sm:w-4 stroke-[2.5]" aria-hidden="true" />
            <span className="hidden sm:inline">Upload Video</span>
            <span className="sm:hidden">Upload</span>
          </button>
        </div>
      </div>
    </header>
  );
};
