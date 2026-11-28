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

const APP_USER_AGENT = 'WeatherAI-Dashboard/1.0 (https://github.com/zahin782/WeatherAI-a.demo-)';
const WEATHER_CACHE_TTL_MS = 5 * 60 * 1000;
const WEATHER_CACHE_MAX_ENTRIES = 100;

interface CachedWeatherEntry {
  expiresAt: number;
  result: WeatherResult;
}

const weatherCache = new Map<string, CachedWeatherEntry>();

/**
 * Fetches live weather for a city name or "lat,lon" coordinates.
 * Uses WeatherAPI when WEATHERAPI_KEY is configured, otherwise uses free live
 * Open-Meteo with automatic fallback to MET Norway + Nominatim when Open-Meteo
 * is rate-limited or unreachable (such as on shared cloud egress IPs).
 */
export async function getWeatherForQuery(query: string): Promise<WeatherResult> {
  const cacheKey = query.trim().toLowerCase();
  const now = Date.now();
  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.result;
  }

  const weatherApiKey = process.env.WEATHERAPI_KEY?.trim();
  let result: WeatherResult;

  if (weatherApiKey) {
    try {
      result = await fetchFromWeatherApi(query, weatherApiKey);
    } catch {
      result = await fetchFromFreeProviders(query);
    }
  } else {
    result = await fetchFromFreeProviders(query);
  }

  if (result.status === 200) {
    if (weatherCache.size >= WEATHER_CACHE_MAX_ENTRIES) {
      const oldestKey = weatherCache.keys().next().value;
      if (oldestKey) weatherCache.delete(oldestKey);
    }
    weatherCache.set(cacheKey, {
      expiresAt: now + WEATHER_CACHE_TTL_MS,
      result,
    });
  }

  return result;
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
      'User-Agent': APP_USER_AGENT,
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

// ── Free live weather providers (Open-Meteo primary + MET Norway fallback) ───

interface ResolvedLocation {
  lat: number;
  lon: number;
  city: string;
  country: string;
}

async function fetchFromFreeProviders(query: string): Promise<WeatherResult> {
  const location = await resolveLocation(query);
  if (!location) {
    return {
      status: 400,
      body: { error: { code: 1006, message: 'No matching location found.' } },
    };
  }

  // Primary: Open-Meteo (forecast + AQI)
  const openMeteoPayload = await tryFetchOpenMeteo(location);
  if (openMeteoPayload) {
    return { status: 200, body: openMeteoPayload };
  }

  // Automatic fallback: MET Norway Locationforecast 2.0 (free, global, no API key)
  const metPayload = await tryFetchMetNorway(location);
  if (metPayload) {
    return { status: 200, body: metPayload };
  }

  return {
    status: 502,
    body: {
      error: {
        message: 'Weather providers are temporarily unavailable. Please try again shortly.',
      },
    },
  };
}

async function tryFetchOpenMeteo(location: ResolvedLocation): Promise<WeatherPayload | null> {
  const forecastUrl = buildOpenMeteoForecastUrl(location.lat, location.lon);
  const airQualityUrl = buildOpenMeteoAqiUrl(location.lat, location.lon);

  try {
    const [forecastResp, aqiResp] = await Promise.all([
      fetchWithTimeout(forecastUrl, 9000, { 'User-Agent': APP_USER_AGENT }),
      fetchWithTimeout(airQualityUrl, 6000, { 'User-Agent': APP_USER_AGENT }).catch(() => null),
    ]);

    if (!forecastResp.ok) {
      return null;
    }

    const forecastData = (await forecastResp.json()) as OpenMeteoForecastResponse;
    if (!forecastData?.current || !forecastData?.hourly || !forecastData?.daily) {
      return null;
    }

    const pm25 = await extractPm25(aqiResp);

    const cityName =
      location.city ||
      forecastData.timezone?.split('/').pop()?.replace(/_/g, ' ') ||
      'Local Area';
    const countryName = location.country || forecastData.timezone?.split('/')[0] || 'Earth';

    return mapOpenMeteoToPayload(
      forecastData,
      cityName,
      countryName,
      location.lat,
      location.lon,
      pm25
    );
  } catch {
    return null;
  }
}

