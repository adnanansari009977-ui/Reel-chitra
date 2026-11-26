export type CaptionStylePresetId = 'clean' | 'bold_punchy' | 'highlight_accent';
export type CaptionColorThemeId = 'saffron' | 'emerald' | 'indigo' | 'crimson';

export interface CaptionStylePreset {
  id: CaptionStylePresetId;
  label: string;
  shortDesc: string;
  isProOnly: boolean;
}

export interface CaptionColorTheme {
  id: CaptionColorThemeId;
  label: string;
  swatchClass: string;
  cardBorderClass: string;
  cardBgClass: string;
  dividerClass: string;
  timestampClass: string;
  accentTextClass: string;
  highlightMarkClass: string;
  activeTabClass: string;
}

export const CAPTION_STYLE_PRESETS: CaptionStylePreset[] = [
  {
    id: 'clean',
    label: 'Clean Minimal',
    shortDesc: 'Crisp editorial text',
    isProOnly: false,
  },
  {
    id: 'bold_punchy',
    label: 'Bold Punchy',
    shortDesc: 'Heavy bold + Unicode copy',
    isProOnly: true,
  },
  {
    id: 'highlight_accent',
    label: 'Highlight Accent',
    shortDesc: 'Tinted highlight + punch',
    isProOnly: true,
  },
];

export const CAPTION_COLOR_THEMES: Record<CaptionColorThemeId, CaptionColorTheme> = {
  saffron: {
    id: 'saffron',
    label: 'Saffron',
    swatchClass: 'bg-orange-600',
    cardBorderClass: 'border-orange-200 hover:border-orange-300',
    cardBgClass: 'bg-orange-50/55',
    dividerClass: 'border-orange-200/70',
    timestampClass: 'text-orange-700',
    accentTextClass: 'text-orange-800',
    highlightMarkClass: 'bg-orange-200/75 text-slate-950',
    activeTabClass: 'bg-orange-600 text-white',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald',
    swatchClass: 'bg-emerald-600',
    cardBorderClass: 'border-emerald-200 hover:border-emerald-300',
    cardBgClass: 'bg-emerald-50/55',
    dividerClass: 'border-emerald-200/70',
    timestampClass: 'text-emerald-700',
    accentTextClass: 'text-emerald-800',
    highlightMarkClass: 'bg-emerald-200/75 text-slate-950',
    activeTabClass: 'bg-emerald-600 text-white',
  },
  indigo: {
    id: 'indigo',
    label: 'Royal Indigo',
    swatchClass: 'bg-indigo-600',
    cardBorderClass: 'border-indigo-200 hover:border-indigo-300',
    cardBgClass: 'bg-indigo-50/55',
    dividerClass: 'border-indigo-200/70',
    timestampClass: 'text-indigo-700',
    accentTextClass: 'text-indigo-800',
    highlightMarkClass: 'bg-indigo-200/75 text-slate-950',
    activeTabClass: 'bg-indigo-600 text-white',
  },
  crimson: {
    id: 'crimson',
    label: 'Crimson',
    swatchClass: 'bg-rose-600',
    cardBorderClass: 'border-rose-200 hover:border-rose-300',
    cardBgClass: 'bg-rose-50/55',
    dividerClass: 'border-rose-200/70',
    timestampClass: 'text-rose-700',
    accentTextClass: 'text-rose-800',
    highlightMarkClass: 'bg-rose-200/75 text-slate-950',
    activeTabClass: 'bg-rose-600 text-white',
  },
};

export const CAPTION_COLOR_THEME_LIST: CaptionColorTheme[] = [
  CAPTION_COLOR_THEMES.saffron,
  CAPTION_COLOR_THEMES.emerald,
  CAPTION_COLOR_THEMES.indigo,
  CAPTION_COLOR_THEMES.crimson,
];

/**
 * Converts ASCII letters and digits into Unicode Mathematical Sans-Serif Bold
 * characters so copied captions appear genuinely bold on Instagram, YouTube Shorts, and WhatsApp.
 * Devanagari scripts, punctuation, whitespace, and emojis remain intact.
 */
export function toUnicodeBold(input: string): string {
  let out = '';
  for (const ch of input) {
    const code = ch.codePointAt(0);
    if (code === undefined) {
      out += ch;
      continue;
    }
    if (code >= 65 && code <= 90) {
      // A-Z -> U+1D5D4..U+1D5ED
      out += String.fromCodePoint(0x1d5d4 + (code - 65));
    } else if (code >= 97 && code <= 122) {
      // a-z -> U+1D5EE..U+1D607
      out += String.fromCodePoint(0x1d5ee + (code - 97));
    } else if (code >= 48 && code <= 57) {
      // 0-9 -> U+1D7EC..U+1D7F5
      out += String.fromCodePoint(0x1d7ec + (code - 48));
    } else {
      out += ch;
    }
  }
  return out;
}

export function formatCaptionForCopy(
  text: string,
  stylePreset: CaptionStylePresetId,
): string {
  const trimmed = text.trim();
  if (!trimmed) return '';

  if (stylePreset === 'bold_punchy') {
    return toUnicodeBold(trimmed);
  }
  if (stylePreset === 'highlight_accent') {
    return `✦ ${trimmed}`;
  }
  return trimmed;
}

export function isProStyleSelection(
  stylePreset: CaptionStylePresetId,
  colorTheme: CaptionColorThemeId,
): boolean {
  return stylePreset !== 'clean' || colorTheme !== 'saffron';
}
