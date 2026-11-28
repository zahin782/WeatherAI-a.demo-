import type {
  WeatherCondition,
  WeatherForecastDay,
  WeatherHour,
  WeatherPayload,
  WeatherYesterdaySummary,
} from './types.ts';

export interface WeatherResult {
  status: number;
  body: unknown;
}

const COMPASS_DIRECTIONS = [
  'N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
  'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW',
] as const;

/**
 * Fetches live weather for a city name or "lat,lon" coordinates.
 * Uses WeatherAPI when WEATHERAPI_KEY is configured, otherwise falls back
 * to free live Open-Meteo weather + air-quality APIs (no API key needed).
 */
export async function getWeatherForQuery(query: string): Promise<WeatherResult> {
  const weatherApiKey = process.env.WEATHERAPI_KEY?.trim();

  if (weatherApiKey) {
    return fetchFromWeatherApi(query, weatherApiKey);
  }

  return fetchFromOpenMeteo(query);
}

/**
 * Resolves an approximate city/coordinate pair from a client IP address.
 * Used only as a fallback when browser GPS geolocation is denied or unavailable.
 */
export async function locateByIp(clientIp?: string): Promise<{
  query: string;
  city: string;
  country: string;
} | null> {
  const cleanIp = (clientIp || '').trim();
  const isPrivate =
    !cleanIp ||
    cleanIp === '::1' ||
    cleanIp.startsWith('127.') ||
    cleanIp.startsWith('10.') ||
    cleanIp.startsWith('192.168.') ||
    cleanIp.startsWith('::ffff:127.');

  const endpoint = isPrivate
    ? 'https://ipwho.is/'
    : `https://ipwho.is/${encodeURIComponent(cleanIp)}`;

  try {
    const resp = await fetchWithTimeout(endpoint, 5000, {
      'User-Agent': 'WeatherAI-Dashboard/1.0',
    });
    if (!resp.ok) return null;

    const data = (await resp.json()) as {
      success?: boolean;
      city?: string;
      country?: string;
      latitude?: number;
      longitude?: number;
    };

    if (data.success === false) return null;

    if (typeof data.latitude === 'number' && typeof data.longitude === 'number') {
      return {
        query: `${data.latitude},${data.longitude}`,
        city: data.city || '',
        country: data.country || '',
      };
    }

    if (data.city) {
      return {
        query: data.city,
        city: data.city,
        country: data.country || '',
      };
    }

    return null;
  } catch {
    return null;
  }
}

// ── WeatherAPI.com provider ──────────────────────────────────────────────────

async function fetchFromWeatherApi(query: string, apiKey: string): Promise<WeatherResult> {
  const url = new URL('https://api.weatherapi.com/v1/forecast.json');
  url.searchParams.set('key', apiKey);
  url.searchParams.set('q', query);
  url.searchParams.set('days', '3');
  url.searchParams.set('aqi', 'yes');
  url.searchParams.set('alerts', 'no');

  const response = await fetchWithTimeout(url.toString(), 10000);

  if (response.status === 400 || response.status === 404) {
    const errorBody = await response.json().catch(() => ({ error: { message: 'City not found' } }));
    return { status: response.status, body: errorBody };
  }

  if (!response.ok) {
    throw new Error(`WeatherAPI returned HTTP ${response.status}`);
  }

  return { status: 200, body: await response.json() };
}

// ── Open-Meteo free fallback provider ────────────────────────────────────────

async function fetchFromOpenMeteo(query: string): Promise<WeatherResult> {
  const location = await resolveLocation(query);
  if (!location) {
    return {
      status: 400,
      body: { error: { code: 1006, message: 'No matching location found.' } },
    };
  }

  const forecastUrl = buildOpenMeteoForecastUrl(location.lat, location.lon);
  const airQualityUrl = buildOpenMeteoAqiUrl(location.lat, location.lon);

  const [forecastResp, aqiResp] = await Promise.all([
    fetchWithTimeout(forecastUrl, 10000),
    fetchWithTimeout(airQualityUrl, 6000).catch(() => null),
  ]);

  if (!forecastResp.ok) {
    return { status: 502, body: { error: { message: 'Failed to fetch forecast data' } } };
  }

  const forecastData = (await forecastResp.json()) as OpenMeteoForecastResponse;
  const pm25 = await extractPm25(aqiResp);

  const cityName =
    location.city ||
    forecastData.timezone?.split('/').pop()?.replace(/_/g, ' ') ||
    'Local Area';
  const countryName = location.country || forecastData.timezone?.split('/')[0] || 'Earth';

  const payload = mapOpenMeteoToPayload(
    forecastData,
    cityName,
    countryName,
    location.lat,
    location.lon,
    pm25
  );
  return { status: 200, body: payload };
}

