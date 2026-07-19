import React, { useState, useEffect, useCallback, useRef, memo } from 'react';
import WeatherWise from './WeatherWise';
import {
  Wind, Droplets, Eye, Gauge, Sun, Sunset, MapPin,
  Search, LocateFixed, Moon, Sparkles,
  CloudRain, Activity, CloudFog, CloudLightning,
  Umbrella, Navigation, Cloud, Loader2, AlertCircle, X,
} from 'lucide-react';

// ── Types ──────────────────────────────────────────────────────────────────────

interface Condition { code: number; text: string }
interface HourData { time: string; temp_c: number; condition: Condition; is_day: number; chance_of_rain: number }
interface ForecastDay {
  date: string;
  astro: { sunrise: string; sunset: string };
  day: { mintemp_c: number; maxtemp_c: number; daily_chance_of_rain: number; condition: Condition };
  hour: HourData[];
}
interface WeatherData {
  location: { name: string; country: string; localtime: string };
  current: {
    temp_c: number; feelslike_c: number; humidity: number; wind_kph: number; wind_dir: string;
    pressure_mb: number; vis_km: number; uv: number; is_day: number; condition: Condition;
    air_quality?: { pm2_5: number; 'us-epa-index': number };
  };
  forecast: { forecastday: ForecastDay[] };
}
interface HourSlot { time: string; temp: number; code: number; isDay: boolean; active: boolean }
type WeatherTheme = 'sunny' | 'clear-night' | 'cloudy' | 'foggy' | 'rain' | 'thunder' | 'snow' | 'default';

// ── Particle Constants (computed once at module load) ──────────────────────────

const rng = (min: number, max: number) => min + Math.random() * (max - min);

const RAIN_DROPS = Array.from({ length: 65 }, (_, i) => ({
  id: i,
  left: `${rng(0, 100)}%`,
  delay: `${rng(0, 1.8)}s`,
  dur: `${rng(0.45, 0.85)}s`,
  h: rng(14, 26),
  op: rng(0.25, 0.6),
}));

const HEAVY_DROPS = Array.from({ length: 90 }, (_, i) => ({
  id: i,
  left: `${rng(0, 100)}%`,
  delay: `${rng(0, 1.2)}s`,
  dur: `${rng(0.3, 0.65)}s`,
  h: rng(18, 32),
  op: rng(0.3, 0.7),
}));

const SNOW_FLAKES = Array.from({ length: 80 }, (_, i) => ({
  id: i,
  left: `${rng(0, 100)}%`,
  delay: `${rng(0, 8)}s`,
  dur: `${rng(5, 14)}s`,
  size: rng(3, 8),
  op: rng(0.5, 0.9),
  swayDur: `${rng(3, 7)}s`,
  swayDelay: `${rng(0, 3)}s`,
  swayAmt: rng(12, 35),
}));

const STARS = Array.from({ length: 130 }, (_, i) => ({
  id: i,
  left: `${rng(0, 100)}%`,
  top: `${rng(0, 72)}%`,
  size: rng(1, 2.8),
  delay: `${rng(0, 5)}s`,
  dur: `${rng(2, 5)}s`,
  op: rng(0.4, 0.95),
}));

const SHOOTING_STARS = Array.from({ length: 4 }, (_, i) => ({
  id: i,
  top: `${rng(5, 35)}%`,
  left: `${rng(10, 70)}%`,
  delay: `${rng(2, 14)}s`,
  dur: `${rng(1.5, 3)}s`,
}));

const CLOUD_BLOBS = Array.from({ length: 6 }, (_, i) => ({
  id: i,
  top: `${rng(2, 55)}%`,
  w: rng(220, 480),
  h: rng(90, 160),
  blur: rng(35, 70),
  dur: `${rng(22, 55)}s`,
  delay: `${rng(-25, 0)}s`,
  op: rng(0.055, 0.14),
  startX: i % 2 === 0 ? '-120%' : '120vw',
  endX: i % 2 === 0 ? '120vw' : '-120%',
}));

const FOG_BANDS = Array.from({ length: 5 }, (_, i) => ({
  id: i,
  top: `${8 + i * 16}%`,
  h: rng(80, 160),
  blur: rng(30, 60),
  dur: `${rng(18, 40)}s`,
  delay: `${rng(-20, 0)}s`,
  op: rng(0.06, 0.16),
  dir: i % 2 === 0 ? 1 : -1,
}));

// ── Theme maps ─────────────────────────────────────────────────────────────────

function getWeatherTheme(code: number, isDay: boolean): WeatherTheme {
  if (code === 1000) return isDay ? 'sunny' : 'clear-night';
  if ([1003, 1006, 1009].includes(code)) return isDay ? 'cloudy' : 'clear-night';
  if ([1030, 1135, 1147].includes(code)) return 'foggy';
  if ([1087, 1273, 1276, 1279, 1282].includes(code)) return 'thunder';
  const rainCodes = [1063,1150,1153,1168,1171,1180,1183,1186,1189,1192,1195,1198,1201,1240,1243,1246];
  if (rainCodes.includes(code)) return 'rain';
  const snowCodes = [1066,1114,1117,1210,1213,1216,1219,1222,1225,1255,1258,1261,1264];
  if (snowCodes.includes(code)) return 'snow';
  return isDay ? 'sunny' : 'clear-night';
}

const PAGE_BG: Record<WeatherTheme, string> = {
  'sunny':       '#160800',
  'clear-night': '#010209',
  'cloudy':      '#0c1118',
  'foggy':       '#0b1410',
  'rain':        '#040c1c',
  'thunder':     '#020307',
  'snow':        '#080e1c',
  'default':     '#070B14',
};

const PAGE_GLOW: Record<WeatherTheme, string> = {
  'sunny':       'radial-gradient(ellipse 80% 40% at 50% -5%, rgba(255,120,0,0.18) 0%, transparent 70%)',
  'clear-night': 'radial-gradient(ellipse 60% 30% at 70% 10%, rgba(60,80,200,0.07) 0%, transparent 60%)',
  'cloudy':      'radial-gradient(ellipse 70% 30% at 50% 0%, rgba(80,100,140,0.07) 0%, transparent 60%)',
  'foggy':       'radial-gradient(ellipse 70% 30% at 50% 20%, rgba(80,160,100,0.06) 0%, transparent 60%)',
  'rain':        'radial-gradient(ellipse 60% 25% at 50% 0%, rgba(40,80,180,0.09) 0%, transparent 60%)',
  'thunder':     'radial-gradient(ellipse 60% 25% at 50% 0%, rgba(60,40,120,0.1) 0%, transparent 60%)',
  'snow':        'radial-gradient(ellipse 60% 25% at 50% 0%, rgba(80,120,200,0.07) 0%, transparent 60%)',
  'default':     'radial-gradient(circle at 15% 50%, rgba(91,141,239,0.04), transparent 50%)',
};

