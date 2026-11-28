import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import { GoogleGenAI, HarmBlockThreshold, HarmCategory, ThinkingLevel, Type } from '@google/genai';
import { ensureAutoCaptions } from './src/utils/autoCaptionsFallback';

const PORT = 3000;
const MAX_KEYFRAMES = 4;
const MAX_FRAME_BASE64_CHARS = 2 * 1024 * 1024; // ~1.5 MB decoded image max per frame
const MAX_AUDIO_BASE64_CHARS = 4.5 * 1024 * 1024; // ~3.3 MB mono WAV max
const ALLOWED_AUDIO_MIMES = new Set(['audio/wav', 'audio/mp3', 'audio/mpeg', 'audio/webm', 'audio/ogg']);

const AUDIO_MODEL_FALLBACK_CHAIN: Array<{
  model: string;
  thinkingLevel?: ThinkingLevel;
}> = [
  { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
  { model: 'gemini-3.1-flash-lite' },
];

const VISUAL_MODEL_FALLBACK_CHAIN: Array<{
  model: string;
  thinkingLevel?: ThinkingLevel;
}> = [
  { model: 'gemini-3.1-flash-lite' },
  { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
];

const modelCooldownUntil = new Map<string, number>();

const ALLOWED_NICHES = new Set([
  'Auto Detect',
  'Vlog / Lifestyle',
  'Comedy / Skit',
  'Shayari / Motivation',
  'Story / Facts',
]);

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const CREATOR_SYSTEM_INSTRUCTION = `You are an expert Indian Social Media Creator Assistant for ReelChitra (a ₹49/month Video-to-Photo & Caption App).
You will receive 4 evenly spaced keyframe images extracted from a user's video along with their timestamps, total video duration, selected Content Vibe, and (when present) the spoken audio track from the video.
Analyze both the visuals and the spoken audio carefully, and generate output strictly in clean JSON format for Indian youth creators.

Provide the following:
1. "best_photo_moments": Exactly 4 cover photo moments corresponding to the 4 provided frame timestamps (use the exact timestamps provided). For each frame, give a crisp visual reason explaining why it works as a cover photo/thumbnail and what is happening in that frame.
2. "thumbnail_text_hooks": Exactly 5 short, punchy 2-4 word texts in Hindi or Hinglish to overlay on the cover photo (e.g., "End Miss Mat Karna 😱", "Asli Sach 🔥").
3. "auto_captions": REQUIRED non-empty array of sequential timed subtitle lines ("start_time", "end_time", "text") spanning the ENTIRE video from start to finish.
   - CRITICAL STRICT VERBATIM & AUDIO-LOCKED TIMING RULE: If spoken audio is provided and contains intelligible speech, transcribe EVERY SINGLE SPOKEN WORD strictly verbatim in exact spoken order (Hindi, Hinglish in Roman script, or English) with clean punctuation (commas, question marks, exclamation marks where natural) and zero misheard/garbled words. NEVER censor, bleep, or mask any word with asterisks. NEVER skip, paraphrase, or cut off words mid-sentence.
   - Split speech into crisp, punchy 2 to 4 word segments (strictly MAX 4 words and under 25 characters per caption line, e.g. "Aaj hum gaon ja", "rahe hain bhai!", "Yeh mat batana!") so every caption fits cleanly on 1 or 2 short lines and never wraps to 3 lines. Anchor EVERY "start_time" to the EXACT millisecond the first syllable begins (e.g. "00:00.00" if speech starts right away, with zero leading delay) and "end_time" to the exact moment that phrase finishes in "MM:SS.ss" format matching the real audio clock so timestamps never drift early or late. Return cues strictly in chronological increasing order with zero overlap (next start_time >= previous end_time). Leave silent pauses empty.
   - HINGLISH SPELLING RULE: Always use natural everyday Indian Hinglish spellings used on WhatsApp/Instagram (e.g. "gaon" NOT "gaanv"/"gaav", "nahi" NOT "nahin", "bhai" NOT "bhaai", "kya" NOT "kyaa", "hoon" NOT "huun", "accha" NOT "achhaa", "bahut" NOT "bohot", "pehle" NOT "pahle", "phir" NOT "fir"). Use Devanagari script only if the full sentence is pure formal Hindi shayari/quote, or match the speaker's natural Hinglish/English phrasing.
   - If the video is silent or music-only with no intelligible speech, generate 4 to 6 short engaging Hinglish/Hindi/English subtitle lines (2-4 words, <=25 characters each) timed smoothly across the video duration.
4. "captions": Exactly 12 viral captions split cleanly into 3 language styles:
   - "hindi": 4 expressive captions in Devanagari Hindi (shayari, relatable, or bold desi lines matching the video mood).
   - "hinglish": 4 witty, trendy Hinglish captions (engaging, youth-focused).
   - "english": 4 short, modern aesthetic English captions.
5. "trending_hashtags": Exactly 15 high-reach Indian Instagram Reels & YouTube Shorts relevant to the video (each starting with #).
6. "viral_tip": 1 concise, actionable tip on what trending music/audio mood and IST posting time works best for this clip.

Rules:
- Keep the tone trendy, desi, and engaging for Indian youth.
- Always return valid JSON only matching the schema, without extra markdown text outside the JSON.`;

const CREATOR_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    best_photo_moments: {
      type: Type.ARRAY,
      description: 'Exactly 4 cover photo moments matching the 4 keyframe timestamps with visual reason.',
      items: {
        type: Type.OBJECT,
        properties: {
          timestamp: {
            type: Type.STRING,
            description: 'Timestamp in MM:SS format matching the provided keyframe.',
          },
          description: {
            type: Type.STRING,
            description: 'Crisp visual reason explaining what is happening in this frame and why it pops as a cover.',
          },
        },
        required: ['timestamp', 'description'],
      },
    },
    thumbnail_text_hooks: {
      type: Type.ARRAY,
      description: 'Exactly 5 short, catchy 2-4 word Hindi/Hinglish cover text hooks.',
      items: { type: Type.STRING },
    },
    auto_captions: {
      type: Type.ARRAY,
      description: 'REQUIRED non-empty array of timed subtitle cues. Strictly verbatim 2-4 word segments (max 4 words, <=25 chars) with clean punctuation synced to spoken audio in MM:SS.ss format when speech exists, otherwise 4-6 short vibe-matched Hinglish/Hindi/English lines.',
      items: {
        type: Type.OBJECT,
        properties: {
          start_time: {
            type: Type.STRING,
            description: 'Cue start timestamp in MM:SS.ss format tightly synced to spoken audio onset (e.g. "00:00.00" when speech begins immediately).',
          },
          end_time: {
            type: Type.STRING,
            description: 'Cue end timestamp in MM:SS.ss format tightly synced to spoken audio offset without trailing drift (e.g. "00:01.85").',
          },
          text: {
            type: Type.STRING,
            description: 'Exact verbatim spoken 2-4 word phrase (max 4 words, <=25 characters) with natural punctuation and clean Indian Hinglish/Hindi/English spelling.',
          },
        },
        required: ['start_time', 'end_time', 'text'],
      },
    },
    captions: {
      type: Type.OBJECT,
      properties: {
        hindi: {
          type: Type.ARRAY,
          description: 'Exactly 4 expressive captions in Devanagari Hindi.',
          items: { type: Type.STRING },
        },
        hinglish: {
          type: Type.ARRAY,
          description: 'Exactly 4 witty, trendy captions in Hinglish.',
          items: { type: Type.STRING },
        },
        english: {
          type: Type.ARRAY,
          description: 'Exactly 4 short, modern aesthetic English captions.',
          items: { type: Type.STRING },
        },
      },
      required: ['hindi', 'hinglish', 'english'],
    },
    trending_hashtags: {
      type: Type.ARRAY,
      description: 'Exactly 15 high-reach Indian Instagram Reels & YouTube Shorts hashtags.',
      items: { type: Type.STRING },
    },
    viral_tip: {
      type: Type.STRING,
      description: '1 concise tip on trending audio/music mood and best IST posting time for this video.',
    },
  },
  required: [
    'best_photo_moments',
    'thumbnail_text_hooks',
    'auto_captions',
    'captions',
    'trending_hashtags',
    'viral_tip',
  ],
};

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getErrorText(err: unknown): string {
  if (err instanceof Error) {
    const status = (err as { status?: number }).status;
    return `${status ? `${status} ` : ''}${err.message}`;
  }
  return String(err ?? '');
}

