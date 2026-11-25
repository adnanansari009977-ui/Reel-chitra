import React from 'react';
import { Upload } from 'lucide-react';

interface HeaderProps {
  trialRemaining: number;
  isPro: boolean;
  onNavigateSection: (sectionId: string) => void;
  onSelectJsonView: () => void;
  onTriggerUpload: () => void;
  onOpenPlanModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  trialRemaining,
  isPro,
  onNavigateSection,
  onSelectJsonView,
  onTriggerUpload,
  onOpenPlanModal,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 sm:gap-8 px-4 sm:px-6 py-3">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600"
        >
          ReelChitra
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => onNavigateSection('cover-studio')}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Cover Studio
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('caption-packs')}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Captions
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('hashtags-tip')}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Hashtags
          </button>
          <button
            type="button"
            onClick={onSelectJsonView}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Mobile JSON
          </button>
        </nav>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenPlanModal}
            className={`rounded-lg border px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isPro
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : trialRemaining === 0
                  ? 'border-orange-300 bg-orange-50 text-orange-800 hover:bg-orange-100'
                  : 'border-slate-200 bg-neutral-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {isPro ? 'Creator Plan: Active' : `Free Trial: ${trialRemaining}/3 videos left`}
          </button>

          <button
            type="button"
            onClick={onTriggerUpload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-orange-700 active:scale-[0.99] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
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