const HERO_GRADIENT: Record<WeatherTheme, string> = {
  'sunny':       'linear-gradient(135deg, #3d1200 0%, #5c2200 45%, #1a0800 100%)',
  'clear-night': 'linear-gradient(135deg, #020510 0%, #07091f 50%, #030312 100%)',
  'cloudy':      'linear-gradient(135deg, #10172a 0%, #1a2440 50%, #0c1122 100%)',
  'foggy':       'linear-gradient(135deg, #0d1e1a 0%, #162924 50%, #0a1410 100%)',
  'rain':        'linear-gradient(135deg, #050f22 0%, #0b1c38 50%, #040a1a 100%)',
  'thunder':     'linear-gradient(135deg, #04040c 0%, #070818 50%, #020208 100%)',
  'snow':        'linear-gradient(135deg, #0c1622 0%, #16243e 50%, #090f1e 100%)',
  'default':     'linear-gradient(135deg, #0F2557 0%, #1A1040 50%, #0D0D1A 100%)',
};

// ── Light-mode colour maps ─────────────────────────────────────────────────────
const PAGE_BG_LIGHT: Record<WeatherTheme, string> = {
  'sunny':       '#fff6e0',
  'clear-night': '#e8eef8',
  'cloudy':      '#e8edf4',
  'foggy':       '#e8f0ec',
  'rain':        '#e0e8f5',
  'thunder':     '#e4e4f0',
  'snow':        '#e8edf8',
  'default':     '#edf1f8',
};

const PAGE_GLOW_LIGHT: Record<WeatherTheme, string> = {
  'sunny':       'radial-gradient(ellipse 80% 40% at 50% -5%, rgba(255,160,0,0.14) 0%, transparent 70%)',
  'clear-night': 'radial-gradient(ellipse 60% 30% at 70% 10%, rgba(80,110,180,0.09) 0%, transparent 60%)',
  'cloudy':      'radial-gradient(ellipse 70% 30% at 50% 0%,  rgba(80,100,140,0.08) 0%, transparent 60%)',
  'foggy':       'radial-gradient(ellipse 70% 30% at 50% 20%, rgba(60,130,90,0.07)  0%, transparent 60%)',
  'rain':        'radial-gradient(ellipse 60% 25% at 50% 0%,  rgba(40,80,180,0.10)  0%, transparent 60%)',
  'thunder':     'radial-gradient(ellipse 60% 25% at 50% 0%,  rgba(60,40,120,0.09)  0%, transparent 60%)',
  'snow':        'radial-gradient(ellipse 60% 25% at 50% 0%,  rgba(80,120,200,0.08) 0%, transparent 60%)',
  'default':     'radial-gradient(ellipse 60% 30% at 50% 0%,  rgba(91,141,239,0.09) 0%, transparent 60%)',
};

const HERO_GRADIENT_LIGHT: Record<WeatherTheme, string> = {
  'sunny':       'linear-gradient(135deg, #fff0bc 0%, #ffdda0 45%, #fff8e8 100%)',
  'clear-night': 'linear-gradient(135deg, #ccd8ee 0%, #c4d0e8 50%, #ccd6ea 100%)',
  'cloudy':      'linear-gradient(135deg, #d4dcea 0%, #c8d4e2 50%, #ccd8e8 100%)',
  'foggy':       'linear-gradient(135deg, #d0e8de 0%, #c4e0d4 50%, #c8e4d8 100%)',
  'rain':        'linear-gradient(135deg, #c4d4ee 0%, #bccce8 50%, #c0d0ec 100%)',
  'thunder':     'linear-gradient(135deg, #c8c8d8 0%, #bcc0cc 50%, #c0c4d4 100%)',
  'snow':        'linear-gradient(135deg, #ccd8f0 0%, #c4d4ec 50%, #c8d8f0 100%)',
  'default':     'linear-gradient(135deg, #c8d4ee 0%, #bccce8 50%, #c0d0ec 100%)',
};

// ── Weather helpers ─────────────────────────────────────────────────────────────

function getWeatherIcon(code: number, isDay: boolean) {
  if (code === 1000) return isDay ? Sun : Moon;
  if ([1003].includes(code)) return CloudFog;
  if ([1006, 1009].includes(code)) return Cloud;
  if ([1030, 1135, 1147].includes(code)) return CloudFog;
  if ([1087, 1273, 1276, 1279, 1282].includes(code)) return CloudLightning;
  if ([1066,1114,1117,1210,1213,1216,1219,1222,1225,1255,1258].includes(code)) return Cloud;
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
  const m: Record<number, { label: string; color: string; pct: number }> = {
    1: { label: 'Good',                  color: '#4ade80', pct: 10 },
    2: { label: 'Moderate',              color: '#facc15', pct: 30 },
    3: { label: 'Unhealthy (Sensitive)', color: '#fb923c', pct: 50 },
    4: { label: 'Unhealthy',             color: '#f87171', pct: 70 },
    5: { label: 'Very Unhealthy',        color: '#c084fc', pct: 85 },
    6: { label: 'Hazardous',             color: '#be123c', pct: 100 },
  };
  return m[index] ?? { label: 'N/A', color: '#8b949e', pct: 0 };
}
function getPressureLabel(mb: number) { return mb < 1000 ? 'Low' : mb <= 1022 ? 'Normal' : 'High'; }
function getVisibilityLabel(km: number) {
  if (km < 1) return 'Very Poor'; if (km < 4) return 'Poor'; if (km < 10) return 'Moderate'; return 'Clear';
}
function getHumidityLabel(h: number) {
  if (h < 30) return 'Very Dry'; if (h < 50) return 'Dry'; if (h < 70) return 'Comfortable';
  if (h < 85) return 'Humid'; return 'Very Humid';
}
function getRainLabel(p: number) {
  if (p < 20) return 'Unlikely today'; if (p < 60) return 'Possible later'; return 'Likely today';
}
function getDayName(dateStr: string, i: number) {
  if (i === 0) return 'Today';
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' });
}
function windDirToDeg(d: string): number {
  const m: Record<string,number> = {
    N:0,NNE:22,NE:45,ENE:67,E:90,ESE:112,SE:135,SSE:157,
    S:180,SSW:202,SW:225,WSW:247,W:270,WNW:292,NW:315,NNW:337,
  };
  return m[d] ?? 0;
}
function splitTime(t: string): { hm: string; ampm: string } {
  const p = t.trim().split(' '); return { hm: p[0] ?? '--:--', ampm: p[1] ?? '' };
}
function get24HourSlots(forecast: WeatherData['forecast']): HourSlot[] {
  const all: HourData[] = [...forecast.forecastday[0].hour, ...(forecast.forecastday[1]?.hour ?? [])];
  const now = new Date();
  const curStr = now.toISOString().slice(0, 13);
  let si = all.findIndex(h => h.time.replace(' ', 'T').slice(0, 13) >= curStr);
  if (si < 0) si = 0;
  return all.slice(si, si + 10).map((h, i) => {
    const d = new Date(h.time); const hrs = d.getHours();
    return { time: i === 0 ? 'Now' : `${hrs % 12 || 12} ${hrs >= 12 ? 'PM' : 'AM'}`, temp: Math.round(h.temp_c), code: h.condition.code, isDay: h.is_day === 1, active: i === 0 };
  });
}