function isTransient503OrOverloaded(err: unknown): boolean {
  const text = getErrorText(err).toLowerCase();
  return (
    /\b503\b/.test(text) ||
    /\b500\b/.test(text) ||
    text.includes('unavailable') ||
    text.includes('overloaded') ||
    text.includes('high demand') ||
    text.includes('try again later') ||
    text.includes('deadline_exceeded')
  );
}

function isModelNotFound404(err: unknown): boolean {
  const text = getErrorText(err).toLowerCase();
  return (
    text.includes('404') ||
    text.includes('not_found') ||
    text.includes('is not found') ||
    text.includes('not supported for generatecontent')
  );
}

function isQuotaExceeded429(err: unknown): boolean {
  const text = getErrorText(err).toLowerCase();
  return (
    text.includes('429') ||
    text.includes('resource_exhausted') ||
    text.includes('quota')
  );
}

function parseCooldownMs(err: unknown): number {
  const text = getErrorText(err);
  const match = text.match(/retryDelay["']?\s*:\s*["']?(\d+)s/i);
  if (match) {
    const seconds = Number(match[1]);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(Math.max(seconds * 1000, 15_000), 180_000);
    }
  }
  return 45 * 1000;
}

async function transcribeAudioWithDedicatedModel(
  ai: GoogleGenAI,
  audio: { mimeType: string; base64: string },
): Promise<string | null> {
  if ((modelCooldownUntil.get('gemini-3.5-transcribe') ?? 0) > Date.now()) {
    return null;
  }

  try {
    const response = await Promise.race([
      ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: audio.mimeType,
                data: audio.base64,
              },
            },
            {
              text: 'Transcribe all spoken words verbatim in Hindi, Hinglish (natural Indian WhatsApp spelling like gaon, nahi, bhai, kya, hoon, accha), or English with clean punctuation. If there is no intelligible speech, output [NO_SPEECH].',
            },
          ],
        },
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('ASR_TIMEOUT')), 12_000),
      ),
    ]);

    const transcript = (response.text ?? '').trim();
    if (!transcript || transcript.includes('[NO_SPEECH]')) {
      return null;
    }
    return transcript;
  } catch (err) {
    if (isQuotaExceeded429(err)) {
      modelCooldownUntil.set('gemini-3.5-transcribe', Date.now() + parseCooldownMs(err));
    }
    return null;
  }
}

