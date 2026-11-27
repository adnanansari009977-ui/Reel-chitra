import { AutoCaptionCue } from '../types/creator';

export type ContextVisualCategory =
  | 'home'
  | 'road'
  | 'walk'
  | 'ride'
  | 'laugh'
  | 'money'
  | 'work'
  | 'warning'
  | 'important'
  | 'food'
  | 'chai'
  | 'heart'
  | 'rain'
  | 'phone'
  | 'camera'
  | 'music'
  | 'laptop'
  | 'fitness'
  | 'shock'
  | 'fire';

export interface CaptionContextVisual {
  category: ContextVisualCategory;
  emoji: string;
  label: string;
  /** 24x24 viewBox SVG path(s) kept for compatibility if needed */
  iconPaths: string[];
  /** Higher priority rules win over broad tone markers when adjacent */
  priority: number;
}

interface MatcherRule {
  category: ContextVisualCategory;
  emoji: string;
  label: string;
  priority: number;
  iconPaths: string[];
  patterns: RegExp[];
}

const MATCHER_RULES: MatcherRule[] = [
  {
    category: 'chai',
    emoji: '☕',
    label: 'Chai / Coffee',
    priority: 3,
    iconPaths: [
      'M10 2v2',
      'M14 2v2',
      'M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1',
      'M6 2v2',
    ],
    patterns: [/\b(chai|tea|coffee|tapri|kulhad|latte|cappuccino|adrak)\b/i, /चाय|कॉफी/],
  },
  {
    category: 'food',
    emoji: '🍜',
    label: 'Food',
    priority: 3,
    iconPaths: [
      'M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2',
      'M7 2v20',
      'M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7',
    ],
    patterns: [
      /\b(khana|khaana|maggi|noodles|pasta|biryani|pizza|burger|momos|samosa|dosa|roti|sabzi|daal|dal|chawal|paratha|thali|food|hungry|bhook|bhookh|nashta|dinner|lunch|mithai|gulab|khilaya)\b/i,
      /खाना|मैगी|रोटी|सब्जी|बिरयानी|भूख|नाश्ता|समोसा|मिठाई/,
    ],
  },
  {
    category: 'home',
    emoji: '🏠',
    label: 'Home / Village',
    priority: 3,
    iconPaths: [
      'M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8',
      'M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    ],
    patterns: [
      /\b(ghar|gharon|gharwale|gaon|gaanv|gaav|ganv|mohalla|pind|basti|kasba|mummy|papa|maa|pitaji|parivaar|family|hostel|kamra|home|village)\b/i,
      /घर|गाँव|गांव|मोहल्ला|परिवार|मम्मी|पापा|कमरा/,
    ],
  },
  {
    category: 'money',
    emoji: '💸',
    label: 'Money / Earnings',
    priority: 3,
    iconPaths: [
      'M12 2v20',
      'M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
    ],
    patterns: [
      /\b(paisa|paise|kamai|kamaai|kamana|kama|rupee|rupaye|rupaiya|lakh|crore|hazaar|salary|income|profit|loss|money|cash|ameer|gareeb|udhaar|karza|kharcha|upi|emi|bazaar|dukaan|mahanga|sasta)\b/i,
      /₹|पैसा|पैसे|कमाई|रुपये|लाख|करोड़|खर्चा|अमीर|गरीब/,
    ],
  },
  {
    category: 'work',
    emoji: '🛠️',
    label: 'Work / Hustle',
    priority: 3,
    iconPaths: [
      'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z',
    ],
    patterns: [
      /\b(kaam|kaamkaaj|mehnat|naukri|job|duty|dhandha|business|rozgar|mazdoori|majdoori|mazdoor|kheti|kisan|jugaad|jugad|karigar|repair|banaya|banana|banate)\b/i,
      /काम|मेहनत|नौकरी|धंधा|किसान|खेती|जुगाड़/,
    ],
  },
  {
    category: 'road',
    emoji: '🛣️',
    label: 'Road / Travel',
    priority: 3,
    iconPaths: [
      'M4 19L8 5',
      'M20 19L16 5',
      'M12 19v-2',
      'M12 13v-2',
      'M12 7V5',
    ],
    patterns: [
      /\b(road|sadak|rasta|raasta|raaste|highway|gali|nukkad|chauraha|safar|yatra|trip|travel|manzil|manali|ladakh|pahad|goa)\b/i,
      /सड़क|रास्ता|रोड|सफर|मंज़िल|गली|पहाड़/,
    ],
  },
  {
    category: 'walk',
    emoji: '🚶',
    label: 'Walking / Moving',
    priority: 3,
    iconPaths: [
      'M12 5a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
      'M9 20l3-6 2 3 3 3',
      'M12 14l-2-5 4-1 2 4',
    ],
    patterns: [
      /\b(ja raha|ja rahi|ja rahe|aa raha|aa rahi|aa rahe|chal raha|chal rahi|chal rahe|chalte|nikal|nikla|nikli|nikle|paidal|walk|walking|ghoomne|ghoom|bhatak)\b/i,
      /जा रहा|जा रही|चल रहा|पैदल|घूमने/,
    ],
  },
  {
    category: 'ride',
    emoji: '🚗',
    label: 'Ride / Vehicle',
    priority: 3,
    iconPaths: [
      'M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2',
      'M7 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
      'M15 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
    ],
    patterns: [
      /\b(car|gaadi|gadi|bike|bullet|scooty|auto|rickshaw|bus|train|metro|flight|airport|traffic)\b/i,
      /गाड़ी|बाइक|ट्रेन|बस/,
    ],
  },
  {
    category: 'laugh',
    emoji: '😂',
    label: 'Joke / Fun',
    priority: 3,
    iconPaths: [
      'M12 12m-10 0a10 10 0 1 0 20 0a10 10 0 1 0-20 0',
      'M18 13a6 6 0 0 1-6 5 6 6 0 0 1-6-5h12Z',
      'M9 9h.01',
      'M15 9h.01',
    ],
    patterns: [
      /\b(haha|hehe|lol|lmao|funny|comedy|joke|jokes|mazaak|mazak|hasi|hansee|hasna|hass|popat|chutkula|masti|bakchodi|pagal|bewakoof|tamasha)\b/i,
      /हंसी|हँसी|मज़ाक|मजाक|मस्ती|कॉमेडी/,
    ],
  },
  {
    category: 'rain',
    emoji: '🌧️',
    label: 'Rain / Weather',
    priority: 3,
    iconPaths: [
      'M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242',
      'M16 14v6',
      'M8 14v6',
      'M12 16v6',
    ],
    patterns: [
      /\b(baarish|barish|rain|mausam|barsaat|storm|baadal|bheeg)\b/i,
      /बारिश|मौसम|बरसात|बादल/,
    ],
  },
  {
    category: 'heart',
    emoji: '❤️',
    label: 'Feel / Dil',
    priority: 3,
    iconPaths: [
      'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z',
    ],
    patterns: [
      /\b(dil|pyaar|pyar|love|ishq|mohabbat|yaad|dard|dukh|emotional|aansu|rishta|dost|dosti)\b/i,
      /दिल|प्यार|इश्क़|मोहब्बत|याद|दर्द|दुख|दोस्त|रिश्ता/,
    ],
  },
  {
    category: 'phone',
    emoji: '📱',
    label: 'Phone / Reel',
    priority: 3,
    iconPaths: [
      'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z',
      'M12 18h.01',
    ],
    patterns: [
      /\b(phone|mobile|iphone|android|whatsapp|insta|instagram|youtube|shorts|reel|reels|notification|subscribe|comment)\b/i,
      /फोन|मोबाइल|मैसेज|रील/,
    ],
  },
  {
    category: 'camera',
    emoji: '📸',
    label: 'Camera / Shot',
    priority: 3,
    iconPaths: [
      'M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z',
      'M12 13m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
    ],
    patterns: [/\b(camera|photo|selfie|shoot|lens|tasveer)\b/i, /फोटो|कैमरा|सेल्फी|तस्वीर/],
  },
  {
    category: 'music',
    emoji: '🎵',
    label: 'Music / Vibe',
    priority: 3,
    iconPaths: [
      'M9 18V5l12-2v13',
      'M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
      'M21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
    ],
    patterns: [
      /\b(gaana|gana|song|music|audio|beat|dj|dance|naach|nach|awaaz)\b/i,
      /गाना|संगीत|आवाज़|नाच/,
    ],
  },
  {
    category: 'laptop',
    emoji: '💻',
    label: 'Study / Office',
    priority: 3,
    iconPaths: [
      'M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16',
    ],
    patterns: [
      /\b(laptop|computer|coding|office|exam|padhai|college|school|kitaab)\b/i,
      /लैपटॉप|पढ़ाई|किताब|ऑफिस/,
    ],
  },
  {
    category: 'fitness',
    emoji: '🏆',
    label: 'Win / Sport',
    priority: 3,
    iconPaths: [
      'M6 9H4.5a2.5 2.5 0 0 1 0-5H6',
      'M18 9h1.5a2.5 2.5 0 0 0 0-5H18',
      'M4 22h16',
      'M18 2H6v7a6 6 0 0 0 12 0V2Z',
    ],
    patterns: [
      /\b(gym|workout|cricket|winner|trophy|champion|fitness|muscle|match|stadium)\b/i,
      /जीत|जिम|क्रिकेट/,
    ],
  },
  {
    category: 'warning',
    emoji: '⚠️',
    label: 'Serious / Warning',
    priority: 2,
    iconPaths: [
      'M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z',
      'M12 9v4',
      'M12 17h.01',
    ],
    patterns: [
      /\b(warning|khatra|khatarnak|savdhaan|khabardar|galti|galat|mushkil|takleef|pareshaan|pareshani|problem|danger|nuksaan|dhokha|scam|fraud|serious|dhyan rakhna|dhyan do|sambhal|mat karna|kabhi mat|ruk jao|ruko)\b/i,
      /खतरा|सावधान|गलती|गलत|मुश्किल|तकलीफ|परेशानी|नुकसान|धोखा/,
    ],
  },
  {
    category: 'important',
    emoji: '🎯',
    label: 'Key Point',
    priority: 2,
    iconPaths: [
      'M12 12m-10 0a10 10 0 1 0 20 0a10 10 0 1 0-20 0',
      'M12 12m-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0',
      'M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
    ],
    patterns: [
      /\b(important|zaroori|jaroori|asli baat|badi baat|main baat|sach|sacchai|sachai|haqeeqat|suno|sunno|samjho|yaad rakhna|lesson|seekh|sapna|sapne|goal|target|kamyabi|success|jeetna|jeet)\b/i,
      /ज़रूरी|जरूरी|असली|सच|सच्चाई|हकीकत|सुनो|समझो|सीख|सपना|कामयाबी/,
    ],
  },
  {
    category: 'shock',
    emoji: '⚡',
    label: 'Shock / Twist',
    priority: 2,
    iconPaths: [
      'M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z',
    ],
    patterns: [
      /\b(shock|shocking|secret|raaz|twist|wtf|omg|hairan|chauka)\b/i,
      /राज़|हैरान/,
    ],
  },
  {
    category: 'fire',
    emoji: '🔥',
    label: 'Fire / Hype',
    priority: 2,
    iconPaths: [
      'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z',
    ],
    patterns: [
      /\b(fire|aag|swag|attitude|dhamaka|viral|trending|legend|bawaal|zabardast|kadak)\b/i,
      /आग|धमाका|वायरल|जबरदस्त/,
    ],
  },
];

// Detects whether the line already contains a standard emoji glyph so we don't duplicate emojis
const HAS_EMOJI_RE = /\p{Extended_Pictographic}/u;

export type MatchedCaptionContextVisual = CaptionContextVisual & {
  textAlreadyHasEmoji: boolean;
};

export function getCaptionContextVisual(
  text: string,
): MatchedCaptionContextVisual | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const textAlreadyHasEmoji = HAS_EMOJI_RE.test(trimmed);

  for (const rule of MATCHER_RULES) {
    if (rule.patterns.some((re) => re.test(trimmed))) {
      return {
        category: rule.category,
        emoji: rule.emoji,
        label: rule.label,
        iconPaths: rule.iconPaths,
        priority: rule.priority,
        textAlreadyHasEmoji,
      };
    }
  }

  // Strictly return null when there is no genuine contextual match (never render fallback stars/sparkles)
  return null;
}