// ── Weather Background Components ─────────────────────────────────────────────

const SunnyBackground = memo(() => (
  <div className="abs-fill" style={{ overflow: 'hidden' }}>
    {/* Warm ambient glow */}
    <div style={{
      position: 'absolute', top: '-10%', left: '50%', transform: 'translateX(-50%)',
      width: '160vw', height: '60vw',
      background: 'radial-gradient(ellipse, rgba(255,120,0,0.13) 0%, rgba(255,60,0,0.04) 40%, transparent 70%)',
      animation: 'sunny-breathe 6s ease-in-out infinite',
    }} />
    {/* Sun orb */}
    <div style={{
      position: 'absolute', top: '6%', left: '62%',
      width: 160, height: 160, borderRadius: '50%',
      background: 'radial-gradient(circle at 40% 40%, #ffe066, #ffaa00 55%, #ff6600)',
      boxShadow: '0 0 60px rgba(255,180,0,0.7), 0 0 120px rgba(255,120,0,0.4), 0 0 240px rgba(255,80,0,0.2)',
      animation: 'sun-pulse 5s ease-in-out infinite',
      willChange: 'transform, box-shadow',
    }} />
    {/* Rotating rays */}
    <div style={{
      position: 'absolute', top: '6%', left: '62%',
      width: 360, height: 360,
      marginLeft: -100, marginTop: -100,
      background: 'repeating-conic-gradient(rgba(255,180,0,0.09) 0deg 7deg, transparent 7deg 18deg)',
      borderRadius: '50%',
      animation: 'sun-rotate 28s linear infinite',
      willChange: 'transform',
    }} />
    {/* Outer haze ring */}
    <div style={{
      position: 'absolute', top: '6%', left: '62%',
      marginLeft: -180, marginTop: -180,
      width: 520, height: 520,
      background: 'repeating-conic-gradient(rgba(255,160,0,0.04) 0deg 4deg, transparent 4deg 9deg)',
      borderRadius: '50%',
      animation: 'sun-rotate 50s linear infinite reverse',
      willChange: 'transform',
    }} />
  </div>
));

const NightBackground = memo(() => (
  <div className="abs-fill" style={{ overflow: 'hidden' }}>
    {/* Stars */}
    {STARS.map(s => (
      <div key={s.id} style={{
        position: 'absolute', left: s.left, top: s.top,
        width: s.size, height: s.size, borderRadius: '50%',
        background: '#fff',
        opacity: s.op,
        animation: `star-twinkle ${s.dur} ease-in-out ${s.delay} infinite`,
        willChange: 'opacity, transform',
      }} />
    ))}
    {/* Shooting stars */}
    {SHOOTING_STARS.map(ss => (
      <div key={ss.id} style={{
        position: 'absolute', left: ss.left, top: ss.top,
        animation: `shooting-star ${ss.dur} ease-out ${ss.delay} infinite`,
        willChange: 'transform, opacity',
        pointerEvents: 'none',
      }}>
        <div style={{
          width: 80, height: 1.5,
          background: 'linear-gradient(to right, transparent, rgba(255,255,255,0.9), transparent)',
          borderRadius: 2,
        }} />
      </div>
    ))}
    {/* Moon */}
    <div style={{
      position: 'absolute', top: '8%', right: '16%',
      width: 68, height: 68, borderRadius: '50%',
      background: 'radial-gradient(circle at 38% 38%, #eef4ff, #b8cef0)',
      boxShadow: '0 0 30px rgba(180,210,255,0.45), 0 0 80px rgba(140,180,255,0.18)',
      animation: 'moon-glow 7s ease-in-out infinite',
      willChange: 'box-shadow',
    }}>
      {/* Crescent shadow */}
      <div style={{
        position: 'absolute', top: -4, left: 10,
        width: 68, height: 68, borderRadius: '50%',
        background: PAGE_BG['clear-night'],
        opacity: 0.85,
      }} />
    </div>
    {/* Ambient moon glow on horizon */}
    <div style={{
      position: 'absolute', top: '5%', right: '12%',
      width: '25vw', height: '25vw',
      background: 'radial-gradient(circle, rgba(100,140,255,0.06), transparent 70%)',
    }} />
  </div>
));

const CloudyBackground = memo(() => (
  <div className="abs-fill" style={{ overflow: 'hidden' }}>
    {CLOUD_BLOBS.map(c => (
      <div key={c.id} style={{
        position: 'absolute', top: c.top,
        width: c.w, height: c.h,
        background: 'rgba(200,220,255,1)',
        borderRadius: '50%',
        filter: `blur(${c.blur}px)`,
        opacity: c.op,
        animation: `cloud-drift-${c.id % 2} ${c.dur} linear ${c.delay} infinite`,
        willChange: 'transform',
      }} />
    ))}
    {/* Subtle overcast veil */}
    <div style={{
      position: 'absolute', inset: 0,
      background: 'linear-gradient(to bottom, rgba(60,80,120,0.08), transparent 60%)',
    }} />
  </div>
));