export async function tryFetchMetNorway(location: ResolvedLocation): Promise<WeatherPayload | null> {
  const lat = Number(location.lat.toFixed(4));
  const lon = Number(location.lon.toFixed(4));
  const url = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat}&lon=${lon}`;

  try {
    const resp = await fetchWithTimeout(url, 10000, {
      'User-Agent': APP_USER_AGENT,
      Accept: 'application/json',
    });
    if (!resp.ok) {
      return null;
    }

    const data = (await resp.json()) as MetNorwayResponse;
    const series = data?.properties?.timeseries;
    if (!Array.isArray(series) || series.length === 0) {
      return null;
    }

    return mapMetNorwayToPayload(series, location);
  } catch {
    return null;
  }
}

async function resolveLocation(query: string): Promise<ResolvedLocation | null> {
  const coords = query.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);

  if (coords) {
    const lat = Number(coords[1]);
    const lon = Number(coords[2]);
    const place = await reverseGeocode(lat, lon);
    return { lat, lon, city: place.city, country: place.country };
  }

  // Try Open-Meteo Geocoding first (fast and structured)
  const openMeteoMatch = await geocodeWithOpenMeteo(query);
  if (openMeteoMatch) return openMeteoMatch;

  // Fallback to OpenStreetMap Nominatim (handles "City, Country" and avoids Open-Meteo IP limits)
  return geocodeWithNominatim(query);
}

async function geocodeWithOpenMeteo(query: string): Promise<ResolvedLocation | null> {
  const candidates = [query.trim()];
  if (query.includes(',')) {
    const cityOnly = query.split(',')[0].trim();
    if (cityOnly && !candidates.includes(cityOnly)) {
      candidates.push(cityOnly);
    }
  }

  for (const candidate of candidates) {
    try {
      const geoUrl =
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(candidate)}` +
        '&count=1&language=en&format=json';

      const geoResp = await fetchWithTimeout(geoUrl, 7000, {
        'User-Agent': APP_USER_AGENT,
      });
      if (!geoResp.ok) return null;

      const geoData = (await geoResp.json()) as {
        results?: Array<{ name: string; country?: string; latitude: number; longitude: number }>;
      };

      const match = geoData.results?.[0];
      if (match) {
        return {
          lat: match.latitude,
          lon: match.longitude,
          city: match.name,
          country: match.country || '',
        };
      }
    } catch {
      return null;
    }
  }

  return null;
}