async function resolveLocation(
  query: string
): Promise<{ lat: number; lon: number; city: string; country: string } | null> {
  const coords = query.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);

  if (coords) {
    const lat = Number(coords[1]);
    const lon = Number(coords[2]);
    const place = await reverseGeocode(lat, lon);
    return { lat, lon, city: place.city, country: place.country };
  }

  const geoUrl =
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}` +
    '&count=1&language=en&format=json';

  const geoResp = await fetchWithTimeout(geoUrl, 10000);
  if (!geoResp.ok) {
    throw new Error('Failed to look up city');
  }

  const geoData = (await geoResp.json()) as {
    results?: Array<{ name: string; country?: string; latitude: number; longitude: number }>;
  };

  const match = geoData.results?.[0];
  if (!match) return null;

  return {
    lat: match.latitude,
    lon: match.longitude,
    city: match.name,
    country: match.country || '',
  };
}

async function reverseGeocode(lat: number, lon: number): Promise<{ city: string; country: string }> {
  try {
    const url =
      `https://nominatim.openstreetmap.org/reverse?format=json&accept-language=en` +
      `&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&zoom=10`;

    const resp = await fetchWithTimeout(url, 4000, {
      'User-Agent': 'WeatherAI-Dashboard/1.0',
      'Accept-Language': 'en',
    });
    if (!resp.ok) return { city: '', country: '' };

    const data = (await resp.json()) as {
      address?: {
        city?: string;
        town?: string;
        village?: string;
        state?: string;
        country?: string;
      };
    };

    const addr = data.address;
    return {
      city: addr?.city || addr?.town || addr?.village || addr?.state || '',
      country: addr?.country || '',
    };
  } catch {
    return { city: '', country: '' };
  }
}

function buildOpenMeteoForecastUrl(lat: number, lon: number): string {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', String(lat));
  url.searchParams.set('longitude', String(lon));
  url.searchParams.set(
    'current',
    'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure,cloud_cover'
  );
  url.searchParams.set(
    'hourly',
    'temperature_2m,weather_code,is_day,visibility,uv_index,precipitation_probability,cloud_cover,wind_speed_10m'
  );
  url.searchParams.set(
    'daily',
    'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max,precipitation_sum'
  );
  url.searchParams.set('timezone', 'auto');
  url.searchParams.set('past_days', '1');
  url.searchParams.set('forecast_days', '3');
  return url.toString();
}

function buildOpenMeteoAqiUrl(lat: number, lon: number): string {
  const url = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
  url.searchParams.set('latitude', String(lat));
  url.searchParams.set('longitude', String(lon));
  url.searchParams.set('current', 'pm2_5,us_aqi');
  return url.toString();
}

async function extractPm25(aqiResp: globalThis.Response | null): Promise<number> {
  if (!aqiResp || !aqiResp.ok) return 8;
  const data = (await aqiResp.json()) as { current?: { pm2_5?: number } };
  return typeof data.current?.pm2_5 === 'number' ? data.current.pm2_5 : 8;
}

function mapOpenMeteoToPayload(
  data: OpenMeteoForecastResponse,
  city: string,
  country: string,
  lat: number,
  lon: number,
  pm25: number
): WeatherPayload {
  const cur = data.current;
  const todayDate = cur.time.slice(0, 10);
  const currentHourPrefix = cur.time.slice(0, 13);
  const currentHourIndex = Math.max(
    0,
    data.hourly.time.findIndex((time) => time.slice(0, 13) >= currentHourPrefix)
  );

  const todayDailyIndex = Math.max(
    0,
    data.daily.time.findIndex((d) => d === todayDate)
  );

  let yesterday: WeatherYesterdaySummary | undefined;
  if (todayDailyIndex > 0) {
    const yIdx = todayDailyIndex - 1;
    yesterday = {
      date: data.daily.time[yIdx],
      maxtemp_c: data.daily.temperature_2m_max[yIdx],
      mintemp_c: data.daily.temperature_2m_min[yIdx],
      daily_chance_of_rain: data.daily.precipitation_probability_max[yIdx] ?? 0,
      precip_mm: data.daily.precipitation_sum?.[yIdx] ?? 0,
      condition: wmoToCondition(data.daily.weather_code[yIdx], true),
    };
  }

  const visibilityMeters = data.hourly.visibility?.[currentHourIndex] ?? 10000;
  const currentUv =
    data.hourly.uv_index?.[currentHourIndex] ?? data.daily.uv_index_max?.[todayDailyIndex] ?? 0;

  const forecastday: WeatherForecastDay[] = data.daily.time
    .slice(todayDailyIndex, todayDailyIndex + 3)
    .map((dateStr, offset) => {
      const dayIndex = todayDailyIndex + offset;
      const hours: WeatherHour[] = [];

      for (let i = 0; i < data.hourly.time.length; i++) {
        const hourTime = data.hourly.time[i];
        if (!hourTime.startsWith(dateStr)) continue;

        const isDayHour = data.hourly.is_day[i] === 1;
        hours.push({
          time: hourTime.replace('T', ' '),
          temp_c: data.hourly.temperature_2m[i],
          is_day: isDayHour ? 1 : 0,
          chance_of_rain: data.hourly.precipitation_probability?.[i] ?? 0,
          cloud: data.hourly.cloud_cover?.[i],
          wind_kph: data.hourly.wind_speed_10m?.[i],
          uv: data.hourly.uv_index?.[i],
          condition: wmoToCondition(data.hourly.weather_code[i], isDayHour),
        });
      }

      return {
        date: dateStr,
        day: {
          maxtemp_c: data.daily.temperature_2m_max[dayIndex],
          mintemp_c: data.daily.temperature_2m_min[dayIndex],
          daily_chance_of_rain: data.daily.precipitation_probability_max[dayIndex] ?? 0,
          precip_mm: data.daily.precipitation_sum?.[dayIndex] ?? 0,
          uv_max: data.daily.uv_index_max?.[dayIndex] ?? 0,
          condition: wmoToCondition(data.daily.weather_code[dayIndex], true),
        },
        astro: {
          sunrise: formatIsoClock(data.daily.sunrise[dayIndex]),
          sunset: formatIsoClock(data.daily.sunset[dayIndex]),
        },
        hour: hours,
      };
    });

  return {
    location: {
      name: city,
      country,
      localtime: cur.time.replace('T', ' '),
      lat,
      lon,
    },
    current: {
      temp_c: cur.temperature_2m,
      feelslike_c: cur.apparent_temperature,
      is_day: cur.is_day,
      condition: wmoToCondition(cur.weather_code, cur.is_day === 1),
      humidity: cur.relative_humidity_2m,
      wind_kph: cur.wind_speed_10m,
      wind_dir: degreesToCompass(cur.wind_direction_10m),
      pressure_mb: Math.round(cur.surface_pressure),
      vis_km: Math.max(1, Math.round(visibilityMeters / 1000)),
      uv: currentUv,
      cloud: typeof cur.cloud_cover === 'number' ? Math.round(cur.cloud_cover) : undefined,
      air_quality: {
        'us-epa-index': pm25ToEpaIndex(pm25),
        pm2_5: pm25,
      },
    },
    yesterday,
    forecast: { forecastday },
  };
}

