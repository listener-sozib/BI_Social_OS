import 'dotenv/config';
import express, { Request, Response } from 'express';
import crypto from 'crypto';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';
const WEBHOOK_SIGNING_SECRET =
  process.env.WEBHOOK_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');

// Shared Gemini clients (server-side only)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const mediaBetaAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { timeout: 300_000, headers: { 'User-Agent': 'aistudio-build' } },
});

interface InboundEventRecord {
  id: string;
  channelId: string;
  event: string;
  summary: string;
  receivedAt: string;
}

const recentInboundEvents: InboundEventRecord[] = [];

function getErrorInfo(err: unknown): { status: number; message: string; needsPaidKey?: boolean } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message: 'API key check failed. Verify your key in Settings > Secrets.',
      needsPaidKey: true,
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('quota') || lower.includes('429')) {
    return {
      status: 429,
      message: 'Quota exceeded for this model. Select a billing-enabled API key in Settings > Secrets.',
      needsPaidKey: true,
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return { status: 404, message: `Model or endpoint unavailable: ${raw.slice(0, 240)}` };
  }
  return { status: 500, message: raw.slice(0, 320) || 'Unexpected server error.' };
}

function isBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    h === 'localhost' ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h === 'metadata.google.internal' ||
    h === '0.0.0.0' ||
    h === '::1'
  ) {
    return true;
  }
  const ipType = net.isIP(h);
  if (ipType === 4) {
    const parts = h.split('.').map(Number);
    if (parts[0] === 127 || parts[0] === 10 || parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
  }
  if (ipType === 6) {
    if (h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80') || h === '::') {
      return true;
    }
  }
  return false;
}

function validateExternalUrl(rawUrl: string): { ok: true; url: URL } | { ok: false; error: string } {
  if (typeof rawUrl !== 'string' || rawUrl.length > 500) {
    return { ok: false, error: 'Please provide a valid URL under 500 characters.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, error: 'Invalid URL format.' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'Only http:// and https:// endpoints are allowed.' };
  }
  if (isBlockedHostname(parsed.hostname)) {
    return { ok: false, error: 'Private, loopback, and local metadata addresses are blocked.' };
  }
  return { ok: true, url: parsed };
}

function safeJsonParse<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw.trim()) as T;
  } catch {
    const match = raw.match(/```json\s*([\s\S]*?)\s*```/) || raw.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
    if (match) {
      try {
        return JSON.parse(match[1]) as T;
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}

function safeStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

const app = express();
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, hasGeminiKey: Boolean(process.env.GEMINI_API_KEY) });
});

