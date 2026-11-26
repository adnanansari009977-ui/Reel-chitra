import React from 'react';
import { Lock, Palette, Sparkles } from 'lucide-react';
import {
  CAPTION_COLOR_THEME_LIST,
  CAPTION_COLOR_THEMES,
  CAPTION_STYLE_PRESETS,
  CaptionColorThemeId,
  CaptionStylePresetId,
  isProStyleSelection,
} from '../utils/captionStyles';

interface CaptionStyleToolbarProps {
  stylePreset: CaptionStylePresetId;
  colorTheme: CaptionColorThemeId;
  isPro: boolean;
  onChangeStyle: (style: CaptionStylePresetId) => void;
  onChangeColor: (color: CaptionColorThemeId) => void;
  onRequestUnlock: () => void;
}

export const CaptionStyleToolbar: React.FC<CaptionStyleToolbarProps> = ({
  stylePreset,
  colorTheme,
  isPro,
  onChangeStyle,
  onChangeColor,
  onRequestUnlock,
}) => {
  const activeTheme = CAPTION_COLOR_THEMES[colorTheme];
  const previewingLockedPro = !isPro && isProStyleSelection(stylePreset, colorTheme);

  return (
    <div className="mb-5 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
        {/* Style Preset Selector */}
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 shrink-0">
            <Sparkles className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
            <span>Caption Style:</span>
          </span>

          <div
            role="group"
            aria-label="Caption style preset"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
          >
            {CAPTION_STYLE_PRESETS.map((preset) => {
              const isSelected = stylePreset === preset.id;
              const showLock = preset.isProOnly && !isPro;

              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChangeStyle(preset.id)}
                  title={preset.shortDesc}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? preset.id === 'clean'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : `${activeTheme.activeTabClass} shadow-xs`
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {showLock && (
                    <Lock
                      className={`h-3 w-3 ${isSelected ? 'text-white/90' : 'text-slate-400'}`}
                      aria-hidden="true"
                    />
                  )}
                  <span className={preset.id === 'bold_punchy' ? 'font-bold' : ''}>
                    {preset.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Color Theme Selector */}
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 shrink-0">
            <Palette className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>Color Theme:</span>
          </span>

          <div
            role="group"
            aria-label="Caption color theme"
            className="flex flex-wrap items-center gap-1.5"
          >
            {CAPTION_COLOR_THEME_LIST.map((theme) => {
              const isSelected = colorTheme === theme.id;
              const isThemeProLocked = !isPro && theme.id !== 'saffron';
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => onChangeColor(theme.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? `${theme.cardBorderClass} ${theme.cardBgClass} text-slate-900`
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-neutral-50 hover:text-slate-900'
                  }`}
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-sm shrink-0 ${theme.swatchClass}`}
                    aria-hidden="true"
                  />
                  <span>{theme.label}</span>
                  {isThemeProLocked && (
                    <Lock className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Pro Status / Preview & Unlock Prompt */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs">
        {isPro ? (
          <p className="text-slate-600">
            <span className="font-semibold text-emerald-700">Creator Pro Unlocked</span>
            <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
            <span>
              {stylePreset === 'bold_punchy'
                ? 'Bold Punchy formatting enabled — copied captions preserve bold styling for Instagram & YouTube.'
                : stylePreset === 'highlight_accent'
                  ? `Highlight Accent (${activeTheme.label}) enabled — accented styling applies to cards and copied lines.`
                  : 'Clean Minimal formatting active — switch presets anytime.'}
            </span>
          </p>
        ) : previewingLockedPro ? (
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <p className="text-slate-700">
              <span className="font-semibold text-orange-700">Pro Style Preview</span>
              <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
              <span>
                Unlock the ₹49/month Creator Plan to copy styled bold captions, highlight formats, and all color themes.
              </span>
            </p>
            <button
              type="button"
              onClick={onRequestUnlock}
              className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lock className="h-3 w-3" aria-hidden="true" />
              <span>Unlock ₹49/mo</span>
            </button>
          </div>
        ) : (
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <p className="text-slate-500">
              Free Trial includes Clean Minimal · Bold Punchy, Highlight Accent & custom color themes are included in the ₹49/month Creator Plan.
            </p>
            <button
              type="button"
              onClick={onRequestUnlock}
              className="font-semibold text-orange-700 hover:text-orange-800 underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Upgrade ₹49/mo
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
