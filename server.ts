import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import type { ChatHistoryEntry, WeatherPayload } from './src/types.ts';
import { getWeatherForQuery, locateByIp } from './src/weather.ts';
import { analyzeWeather } from './src/recommendation_engine.ts';
import {
  ChatServiceError,
  MAX_MESSAGE_LENGTH,
  streamWeatherChat,
} from './src/groq.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));
app.use('/static', express.static(path.join(__dirname, 'static')));
app.use(
  '/vendor/leaflet',
  express.static(path.join(__dirname, 'node_modules', 'leaflet', 'dist'), {
    maxAge: '1d',
  })
);

// ── Pages ────────────────────────────────────────────────────────────────────

app.get('/', (_req: Request, res: Response) => {
  res.sendFile(path.join(__dirname, 'templates', 'dashboard.html'));
});

app.get('/weatherwise', (_req: Request, res: Response) => {
  res.sendFile(path.join(__dirname, 'templates', 'weatherwise.html'));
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
    message?: unknown;
    history?: unknown;
    weather?: WeatherPayload | null;
  };

  if (typeof body.message !== 'string') {
    res.status(400).json({ error: 'Message is required' });
    return;
  }

  const message = body.message.trim();
  if (!message) {
    res.status(400).json({ error: 'Message is required' });
    return;
  }

  if (message.length > MAX_MESSAGE_LENGTH) {
    res.status(400).json({
      error: `Message is too long. Please keep questions under ${MAX_MESSAGE_LENGTH} characters.`,
    });
    return;
  }

  const history = Array.isArray(body.history) ? (body.history as ChatHistoryEntry[]) : [];
  let weather = body.weather && typeof body.weather === 'object' ? body.weather : null;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('X-Accel-Buffering', 'no');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const abortController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  const sendEvent = (payload: Record<string, unknown>) => {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  try {
    // Ensure live weather data (including yesterday comparison and cloud cover) is always available
    if (!weather?.current || !weather?.location || !weather.yesterday) {
      const locationQuery =
        typeof weather?.location?.lat === 'number' && typeof weather?.location?.lon === 'number'
          ? `${weather.location.lat},${weather.location.lon}`
          : weather?.location?.name
            ? [weather.location.name, weather.location.country].filter(Boolean).join(', ')
            : 'Dhaka, Bangladesh';

      const fresh = await getWeatherForQuery(locationQuery).catch(() => null);
      if (fresh && fresh.status === 200 && fresh.body && typeof fresh.body === 'object') {
        weather = fresh.body as WeatherPayload;
      }
    }

    if (!weather?.current || !weather?.location) {
      throw new ChatServiceError(
        'Live weather data could not be retrieved right now. Please try again in a moment.'
      );
    }

    // Analyze live weather into structured recommendations before calling Groq
    const analysis = analyzeWeather(weather);

    for await (const chunk of streamWeatherChat({
      message,
      history,
      weather,
      analysis,
      signal: abortController.signal,
    })) {
      sendEvent({ content: chunk });
    }
  } catch (err: unknown) {
    const safeMessage =
      err instanceof ChatServiceError
        ? err.message
        : 'Unable to generate a response right now. Please try again.';
    sendEvent({ error: safeMessage });
  } finally {
    sendEvent({ done: true });
    if (!res.writableEnded) {
      res.end();
    }
  }
});

// ── Start server ─────────────────────────────────────────────────────────────

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Weather.AI running at http://localhost:${PORT}`);
});