const FoggyBackground = memo(() => (
  <div className="abs-fill" style={{ overflow: 'hidden' }}>
    {FOG_BANDS.map(f => (
      <div key={f.id} style={{
        position: 'absolute', top: f.top,
        left: '-30%', width: '160%', height: f.h,
        background: 'rgba(180,210,195,1)',
        filter: `blur(${f.blur}px)`,
        opacity: f.op,
        animation: `fog-drift-${f.dir > 0 ? 'r' : 'l'} ${f.dur} ease-in-out ${f.delay} infinite`,
        willChange: 'transform',
      }} />
    ))}
    {/* Overall milky haze */}
    <div style={{
      position: 'absolute', inset: 0,
      background: 'radial-gradient(ellipse 120% 50% at 50% 60%, rgba(140,180,160,0.07), transparent 70%)',
    }} />
  </div>
));

const RainBackground = memo(({ heavy = false }: { heavy?: boolean }) => {
  const drops = heavy ? HEAVY_DROPS : RAIN_DROPS;
  return (
    <div className="abs-fill" style={{ overflow: 'hidden' }}>
      {drops.map(d => (
        <div key={d.id} style={{
          position: 'absolute',
          left: d.left,
          top: -30,
          width: heavy ? 1.5 : 1,
          height: d.h,
          background: heavy
            ? 'linear-gradient(to bottom, transparent, rgba(160,200,255,0.65))'
            : 'linear-gradient(to bottom, transparent, rgba(174,214,241,0.55))',
          animation: `rain-fall ${d.dur} linear ${d.delay} infinite`,
          willChange: 'transform',
          opacity: d.op,
        }} />
      ))}
    </div>
  );
});

const SnowBackground = memo(() => (
  <div className="abs-fill" style={{ overflow: 'hidden' }}>
    {SNOW_FLAKES.map(f => (
      <div key={f.id} style={{
        position: 'absolute', left: f.left, top: -10,
        animation: `snow-sway ${f.swayDur} ease-in-out ${f.swayDelay} infinite alternate`,
        willChange: 'transform',
      }}>
        <div style={{
          width: f.size, height: f.size, borderRadius: '50%',
          background: 'rgba(220,235,255,0.9)',
          animation: `snow-fall ${f.dur} linear ${f.delay} infinite`,
          opacity: f.op,
          boxShadow: '0 0 2px rgba(200,220,255,0.5)',
          willChange: 'transform, opacity',
        }} />
      </div>
    ))}
    {/* Cold blue-white ambient */}
    <div style={{
      position: 'absolute', inset: 0,
      background: 'linear-gradient(to bottom, rgba(80,110,200,0.04), transparent 50%)',
    }} />
  </div>
));

// Lightning flash — receives key so React remounts & replays the animation
const LightningFlash = memo(({ flashKey }: { flashKey: number }) => (
  <div
    key={flashKey}
    style={{
      position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 2,
      background: 'rgba(200,220,255,0.18)',
      animation: 'lightning-flash 0.55s ease-out forwards',
    }}
  />
));

// ── Skeleton ────────────────────────────────────────────────────────────────────

function Skel({ className }: { className?: string }) {
  return <div className={`skeleton ${className ?? ''}`} />;
}

// ── All CSS ─────────────────────────────────────────────────────────────────────

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@200;300;400;500;600;700&family=Space+Mono:wght@400;700&display=swap');

.weather-dashboard {
  --bg: #070B14;
  --accent: #5B8DEF;
  --accent-secondary: #A78BFA;
  font-family: 'Outfit', sans-serif;
}

.abs-fill { position: absolute; inset: 0; pointer-events: none; }

.glass-panel {
  background: rgba(255,255,255,0.03);
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  border: 1px solid rgba(255,255,255,0.06);
  border-radius: 24px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.24), inset 0 1px 0 rgba(255,255,255,0.04);
  transition: all 400ms cubic-bezier(0.34,1.56,0.64,1);
}
.glass-panel.hoverable:hover {
  background: rgba(255,255,255,0.05);
  transform: translateY(-4px) scale(1.01);
  border-color: rgba(91,141,239,0.2);
  box-shadow: 0 16px 40px rgba(91,141,239,0.12), inset 0 1px 0 rgba(255,255,255,0.1);
}

.hero-panel {
  border: 1px solid rgba(255,255,255,0.10);
  position: relative;
  overflow: hidden;
  transition: background 1.6s ease;
}
.hero-panel::before {
  content: '';
  position: absolute; top:0;left:0;right:0;bottom:0;
  background: radial-gradient(circle at 60% 0%, rgba(91,141,239,0.15), transparent 50%);
  pointer-events: none;
}

.logo-text { font-family:'Space Mono',monospace; letter-spacing:-0.04em; }

.temp-text {
  font-size: clamp(4rem, 7vw, 6.25rem);
  font-weight: 200;
  letter-spacing: -0.04em;
  line-height: 1;
}

