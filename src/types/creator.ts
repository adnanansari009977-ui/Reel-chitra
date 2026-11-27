export interface PhotoMoment {
  timestamp: string;
  description: string;
}

export interface CreatorCaptions {
  hindi: string[];
  hinglish: string[];
  english: string[];
}

export interface WordTiming {
  word: string;
  start: number;
  end: number;
}

export interface AutoCaptionCue {
  start_time: string;
  end_time: string;
  text: string;
  words?: WordTiming[];
}

export interface CreatorAnalysisResult {
  best_photo_moments: PhotoMoment[];
  thumbnail_text_hooks: string[];
  auto_captions: AutoCaptionCue[];
  captions: CreatorCaptions;
  trending_hashtags: string[];
  viral_tip: string;
}

export interface KeyframeInput {
  timestamp: string;
  seconds: number;
  mimeType: 'image/jpeg';
  base64: string;
  dataUrl: string;
  width: number;
  height: number;
}

export interface ExtractedFrame {
  timestamp: string;
  seconds: number;
  description: string;
  dataUrl: string;
  width: number;
  height: number;
}

export type CreatorNiche =
  | 'Auto Detect'
  | 'Vlog / Lifestyle'
  | 'Comedy / Skit'
  | 'Shayari / Motivation'
  | 'Story / Facts';

export type HookPosition = 'top' | 'center' | 'bottom';
export type HookStyle = 'bold-saffron' | 'clean-white' | 'cinema-dark';
