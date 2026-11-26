import React, { useMemo, useState } from 'react';
import { Check, Copy, Lock, Search } from 'lucide-react';
import { CreatorCaptions } from '../types/creator';
import {
  CAPTION_COLOR_THEMES,
  CaptionColorThemeId,
  CaptionStylePresetId,
  formatCaptionForCopy,
  isProStyleSelection,
} from '../utils/captionStyles';
import { CaptionStyleToolbar } from './CaptionStyleToolbar';

interface CaptionPacksProps {
  captions: CreatorCaptions;
  stylePreset: CaptionStylePresetId;
  colorTheme: CaptionColorThemeId;
  isPro: boolean;
  onChangeStyle: (style: CaptionStylePresetId) => void;
  onChangeColor: (color: CaptionColorThemeId) => void;
  onRequestUnlock: () => void;
}

type CaptionCategoryKey = 'all' | keyof CreatorCaptions;

const CATEGORY_META: Array<{
  key: keyof CreatorCaptions;
  label: string;
  subtitle: string;
}> = [
  { key: 'hindi', label: 'Hindi', subtitle: 'Devanagari · Shayari & Swag' },
  { key: 'hinglish', label: 'Hinglish', subtitle: 'Trendy · Desi Youth' },
  { key: 'english', label: 'English', subtitle: 'Modern · Aesthetic' },
];

export const CaptionPacks: React.FC<CaptionPacksProps> = ({
  captions,
  stylePreset,
  colorTheme,
  isPro,
  onChangeStyle,
  onChangeColor,
  onRequestUnlock,
}) => {
  const [activeCategory, setActiveCategory] = useState<CaptionCategoryKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const theme = CAPTION_COLOR_THEMES[colorTheme];
  const isLockedProPreview = !isPro && isProStyleSelection(stylePreset, colorTheme);
  const isStyled = stylePreset !== 'clean';

  const items = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const collected: Array<{
      id: string;
      categoryKey: keyof CreatorCaptions;
      categoryLabel: string;
      subtitle: string;
      text: string;
    }> = [];

    for (const meta of CATEGORY_META) {
      if (activeCategory !== 'all' && activeCategory !== meta.key) continue;
      const list = captions[meta.key] ?? [];
      list.forEach((text, index) => {
        if (
          !query ||
          text.toLowerCase().includes(query) ||
          meta.label.toLowerCase().includes(query)
        ) {
          collected.push({
            id: `${meta.key}-${index}`,
            categoryKey: meta.key,
            categoryLabel: meta.label,
            subtitle: meta.subtitle,
            text,
          });
        }
      });
    }
    return collected;
  }, [captions, activeCategory, searchQuery]);

  const handleCopy = async (id: string, text: string) => {
    if (isLockedProPreview) {
      onRequestUnlock();
      return;
    }
    await navigator.clipboard.writeText(formatCaptionForCopy(text, stylePreset));
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
  };

  const totalCount =
    (captions.hindi?.length ?? 0) +
    (captions.hinglish?.length ?? 0) +
    (captions.english?.length ?? 0);

  const cardSurfaceClass = isStyled
    ? `${theme.cardBorderClass} ${theme.cardBgClass}`
    : colorTheme !== 'saffron'
      ? `${theme.cardBorderClass} bg-white`
      : 'border-slate-200 bg-white hover:border-slate-300';

  const cardDividerClass = isStyled ? theme.dividerClass : 'border-slate-100';

  return (
    <section id="caption-packs" className="scroll-mt-20">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Viral Captions
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            12 captions ready to copy — 4 Hindi, 4 Hinglish, and 4 English lines styled to match your clip.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter captions..."
            aria-label="Filter captions"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-600 focus:outline-none"
          />
        </div>
      </div>

      <CaptionStyleToolbar
        stylePreset={stylePreset}
        colorTheme={colorTheme}
        isPro={isPro}
        onChangeStyle={onChangeStyle}
        onChangeColor={onChangeColor}
        onRequestUnlock={onRequestUnlock}
      />

      {/* Language Filter Tabs */}
      <div className="mb-6 flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit max-w-full overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeCategory === 'all'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          All ({totalCount})
        </button>
        {CATEGORY_META.map((cat) => (
          <button
            key={cat.key}
            type="button"
            onClick={() => setActiveCategory(cat.key)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeCategory === cat.key
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {cat.label} ({captions[cat.key]?.length ?? 0})
          </button>
        ))}
      </div>

      {/* Caption Cards */}
      {items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-600">No captions match "{searchQuery}".</p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveCategory('all');
            }}
            className="mt-3 text-xs font-medium text-orange-600 hover:text-orange-700 cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const isCopied = copiedId === item.id;
            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between rounded-xl border p-5 transition-colors ${cardSurfaceClass}`}
              >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`font-semibold ${
                          isStyled || colorTheme !== 'saffron' ? theme.accentTextClass : 'text-slate-800'
                        }`}
                      >
                        {item.categoryLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{item.subtitle}</span>
                    </div>
                    {isStyled && (
                      <span className={`h-2.5 w-2.5 rounded-sm shrink-0 ${theme.swatchClass}`} aria-hidden="true" />
                    )}
                  </div>

                  <p
                    className={`text-[15px] leading-relaxed ${
                      stylePreset === 'bold_punchy'
                        ? 'font-bold tracking-tight text-slate-950'
                        : stylePreset === 'highlight_accent'
                          ? 'font-semibold text-slate-950'
                          : 'font-normal text-slate-900'
                    }`}
                  >
                    {stylePreset === 'highlight_accent' ? (
                      <span className={`rounded px-1.5 py-0.5 box-decoration-clone ${theme.highlightMarkClass}`}>
                        {item.text}
                      </span>
                    ) : (
                      item.text
                    )}
                  </p>
                </div>

                <div className={`mt-5 flex items-center justify-between border-t pt-3 ${cardDividerClass}`}>
                  <span className="text-[11px] font-mono text-slate-500">
                    {stylePreset === 'bold_punchy'
                      ? 'Bold Unicode'
                      : stylePreset === 'highlight_accent'
                        ? `${theme.label} Accent`
                        : 'Standard'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(item.id, item.text)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-white/80 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isLockedProPreview ? (
                      <>
                        <Lock className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
                        <span>Unlock</span>
                      </>
                    ) : isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        <span className="text-emerald-700">
                          {stylePreset === 'bold_punchy' ? 'Copied Bold' : 'Copied'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{stylePreset === 'bold_punchy' ? 'Copy Bold' : 'Copy'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