.label-text {
  font-size: 0.65rem; letter-spacing: 0.15em; text-transform: uppercase;
  color: rgba(240,244,255,0.45); font-weight: 600;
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

.hide-scrollbar::-webkit-scrollbar { display: none; }
.hide-scrollbar { -ms-overflow-style:none; scrollbar-width:none; }

.skeleton {
  background: linear-gradient(90deg, rgba(255,255,255,0.04) 25%, rgba(255,255,255,0.09) 50%, rgba(255,255,255,0.04) 75%);
  background-size: 400px 100%;
  animation: shimmer 1.5s infinite;
  border-radius: 10px;
}

/* ── Keyframes ── */

@keyframes shimmer {
  0%   { background-position: -400px 0; }
  100% { background-position:  400px 0; }
}

/* Sunny */
@keyframes sun-rotate  { to { transform: rotate(360deg); } }
@keyframes sun-pulse   {
  0%,100% { box-shadow: 0 0 60px rgba(255,180,0,0.7), 0 0 120px rgba(255,120,0,0.4), 0 0 240px rgba(255,80,0,0.2); transform: scale(1); }
  50%     { box-shadow: 0 0 80px rgba(255,200,0,0.9), 0 0 160px rgba(255,140,0,0.5), 0 0 300px rgba(255,80,0,0.25); transform: scale(1.04); }
}
@keyframes sunny-breathe {
  0%,100% { opacity:1; transform: translateX(-50%) scale(1); }
  50%     { opacity:0.7; transform: translateX(-50%) scale(1.08); }
}

/* Night */
@keyframes star-twinkle {
  0%,100% { opacity:1; transform:scale(1); }
  50%     { opacity:0.15; transform:scale(0.6); }
}
@keyframes moon-glow {
  0%,100% { box-shadow:0 0 30px rgba(180,210,255,0.45), 0 0 80px rgba(140,180,255,0.18); }
  50%     { box-shadow:0 0 50px rgba(200,225,255,0.65), 0 0 120px rgba(160,200,255,0.28); }
}
@keyframes shooting-star {
  0%   { transform:translateX(0) translateY(0) rotate(-30deg); opacity:0; }
  5%   { opacity:1; }
  50%  { transform:translateX(200px) translateY(60px) rotate(-30deg); opacity:0.6; }
  60%  { opacity:0; }
  100% { transform:translateX(200px) translateY(60px) rotate(-30deg); opacity:0; }
}

/* Clouds */
@keyframes cloud-drift-0 { from { transform:translateX(-120%); } to { transform:translateX(120vw); } }
@keyframes cloud-drift-1 { from { transform:translateX(120vw); } to { transform:translateX(-120%); } }

/* Fog */
@keyframes fog-drift-r {
  0%,100% { transform:translateX(0); }
  50%     { transform:translateX(60px); }
}
@keyframes fog-drift-l {
  0%,100% { transform:translateX(0); }
  50%     { transform:translateX(-60px); }
}

/* Rain */
@keyframes rain-fall {
  from { transform:translateY(0) translateX(0); }
  to   { transform:translateY(110vh) translateX(-22px); }
}

/* Snow */
@keyframes snow-fall {
  0%   { transform:translateY(0); opacity:0; }
  8%   { opacity:1; }
  92%  { opacity:0.8; }
  100% { transform:translateY(108vh); opacity:0; }
}
@keyframes snow-sway {
  from { transform:translateX(0); }
  to   { transform:translateX(var(--sw, 24px)); }
}

/* Lightning */
@keyframes lightning-flash {
  0%   { opacity:0; }
  8%   { opacity:1; }
  18%  { opacity:0; }
  25%  { opacity:0.7; }
  35%  { opacity:0; }
  100% { opacity:0; }
}

/* Existing animations */
@keyframes spin-slow  { from { transform:rotate(0deg); } to { transform:rotate(360deg); } }
@keyframes pulse-glow {
  0%,100% { filter:drop-shadow(0 0 15px rgba(91,141,239,0.3)); }
  50%     { filter:drop-shadow(0 0 35px rgba(91,141,239,0.6)); }
}
@keyframes float {
  0%,100% { transform:translateX(0) translateY(0); }
  50%     { transform:translateX(8px) translateY(-4px); }
}
@keyframes fade-in-up {
  from { opacity:0; transform:translateY(20px); }
  to   { opacity:1; transform:translateY(0); }
}
@keyframes spin { to { transform:rotate(360deg); } }

.animate-spin-slow  { animation:spin-slow   20s linear      infinite; }
.animate-pulse-glow { animation:pulse-glow   4s ease-in-out  infinite; }
.animate-float      { animation:float         6s ease-in-out  infinite; }
.loader-spin        { animation:spin        0.8s linear       infinite; }

.stagger-1 { animation:fade-in-up 0.6s cubic-bezier(0.2,0.8,0.2,1) 0.00s forwards; opacity:0; }
.stagger-2 { animation:fade-in-up 0.6s cubic-bezier(0.2,0.8,0.2,1) 0.10s forwards; opacity:0; }
.stagger-3 { animation:fade-in-up 0.6s cubic-bezier(0.2,0.8,0.2,1) 0.15s forwards; opacity:0; }
.stagger-4 { animation:fade-in-up 0.6s cubic-bezier(0.2,0.8,0.2,1) 0.20s forwards; opacity:0; }

/* ── Light mode overrides ─────────────────────────────────────────────────── */
.weather-dashboard.light-mode { color: #0d1a2d; }

/* Flip all white text to near-black */
.weather-dashboard.light-mode [class*="text-white"] { color: rgba(13,26,45,0.88) !important; }

/* Restore specific coloured tokens that must stay */
.weather-dashboard.light-mode .text-yellow-300   { color: #d97706 !important; }
.weather-dashboard.light-mode .text-blue-200     { color: #4c6090 !important; }
.weather-dashboard.light-mode [class*="text-emerald"]  { color: #16a34a !important; }
.weather-dashboard.light-mode [class*="text-\\[\\#5B8DEF\\]"]   { color: #2a5cbf !important; }
.weather-dashboard.light-mode [class*="text-\\[\\#A78BFA\\]"]   { color: #7c5cc8 !important; }

/* Flip dark backgrounds on interactive hover slots */
.weather-dashboard.light-mode [class*="bg-white\\/10"] { background-color: rgba(13,26,45,0.07) !important; }
.weather-dashboard.light-mode [class*="bg-white\\/5"]  { background-color: rgba(13,26,45,0.04) !important; }
.weather-dashboard.light-mode [class*="border-white\\/20"] { border-color: rgba(13,26,45,0.12) !important; }
.weather-dashboard.light-mode [class*="border-white\\/10"] { border-color: rgba(13,26,45,0.08) !important; }
.weather-dashboard.light-mode [class*="bg-white\\/80"]  { background-color: rgba(13,26,45,0.55) !important; }

/* Glass panels */
.weather-dashboard.light-mode .glass-panel {
  background: rgba(255,255,255,0.70) !important;
  border-color: rgba(13,26,45,0.07) !important;
  box-shadow: 0 8px 32px rgba(13,26,45,0.07), inset 0 1px 0 rgba(255,255,255,0.9) !important;
}
.weather-dashboard.light-mode .glass-panel.hoverable:hover {
  background: rgba(255,255,255,0.88) !important;
  border-color: rgba(91,141,239,0.22) !important;
  box-shadow: 0 16px 40px rgba(91,141,239,0.13), inset 0 1px 0 rgba(255,255,255,1) !important;
}
.weather-dashboard.light-mode .hero-panel::before {
  background: radial-gradient(circle at 60% 0%, rgba(91,141,239,0.07), transparent 50%) !important;
}

/* Pills (search bar, buttons) */
.weather-dashboard.light-mode .glass-pill {
  background: rgba(13,26,45,0.05) !important;
  border-color: rgba(13,26,45,0.10) !important;
}
.weather-dashboard.light-mode .glass-pill:focus-within,
.weather-dashboard.light-mode .glass-pill:hover {
  background: rgba(13,26,45,0.09) !important;
  border-color: rgba(13,26,45,0.18) !important;
}

/* Label and input */
.weather-dashboard.light-mode .label-text { color: rgba(13,26,45,0.40) !important; }
.weather-dashboard.light-mode input { color: #0d1a2d !important; }
.weather-dashboard.light-mode input::placeholder { color: rgba(13,26,45,0.30) !important; }

/* Skeleton shimmer — dark shimmer on light bg */
.weather-dashboard.light-mode .skeleton {
  background: linear-gradient(90deg, rgba(13,26,45,0.06) 25%, rgba(13,26,45,0.13) 50%, rgba(13,26,45,0.06) 75%) !important;
  background-size: 400px 100% !important;
}

/* Tone down weather particle layers on light bg */
.weather-dashboard.light-mode .abs-fill { opacity: 0.45; }
`;

// ── Main Component ─────────────────────────────────────────────────────────────

const API_KEY = (import.meta as any).env.VITE_WEATHERAPI_KEY as string;

export default function Dashboard() {
  const [query, setQuery]       = useState('');
  const [weather, setWeather]   = useState<WeatherData | null>(null);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState<'not_found' | 'network' | null>(null);
  const [locLoading, setLocLoading] = useState(false);
  const [flashKey, setFlashKey] = useState(0);
  const [isDark, setIsDark]     = useState(true);
  const [page, setPage]         = useState<'dashboard' | 'weatherwise'>('dashboard');
  const inputRef = useRef<HTMLInputElement>(null);

  const fetchWeather = useCallback(async (q: string) => {
    setLoading(true); setError(null);
    try {
      const res = await fetch(
        `https://api.weatherapi.com/v1/forecast.json?key=${API_KEY}&q=${encodeURIComponent(q)}&days=3&aqi=yes&alerts=no`
      );
      if (res.status === 400 || res.status === 404) {
        const body = await res.json().catch(() => ({}));
        setError(body?.error?.code === 1006 || res.status === 400 ? 'not_found' : 'network');
        setWeather(null); return;
      }
      if (!res.ok) throw new Error('network');
      setWeather(await res.json());
    } catch { setError('network'); setWeather(null); }
    finally { setLoading(false); }
  }, []);

  const requestLocation = useCallback(() => {
    if (!navigator.geolocation) { fetchWeather('Tokyo'); return; }
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      p => { setLocLoading(false); fetchWeather(`${p.coords.latitude},${p.coords.longitude}`); },
      () => { setLocLoading(false); if (!weather) fetchWeather('Tokyo'); },
      { timeout: 6000 }
    );
  }, [fetchWeather, weather]);

  useEffect(() => { requestLocation(); }, []); // eslint-disable-line

  // Lightning scheduler
  const cur     = weather?.current;
  const theme   = cur ? getWeatherTheme(cur.condition.code, cur.is_day === 1) : 'default';

  useEffect(() => {
    if (theme !== 'thunder') return;
    let t: ReturnType<typeof setTimeout>;
    const schedule = () => {
      t = setTimeout(() => { setFlashKey(k => k + 1); schedule(); }, 1800 + Math.random() * 4500);
    };
    t = setTimeout(() => { setFlashKey(k => k + 1); schedule(); }, 1000 + Math.random() * 2000);
    return () => clearTimeout(t);
  }, [theme]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault(); const q = query.trim(); if (q) fetchWeather(q);
  };

  // ── WeatherWise page ──
  if (page === 'weatherwise') {
    return <WeatherWise weather={weather} isDark={isDark} setIsDark={setIsDark} onBack={() => setPage('dashboard')} />;
  }

  const isLoading = loading || locLoading;
  const loc       = weather?.location;
  const forecast  = weather?.forecast;
  const today     = forecast?.forecastday[0];
  const uvInfo    = cur ? getUVInfo(cur.uv) : null;
  const aqiInfo   = getAQIInfo(cur?.air_quality?.['us-epa-index'] ?? 1);
  const slots     = forecast ? get24HourSlots(forecast) : [];
  const sunrise   = splitTime(today?.astro.sunrise ?? '');
  const sunset    = splitTime(today?.astro.sunset ?? '');
  const localTime = loc?.localtime ? new Date(loc.localtime).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }) : '';
  const localDate = loc?.localtime ? new Date(loc.localtime).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) : '';

  return (
    <div className={`weather-dashboard min-h-[100dvh] w-full text-[#F0F4FF] selection:bg-[#5B8DEF]/30${!isDark ? ' light-mode' : ''}`} style={{
      backgroundColor: isDark ? PAGE_BG[theme] : PAGE_BG_LIGHT[theme],
      transition: 'background-color 0.5s ease',
      position: 'relative',
    }}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {/* ── Fixed weather background layer ── */}
      <div style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none', overflow: 'hidden' }}>
        {/* Ambient page glow */}
        <div style={{ position: 'absolute', inset: 0, background: isDark ? PAGE_GLOW[theme] : PAGE_GLOW_LIGHT[theme], transition: 'background 0.5s ease' }} />
        {/* Theme-specific animated atmosphere */}
        {theme === 'sunny'       && <SunnyBackground />}
        {theme === 'clear-night' && <NightBackground />}
        {theme === 'cloudy'      && <CloudyBackground />}
        {theme === 'foggy'       && <FoggyBackground />}
        {(theme === 'rain' || theme === 'thunder') && <RainBackground heavy={theme === 'thunder'} />}
        {theme === 'snow'        && <SnowBackground />}
        {/* Lightning flash overlay */}
        {theme === 'thunder' && flashKey > 0 && <LightningFlash flashKey={flashKey} />}
      </div>
      {/* ── Navbar ── */}
      <nav style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 50, height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 40px', background: isDark ? 'rgba(7,11,20,0.60)' : 'rgba(232,237,248,0.80)', backdropFilter: 'blur(20px)', borderBottom: isDark ? '1px solid rgba(255,255,255,0.05)' : '1px solid rgba(13,26,45,0.08)', transition: 'background 0.5s ease, border-color 0.5s ease' }}>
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
            {loading
              ? <Loader2 className="w-4 h-4 text-[#5B8DEF] mr-3 loader-spin flex-shrink-0" />
              : <Search className="w-4 h-4 text-white/40 mr-3 flex-shrink-0" />}
            <input
              ref={inputRef} type="text" value={query}
              onChange={e => setQuery(e.target.value)} placeholder="Search city..."
              className="bg-transparent border-none outline-none text-sm text-white placeholder:text-white/30 w-full font-medium opacity-[0.9]"
            />
            {query && (
              <button type="button" onClick={() => { setQuery(''); inputRef.current?.focus(); }} className="ml-2 text-white/30 hover:text-white/60 transition-colors flex-shrink-0">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </form>
        <div className="flex items-center gap-2 sm:gap-4">
          <button onClick={requestLocation} disabled={locLoading} title="Use current location"
            className="w-10 h-10 rounded-full glass-pill flex items-center justify-center text-white/70 hover:text-white group disabled:opacity-40 transition-all">
            {locLoading ? <Loader2 className="w-4 h-4 loader-spin" /> : <LocateFixed className="w-4 h-4 group-hover:scale-110 transition-transform duration-300" />}
          </button>
          <button
            onClick={() => setIsDark(d => !d)}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-10 h-10 rounded-full glass-pill items-center justify-center text-white/70 hover:text-white group hidden sm:flex transition-all duration-300"
          >
            {isDark
              ? <Sun  className="w-4 h-4 group-hover:rotate-45  transition-transform duration-500" />
              : <Moon className="w-4 h-4 group-hover:-rotate-12 transition-transform duration-500" />}
          </button>
          <button
            onClick={() => setPage('weatherwise')}
            className="h-10 px-4 rounded-full glass-pill flex items-center gap-2 text-white/90 hover:text-white hover:border-[#5B8DEF]/50 hover:shadow-[0_0_15px_rgba(91,141,239,0.2)] transition-all duration-300"
          >
            <Sparkles className="w-4 h-4 text-[#5B8DEF]" />
            <span className="text-sm font-medium hidden sm:block">Weather AI</span>
          </button>
        </div>
      </nav>
      {/* ── Main ── */}
      <main style={{ position: 'relative', zIndex: 10 }} className="pt-24 pb-12 px-4 sm:px-6 lg:px-10 max-w-7xl mx-auto flex flex-col gap-6">

        {/* Error states */}
        {error === 'not_found' && (
          <div className="glass-panel p-10 flex flex-col items-center gap-4 text-center stagger-1">
            <AlertCircle className="w-12 h-12 text-[#f87171]/80" />
            <div>
              <h3 className="text-lg font-semibold text-white mb-1">City not found</h3>
              <p className="text-white/50 text-sm max-w-xs">We couldn't find "{query}". Try a different city name.</p>
            </div>
            <button onClick={() => { setError(null); setQuery(''); inputRef.current?.focus(); }} className="glass-pill px-5 py-2 text-sm text-white/80 hover:text-white transition-colors mt-2">Try again</button>
          </div>
        )}
        {error === 'network' && (
          <div className="glass-panel p-10 flex flex-col items-center gap-4 text-center stagger-1">
            <AlertCircle className="w-12 h-12 text-[#fb923c]/80" />
            <div>
              <h3 className="text-lg font-semibold text-white mb-1">Connection error</h3>
              <p className="text-white/50 text-sm max-w-xs">Failed to load weather data. Please check your connection.</p>
            </div>
            <button onClick={() => fetchWeather(loc?.name ?? 'Tokyo')} className="glass-pill px-5 py-2 text-sm text-white/80 hover:text-white transition-colors mt-2">Retry</button>
          </div>
        )}

        {/* Dashboard grid */}
        {!error && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

            {/* ── Left col ── */}
            <div className="lg:col-span-5 flex flex-col gap-6">

              {/* Hero */}
              <div className="glass-panel hoverable hero-panel p-8 sm:p-10 flex flex-col justify-between min-h-[420px] stagger-1"
                style={{ background: isDark ? HERO_GRADIENT[theme] : HERO_GRADIENT_LIGHT[theme] }}>
                {isLoading && !cur ? (
                  <div className="flex flex-col gap-4 h-full justify-between">
                    <div className="flex flex-col gap-3"><Skel className="h-10 w-44" /><Skel className="h-5 w-24" /></div>
                    <div className="flex flex-col gap-3 mt-auto"><Skel className="h-24 w-32" /><Skel className="h-7 w-48 mt-1" /></div>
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

                    {/* Floating icon illustration */}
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
                      <div className="temp-text animate-pulse-glow text-white tracking-tighter">{Math.round(cur?.temp_c ?? 0)}°</div>
                      <div className="flex items-baseline gap-4 mt-2 flex-wrap">
                        <h2 className="text-2xl font-semibold">{cur?.condition.text}</h2>
                        <span className="text-white/50 text-sm font-medium">Feels like {Math.round(cur?.feelslike_c ?? 0)}°C</span>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* 3-day forecast */}
              <div className="glass-panel hoverable p-6 stagger-3 flex-1">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="label-text flex items-center gap-2"><Navigation className="w-3.5 h-3.5" /> 3-Day Forecast</h3>
                </div>
                <div className="flex flex-col gap-4">
                  {isLoading && !weather ? (
                    Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="flex items-center gap-4">
                        <Skel className="h-4 w-10" /><Skel className="h-5 w-5 rounded-full" /><Skel className="h-2 flex-1" /><Skel className="h-4 w-8" />
                      </div>
                    ))
                  ) : (
                    weather?.forecast.forecastday.map((day, i) => {
                      const DayIcon = getWeatherIcon(day.day.condition.code, true);
                      return (
                        <div key={day.date} className="flex items-center gap-4 group cursor-pointer">
                          <span className={`w-12 text-sm font-medium ${i === 0 ? 'text-white' : 'text-white/60 group-hover:text-white transition-colors'}`}>{getDayName(day.date, i)}</span>
                          <DayIcon className="w-5 h-5 text-white/70" strokeWidth={1.5} />
                          <div className="flex-1 flex items-center gap-3">
                            <span className="text-white/50 text-xs w-6 text-right">{Math.round(day.day.mintemp_c)}°</span>
                            <div className="h-1.5 flex-1 bg-white/5 rounded-full overflow-hidden relative">
                              <div className="absolute h-full rounded-full bg-gradient-to-r from-[#5B8DEF]/40 to-[#A78BFA]/80"
                                style={{ left: `${Math.max(0,(day.day.mintemp_c+10)*2)}%`, right: `${Math.max(0,100-(day.day.maxtemp_c+10)*2)}%` }} />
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

            {/* ── Right col ── */}
            <div className="lg:col-span-7 flex flex-col gap-6">

              {/* 24-hr forecast */}
              <div className="glass-panel hoverable p-6 stagger-2">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="label-text flex items-center gap-2"><Activity className="w-3.5 h-3.5" /> 24-Hour Forecast</h3>
                </div>
                <div className="flex overflow-x-auto hide-scrollbar gap-4 pb-2 -mx-2 px-2">
                  {isLoading && !weather ? (
                    Array.from({ length: 8 }).map((_, i) => (
                      <div key={i} className="flex flex-col items-center gap-3 min-w-[72px] p-3">
                        <Skel className="h-3 w-10" /><Skel className="h-6 w-6 rounded-full" /><Skel className="h-4 w-8" />
                      </div>
                    ))
                  ) : (
                    slots.map((slot, i) => {
                      const SI = getWeatherIcon(slot.code, slot.isDay);
                      return (
                        <div key={i} className={`flex flex-col items-center gap-3 min-w-[72px] p-3 rounded-2xl transition-all duration-300 ${slot.active ? 'bg-white/10 border border-white/20 shadow-[0_4px_20px_rgba(255,255,255,0.05)] scale-105' : 'hover:bg-white/5 border border-transparent'}`}>
                          <span className={`text-xs font-semibold ${slot.active ? 'text-white' : 'text-white/60'}`}>{slot.time}</span>
                          <SI className={`w-6 h-6 ${slot.active ? 'text-white' : 'text-white/70'}`} strokeWidth={1.5} />
                          <span className={`text-base font-medium ${slot.active ? 'text-white' : 'text-white/90'}`}>{slot.temp}°</span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* 3×3 metric grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-6 stagger-4">

                {/* Humidity */}
                <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                  <div className="flex items-center gap-2 text-white/50"><Droplets className="w-4 h-4" /><span className="label-text">Humidity</span></div>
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

                {/* Wind */}
                <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                  <div className="flex items-center gap-2 text-white/50"><Wind className="w-4 h-4" /><span className="label-text">Wind</span></div>
                  {isLoading && !cur ? <Skel className="h-9 w-24" /> : (
                    <div>
                      <div className="text-3xl font-semibold mb-1">{Math.round(cur?.wind_kph ?? 0)}<span className="text-xl text-white/50"> km/h</span></div>
                      <div className="text-xs text-white/50 mt-2">Direction: {cur?.wind_dir}</div>
                    </div>
                  )}
                  <div className="mt-auto flex items-center justify-center h-12 w-12 rounded-full border border-white/10 mx-auto relative">
                    <div className="absolute inset-2 border border-white/5 rounded-full" />
                    <Navigation className="w-4 h-4 text-[#A78BFA] transition-transform duration-700" fill="currentColor"
                      style={{ transform: `rotate(${windDirToDeg(cur?.wind_dir ?? 'N')}deg)` }} />
                  </div>
                </div>

                {/* Rain prob */}
                <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                  <div className="flex items-center gap-2 text-white/50"><Umbrella className="w-4 h-4" /><span className="label-text">Rain Prob.</span></div>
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
                  <div className="flex items-center gap-2 text-white/50"><Gauge className="w-4 h-4" /><span className="label-text">Pressure</span></div>
                  {isLoading && !cur ? <Skel className="h-9 w-24" /> : (
                    <div>
                      <div className="text-3xl font-semibold mb-1">{cur?.pressure_mb}<span className="text-xl text-white/50"> hPa</span></div>
                      <div className="text-xs text-emerald-400/80 mt-2">{getPressureLabel(cur?.pressure_mb ?? 1013)}</div>
                    </div>
                  )}
                </div>

                {/* Visibility */}
                <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                  <div className="flex items-center gap-2 text-white/50"><Eye className="w-4 h-4" /><span className="label-text">Visibility</span></div>
                  {isLoading && !cur ? <Skel className="h-9 w-24" /> : (
                    <div>
                      <div className="text-3xl font-semibold mb-1">{Math.round(cur?.vis_km ?? 0)}<span className="text-xl text-white/50"> km</span></div>
                      <div className="text-xs text-white/50 mt-2">{getVisibilityLabel(cur?.vis_km ?? 10)}</div>
                    </div>
                  )}
                </div>

                {/* UV */}
                <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                  <div className="flex items-center gap-2 text-white/50"><Sun className="w-4 h-4" /><span className="label-text">UV Index</span></div>
                  {isLoading && !cur ? <Skel className="h-9 w-24" /> : (
                    <div>
                      <div className="text-3xl font-semibold mb-1">{Math.round(cur?.uv ?? 0)}</div>
                      <div className="text-xs mt-2" style={{ color: uvInfo?.color }}>{uvInfo?.label}</div>
                    </div>
                  )}
                  <div className="mt-auto h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-green-400 via-yellow-400 to-red-500 rounded-full transition-all duration-700" style={{ width: `${Math.min(((cur?.uv ?? 0)/11)*100,100)}%` }} />
                  </div>
                </div>

                {/* AQI */}
                <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                  <div className="flex items-center gap-2 text-white/50"><Activity className="w-4 h-4" /><span className="label-text">Air Quality</span></div>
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
                    <div className="h-full rounded-full transition-all duration-700" style={{ width: `${aqiInfo.pct}%`, backgroundColor: aqiInfo.color, boxShadow: `0 0 8px ${aqiInfo.color}80` }} />
                  </div>
                </div>

                {/* Sunrise */}
                <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                  <div className="flex items-center gap-2 text-white/50"><Sun className="w-4 h-4" /><span className="label-text">Sunrise</span></div>
                  {isLoading && !today ? <Skel className="h-9 w-24" /> : (
                    <div className="mt-2">
                      <div className="text-3xl font-semibold mb-1">{sunrise.hm}<span className="text-xl text-white/50"> {sunrise.ampm}</span></div>
                      <div className="text-xs text-white/50 mt-2">Sunset: {today?.astro.sunset}</div>
                    </div>
                  )}
                </div>

                {/* Sunset */}
                <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                  <div className="flex items-center gap-2 text-white/50"><Sunset className="w-4 h-4" /><span className="label-text">Sunset</span></div>
                  {isLoading && !today ? <Skel className="h-9 w-24" /> : (
                    <div className="mt-2">
                      <div className="text-3xl font-semibold mb-1">{sunset.hm}<span className="text-xl text-white/50"> {sunset.ampm}</span></div>
                      <div className="text-xs text-white/50 mt-2">Sunrise: {today?.astro.sunrise}</div>
                    </div>
                  )}
                </div>

              </div>{/* /metric grid */}
            </div>{/* /right col */}
          </div>
        )}

        {/* Full-page initial loader */}
        {isLoading && !weather && !error && (
          <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 pointer-events-none" style={{ paddingTop: 64 }}>
            <Loader2 className="w-10 h-10 text-[#5B8DEF] loader-spin" />
            <p className="text-white/40 text-sm tracking-wide">{locLoading ? 'Detecting your location…' : 'Loading weather…'}</p>
          </div>
        )}

      </main>
    </div>
  );
}
