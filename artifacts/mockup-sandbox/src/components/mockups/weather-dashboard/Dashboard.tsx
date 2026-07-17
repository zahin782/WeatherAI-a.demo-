import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Wind, Droplets, Eye, Gauge, Sun, Sunset, MapPin,
  Search, LocateFixed, Moon, Sparkles,
  CloudRain, Activity, CloudFog, CloudLightning,
  Umbrella, Navigation, Cloud, Loader2, AlertCircle, X,
} from 'lucide-react';

// ── Types ──────────────────────────────────────────────────────────────────────

interface Condition { code: number; text: string }

interface HourData {
  time: string;
  temp_c: number;
  condition: Condition;
  is_day: number;
  chance_of_rain: number;
}

interface ForecastDay {
  date: string;
  astro: { sunrise: string; sunset: string };
  day: {
    mintemp_c: number;
    maxtemp_c: number;
    daily_chance_of_rain: number;
    condition: Condition;
  };
  hour: HourData[];
}

interface WeatherData {
  location: { name: string; country: string; localtime: string };
  current: {
    temp_c: number;
    feelslike_c: number;
    humidity: number;
    wind_kph: number;
    wind_dir: string;
    pressure_mb: number;
    vis_km: number;
    uv: number;
    is_day: number;
    condition: Condition;
    air_quality?: { pm2_5: number; 'us-epa-index': number };
  };
  forecast: { forecastday: ForecastDay[] };
}