// ── Small formatting & unit conversion helpers ───────────────────────────────

function wmoToCondition(wmo: number, isDay: boolean): WeatherCondition {
  switch (wmo) {
    case 0:
      return { code: 1000, text: isDay ? 'Sunny' : 'Clear' };
    case 1:
      return { code: 1000, text: isDay ? 'Mostly sunny' : 'Mostly clear' };
    case 2:
      return { code: 1003, text: 'Partly cloudy' };
    case 3:
      return { code: 1009, text: 'Overcast' };
    case 45:
    case 48:
      return { code: 1135, text: 'Fog' };
    case 51:
    case 53:
    case 55:
      return { code: 1153, text: 'Light drizzle' };
    case 56:
    case 57:
      return { code: 1168, text: 'Freezing drizzle' };
    case 61:
      return { code: 1183, text: 'Light rain' };
    case 63:
      return { code: 1189, text: 'Moderate rain' };
    case 65:
      return { code: 1195, text: 'Heavy rain' };
    case 66:
    case 67:
      return { code: 1198, text: 'Freezing rain' };
    case 71:
      return { code: 1213, text: 'Light snow' };
    case 73:
      return { code: 1219, text: 'Moderate snow' };
    case 75:
      return { code: 1225, text: 'Heavy snow' };
    case 77:
      return { code: 1213, text: 'Snow grains' };
    case 80:
    case 81:
    case 82:
      return { code: 1240, text: 'Rain showers' };
    case 85:
    case 86:
      return { code: 1255, text: 'Snow showers' };
    case 95:
      return { code: 1087, text: 'Thunderstorm' };
    case 96:
    case 99:
      return { code: 1276, text: 'Thunderstorm with hail' };
    default:
      return { code: 1003, text: 'Partly cloudy' };
  }
}

function degreesToCompass(degrees: number): string {
  const index = Math.round((((degrees % 360) + 360) % 360) / 22.5) % 16;
  return COMPASS_DIRECTIONS[index];
}

function pm25ToEpaIndex(pm25: number): number {
  if (pm25 <= 12) return 1;
  if (pm25 <= 35.4) return 2;
  if (pm25 <= 55.4) return 3;
  if (pm25 <= 150.4) return 4;
  if (pm25 <= 250.4) return 5;
  return 6;
}

function formatIsoClock(iso?: string): string {
  if (!iso || !iso.includes('T')) return '--:--';
  const [hourStr, minuteStr] = (iso.split('T')[1] ?? '').split(':');
  const hour = Number(hourStr);
  const minute = Number(minuteStr);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return '--:--';

  const period = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 || 12;
  return `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${period}`;
}

async function fetchWithTimeout(
  url: string,
  timeoutMs = 10000,
  headers?: Record<string, string>
): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal, headers });
  } finally {
    clearTimeout(timer);
  }
}

interface OpenMeteoForecastResponse {
  timezone?: string;
  current: {
    time: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    is_day: number;
    weather_code: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
    surface_pressure: number;
    cloud_cover?: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    weather_code: number[];
    is_day: number[];
    visibility: number[];
    uv_index: number[];
    precipitation_probability?: number[];
    cloud_cover?: number[];
    wind_speed_10m?: number[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    sunrise: string[];
    sunset: string[];
    precipitation_probability_max: number[];
    uv_index_max: number[];
    precipitation_sum?: number[];
  };
}
