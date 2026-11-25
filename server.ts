import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const PORT = 3000;
const MAX_KEYFRAMES = 4;
const MAX_FRAME_BASE64_CHARS = 2 * 1024 * 1024; // ~1.5 MB decoded image max per frame

const MODEL_FALLBACK_CHAIN: Array<{
  model: string;
  thinkingLevel?: ThinkingLevel;
}> = [
  { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
  { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
];

const ALLOWED_NICHES = new Set([
  'Auto Detect',
  'Vlog / Lifestyle',
  'Comedy / Skit',
  'Fitness / Gym',
  'Travel / Aesthetic',
  'Shayari / Motivation',
]);

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const CREATOR_SYSTEM_INSTRUCTION = `You are an expert Indian Social Media Creator Assistant for ReelChitra (a ₹49/month Video-to-Photo & Caption App).
You will receive 4 evenly spaced keyframe images extracted from a user's video along with their timestamps, total video duration, and selected Content Vibe.
Analyze the visuals, expressions, lighting, setting, and implied mood carefully, and generate output strictly in clean JSON format for Indian youth creators.

Provide the following:
1. "best_photo_moments": Exactly 4 cover photo moments corresponding to the 4 provided frame timestamps (use the exact timestamps provided). For each frame, give a crisp visual reason explaining why it works as a cover photo/thumbnail and what is happening in that frame.
2. "thumbnail_text_hooks": Exactly 5 short, punchy 2-4 word texts in Hindi or Hinglish to overlay on the cover photo (e.g., "End Miss Mat Karna 😱", "Asli Sach 🔥").
3. "captions": Exactly 12 viral captions split cleanly into 3 language styles:
   - "hindi": 4 expressive captions in Devanagari Hindi (shayari, relatable, or bold desi lines matching the video mood).
   - "hinglish": 4 witty, trendy Hinglish captions (engaging, youth-focused).
   - "english": 4 short, modern aesthetic English captions.
4. "trending_hashtags": Exactly 15 high-reach Indian Instagram Reels & YouTube Shorts relevant to the video (each starting with #).
5. "viral_tip": 1 concise, actionable tip on what trending music/audio mood and IST posting time works best for this clip.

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
    text.includes('503') ||
    text.includes('unavailable') ||
    text.includes('overloaded') ||
    text.includes('high demand') ||
    text.includes('try again later') ||
    text.includes('deadline_exceeded') ||
    text.includes('internal') ||
    text.includes('500')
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

async function generateWithFallbackChain(
  ai: GoogleGenAI,
  parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }>,
  onStatus: (message: string) => void,
) {
  let lastError: unknown;

  for (let modelIndex = 0; modelIndex < MODEL_FALLBACK_CHAIN.length; modelIndex++) {
    const target = MODEL_FALLBACK_CHAIN[modelIndex];
    const maxAttemptsPerModel = 2;

    for (let attempt = 1; attempt <= maxAttemptsPerModel; attempt++) {
      try {
        if (modelIndex === 0 && attempt === 1) {
          onStatus('Generating viral captions...');
        } else {
          onStatus(`Switching model / retrying (${target.model})...`);
        }

        const config: Record<string, unknown> = {
          systemInstruction: CREATOR_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: CREATOR_RESPONSE_SCHEMA,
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
        console.warn(
          `[api/analyze] ${target.model} attempt ${attempt}/${maxAttemptsPerModel} failed:`,
          getErrorText(err),
        );

        // If model ID isn't available on this endpoint, skip straight to next fallback model
        if (isModelNotFound404(err)) {
          onStatus('Switching model / retrying...');
          break;
        }

        // On 503/overload, wait 1 second and retry up to 2 times per model before falling back
        if (isTransient503OrOverloaded(err)) {
          if (attempt < maxAttemptsPerModel) {
            onStatus('Switching model / retrying...');
            await new Promise((resolve) => setTimeout(resolve, 1000));
            continue;
          }
          if (modelIndex < MODEL_FALLBACK_CHAIN.length - 1) {
            onStatus('Switching model / retrying...');
            break;
          }
        }

        // Non-transient errors (e.g. 401 API key invalid, 429 quota) fail immediately
        throw err;
      }
    }
  }

  throw lastError ?? new Error('All Gemini models are currently busy (503). Please retry in a moment.');
}

interface IncomingKeyframe {
  timestamp?: unknown;
  mimeType?: unknown;
  base64?: unknown;
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '8mb' }));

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
          ? `${Math.round(parsedDuration)} seconds`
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

      const promptSummary = [
        `Video duration: ${durationText}.`,
        safeNiche !== 'Auto Detect' ? `Selected Content Vibe: ${safeNiche}.` : 'Content Vibe: Auto Detect from the frames.',
        `Provided timestamps in order: ${validatedFrames.map((f) => f.timestamp).join(', ')}.`,
        'Return strictly valid JSON with:',
        '- 4 best_photo_moments (matching the provided timestamps and explaining the visual appeal of each frame),',
        '- 5 punchy thumbnail_text_hooks in Hindi/Hinglish (2-4 words each),',
        '- 12 viral captions (4 in "hindi", 4 in "hinglish", 4 in "english"),',
        '- 15 trending_hashtags for Indian Instagram Reels & YouTube Shorts,',
        '- 1 concise viral_tip covering music mood & IST posting time.',
      ].join(' ');

      parts.push({ text: promptSummary });

      const response = await generateWithFallbackChain(ai, parts, (msg) => {
        writeEvent({ type: 'status', message: msg });
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Gemini returned an empty response. Please try again.');
      }

      const cleanJsonText = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      const parsed = JSON.parse(cleanJsonText);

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

      const normalized = {
        best_photo_moments: normalizedMoments,
        thumbnail_text_hooks: Array.isArray(parsed.thumbnail_text_hooks)
          ? parsed.thumbnail_text_hooks.slice(0, 5).map((h: unknown) => String(h))
          : [],
        captions: {
          hindi: Array.isArray(parsed.captions?.hindi)
            ? parsed.captions.hindi.slice(0, 4).map((c: unknown) => String(c))
            : [],
          hinglish: Array.isArray(parsed.captions?.hinglish)
            ? parsed.captions.hinglish.slice(0, 4).map((c: unknown) => String(c))
            : [],
          english: Array.isArray(parsed.captions?.english)
            ? parsed.captions.english.slice(0, 4).map((c: unknown) => String(c))
            : [],
        },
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
      console.error('[api/analyze error]', message);

      if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
        sendError(401, 'Invalid or missing Gemini API key. Check Settings > Secrets.');
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED')) {
        sendError(429, 'Gemini API rate limit reached. Wait a few seconds and click Retry.');
        return;
      }
      if (isTransient503OrOverloaded(err)) {
        sendError(
          503,
          'AI servers are temporarily busy across backup models. Please tap Retry in a moment.',
        );
        return;
      }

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