async function generateWithFallbackChain(
  ai: GoogleGenAI,
  parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }>,
  onStatus: (message: string) => void,
  preferAudioAccuracy = false,
) {
  let lastError: unknown;
  const now = Date.now();
  const baseChain = preferAudioAccuracy
    ? AUDIO_MODEL_FALLBACK_CHAIN
    : VISUAL_MODEL_FALLBACK_CHAIN;
  const activeModels = baseChain.filter(
    (entry) => (modelCooldownUntil.get(entry.model) ?? 0) <= now,
  );
  const candidates = activeModels.length > 0 ? activeModels : baseChain;

  for (let modelIndex = 0; modelIndex < candidates.length; modelIndex++) {
    const target = candidates[modelIndex];
    const maxAttemptsPerModel = 3;

    for (let attempt = 1; attempt <= maxAttemptsPerModel; attempt++) {
      try {
        if (modelIndex === 0 && attempt === 1) {
          onStatus('Generating captions...');
        } else if (attempt > 1) {
          onStatus('Model busy, retrying...');
        } else {
          onStatus('Switching model...');
        }

        const config: Record<string, unknown> = {
          systemInstruction: CREATOR_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: CREATOR_RESPONSE_SCHEMA,
          safetySettings: [
            {
              category: HarmCategory.HARM_CATEGORY_HARASSMENT,
              threshold: HarmBlockThreshold.BLOCK_NONE,
            },
            {
              category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
              threshold: HarmBlockThreshold.BLOCK_NONE,
            },
            {
              category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
              threshold: HarmBlockThreshold.BLOCK_NONE,
            },
            {
              category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
              threshold: HarmBlockThreshold.BLOCK_NONE,
            },
          ],
        };
        if (target.thinkingLevel) {
          config.thinkingConfig = { thinkingLevel: target.thinkingLevel };
        }

        return await ai.models.generateContent({
          model: target.model,
          contents: { parts },
          config,
        });
      } catch (err) {
        lastError = err;

        // If model ID isn't available or its per-model quota is exhausted, cool down briefly and switch model
        if (isModelNotFound404(err) || isQuotaExceeded429(err)) {
          if (isQuotaExceeded429(err)) {
            modelCooldownUntil.set(target.model, Date.now() + parseCooldownMs(err));
          }
          if (modelIndex < candidates.length - 1) {
            console.info(
              `[api/analyze] ${target.model} unavailable (${isQuotaExceeded429(err) ? '429 quota' : '404'}), switching to ${candidates[modelIndex + 1].model}.`,
            );
            onStatus('Switching model...');
            break;
          }
          throw err;
        }

        // On 503/500/overload, wait briefly with progressive backoff before retrying or switching
        if (isTransient503OrOverloaded(err)) {
          if (attempt < maxAttemptsPerModel) {
            const delayMs = attempt === 1 ? 900 : 1800;
            console.info(
              `[api/analyze] ${target.model} busy, retrying in ${delayMs}ms (${attempt}/${maxAttemptsPerModel}).`,
            );
            onStatus('Model busy, retrying...');
            await new Promise((resolve) => setTimeout(resolve, delayMs));
            continue;
          }
          if (modelIndex < candidates.length - 1) {
            console.info(
              `[api/analyze] ${target.model} still busy, switching to ${candidates[modelIndex + 1].model}.`,
            );
            onStatus('Switching model...');
            break;
          }
        }

        // Non-transient errors (e.g. 401 API key invalid) fail immediately
        throw err;
      }
    }
  }

  throw lastError ?? new Error('AI servers are temporarily busy. Please tap Retry in a moment.');
}