interface HourSlot {
  time: string;
  temp: number;
  code: number;
  isDay: boolean;
  active: boolean;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

const API_KEY = (import.meta as any).env.VITE_WEATHERAPI_KEY as string;

function getWeatherIcon(code: number, isDay: boolean) {
  if (code === 1000) return isDay ? Sun : Moon;
  if (code === 1003) return CloudFog;
  if ([1006, 1009].includes(code)) return Cloud;
  if ([1030, 1135, 1147].includes(code)) return CloudFog;
  if ([1087, 1273, 1276, 1279, 1282].includes(code)) return CloudLightning;
  if ([1066, 1114, 1117, 1210, 1213, 1216, 1219, 1222, 1225, 1255, 1258].includes(code)) return Cloud;
  return CloudRain;
}

function getUVInfo(uv: number): { label: string; color: string } {
  if (uv <= 2) return { label: 'Low', color: '#4ade80' };
  if (uv <= 5) return { label: 'Moderate', color: '#facc15' };
  if (uv <= 7) return { label: 'High', color: '#fb923c' };
  if (uv <= 10) return { label: 'Very High', color: '#f87171' };
  return { label: 'Extreme', color: '#c084fc' };
}

function getAQIInfo(index: number): { label: string; color: string; pct: number } {
  const map: Record<number, { label: string; color: string; pct: number }> = {
    1: { label: 'Good',                        color: '#4ade80', pct: 10 },
    2: { label: 'Moderate',                    color: '#facc15', pct: 30 },
    3: { label: 'Unhealthy (Sensitive)',        color: '#fb923c', pct: 50 },
    4: { label: 'Unhealthy',                   color: '#f87171', pct: 70 },
    5: { label: 'Very Unhealthy',              color: '#c084fc', pct: 85 },
    6: { label: 'Hazardous',                   color: '#be123c', pct: 100 },
  };
  return map[index] ?? { label: 'N/A', color: '#8b949e', pct: 0 };
}

function getPressureLabel(mb: number) {
  if (mb < 1000) return 'Low';
  if (mb <= 1022) return 'Normal';
  return 'High';
}

function getVisibilityLabel(km: number) {
  if (km < 1) return 'Very Poor';
  if (km < 4) return 'Poor';
  if (km < 10) return 'Moderate';
  return 'Clear';
}

function getHumidityLabel(h: number) {
  if (h < 30) return 'Very Dry';
  if (h < 50) return 'Dry';
  if (h < 70) return 'Comfortable';
  if (h < 85) return 'Humid';
  return 'Very Humid';
}

function getRainLabel(pct: number) {
  if (pct < 20) return 'Unlikely today';
  if (pct < 60) return 'Possible later';
  return 'Likely today';
}

function getDayName(dateStr: string, index: number) {
  if (index === 0) return 'Today';
  const d = new Date(dateStr + 'T12:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'short' });
}

function windDirToDeg(dir: string): number {
  const map: Record<string, number> = {
    N: 0, NNE: 22, NE: 45, ENE: 67, E: 90, ESE: 112, SE: 135, SSE: 157,
    S: 180, SSW: 202, SW: 225, WSW: 247, W: 270, WNW: 292, NW: 315, NNW: 337,
  };
  return map[dir] ?? 0;
}

function splitTime(timeStr: string): { hm: string; ampm: string } {
  const parts = timeStr.trim().split(' ');
  return { hm: parts[0] ?? '--:--', ampm: parts[1] ?? '' };
}

function get24HourSlots(forecast: WeatherData['forecast']): HourSlot[] {
  const allHours: HourData[] = [
    ...forecast.forecastday[0].hour,
    ...(forecast.forecastday[1]?.hour ?? []),
  ];
  const now = new Date();
  const curHourStr = now.toISOString().slice(0, 13); // "2024-01-15T14"

  let startIdx = allHours.findIndex((h) => {
    const hStr = h.time.replace(' ', 'T').slice(0, 13);
    return hStr >= curHourStr;
  });
  if (startIdx < 0) startIdx = 0;

  return allHours.slice(startIdx, startIdx + 10).map((h, i) => {
    const d = new Date(h.time);
    const hrs = d.getHours();
    const ampm = hrs >= 12 ? 'PM' : 'AM';
    const h12 = hrs % 12 || 12;
    return {
      time: i === 0 ? 'Now' : `${h12} ${ampm}`,
      temp: Math.round(h.temp_c),
      code: h.condition.code,
      isDay: h.is_day === 1,
      active: i === 0,
    };
  });
}

// ── Skeleton helpers ───────────────────────────────────────────────────────────

function Skel({ className }: { className?: string }) {
  return <div className={`skeleton ${className ?? ''}`} />;
}

// ── Main Component ─────────────────────────────────────────────────────────────

export default function Dashboard() {
  const [query, setQuery] = useState('');
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<'not_found' | 'network' | null>(null);
  const [locLoading, setLocLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const fetchWeather = useCallback(async (q: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `https://api.weatherapi.com/v1/forecast.json?key=${API_KEY}&q=${encodeURIComponent(q)}&days=3&aqi=yes&alerts=no`
      );
      if (res.status === 400 || res.status === 404) {
        const body = await res.json().catch(() => ({}));
        const code = body?.error?.code;
        // 1006 = no matching location
        if (code === 1006 || res.status === 400) {
          setError('not_found');
        } else {
          setError('network');
        }
        setWeather(null);
        return;
      }
      if (!res.ok) throw new Error('network');
      const data: WeatherData = await res.json();
      setWeather(data);
    } catch {
      setError('network');
      setWeather(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const requestLocation = useCallback(() => {
    if (!navigator.geolocation) { fetchWeather('Tokyo'); return; }
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocLoading(false);
        fetchWeather(`${pos.coords.latitude},${pos.coords.longitude}`);
      },
      () => {
        setLocLoading(false);
        if (!weather) fetchWeather('Tokyo');
      },
      { timeout: 6000 }
    );
  }, [fetchWeather, weather]);

  // Auto-detect on mount
  useEffect(() => { requestLocation(); }, []); // eslint-disable-line

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (q) fetchWeather(q);
  };

  // Derived values
  const isLoading = loading || locLoading;
  const cur = weather?.current;
  const loc = weather?.location;
  const today = weather?.forecast.forecastday[0];
  const uvInfo = cur ? getUVInfo(cur.uv) : null;
  const aqiIdx = cur?.air_quality?.['us-epa-index'] ?? 1;
  const aqiInfo = getAQIInfo(aqiIdx);
  const hourSlots = weather ? get24HourSlots(weather.forecast) : [];
  const HeroIcon = cur ? getWeatherIcon(cur.condition.code, cur.is_day === 1) : Sun;
  const localTime = loc?.localtime
    ? new Date(loc.localtime).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
    : '';
  const localDate = loc?.localtime
    ? new Date(loc.localtime).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
    : '';
  const sunrise = splitTime(today?.astro.sunrise ?? '');
  const sunset = splitTime(today?.astro.sunset ?? '');

  return (
    <div className="weather-dashboard min-h-[100dvh] w-full text-[#F0F4FF] selection:bg-[#5B8DEF]/30">
      <style dangerouslySetInnerHTML={{ __html: `
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@200;300;400;500;600;700&family=Space+Mono:wght@400;700&display=swap');

        .weather-dashboard {
          --bg: #070B14;
          --text-primary: #F0F4FF;
          --text-muted: rgba(240, 244, 255, 0.45);
          --accent: #5B8DEF;
          --accent-secondary: #A78BFA;
          font-family: 'Outfit', sans-serif;
          background-color: var(--bg);
          background-image:
            radial-gradient(circle at 15% 50%, rgba(91, 141, 239, 0.04), transparent 50%),
            radial-gradient(circle at 85% 30%, rgba(167, 139, 250, 0.04), transparent 50%);
        }

        .glass-panel {
          background: rgba(255, 255, 255, 0.03);
          backdrop-filter: blur(24px) saturate(180%);
          -webkit-backdrop-filter: blur(24px) saturate(180%);
          border: 1px solid rgba(255, 255, 255, 0.06);
          border-radius: 24px;
          box-shadow: 0 8px 32px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.04);
          transition: all 400ms cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        .glass-panel.hoverable:hover {
          background: rgba(255, 255, 255, 0.05);
          transform: translateY(-4px) scale(1.01);
          border-color: rgba(91, 141, 239, 0.2);
          box-shadow: 0 16px 40px rgba(91,141,239,0.12), inset 0 1px 0 rgba(255,255,255,0.1);
        }

        .hero-panel {
          background: linear-gradient(135deg, #0F2557 0%, #1A1040 50%, #0D0D1A 100%);
          border: 1px solid rgba(255,255,255,0.10);
          position: relative;
          overflow: hidden;
        }

        .hero-panel::before {
          content: '';
          position: absolute;
          top: 0; left: 0; right: 0; bottom: 0;
          background: radial-gradient(circle at 60% 0%, rgba(91,141,239,0.2), transparent 50%);
          pointer-events: none;
        }

        .logo-text {
          font-family: 'Space Mono', monospace;
          letter-spacing: -0.04em;
        }

        .temp-text {
          font-size: clamp(5rem, 10vw, 7.5rem);
          font-weight: 200;
          letter-spacing: -0.04em;
          line-height: 1;
        }

        .label-text {
          font-size: 0.65rem;
          letter-spacing: 0.15em;
          text-transform: uppercase;
          color: var(--text-muted);
          font-weight: 600;
        }

        .glass-pill {
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 9999px;
          backdrop-filter: blur(12px);
          transition: all 300ms ease;
        }

        .glass-pill:focus-within, .glass-pill:hover {
          background: rgba(255,255,255,0.08);
          border-color: rgba(255,255,255,0.15);
        }

        @keyframes spin-slow { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes pulse-glow {
          0%, 100% { filter: drop-shadow(0 0 15px rgba(91,141,239,0.3)); }
          50%       { filter: drop-shadow(0 0 35px rgba(91,141,239,0.6)); }
        }
        @keyframes float {
          0%, 100% { transform: translateX(0) translateY(0); }
          50%       { transform: translateX(8px) translateY(-4px); }
        }
        @keyframes fade-in-up {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes shimmer {
          0%   { background-position: -400px 0; }
          100% { background-position:  400px 0; }
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        .animate-spin-slow  { animation: spin-slow   20s linear        infinite; }
        .animate-pulse-glow { animation: pulse-glow   4s ease-in-out   infinite; }
        .animate-float      { animation: float         6s ease-in-out   infinite; }
        .loader-spin        { animation: spin        0.8s linear        infinite; }

        .stagger-1 { animation: fade-in-up 0.6s cubic-bezier(0.2,0.8,0.2,1) 0.00s forwards; opacity: 0; }
        .stagger-2 { animation: fade-in-up 0.6s cubic-bezier(0.2,0.8,0.2,1) 0.10s forwards; opacity: 0; }
        .stagger-3 { animation: fade-in-up 0.6s cubic-bezier(0.2,0.8,0.2,1) 0.15s forwards; opacity: 0; }
        .stagger-4 { animation: fade-in-up 0.6s cubic-bezier(0.2,0.8,0.2,1) 0.20s forwards; opacity: 0; }

        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }

        .skeleton {
          background: linear-gradient(90deg, rgba(255,255,255,0.04) 25%, rgba(255,255,255,0.09) 50%, rgba(255,255,255,0.04) 75%);
          background-size: 400px 100%;
          animation: shimmer 1.5s infinite;
          border-radius: 10px;
        }
      `}} />
      {/* ── Navbar ── */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass-panel rounded-none border-t-0 border-l-0 border-r-0 border-b border-white/5 bg-[#070B14]/60 h-16 flex items-center justify-between px-6 lg:px-10">
        <div className="flex items-center gap-3">
          <div className="grid grid-cols-2 gap-[2px] w-5 h-5 text-[#F0F4FF] opacity-90">
            <div className="bg-current rounded-full w-full h-full" />
            <div className="bg-current rounded-full w-full h-full opacity-40" />
            <div className="bg-current rounded-full w-full h-full" />
          </div>
          <span className="logo-text text-lg font-bold tracking-tight text-white hidden sm:block">
            Weather<span className="text-[#5B8DEF] font-normal">.AI</span>
          </span>
        </div>

        <form onSubmit={handleSearch} className="flex-1 max-w-md mx-4">
          <div className="glass-pill flex items-center h-10 px-4 w-full">
            {loading ? (
              <Loader2 className="w-4 h-4 text-[#5B8DEF] mr-3 loader-spin flex-shrink-0" />
            ) : (
              <Search className="w-4 h-4 text-white/40 mr-3 flex-shrink-0" />
            )}
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search city..."
              className="bg-transparent border-none outline-none text-sm text-white placeholder:text-white/30 w-full font-medium"
            />
            {query && (
              <button
                type="button"
                onClick={() => { setQuery(''); inputRef.current?.focus(); }}
                className="ml-2 text-white/30 hover:text-white/60 transition-colors flex-shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </form>

        <div className="flex items-center gap-2 sm:gap-4">
          <button
            onClick={requestLocation}
            disabled={locLoading}
            title="Use current location"
            className="w-10 h-10 rounded-full glass-pill flex items-center justify-center text-white/70 hover:text-white group disabled:opacity-40 transition-all"
          >
            {locLoading
              ? <Loader2 className="w-4 h-4 loader-spin" />
              : <LocateFixed className="w-4 h-4 group-hover:scale-110 transition-transform duration-300" />}
          </button>
          <button className="w-10 h-10 rounded-full glass-pill items-center justify-center text-white/70 hover:text-white group hidden sm:flex">
            <Sun className="w-4 h-4 group-hover:rotate-45 transition-transform duration-500" />
          </button>
          <button className="h-10 px-4 rounded-full glass-pill flex items-center gap-2 text-white/90 hover:text-white hover:border-[#5B8DEF]/50 hover:shadow-[0_0_15px_rgba(91,141,239,0.2)] transition-all duration-300">
            <Sparkles className="w-4 h-4 text-[#5B8DEF]" />
            <span className="text-sm font-medium hidden sm:block">Weather AI</span>
          </button>
        </div>
      </nav>
      {/* ── Main ── */}
      <main className="pt-24 pb-12 px-4 sm:px-6 lg:px-10 max-w-7xl mx-auto flex flex-col gap-6">

        {/* Error: city not found */}
        {error === 'not_found' && (
          <div className="glass-panel p-10 flex flex-col items-center gap-4 text-center stagger-1">
            <AlertCircle className="w-12 h-12 text-[#f87171]/80" />
            <div>
              <h3 className="text-lg font-semibold text-white mb-1">City not found</h3>
              <p className="text-white/50 text-sm max-w-xs">
                We couldn't find "{query}". Try a different city name or check the spelling.
              </p>
            </div>
            <button
              onClick={() => { setError(null); setQuery(''); inputRef.current?.focus(); }}
              className="glass-pill px-5 py-2 text-sm text-white/80 hover:text-white transition-colors mt-2"
            >
              Try again
            </button>
          </div>
        )}

        {/* Error: network */}
        {error === 'network' && (
          <div className="glass-panel p-10 flex flex-col items-center gap-4 text-center stagger-1">
            <AlertCircle className="w-12 h-12 text-[#fb923c]/80" />
            <div>
              <h3 className="text-lg font-semibold text-white mb-1">Connection error</h3>
              <p className="text-white/50 text-sm max-w-xs">
                Failed to load weather data. Please check your connection and try again.
              </p>
            </div>
            <button
              onClick={() => fetchWeather(loc?.name ?? 'Tokyo')}
              className="glass-pill px-5 py-2 text-sm text-white/80 hover:text-white transition-colors mt-2"
            >
              Retry
            </button>
          </div>
        )}

        {/* Dashboard grid — visible while loading (shows skeletons) or with data */}
        {!error && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

            {/* ── Left Column ── */}
            <div className="lg:col-span-5 flex flex-col gap-6">

              {/* Hero card */}
              <div className="glass-panel hoverable hero-panel p-8 sm:p-10 flex flex-col justify-between min-h-[420px] stagger-1">
                {isLoading && !cur ? (
                  <div className="flex flex-col gap-4 h-full justify-between">
                    <div className="flex flex-col gap-3"><Skel className="h-10 w-44" /><Skel className="h-5 w-24" /></div>
                    <div className="flex flex-col gap-3 mt-auto"><Skel className="h-28 w-36" /><Skel className="h-7 w-48 mt-1" /></div>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between items-start z-10">
                      <div>
                        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-1 text-white">{loc?.name}</h1>
                        <p className="text-white/60 font-medium text-lg flex items-center gap-1.5">
                          <MapPin className="w-4 h-4" /> {loc?.country}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="label-text mb-1">{localDate}</div>
                        <div className="text-white/40 text-xs mt-0.5">{localTime}</div>
                      </div>
                    </div>

                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 pointer-events-none opacity-90 mix-blend-screen flex items-center justify-center">
                      <div className="relative w-full h-full animate-float">
                        {cur?.is_day === 1 ? (
                          <>
                            <Sun className="w-32 h-32 text-yellow-300 absolute top-4 right-8 animate-spin-slow animate-pulse-glow" strokeWidth={1} />
                            <CloudFog className="w-40 h-40 text-white/90 absolute bottom-8 left-4" strokeWidth={1} fill="currentColor" fillOpacity={0.2} />
                          </>
                        ) : (
                          <>
                            <Moon className="w-28 h-28 text-blue-200 absolute top-6 right-10 animate-pulse-glow" strokeWidth={1} />
                            <CloudFog className="w-40 h-40 text-white/50 absolute bottom-8 left-4" strokeWidth={1} fill="currentColor" fillOpacity={0.15} />
                          </>
                        )}
                      </div>
                    </div>

                    <div className="z-10 mt-auto">
                      <div className="temp-text animate-pulse-glow tracking-tighter text-[#ffffff] opacity-[1] border-t-[color:var(--color-gray-500)] border-r-[color:var(--color-gray-500)] border-b-[color:var(--color-gray-500)] border-l-[color:var(--color-gray-500)] font-extralight text-[100px]">
                        {Math.round(cur?.temp_c ?? 0)}°
                      </div>
                      <div className="flex items-baseline gap-4 mt-2 flex-wrap">
                        <h2 className="text-2xl font-semibold">{cur?.condition.text}</h2>
                        <span className="text-white/50 text-sm font-medium">
                          Feels like {Math.round(cur?.feelslike_c ?? 0)}°C
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* 3-Day Forecast */}
              <div className="glass-panel hoverable p-6 stagger-3 flex-1">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="label-text flex items-center gap-2">
                    <Navigation className="w-3.5 h-3.5" /> 3-Day Forecast
                  </h3>
                </div>
                <div className="flex flex-col gap-4">
                  {isLoading && !weather ? (
                    Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="flex items-center gap-4">
                        <Skel className="h-4 w-10" />
                        <Skel className="h-5 w-5 rounded-full" />
                        <Skel className="h-2 flex-1" />
                        <Skel className="h-4 w-8" />
                      </div>
                    ))
                  ) : (
                    weather?.forecast.forecastday.map((day, i) => {
                      const DayIcon = getWeatherIcon(day.day.condition.code, true);
                      return (
                        <div key={day.date} className="flex items-center gap-4 group cursor-pointer">
                          <span className={`w-12 text-sm font-medium ${i === 0 ? 'text-white' : 'text-white/60 group-hover:text-white transition-colors'}`}>
                            {getDayName(day.date, i)}
                          </span>
                          <DayIcon className="w-5 h-5 text-white/70" strokeWidth={1.5} />
                          <div className="flex-1 flex items-center gap-3">
                            <span className="text-white/50 text-xs w-6 text-right">{Math.round(day.day.mintemp_c)}°</span>
                            <div className="h-1.5 flex-1 bg-white/5 rounded-full overflow-hidden relative">
                              <div
                                className="absolute h-full rounded-full bg-gradient-to-r from-[#5B8DEF]/40 to-[#A78BFA]/80"
                                style={{
                                  left:  `${Math.max(0, (day.day.mintemp_c + 10) * 2)}%`,
                                  right: `${Math.max(0, 100 - (day.day.maxtemp_c + 10) * 2)}%`,
                                }}
                              />
                            </div>
                            <span className="text-white/90 text-xs w-6 font-medium">{Math.round(day.day.maxtemp_c)}°</span>
                          </div>
                          <div className="w-10 text-right text-xs text-[#5B8DEF]/80 font-medium">
                            {day.day.daily_chance_of_rain > 0 ? `${day.day.daily_chance_of_rain}%` : ''}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* ── Right Column ── */}
            <div className="lg:col-span-7 flex flex-col gap-6">

              {/* 24-Hour Forecast */}
              <div className="glass-panel hoverable p-6 stagger-2">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="label-text flex items-center gap-2">
                    <Activity className="w-3.5 h-3.5" /> 24-Hour Forecast
                  </h3>
                </div>
                <div className="flex overflow-x-auto hide-scrollbar gap-4 pb-2 -mx-2 px-2">
                  {isLoading && !weather ? (
                    Array.from({ length: 8 }).map((_, i) => (
                      <div key={i} className="flex flex-col items-center gap-3 min-w-[72px] p-3">
                        <Skel className="h-3 w-10" />
                        <Skel className="h-6 w-6 rounded-full" />
                        <Skel className="h-4 w-8" />
                      </div>
                    ))
                  ) : (
                    hourSlots.map((slot, i) => {
                      const SlotIcon = getWeatherIcon(slot.code, slot.isDay);
                      return (
                        <div
                          key={i}
                          className={`flex flex-col items-center gap-3 min-w-[72px] p-3 rounded-2xl transition-all duration-300 ${
                            slot.active
                              ? 'bg-white/10 border border-white/20 shadow-[0_4px_20px_rgba(255,255,255,0.05)] scale-105'
                              : 'hover:bg-white/5 border border-transparent'
                          }`}
                        >
                          <span className={`text-xs font-semibold ${slot.active ? 'text-white' : 'text-white/60'}`}>{slot.time}</span>
                          <SlotIcon className={`w-6 h-6 ${slot.active ? 'text-white' : 'text-white/70'}`} strokeWidth={1.5} />
                          <span className={`text-base font-medium ${slot.active ? 'text-white' : 'text-white/90'}`}>{slot.temp}°</span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* 3×3 Info Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-6 stagger-4">

                {/* Humidity */}
                <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                  <div className="flex items-center gap-2 text-white/50">
                    <Droplets className="w-4 h-4" /><span className="label-text">Humidity</span>
                  </div>
                  {isLoading && !cur ? <Skel className="h-9 w-24" /> : (
                    <div>
                      <div className="text-3xl font-semibold mb-1">{cur?.humidity}<span className="text-xl text-white/50">%</span></div>
                      <div className="text-xs text-white/50 mt-2">{getHumidityLabel(cur?.humidity ?? 0)}</div>
                    </div>
                  )}
                  <div className="mt-auto h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-[#5B8DEF] rounded-full shadow-[0_0_10px_rgba(91,141,239,0.5)] transition-all duration-700" style={{ width: `${cur?.humidity ?? 0}%` }} />
                  </div>
                </div>

                {/* Wind Speed */}
                <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                  <div className="flex items-center gap-2 text-white/50">
                    <Wind className="w-4 h-4" /><span className="label-text">Wind</span>
                  </div>
                  {isLoading && !cur ? <Skel className="h-9 w-24" /> : (
                    <div>
                      <div className="text-3xl font-semibold mb-1">{Math.round(cur?.wind_kph ?? 0)}<span className="text-xl text-white/50"> km/h</span></div>
                      <div className="text-xs text-white/50 mt-2">Direction: {cur?.wind_dir}</div>
                    </div>
                  )}
                  <div className="mt-auto flex items-center justify-center h-12 w-12 rounded-full border border-white/10 mx-auto relative">
                    <div className="absolute inset-2 border border-white/5 rounded-full" />
                    <Navigation
                      className="w-4 h-4 text-[#A78BFA] transition-transform duration-700"
                      fill="currentColor"
                      style={{ transform: `rotate(${windDirToDeg(cur?.wind_dir ?? 'N')}deg)` }}
                    />
                  </div>
                </div>

                {/* Rain Probability */}
                <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                  <div className="flex items-center gap-2 text-white/50">
                    <Umbrella className="w-4 h-4" /><span className="label-text">Rain Prob.</span>
                  </div>
                  {isLoading && !today ? <Skel className="h-9 w-24" /> : (
                    <div>
                      <div className="text-3xl font-semibold mb-1">{today?.day.daily_chance_of_rain ?? 0}<span className="text-xl text-white/50">%</span></div>
                      <div className="text-xs text-white/50 mt-2">{getRainLabel(today?.day.daily_chance_of_rain ?? 0)}</div>
                    </div>
                  )}
                  <div className="mt-auto h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-white/80 rounded-full transition-all duration-700" style={{ width: `${today?.day.daily_chance_of_rain ?? 0}%` }} />
                  </div>
                </div>

                {/* Pressure */}
                <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                  <div className="flex items-center gap-2 text-white/50">
                    <Gauge className="w-4 h-4" /><span className="label-text">Pressure</span>
                  </div>
                  {isLoading && !cur ? <Skel className="h-9 w-24" /> : (
                    <div>
                      <div className="text-3xl font-semibold mb-1">{cur?.pressure_mb}<span className="text-xl text-white/50"> hPa</span></div>
                      <div className="text-xs text-emerald-400/80 mt-2">{getPressureLabel(cur?.pressure_mb ?? 1013)}</div>
                    </div>
                  )}
                </div>

                {/* Visibility */}
                <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                  <div className="flex items-center gap-2 text-white/50">
                    <Eye className="w-4 h-4" /><span className="label-text">Visibility</span>
                  </div>
                  {isLoading && !cur ? <Skel className="h-9 w-24" /> : (
                    <div>
                      <div className="text-3xl font-semibold mb-1">{Math.round(cur?.vis_km ?? 0)}<span className="text-xl text-white/50"> km</span></div>
                      <div className="text-xs text-white/50 mt-2">{getVisibilityLabel(cur?.vis_km ?? 10)}</div>
                    </div>
                  )}
                </div>

                {/* UV Index */}
                <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                  <div className="flex items-center gap-2 text-white/50">
                    <Sun className="w-4 h-4" /><span className="label-text">UV Index</span>
                  </div>
                  {isLoading && !cur ? <Skel className="h-9 w-24" /> : (
                    <div>
                      <div className="text-3xl font-semibold mb-1">{Math.round(cur?.uv ?? 0)}</div>
                      <div className="text-xs mt-2" style={{ color: uvInfo?.color }}>{uvInfo?.label}</div>
                    </div>
                  )}
                  <div className="mt-auto h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-green-400 via-yellow-400 to-red-500 rounded-full transition-all duration-700" style={{ width: `${Math.min(((cur?.uv ?? 0) / 11) * 100, 100)}%` }} />
                  </div>
                </div>

                {/* AQI */}
                <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                  <div className="flex items-center gap-2 text-white/50">
                    <Activity className="w-4 h-4" /><span className="label-text">Air Quality</span>
                  </div>
                  {isLoading && !cur ? <Skel className="h-9 w-24" /> : (
                    <div>
                      <div className="text-3xl font-semibold mb-1">
                        {cur?.air_quality ? Math.round(cur.air_quality.pm2_5) : 'N/A'}
                        {cur?.air_quality && <span className="text-sm text-white/30 ml-1">µg/m³</span>}
                      </div>
                      <div className="text-xs mt-2" style={{ color: aqiInfo.color }}>{aqiInfo.label}</div>
                    </div>
                  )}
                  <div className="mt-auto h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{ width: `${aqiInfo.pct}%`, backgroundColor: aqiInfo.color, boxShadow: `0 0 8px ${aqiInfo.color}80` }}
                    />
                  </div>
                </div>

                {/* Sunrise */}
                <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                  <div className="flex items-center gap-2 text-white/50">
                    <Sun className="w-4 h-4" /><span className="label-text">Sunrise</span>
                  </div>
                  {isLoading && !today ? <Skel className="h-9 w-24" /> : (
                    <div className="mt-2">
                      <div className="text-3xl font-semibold mb-1">
                        {sunrise.hm}<span className="text-xl text-white/50"> {sunrise.ampm}</span>
                      </div>
                      <div className="text-xs text-white/50 mt-2">Sunset: {today?.astro.sunset}</div>
                    </div>
                  )}
                </div>

                {/* Sunset */}
                <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                  <div className="flex items-center gap-2 text-white/50">
                    <Sunset className="w-4 h-4" /><span className="label-text">Sunset</span>
                  </div>
                  {isLoading && !today ? <Skel className="h-9 w-24" /> : (
                    <div className="mt-2">
                      <div className="text-3xl font-semibold mb-1">
                        {sunset.hm}<span className="text-xl text-white/50"> {sunset.ampm}</span>
                      </div>
                      <div className="text-xs text-white/50 mt-2">Sunrise: {today?.astro.sunrise}</div>
                    </div>
                  )}
                </div>

              </div>{/* /info grid */}
            </div>{/* /right col */}
          </div>
        )}

        {/* Full-page initial loader */}
        {isLoading && !weather && !error && (
          <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 pointer-events-none" style={{ paddingTop: '64px' }}>
            <Loader2 className="w-10 h-10 text-[#5B8DEF] loader-spin" />
            <p className="text-white/40 text-sm tracking-wide">
              {locLoading ? 'Detecting your location…' : 'Loading weather…'}
            </p>
          </div>
        )}

      </main>
    </div>
  );
}