/**
 * Selects smart, well-paced context-matched emojis across a sequence of cues:
 * - Places context-matched emojis on key meaningful moments across start, middle, and end.
 * - Avoids spamming emojis on every consecutive line (enforces clean spacing between beats).
 * - Avoids repeating the same category back-to-back in nearby chunks.
 * - Never injects random unrelated emojis (e.g. clocks) or fallback stars.
 */
export function selectContextVisualsForCues(
  cues: AutoCaptionCue[],
): Array<MatchedCaptionContextVisual | null> {
  if (!cues || cues.length === 0) return [];

  const candidates = cues.map((cue) => getCaptionContextVisual(cue.text));
  const selected: Array<MatchedCaptionContextVisual | null> = new Array(cues.length).fill(null);

  if (cues.length === 1) {
    selected[0] = candidates[0];
    return selected;
  }

  const minGapBetweenVisuals = cues.length <= 3 ? 2 : 2;
  const minGapSameCategory = 4;
  let lastSelectedIdx = -10;
  const lastCategoryIdx = new Map<ContextVisualCategory, number>();

  for (let i = 0; i < cues.length; i++) {
    const cur = candidates[i];
    if (!cur) continue;

    // If line text itself already contains an emoji, count it as a visual beat for spacing
    if (cur.textAlreadyHasEmoji) {
      lastSelectedIdx = i;
      lastCategoryIdx.set(cur.category, i);
      continue;
    }

    if (i - lastSelectedIdx < minGapBetweenVisuals) {
      continue;
    }

    const prevSameIdx = lastCategoryIdx.get(cur.category) ?? -10;
    if (i - prevSameIdx < minGapSameCategory) {
      continue;
    }

    // 1-step lookahead: if the very next cue has a strictly stronger concrete topic match,
    // defer to it so key topical moments beat generic tone/emphasis markers
    const next = i + 1 < cues.length ? candidates[i + 1] : null;
    if (
      next &&
      !next.textAlreadyHasEmoji &&
      next.priority > cur.priority &&
      i + 1 - (lastCategoryIdx.get(next.category) ?? -10) >= minGapSameCategory
    ) {
      continue;
    }

    selected[i] = cur;
    lastSelectedIdx = i;
    lastCategoryIdx.set(cur.category, i);
  }

  return selected;
}