async function geocodeWithNominatim(query: string): Promise<ResolvedLocation | null> {
  try {
    const url =
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&addressdetails=1&accept-language=en` +
      `&q=${encodeURIComponent(query)}`;

    const resp = await fetchWithTimeout(url, 8000, {
      'User-Agent': APP_USER_AGENT,
      'Accept-Language': 'en',
    });
    if (!resp.ok) return null;

    const results = (await resp.json()) as Array<{
      lat?: string;
      lon?: string;
      name?: string;
      display_name?: string;
      address?: {
        city?: string;
        town?: string;
        village?: string;
        state?: string;
        country?: string;
      };
    }>;

    const first = results?.[0];
    if (!first?.lat || !first?.lon) return null;

    const lat = Number(first.lat);
    const lon = Number(first.lon);
    if (Number.isNaN(lat) || Number.isNaN(lon)) return null;

    const addr = first.address;
    const city =
      addr?.city ||
      addr?.town ||
      addr?.village ||
      first.name ||
      addr?.state ||
      first.display_name?.split(',')[0]?.trim() ||
      query;

    return {
      lat,
      lon,
      city,
      country: addr?.country || '',
    };
  } catch {
    return null;
  }
}

async function reverseGeocode(lat: number, lon: number): Promise<{ city: string; country: string }> {
  try {
    const url =
      `https://nominatim.openstreetmap.org/reverse?format=json&accept-language=en` +
      `&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&zoom=10`;

    const resp = await fetchWithTimeout(url, 4000, {
      'User-Agent': APP_USER_AGENT,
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

// ── MET Norway fallback mapper ───────────────────────────────────────────────

function mapMetNorwayToPayload(
  series: MetNorwayTimeseriesEntry[],
  location: ResolvedLocation
): WeatherPayload {
  const tzOffsetHours = Math.round(location.lon / 15);
  const first = series[0];
  const instant = first.data.instant.details;
  const firstSymbol =
    first.data.next_1_hours?.summary?.symbol_code ||
    first.data.next_6_hours?.summary?.symbol_code ||
    first.data.next_12_hours?.summary?.symbol_code ||
    'partlycloudy_day';

  const curLocal = formatShiftedUtc(first.time, tzOffsetHours);
  const curIsDay = inferIsDay(firstSymbol, curLocal.hour);
  const tempC = round1(instant.air_temperature ?? 20);
  const humidity = Math.round(instant.relative_humidity ?? 55);
  const windKph = round1((instant.wind_speed ?? 0) * 3.6);
  const windDir = degreesToCompass(instant.wind_from_direction ?? 0);
  const pressureMb = Math.round(instant.air_pressure_at_sea_level ?? 1013);
  const cloud = Math.round(instant.cloud_area_fraction ?? 0);
  const feelsLikeC = round1(computeApparentTemp(tempC, humidity, windKph));
  const curCond = metSymbolToCondition(firstSymbol, curIsDay);
  const curUv = estimateUv(location.lat, curLocal.hour, cloud, curIsDay);

  // Group timeseries entries by local date (first 3 days)
  const dayMap = new Map<
    string,
    {
      temps: number[];
      rainChances: number[];
      precipSum: number;
      uvMax: number;
      symbols: string[];
      hours: WeatherHour[];
    }
  >();

  for (const entry of series) {
    const local = formatShiftedUtc(entry.time, tzOffsetHours);
    if (!dayMap.has(local.date) && dayMap.size >= 3) break;

    let bucket = dayMap.get(local.date);
    if (!bucket) {
      bucket = {
        temps: [],
        rainChances: [],
        precipSum: 0,
        uvMax: 0,
        symbols: [],
        hours: [],
      };
      dayMap.set(local.date, bucket);
    }

    const d = entry.data.instant.details;
    const sym =
      entry.data.next_1_hours?.summary?.symbol_code ||
      entry.data.next_6_hours?.summary?.symbol_code ||
      entry.data.next_12_hours?.summary?.symbol_code ||
      firstSymbol;
    const precip =
      entry.data.next_1_hours?.details?.precipitation_amount ??
      entry.data.next_6_hours?.details?.precipitation_amount ??
      0;

    const hTemp = round1(d.air_temperature ?? tempC);
    const hCloud = Math.round(d.cloud_area_fraction ?? cloud);
    const hWind = round1((d.wind_speed ?? 0) * 3.6);
    const hIsDay = inferIsDay(sym, local.hour);
    const hRainChance = estimateRainChance(sym, precip);
    const hUv = estimateUv(location.lat, local.hour, hCloud, hIsDay);

    bucket.temps.push(hTemp);
    bucket.rainChances.push(hRainChance);
    bucket.precipSum += entry.data.next_1_hours?.details?.precipitation_amount ?? 0;
    bucket.uvMax = Math.max(bucket.uvMax, hUv);
    bucket.symbols.push(sym);

    bucket.hours.push({
      time: `${local.date} ${String(local.hour).padStart(2, '0')}:00`,
      temp_c: hTemp,
      is_day: hIsDay ? 1 : 0,
      chance_of_rain: hRainChance,
      cloud: hCloud,
      wind_kph: hWind,
      uv: hUv,
      condition: metSymbolToCondition(sym, hIsDay),
    });
  }

  const forecastday: WeatherForecastDay[] = Array.from(dayMap.entries()).map(([dateStr, b]) => {
    const middaySymbol = b.symbols[Math.floor(b.symbols.length / 2)] || firstSymbol;
    const { sunrise, sunset } = estimateSunTimes(location.lat, location.lon, dateStr, tzOffsetHours);
    return {
      date: dateStr,
      day: {
        maxtemp_c: Math.max(...b.temps),
        mintemp_c: Math.min(...b.temps),
        daily_chance_of_rain: Math.max(0, ...b.rainChances),
        precip_mm: round1(b.precipSum),
        uv_max: round1(b.uvMax),
        condition: metSymbolToCondition(middaySymbol, true),
      },
      astro: { sunrise, sunset },
      hour: b.hours,
    };
  });

  const visKm = curCond.code === 1135 ? 2 : curCond.code >= 1183 ? 6 : 10;

  return {
    location: {
      name: location.city || 'Local Area',
      country: location.country || '',
      localtime: `${curLocal.date} ${String(curLocal.hour).padStart(2, '0')}:${String(curLocal.minute).padStart(2, '0')}`,
      lat: location.lat,
      lon: location.lon,
    },
    current: {
      temp_c: tempC,
      feelslike_c: feelsLikeC,
      is_day: curIsDay ? 1 : 0,
      condition: curCond,
      humidity,
      wind_kph: windKph,
      wind_dir: windDir,
      pressure_mb: pressureMb,
      vis_km: visKm,
      uv: round1(curUv),
      cloud,
      air_quality: {
        'us-epa-index': 1,
        pm2_5: 8,
      },
    },
    forecast: { forecastday },
  };
}

function metSymbolToCondition(symbolCode: string, isDay: boolean): WeatherCondition {
  const base = symbolCode.replace(/_(day|night|polartwilight)$/, '');
  if (base.includes('thunder')) {
    return { code: 1087, text: 'Thunderstorm' };
  }
  if (base === 'fog') {
    return { code: 1135, text: 'Fog' };
  }
  if (base.includes('heavysnow') || base.includes('snowshowers_heavy')) {
    return { code: 1225, text: 'Heavy snow' };
  }
  if (base.includes('snow') || base.includes('sleet')) {
    return { code: 1213, text: 'Light snow' };
  }
  if (base.includes('heavyrain')) {
    return { code: 1195, text: 'Heavy rain' };
  }
  if (base.includes('rainshowers')) {
    return { code: 1240, text: 'Rain showers' };
  }
  if (base.includes('lightrain')) {
    return { code: 1183, text: 'Light rain' };
  }
  if (base.includes('rain')) {
    return { code: 1189, text: 'Moderate rain' };
  }
  if (base === 'cloudy') {
    return { code: 1009, text: 'Overcast' };
  }
  if (base === 'partlycloudy') {
    return { code: 1003, text: 'Partly cloudy' };
  }
  if (base === 'fair') {
    return { code: 1000, text: isDay ? 'Mostly sunny' : 'Mostly clear' };
  }
  return { code: 1000, text: isDay ? 'Sunny' : 'Clear' };
}

function inferIsDay(symbolCode: string, localHour: number): boolean {
  if (symbolCode.endsWith('_day')) return true;
  if (symbolCode.endsWith('_night')) return false;
  return localHour >= 6 && localHour < 18;
}

function estimateRainChance(symbolCode: string, precipMm: number): number {
  if (precipMm >= 2) return 85;
  if (precipMm >= 0.5) return 70;
  if (precipMm > 0) return 50;
  if (symbolCode.includes('thunder') || symbolCode.includes('heavyrain')) return 80;
  if (symbolCode.includes('rain') || symbolCode.includes('sleet') || symbolCode.includes('snow')) {
    return 55;
  }
  return 0;
}

function estimateUv(lat: number, localHour: number, cloudPct: number, isDay: boolean): number {
  if (!isDay || localHour < 7 || localHour > 17) return 0;
  const solarCurve = Math.sin(((localHour - 6) / 12) * Math.PI);
  const latFactor = Math.max(0.35, Math.cos((Math.abs(lat) * Math.PI) / 180));
  const cloudFactor = 1 - (cloudPct / 100) * 0.65;
  return Math.max(0, round1(10 * solarCurve * latFactor * cloudFactor));
}

function computeApparentTemp(tempC: number, humidity: number, windKph: number): number {
  if (tempC >= 27 && humidity >= 40) {
    const tF = tempC * 1.8 + 32;
    const rh = humidity;
    const hiF =
      -42.379 +
      2.04901523 * tF +
      10.14333127 * rh -
      0.22475541 * tF * rh -
      0.00683783 * tF * tF -
      0.05481717 * rh * rh +
      0.00122874 * tF * tF * rh +
      0.00085282 * tF * rh * rh -
      0.00000199 * tF * tF * rh * rh;
    return (hiF - 32) / 1.8;
  }
  if (tempC <= 10 && windKph >= 4.8) {
    const vPow = Math.pow(windKph, 0.16);
    return 13.12 + 0.6215 * tempC - 11.37 * vPow + 0.3965 * tempC * vPow;
  }
  return tempC;
}

function formatShiftedUtc(
  isoUtc: string,
  offsetHours: number
): { date: string; hour: number; minute: number } {
  const shifted = new Date(new Date(isoUtc).getTime() + offsetHours * 3600 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return {
    date: `${y}-${m}-${d}`,
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  };
}

function estimateSunTimes(
  lat: number,
  lon: number,
  dateStr: string,
  tzOffsetHours: number
): { sunrise: string; sunset: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const start = Date.UTC(y, 0, 0);
  const dayOfYear = Math.floor((Date.UTC(y, (m || 1) - 1, d || 1) - start) / 86400000);
  const declRad = ((23.44 * Math.PI) / 180) * Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81));
  const latRad = (lat * Math.PI) / 180;
  const cosH = Math.max(-1, Math.min(1, -Math.tan(latRad) * Math.tan(declRad)));
  const halfDayHours = (Math.acos(cosH) * 180) / Math.PI / 15;
  const solarNoon = 12 + tzOffsetHours - lon / 15;
  return {
    sunrise: formatDecimalClock(solarNoon - halfDayHours),
    sunset: formatDecimalClock(solarNoon + halfDayHours),
  };
}

function formatDecimalClock(hoursFloat: number): string {
  const normalized = ((hoursFloat % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const m = Math.round((normalized - h) * 60) % 60;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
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

interface MetNorwayTimeseriesEntry {
  time: string;
  data: {
    instant: {
      details: {
        air_pressure_at_sea_level?: number;
        air_temperature?: number;
        cloud_area_fraction?: number;
        relative_humidity?: number;
        wind_from_direction?: number;
        wind_speed?: number;
      };
    };
    next_1_hours?: {
      summary?: { symbol_code?: string };
      details?: { precipitation_amount?: number };
    };
    next_6_hours?: {
      summary?: { symbol_code?: string };
      details?: { precipitation_amount?: number };
    };
    next_12_hours?: {
      summary?: { symbol_code?: string };
    };
  };
}

interface MetNorwayResponse {
  properties?: {
    timeseries?: MetNorwayTimeseriesEntry[];
  };
}