interface IncomingKeyframe {
  timestamp?: unknown;
  mimeType?: unknown;
  base64?: unknown;
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '14mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/analyze', async (req: Request, res: Response) => {
    const wantsStream = req.query.stream === '1';

    const writeEvent = (payload: Record<string, unknown>) => {
      if (wantsStream && !res.writableEnded) {
        res.write(`${JSON.stringify(payload)}\n`);
      }
    };

    const sendError = (statusCode: number, message: string) => {
      if (wantsStream) {
        if (!res.headersSent) {
          res.status(statusCode).json({ error: message });
        } else {
          writeEvent({ type: 'error', statusCode, error: message });
          res.end();
        }
      } else {
        res.status(statusCode).json({ error: message });
      }
    };

    try {
      let ai: GoogleGenAI;
      try {
        ai = getAiClient();
      } catch {
        sendError(
          500,
          'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        );
        return;
      }

      const body = req.body as {
        keyframes?: unknown;
        niche?: unknown;
        durationSeconds?: unknown;
        audio?: { mimeType?: unknown; base64?: unknown };
      };

      if (!Array.isArray(body?.keyframes) || body.keyframes.length === 0) {
        sendError(
          400,
          'No video frames were extracted. Please select a valid video clip and retry.',
        );
        return;
      }

      if (body.keyframes.length > MAX_KEYFRAMES) {
        sendError(400, `Too many frames supplied (max ${MAX_KEYFRAMES}).`);
        return;
      }

      const validatedFrames: Array<{ timestamp: string; mimeType: string; base64: string }> = [];
      for (const rawFrame of body.keyframes as IncomingKeyframe[]) {
        const timestamp =
          typeof rawFrame?.timestamp === 'string'
            ? rawFrame.timestamp.trim().slice(0, 16)
            : '00:00';
        const mimeType =
          typeof rawFrame?.mimeType === 'string' && ALLOWED_IMAGE_MIMES.has(rawFrame.mimeType)
            ? rawFrame.mimeType
            : 'image/jpeg';
        const base64 = typeof rawFrame?.base64 === 'string' ? rawFrame.base64.trim() : '';

        if (!base64 || base64.length > MAX_FRAME_BASE64_CHARS) {
          sendError(400, 'One of the extracted video frames is invalid or too large.');
          return;
        }

        validatedFrames.push({ timestamp, mimeType, base64 });
      }

      if (wantsStream) {
        res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.flushHeaders?.();
      }

      const rawNiche = typeof body?.niche === 'string' ? body.niche.trim() : 'Auto Detect';
      const safeNiche = ALLOWED_NICHES.has(rawNiche) ? rawNiche : 'Auto Detect';

      const parsedDuration = Number(body?.durationSeconds);
      const durationText =
        Number.isFinite(parsedDuration) && parsedDuration > 0 && parsedDuration <= 3600
          ? `${parsedDuration.toFixed(2)} seconds`
          : 'short-form reel';

      const parts: Array<
        { inlineData: { mimeType: string; data: string } } | { text: string }
      > = [];

      validatedFrames.forEach((frame, index) => {
        parts.push({
          text: `Keyframe ${index + 1} at timestamp ${frame.timestamp}:`,
        });
        parts.push({
          inlineData: {
            mimeType: frame.mimeType,
            data: frame.base64,
          },
        });
      });

      let validatedAudio: { mimeType: string; base64: string } | null = null;
      if (body?.audio && typeof body.audio === 'object') {
        const audioMime =
          typeof body.audio.mimeType === 'string' && ALLOWED_AUDIO_MIMES.has(body.audio.mimeType)
            ? body.audio.mimeType
            : 'audio/wav';
        const audioBase64 =
          typeof body.audio.base64 === 'string' ? body.audio.base64.trim() : '';
        if (audioBase64 && audioBase64.length <= MAX_AUDIO_BASE64_CHARS) {
          validatedAudio = { mimeType: audioMime, base64: audioBase64 };
        }
      }

      const frameOnlyParts: Array<
        { inlineData: { mimeType: string; data: string } } | { text: string }
      > = [...parts];

      let verifiedTranscript: string | null = null;
      if (validatedAudio) {
        writeEvent({ type: 'status', message: 'Transcribing speech...' });
        verifiedTranscript = await transcribeAudioWithDedicatedModel(ai, validatedAudio);
        parts.push({
          text: verifiedTranscript
            ? `Spoken audio track extracted from the video. Reference speech transcript from ASR (verify every word directly against the audio waveform, fix any Hindi/Hinglish spelling/punctuation naturally, split into crisp 2-4 word / <=25 char segments, and align exact MM:SS.ss start_time/end_time): "${verifiedTranscript}"`
            : 'Spoken audio track extracted from the video (transcribe every spoken word strictly verbatim in short 2-4 word / <=25 char segments with exact MM:SS.ss timing in auto_captions):',
        });
        parts.push({
          inlineData: {
            mimeType: validatedAudio.mimeType,
            data: validatedAudio.base64,
          },
        });
      }

      const buildSummaryText = (withAudio: boolean) =>
        [
          `Video duration: ${durationText}.`,
          safeNiche !== 'Auto Detect' ? `Selected Content Vibe: ${safeNiche}.` : 'Content Vibe: Auto Detect from the frames.',
          `Provided timestamps in order: ${validatedFrames.map((f) => f.timestamp).join(', ')}.`,
          'Return strictly valid JSON with:',
          '- 4 best_photo_moments (matching the provided timestamps and explaining the visual appeal of each frame),',
          '- 5 punchy thumbnail_text_hooks in Hindi/Hinglish (2-4 words each),',
          withAudio
            ? '- REQUIRED non-empty "auto_captions": transcribe EVERY spoken word strictly verbatim in exact spoken order with clean punctuation and natural Indian Hinglish/Hindi/English spellings (e.g. "gaon" not "gaanv", "nahi" not "nahin"), split into crisp 2-4 word segments (max 4 words and <=25 chars per cue) with exact audio-anchored MM:SS.ss start_time and end_time,'
            : '- REQUIRED non-empty "auto_captions": 4 to 6 short timed lines (2-4 words, <=25 chars each, with start_time, end_time, text) matched to the video moments, hooks, and content vibe in natural Hinglish/Hindi/English,',
          '- 12 viral captions (4 in "hindi", 4 in "hinglish", 4 in "english"),',
          '- 15 trending_hashtags for Indian Instagram Reels & YouTube Shorts,',
          '- 1 concise viral_tip covering music mood & IST posting time.',
        ].join(' ');

      parts.push({ text: buildSummaryText(Boolean(validatedAudio)) });
      frameOnlyParts.push({ text: buildSummaryText(false) });

      let response;
      try {
        response = await generateWithFallbackChain(
          ai,
          parts,
          (msg) => {
            writeEvent({ type: 'status', message: msg });
          },
          Boolean(validatedAudio),
        );
      } catch (primaryErr) {
        const errMsg = getErrorText(primaryErr).toLowerCase();
        const isAuthError =
          errMsg.includes('permission_denied') || errMsg.includes('api_key_invalid');
        // If audio payload caused overload/timeout/bad-request, gracefully fall back to frames-only
        if (validatedAudio && !isAuthError && !isQuotaExceeded429(primaryErr)) {
          console.info('[api/analyze] Retrying with keyframes-only after audio pass failure.');
          writeEvent({ type: 'status', message: 'Retrying with frames...' });
          response = await generateWithFallbackChain(
            ai,
            frameOnlyParts,
            (msg) => {
              writeEvent({ type: 'status', message: msg });
            },
            false,
          );
        } else {
          throw primaryErr;
        }
      }

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('AI returned an empty response. Please tap Retry.');
      }

      const cleanJsonText = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      let parsed;
      try {
        parsed = JSON.parse(cleanJsonText);
      } catch {
        const objectMatch = cleanJsonText.match(/\{[\s\S]*\}/);
        if (!objectMatch) {
          throw new Error('Could not parse AI response. Please tap Retry.');
        }
        parsed = JSON.parse(objectMatch[0]);
      }

      const normalizedMoments = validatedFrames.map((vf, idx) => {
        const aiMoment = Array.isArray(parsed.best_photo_moments)
          ? parsed.best_photo_moments[idx]
          : undefined;
        return {
          timestamp:
            typeof aiMoment?.timestamp === 'string' && aiMoment.timestamp.trim()
              ? aiMoment.timestamp.trim()
              : vf.timestamp,
          description:
            typeof aiMoment?.description === 'string' && aiMoment.description.trim()
              ? aiMoment.description.trim()
              : 'Expressive visual moment ideal for a Reels cover frame.',
        };
      });

      const safeHooks = Array.isArray(parsed.thumbnail_text_hooks)
        ? parsed.thumbnail_text_hooks.slice(0, 5).map((h: unknown) => String(h).trim()).filter(Boolean)
        : [];
      const safeHindi = Array.isArray(parsed.captions?.hindi)
        ? parsed.captions.hindi.slice(0, 4).map((c: unknown) => String(c).trim()).filter(Boolean)
        : [];
      const safeHinglish = Array.isArray(parsed.captions?.hinglish)
        ? parsed.captions.hinglish.slice(0, 4).map((c: unknown) => String(c).trim()).filter(Boolean)
        : [];
      const safeEnglish = Array.isArray(parsed.captions?.english)
        ? parsed.captions.english.slice(0, 4).map((c: unknown) => String(c).trim()).filter(Boolean)
        : [];

      const safeCaptions = {
        hindi: safeHindi,
        hinglish: safeHinglish,
        english: safeEnglish,
      };

      const finalAutoCaptions = ensureAutoCaptions({
        rawAutoCaptions: parsed.auto_captions ?? parsed.autoCaptions,
        hooks: safeHooks,
        moments: normalizedMoments,
        captions: safeCaptions,
        niche: safeNiche,
        durationSeconds: Number.isFinite(parsedDuration) ? parsedDuration : undefined,
      });

      const normalized = {
        best_photo_moments: normalizedMoments,
        thumbnail_text_hooks: safeHooks,
        auto_captions: finalAutoCaptions,
        captions: safeCaptions,
        trending_hashtags: Array.isArray(parsed.trending_hashtags)
          ? parsed.trending_hashtags.slice(0, 15).map((tag: unknown) => {
              const s = String(tag).trim();
              return s.startsWith('#') ? s : `#${s}`;
            })
          : [],
        viral_tip: typeof parsed.viral_tip === 'string' ? parsed.viral_tip.trim() : '',
      };

      if (wantsStream) {
        writeEvent({ type: 'result', data: normalized });
        res.end();
      } else {
        res.status(200).json(normalized);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unexpected error while analyzing frames.';

      if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
        console.info('[api/analyze] Invalid or missing API key.');
        sendError(401, 'Invalid or missing Gemini API key. Check Settings > Secrets.');
        return;
      }
      if (isQuotaExceeded429(err)) {
        console.info('[api/analyze] Free-tier daily quota exhausted across models.');
        sendError(
          429,
          'Free-tier daily Gemini API quota reached across available models. Upgrading to a paid tier increases your quota — you can select a billing-enabled API key in Settings > Secrets.',
        );
        return;
      }
      if (isTransient503OrOverloaded(err)) {
        console.info('[api/analyze] Upstream models temporarily busy (503).');
        sendError(
          503,
          'AI servers are temporarily busy across backup models. Please tap Retry in a moment.',
        );
        return;
      }

      console.error('[api/analyze error]', message);
      sendError(500, message);
    }
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if ((err as { type?: string })?.type === 'entity.too.large') {
      res.status(413).json({
        error: 'Extracted frame payload is too large. Please try a shorter clip.',
      });
      return;
    }
    res.status(400).json({ error: err.message || 'Invalid request payload.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ReelChitra server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