// 1. Learn Brand Style Profile
app.post('/api/ai/learn-style', async (req: Request, res: Response) => {
  try {
    const name = safeStr(req.body?.name, 120) || 'Learned Brand Voice';
    const samples = safeStr(req.body?.samples, 12000);
    if (!samples || samples.length < 20) {
      return res.status(400).json({ error: 'Please paste at least 20 characters of sample posts.' });
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a senior brand voice strategist. Analyze the provided social media writing samples and extract a crisp, reusable style guide. Return strict JSON matching the requested schema.',
      input: `Analyze these writing samples for style profile "${name}":\n\n${samples}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            tone: { type: 'string', description: 'Concise tone description under 160 chars' },
            summary: { type: 'string', description: 'Clear editorial voice summary under 800 chars' },
            hookPatterns: {
              type: 'array',
              items: { type: 'string' },
              description: '3 to 6 distinct opening hook formulas',
            },
            ctaStyle: { type: 'string', description: 'Preferred call-to-action pattern' },
            vocabularyRules: {
              type: 'array',
              items: { type: 'string' },
              description: '4 to 8 favored phrases, pacing habits, or words',
            },
            bannedPhrases: {
              type: 'array',
              items: { type: 'string' },
              description: '3 to 6 cliches or phrases to avoid',
            },
            emojiPolicy: { type: 'string', description: 'Guidance on emoji usage' },
            sentenceRhythm: { type: 'string', description: 'Sentence length and formatting cadence' },
          },
          required: [
            'tone',
            'summary',
            'hookPatterns',
            'ctaStyle',
            'vocabularyRules',
            'bannedPhrases',
            'emojiPolicy',
            'sentenceRhythm',
          ],
        },
      },
      store: false,
    });

    const parsed = safeJsonParse<Record<string, unknown>>(interaction.output_text, {});
    if (!parsed.tone || !parsed.summary) {
      return res.status(502).json({ error: 'The model returned an incomplete style profile. Please retry.' });
    }
    res.json({ profile: parsed });
  } catch (err) {
    const info = getErrorInfo(err);
    res.status(info.status).json({ error: info.message, needsPaidKey: info.needsPaidKey });
  }
});

// 2. Generate Social Content + Caption + Voiceover Script
app.post('/api/ai/generate-content', async (req: Request, res: Response) => {
  try {
    const topic = safeStr(req.body?.topic, 600);
    const channel = safeStr(req.body?.channel, 40) || 'instagram';
    const format = safeStr(req.body?.format, 40) || 'graphic';
    const aspectRatio = safeStr(req.body?.aspectRatio, 10) || '4:5';
    const styleGuide = safeStr(req.body?.styleGuide, 2000);
    const reportContext = safeStr(req.body?.reportContext, 1500);
    const language = safeStr(req.body?.language, 60) || 'en-US';
    const languageLabel = safeStr(req.body?.languageLabel, 80) || language;

    if (!topic) {
      return res.status(400).json({ error: 'Please enter a topic or brief.' });
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        `You are a creative director and social media copywriter. Write sharp, non-generic, human-sounding social content that strictly follows any provided brand style guide and strategy insights. Write title, headline, subheadline, ctaText, caption, and voiceoverScript naturally in ${languageLabel} (${language}). Keep visualPrompt in English for best image/video rendering accuracy.`,
      input: [
        `Topic: ${topic}`,
        `Target language: ${languageLabel} (${language})`,
        `Target channel: ${channel}`,
        `Content format: ${format} (${aspectRatio})`,
        styleGuide ? `Brand style guide:\n${styleGuide}` : '',
        reportContext ? `Survey & analytics context:\n${reportContext}` : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Short campaign title under 90 chars' },
            headline: { type: 'string', description: 'Crisp on-canvas headline (3-8 words)' },
            subheadline: { type: 'string', description: 'Supporting line for graphic/motion template (8-16 words)' },
            ctaText: { type: 'string', description: '2-4 word call to action' },
            caption: { type: 'string', description: 'Complete ready-to-publish caption with spacing and 3-5 relevant hashtags' },
            voiceoverScript: { type: 'string', description: 'Natural 15-30 second voice-over narration script' },
            visualPrompt: { type: 'string', description: 'Detailed studio photography or graphic prompt for generating the visual' },
          },
          required: ['title', 'headline', 'subheadline', 'ctaText', 'caption', 'voiceoverScript', 'visualPrompt'],
        },
      },
      store: false,
    });

    const parsed = safeJsonParse<Record<string, unknown>>(interaction.output_text, {});
    if (!parsed.caption) {
      return res.status(502).json({ error: 'Content generation returned empty output. Please retry.' });
    }
    res.json({ content: parsed });
  } catch (err) {
    const info = getErrorInfo(err);
    res.status(info.status).json({ error: info.message, needsPaidKey: info.needsPaidKey });
  }
});

// 3. Analytics + Survey Synthesis Report
app.post('/api/ai/strategy-report', async (req: Request, res: Response) => {
  try {
    const timeframe = safeStr(req.body?.timeframe, 40) || '30d';
    const analyticsSummary = safeStr(req.body?.analyticsSummary, 4000);
    const surveysSummary = safeStr(req.body?.surveysSummary, 4000);
    const styleName = safeStr(req.body?.styleName, 120);

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a growth analyst specializing in social media performance ratios and audience survey research. Synthesize concrete, quantitative recommendations and ready-to-build content ideas based strictly on the provided workspace data.',
      input: [
        `Timeframe: ${timeframe}`,
        styleName ? `Active style profile: ${styleName}` : '',
        `Analytics metrics:\n${analyticsSummary || 'No channel data provided.'}`,
        `Survey engagement results:\n${surveysSummary || 'No surveys provided.'}`,
      ]
        .filter(Boolean)
        .join('\n\n'),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            executiveSummary: { type: 'string' },
            topRatioInsight: { type: 'string' },
            recommendations: {
              type: 'array',
              items: { type: 'string' },
            },
            contentIdeas: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  channel: { type: 'string' },
                  format: { type: 'string' },
                  rationale: { type: 'string' },
                },
                required: ['title', 'channel', 'format', 'rationale'],
              },
            },
          },
          required: ['title', 'executiveSummary', 'topRatioInsight', 'recommendations', 'contentIdeas'],
        },
      },
      store: false,
    });

    const parsed = safeJsonParse<Record<string, unknown>>(interaction.output_text, {});
    if (!parsed.executiveSummary) {
      return res.status(502).json({ error: 'Strategy report returned empty output.' });
    }
    res.json({ report: parsed });
  } catch (err) {
    const info = getErrorInfo(err);
    res.status(info.status).json({ error: info.message, needsPaidKey: info.needsPaidKey });
  }
});

// 4. Smart Reply Draft matching Style + Required Pattern
app.post('/api/ai/draft-reply', async (req: Request, res: Response) => {
  try {
    const message = safeStr(req.body?.message, 1500);
    const channel = safeStr(req.body?.channel, 40) || 'instagram';
    const type = safeStr(req.body?.type, 20) || 'comment';
    const author = safeStr(req.body?.author, 100) || 'there';
    const patternStructure = safeStr(req.body?.patternStructure, 600);
    const patternTone = safeStr(req.body?.patternTone, 120);
    const signature = safeStr(req.body?.signature, 120);
    const maxChars = Math.min(Math.max(Number(req.body?.maxChars) || 320, 60), 1200);
    const styleGuide = safeStr(req.body?.styleGuide, 1500);

    if (!message) {
      return res.status(400).json({ error: 'Incoming message text is required.' });
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        `Write one authentic, ready-to-send ${type} reply for ${channel}. Follow the required reply pattern and brand style exactly. Keep the response under ${maxChars} characters. Output ONLY the reply text with no quotes or preamble.`,
      input: [
        `From: ${author}`,
        `Message: ${message}`,
        patternStructure ? `Required pattern: ${patternStructure}` : '',
        patternTone ? `Tone: ${patternTone}` : '',
        signature ? `Sign-off: ${signature}` : '',
        styleGuide ? `Brand voice:\n${styleGuide}` : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
      store: false,
    });

    const reply = (interaction.output_text || '').trim();
    if (!reply) {
      return res.status(502).json({ error: 'Reply generator returned empty text.' });
    }
    res.json({ reply: reply.slice(0, 1450) });
  } catch (err) {
    const info = getErrorInfo(err);
    res.status(info.status).json({ error: info.message, needsPaidKey: info.needsPaidKey });
  }
});

// 5. HD / 2K / 4K UHD Graphic Generation (gemini-nano-banana-3)
app.post('/api/ai/generate-image', async (req: Request, res: Response) => {
  try {
    const prompt = safeStr(req.body?.prompt, 1500);
    const aspectRatio = safeStr(req.body?.aspectRatio, 10) || '4:5';
    const resolution = safeStr(req.body?.resolution, 20) || '2K QHD';

    if (!prompt) {
      return res.status(400).json({ error: 'Please provide an image prompt.' });
    }

    const allowedRatios = new Set(['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9']);
    const safeRatio = allowedRatios.has(aspectRatio) ? aspectRatio : '4:5';
    const imageSize = resolution === '4K UHD' ? '4K' : resolution === '2K QHD' ? '2K' : '1K';

    const interaction = await ai.interactions.create({
      model: 'gemini-nano-banana-3',
      input: prompt,
      response_format: {
        type: 'image',
        aspect_ratio: safeRatio as '1:1' | '4:5' | '4:3' | '9:16' | '16:9',
        image_size: imageSize as '1K' | '2K' | '4K',
      },
      store: false,
    });

    const img = interaction.output_image;
    if (!img?.data) {
      return res.status(502).json({ error: 'No image data returned from the model.' });
    }
    const mimeType = img.mime_type || 'image/png';
    res.json({
      imageDataUrl: `data:${mimeType};base64,${img.data}`,
      mimeType,
      resolution: imageSize,
      aspectRatio: safeRatio,
    });
  } catch (err) {
    const info = getErrorInfo(err);
    res.status(info.status).json({ error: info.message, needsPaidKey: info.needsPaidKey });
  }
});

// 6. Motion Video Generation (gemini-omni-1.2-flash on v1beta)
app.post('/api/ai/generate-video', async (req: Request, res: Response) => {
  try {
    const prompt = safeStr(req.body?.prompt, 1200);
    const aspectRatio = req.body?.aspectRatio === '9:16' ? '9:16' : '16:9';
    const duration = safeStr(req.body?.duration, 6) || '6s';
    const resolution = req.body?.resolution === '1080p' ? '1080p' : '720p';

    if (!prompt) {
      return res.status(400).json({ error: 'Please provide a motion prompt.' });
    }

    const interaction = await mediaBetaAi.interactions.create(
      {
        model: 'gemini-omni-1.2-flash',
        input: prompt,
        background: false,
        store: false,
        stream: false,
        response_format: {
          type: 'video',
          aspect_ratio: aspectRatio,
          duration: ['5s', '6s', '8s', '10s'].includes(duration) ? duration : '6s',
          resolution,
        },
      },
      { timeout: 300_000 }
    );

    const videoPart = interaction.output_video;
    let videoBuffer: Buffer;
    if (videoPart?.data) {
      videoBuffer = Buffer.from(videoPart.data, 'base64');
    } else if (videoPart?.uri) {
      const parsedUri = new URL(videoPart.uri);
      if (
        parsedUri.protocol !== 'https:' ||
        parsedUri.hostname !== 'generativelanguage.googleapis.com'
      ) {
        return res.status(502).json({ error: `Unexpected video host: ${parsedUri.origin}` });
      }
      const upstream = await fetch(parsedUri, {
        headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY ?? '' },
      });
      if (!upstream.ok) {
        return res.status(502).json({ error: `Video download failed: HTTP ${upstream.status}` });
      }
      videoBuffer = Buffer.from(await upstream.arrayBuffer());
    } else {
      return res.status(502).json({ error: 'No video output returned from model.' });
    }

    res.setHeader('Content-Type', videoPart?.mime_type || 'video/mp4');
    res.send(videoBuffer);
  } catch (err) {
    const info = getErrorInfo(err);
    res.status(info.status).json({ error: info.message, needsPaidKey: info.needsPaidKey });
  }
});

// 7. Studio Voice-Over Synthesis (gemini-3.8-flash-lite-tts / gemini-3.8-flash-tts on v1beta)
app.post('/api/ai/voiceover', async (req: Request, res: Response) => {
  try {
    const script = safeStr(req.body?.script, 2500);
    const voice = safeStr(req.body?.voice, 24) || 'Kore';
    const style = safeStr(req.body?.style, 160) || 'Warm, clear studio narrator';
    const language = safeStr(req.body?.language, 16) || 'en-US';
    const mode = req.body?.mode === 'dialogue' ? 'dialogue' : 'single';

    if (!script) {
      return res.status(400).json({ error: 'Please enter a voice-over script.' });
    }

    const allowedVoices = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
    const safeVoice = allowedVoices.has(voice) ? voice : 'Kore';

    if (mode === 'dialogue') {
      const lines = script
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, 8);
      const inputBlocks = lines.map((line, idx) => {
        const speaker = idx % 2 === 0 ? 'Host' : 'CoHost';
        return {
          type: 'text' as const,
          text: `${speaker}: ${line.replace(/^(Host|CoHost|Alex|Sam|Speaker \d):\s*/i, '')}`,
          annotations: [
            {
              type: 'speech_metadata' as const,
              speaker,
              style: idx % 2 === 0 ? style : 'Articulate, curious co-host',
            },
          ],
        };
      });
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-tts',
        input: inputBlocks,
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: {
            speakers: [
              { speaker: 'Host', voice: safeVoice },
              { speaker: 'CoHost', voice: safeVoice === 'Kore' ? 'Puck' : 'Kore' },
            ],
          },
        },
        store: false,
      });
      const audio = interaction.output_audio;
      if (!audio?.data) {
        return res.status(502).json({ error: 'No audio returned from voice-over model.' });
      }
      return res.json({ audioBase64: audio.data, mimeType: 'audio/wav' });
    }

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: script,
          annotations: [
            {
              type: 'speech_metadata',
              style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language,
            voice: safeVoice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      return res.status(502).json({ error: 'No audio returned from voice-over model.' });
    }
    res.json({ audioBase64: audio.data, mimeType: 'audio/wav' });
  } catch (err) {
    const info = getErrorInfo(err);
    res.status(info.status).json({ error: info.message, needsPaidKey: info.needsPaidKey });
  }
});

// 8. Outbound Webhook Dispatch Test (SSRF protected)
app.post('/api/connectors/test-webhook', async (req: Request, res: Response) => {
  const urlCheck = validateExternalUrl(req.body?.url);
  if (!urlCheck.ok) {
    return res.status(400).json({ error: urlCheck.error });
  }
  const eventName = safeStr(req.body?.event, 80) || 'cadence.ping';
  const payload = JSON.stringify({
    event: eventName,
    source: 'cadence-studio',
    timestamp: new Date().toISOString(),
    data: req.body?.payload && typeof req.body.payload === 'object' ? req.body.payload : { ping: true },
  });
  const signature = crypto
    .createHmac('sha256', WEBHOOK_SIGNING_SECRET)
    .update(payload)
    .digest('hex');

  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const upstream = await fetch(urlCheck.url.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Cadence-Event': eventName,
        'X-Cadence-Signature': `sha256=${signature}`,
      },
      body: payload,
      signal: controller.signal,
    });
    res.json({
      ok: upstream.ok,
      statusCode: upstream.status,
      statusText: upstream.statusText,
      latencyMs: Date.now() - start,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Connection failed';
    res.json({
      ok: false,
      statusCode: 0,
      statusText: message.slice(0, 120),
      latencyMs: Date.now() - start,
    });
  } finally {
    clearTimeout(timer);
  }
});

// 9. MCP Server Reachability Check (SSRF protected)
app.post('/api/connectors/test-mcp', async (req: Request, res: Response) => {
  const urlCheck = validateExternalUrl(req.body?.endpoint);
  if (!urlCheck.ok) {
    return res.status(400).json({ error: urlCheck.error });
  }
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const upstream = await fetch(urlCheck.url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json, text/event-stream' },
      signal: controller.signal,
    });
    res.json({
      ok: upstream.status < 500,
      statusCode: upstream.status,
      latencyMs: Date.now() - start,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unreachable';
    res.json({
      ok: false,
      statusCode: 0,
      statusText: message.slice(0, 120),
      latencyMs: Date.now() - start,
    });
  } finally {
    clearTimeout(timer);
  }
});

// 10. Generate Cryptographic Inbound API Key (returns plain key once, hash for DB)
app.post('/api/connectors/generate-inbound-key', (_req: Request, res: Response) => {
  const random = crypto.randomBytes(24).toString('hex');
  const plainKeyOnce = `cad_live_${random}`;
  const prefix = `${plainKeyOnce.slice(0, 14)}••••${plainKeyOnce.slice(-4)}`;
  const keyHash = crypto.createHash('sha256').update(plainKeyOnce).digest('hex');
  res.json({ plainKeyOnce, prefix, keyHash });
});

// 11. Inbound Webhook Receiver
app.post('/api/webhooks/inbound/:channelId', (req: Request, res: Response) => {
  const channelId = safeStr(req.params.channelId, 80).replace(/[^a-zA-Z0-9_-]/g, '');
  if (!channelId) {
    return res.status(400).json({ error: 'Invalid channel ID.' });
  }
  const event = safeStr(req.body?.event, 80) || 'incoming.event';
  const summary = safeStr(
    typeof req.body?.message === 'string'
      ? req.body.message
      : JSON.stringify(req.body || {}),
    160
  );
  const record: InboundEventRecord = {
    id: crypto.randomUUID(),
    channelId,
    event,
    summary,
    receivedAt: new Date().toISOString(),
  };
  recentInboundEvents.unshift(record);
  if (recentInboundEvents.length > 30) recentInboundEvents.pop();
  res.json({ received: true, eventId: record.id });
});

app.get('/api/webhooks/recent', (_req: Request, res: Response) => {
  res.json({ events: recentInboundEvents });
});

async function startServer() {
  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cadence server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
