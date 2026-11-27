import 'dotenv/config';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import type { ChatHistoryEntry, WeatherPayload } from './src/types.ts';
import { getWeatherForQuery, locateByIp } from './src/weather.ts';
import { streamWeatherChat } from './src/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));
app.use('/static', express.static(path.join(__dirname, 'static')));

// Serve @googlemaps/js-api-loader as a clean browser ES module without requiring a frontend bundler
let cachedMapsLoaderJs: string | null = null;
app.get('/vendor/googlemaps-loader.js', (_req: Request, res: Response) => {
  try {
    if (!cachedMapsLoaderJs) {
      const loaderPath = path.join(
        __dirname,
        'node_modules',
        '@googlemaps',
        'js-api-loader',
        'dist',
        'index.js'
      );
      cachedMapsLoaderJs = readFileSync(loaderPath, 'utf8').replaceAll(
        'process.env.NODE_ENV',
        '"production"'
      );
    }
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(cachedMapsLoaderJs);
  } catch {
    res.status(500).send('// Failed to load @googlemaps/js-api-loader');
  }
});

// ── Pages ────────────────────────────────────────────────────────────────────

app.get('/', (_req: Request, res: Response) => {
  res.sendFile(path.join(__dirname, 'templates', 'dashboard.html'));
});

app.get('/weatherwise', (_req: Request, res: Response) => {
  res.sendFile(path.join(__dirname, 'templates', 'weatherwise.html'));
});

// ── Google Maps client config ────────────────────────────────────────────────

app.get('/api/config/maps', (_req: Request, res: Response) => {
  const apiKey = (
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_PLATFORM_API_KEY ||
    ''
  ).trim();

  res.json({
    configured: Boolean(apiKey),
    apiKey,
  });
});

// ── Live weather radar metadata (RainViewer, 5-minute cache) ─────────────────

interface RadarCache {
  expiresAt: number;
  payload: {
    host: string;
    frames: Array<{ time: number; path: string }>;
  };
}

let radarCache: RadarCache | null = null;

app.get('/api/radar', async (_req: Request, res: Response) => {
  const now = Date.now();
  if (radarCache && radarCache.expiresAt > now) {
    res.json(radarCache.payload);
    return;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch('https://api.rainviewer.com/public/weather-maps.json', {
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!resp.ok) {
      res.status(502).json({ error: 'Radar feed unavailable' });
      return;
    }

    const data = (await resp.json()) as {
      host?: string;
      radar?: { past?: Array<{ time: number; path: string }> };
    };

    const host = data.host || 'https://tilecache.rainviewer.com';
    const frames = (data.radar?.past || []).slice(-12);

    const payload = { host, frames };
    radarCache = { expiresAt: now + 5 * 60 * 1000, payload };
    res.json(payload);
  } catch {
    res.status(502).json({ error: 'Radar feed unavailable' });
  }
});

// ── Weather API ──────────────────────────────────────────────────────────────

app.get('/api/weather', async (req: Request, res: Response) => {
  const query = (typeof req.query.q === 'string' ? req.query.q : 'Dhaka, Bangladesh').trim();

  if (!query) {
    res.status(400).json({ error: { message: 'Query is required' } });
    return;
  }

  try {
    const result = await getWeatherForQuery(query);
    res.status(result.status).json(result.body);
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      res.status(504).json({ error: { message: 'Request timed out' } });
      return;
    }
    const message = err instanceof Error ? err.message : 'Failed to fetch weather data';
    res.status(500).json({ error: { message } });
  }
});

// ── IP location fallback API ─────────────────────────────────────────────────

app.get('/api/locate', async (req: Request, res: Response) => {
  const forwarded = req.headers['x-forwarded-for'];
  const firstIp =
    typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : Array.isArray(forwarded)
        ? forwarded[0]?.split(',')[0].trim()
        : req.socket.remoteAddress || '';

  const location = await locateByIp(firstIp);
  if (!location) {
    res.status(404).json({ error: 'Unable to determine location' });
    return;
  }

  res.json(location);
});

// ── WeatherWise AI streaming chat (SSE) ──────────────────────────────────────

app.post('/api/chat', async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as {
    message?: string;
    history?: ChatHistoryEntry[];
    weather?: WeatherPayload | null;
  };

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const history = Array.isArray(body.history) ? body.history : [];
  const weather = body.weather ?? null;

  if (!message) {
    res.status(400).json({ error: 'Message is required' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('X-Accel-Buffering', 'no');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const sendEvent = (payload: Record<string, unknown>) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    for await (const chunk of streamWeatherChat({ message, history, weather })) {
      sendEvent({ content: chunk });
    }
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'Failed to generate AI response';
    sendEvent({ error: errorMessage });
  } finally {
    sendEvent({ done: true });
    res.end();
  }
});

// ── Start server ─────────────────────────────────────────────────────────────

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Weather.AI running at http://localhost:${PORT}`);
});
