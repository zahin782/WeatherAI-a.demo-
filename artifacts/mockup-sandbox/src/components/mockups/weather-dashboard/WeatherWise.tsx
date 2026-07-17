import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  ArrowLeft, Sparkles, Send, Sun, Moon, Droplets, Wind, Eye,
  Activity, CloudRain, Cloud, MapPin, Gauge,
  Navigation, CloudFog, CloudLightning,
} from 'lucide-react';

// ── Types ───────────────────────────────────────────────────────────────────────
interface Condition { code: number; text: string }
interface ForecastDay {
  date: string;
  day: { mintemp_c: number; maxtemp_c: number; daily_chance_of_rain: number; condition: Condition };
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
type WeatherTheme = 'sunny' | 'clear-night' | 'cloudy' | 'foggy' | 'rain' | 'thunder' | 'snow' | 'default';

interface ChatMessage {
  id: string;
  role: 'user' | 'ai';
  text: string;
  time: Date;
}

export interface WeatherWiseProps {
  weather: WeatherData | null;
  isDark: boolean;
  setIsDark: React.Dispatch<React.SetStateAction<boolean>>;
  onBack: () => void;
}

// ── Colour maps (mirrors Dashboard) ────────────────────────────────────────────
const PAGE_BG: Record<WeatherTheme, string> = {
  'sunny': '#160800', 'clear-night': '#010209', 'cloudy': '#0c1118',
  'foggy': '#0b1410', 'rain': '#040c1c', 'thunder': '#020307',
  'snow':  '#080e1c', 'default': '#070B14',
};
const PAGE_BG_LIGHT: Record<WeatherTheme, string> = {
  'sunny': '#fff6e0', 'clear-night': '#e8eef8', 'cloudy': '#e8edf4',
  'foggy': '#e8f0ec', 'rain': '#e0e8f5', 'thunder': '#e4e4f0',
  'snow':  '#e8edf8', 'default': '#edf1f8',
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
const PAGE_GLOW_LIGHT: Record<WeatherTheme, string> = {
  'sunny':       'radial-gradient(ellipse 80% 40% at 50% -5%, rgba(255,160,0,0.14) 0%, transparent 70%)',
  'clear-night': 'radial-gradient(ellipse 60% 30% at 70% 10%, rgba(80,110,180,0.09) 0%, transparent 60%)',
  'cloudy':      'radial-gradient(ellipse 70% 30% at 50% 0%, rgba(80,100,140,0.08) 0%, transparent 60%)',
  'foggy':       'radial-gradient(ellipse 70% 30% at 50% 20%, rgba(60,130,90,0.07) 0%, transparent 60%)',
  'rain':        'radial-gradient(ellipse 60% 25% at 50% 0%, rgba(40,80,180,0.10) 0%, transparent 60%)',
  'thunder':     'radial-gradient(ellipse 60% 25% at 50% 0%, rgba(60,40,120,0.09) 0%, transparent 60%)',
  'snow':        'radial-gradient(ellipse 60% 25% at 50% 0%, rgba(80,120,200,0.08) 0%, transparent 60%)',
  'default':     'radial-gradient(ellipse 60% 30% at 50% 0%, rgba(91,141,239,0.09) 0%, transparent 60%)',
};

// ── Theme & helper fns ──────────────────────────────────────────────────────────
function getWeatherTheme(code: number, isDay: boolean): WeatherTheme {
  if (code === 1000) return isDay ? 'sunny' : 'clear-night';
  if ([1003, 1006, 1009].includes(code)) return isDay ? 'cloudy' : 'clear-night';
  if ([1030, 1135, 1147].includes(code)) return 'foggy';
  if ([1087, 1273, 1276, 1279, 1282].includes(code)) return 'thunder';
  if ([1063,1150,1153,1168,1171,1180,1183,1186,1189,1192,1195,1198,1201,1240,1243,1246].includes(code)) return 'rain';
  if ([1066,1114,1117,1210,1213,1216,1219,1222,1225,1255,1258,1261,1264].includes(code)) return 'snow';
  return isDay ? 'sunny' : 'clear-night';
}
function getWeatherIcon(code: number, isDay: boolean) {
  if (code === 1000) return isDay ? Sun : Moon;
  if ([1003].includes(code)) return CloudFog;
  if ([1006, 1009].includes(code)) return Cloud;
  if ([1030, 1135, 1147].includes(code)) return CloudFog;
  if ([1087, 1273, 1276, 1279, 1282].includes(code)) return CloudLightning;
  if ([1066,1114,1117,1210,1213,1216,1219,1222,1225,1255,1258].includes(code)) return Cloud;
  return CloudRain;
}
function getAQIInfo(i: number): { label: string; color: string } {
  return ({ 1: { label: 'Good', color: '#4ade80' }, 2: { label: 'Moderate', color: '#facc15' },
    3: { label: 'Unhealthy (Sensitive)', color: '#fb923c' }, 4: { label: 'Unhealthy', color: '#f87171' },
    5: { label: 'Very Unhealthy', color: '#c084fc' }, 6: { label: 'Hazardous', color: '#be123c' },
  } as Record<number, { label: string; color: string }>)[i] ?? { label: 'N/A', color: '#8b949e' };
}
function getDayLabel(dateStr: string, i: number) {
  if (i === 0) return 'Today';
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' });
}
function fmtTime(d: Date) {
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}

// ── Suggested prompts ───────────────────────────────────────────────────────────
const PROMPTS = [
  { icon: CloudRain,  text: 'Will it rain today?',       key: 'rain'    },
  { icon: Sun,        text: 'What should I wear?',       key: 'wear'    },
  { icon: Activity,   text: 'Air quality report',         key: 'aqi'     },
  { icon: Navigation, text: 'Best time to go outside?',  key: 'outside' },
  { icon: Eye,        text: 'UV & sun safety today',     key: 'uv'      },
  { icon: Wind,       text: "How's the wind today?",     key: 'wind'    },
];

// ── Mock AI response generator ──────────────────────────────────────────────────
function generateResponse(key: string, w: WeatherData): string {
  const { current: c, location: loc, forecast } = w;
  const today = forecast.forecastday[0];
  const city = loc.name;
  const temp = Math.round(c.temp_c);
  const feels = Math.round(c.feelslike_c);

  switch (key) {
    case 'rain': {
      const pct = today.day.daily_chance_of_rain;
      if (pct >= 70) return `Yes — there's a **${pct}%** chance of rain in **${city}** today.\n\nConditions are currently ${c.condition.text.toLowerCase()}. I'd strongly recommend carrying an umbrella and a light rain jacket. Planning indoor activities for the afternoon is a smart move too. 🌧️`;
      if (pct >= 40) return `There's a moderate **${pct}%** chance of rain in **${city}** today.\n\nIt's worth keeping an umbrella handy — showers could develop at any point. Check the hourly forecast closer to your plans. ⛅`;
      return `Good news! The chance of rain in **${city}** today is just **${pct}%** — quite unlikely.\n\nCurrent conditions are ${c.condition.text.toLowerCase()} and looking pleasant. No umbrella needed. Enjoy your day! ☀️`;
    }
    case 'wear': {
      let advice = '';
      if (temp < 5)       advice = 'Heavy winter coat, gloves, scarf, and thermal layers — it\'s freezing! 🧥❄️';
      else if (temp < 12) advice = 'A warm jacket or coat is a must. Layer with a sweater underneath. 🧤';
      else if (temp < 18) advice = 'A light jacket or hoodie will keep you comfortable. Jeans and a long-sleeve work well. 🧥';
      else if (temp < 24) advice = 'T-shirt weather! A light layer optional for the evening. 👕';
      else if (temp < 30) advice = 'Shorts and a breathable t-shirt are ideal. Light fabrics are your best friend. 🌞';
      else advice = 'Very hot — wear light, breathable clothing, stay hydrated, and avoid prolonged sun exposure. 🌡️';
      return `In **${city}** right now it's **${temp}°C**, feels like **${feels}°C** with ${c.condition.text.toLowerCase()}.\n\n**My recommendation:** ${advice}`;
    }
    case 'aqi': {
      const aq = c.air_quality;
      if (!aq) return `Air quality data isn't available for **${city}** right now.\n\nThis can happen in some regions. Try checking a local air quality monitor or app for detailed readings. 🌿`;
      const idx = aq['us-epa-index'];
      const { label, color: _c } = getAQIInfo(idx);
      const pm = Math.round(aq.pm2_5);
      const advices: Record<number, string> = {
        1: 'Air quality is excellent — perfect conditions for outdoor exercise, jogging, or simply enjoying the fresh air!',
        2: 'Air quality is acceptable for most people. Sensitive individuals (asthma, allergies) may notice mild effects.',
        3: 'Sensitive groups should limit prolonged outdoor exertion. Most healthy adults are unaffected.',
        4: 'Everyone may begin to experience health effects. Limit outdoor activities, especially intense exercise.',
        5: 'Unhealthy for everyone — avoid outdoor activities. If you must go out, wear an N95 mask.',
        6: 'Hazardous — avoid all outdoor exposure. Full protective measures required if you must go outside.',
      };
      return `**Air Quality in ${city}: ${label}**\n**PM2.5:** ${pm} µg/m³\n\n${advices[idx] ?? 'Data unavailable.'}`;
    }
    case 'outside': {
      const uv = c.uv;
      const rain = today.day.daily_chance_of_rain;
      if (uv <= 3 && rain < 30) return `**${city}** looks great for outdoor time today! UV is low (index ${uv}) and rain is unlikely (${rain}% chance).\n\nEarly morning or late afternoon give the most pleasant light and temperatures. Go enjoy it! 🌿`;
      if (uv >= 8) return `UV is **high today** (index ${uv}) in **${city}**.\n\n**Best windows:** before 10 AM or after 4 PM, when UV intensity drops significantly. If you go out mid-day — SPF 50+, a hat, and sunglasses are non-negotiable. ☀️`;
      if (rain >= 60) return `With a **${rain}% chance of rain** in **${city}** today, mornings tend to be drier.\n\nPlan outdoor activities before noon. Evenings may clear up — check the hourly forecast closer to the time. 🌂`;
      return `For **${city}** today — UV index is moderate (${uv}) and rain chance is ${rain}%.\n\nMorning or early evening are your best bets for comfortable outdoor time. Bring a light layer! 🌤️`;
    }
    case 'uv': {
      const uv = Math.round(c.uv);
      const levels: Record<string, { label: string; advice: string }> = {
        low:      { label: 'Low',        advice: 'No protection needed. Enjoy the outdoors freely — sunscreen is optional.' },
        moderate: { label: 'Moderate',   advice: 'Wear SPF 30+ for extended outdoor time. Sunglasses recommended.' },
        high:     { label: 'High',       advice: 'SPF 50+ sunscreen, a hat, and UV-blocking sunglasses strongly recommended. Seek shade at midday.' },
        vhigh:    { label: 'Very High',  advice: 'Full precautions required. Limit direct sun 10 AM – 4 PM. Reapply sunscreen every 2 hours.' },
        extreme:  { label: 'Extreme',    advice: 'Minimize all sun exposure. Even brief exposure can cause harm. Wear full protective clothing.' },
      };
      const key2 = uv <= 2 ? 'low' : uv <= 5 ? 'moderate' : uv <= 7 ? 'high' : uv <= 10 ? 'vhigh' : 'extreme';
      const { label, advice } = levels[key2];
      return `**UV Index in ${city}: ${uv} (${label})**\n\n${advice}`;
    }
    case 'wind': {
      const spd = Math.round(c.wind_kph);
      const dir = c.wind_dir;
      let feel = '';
      if      (spd < 10) feel = 'Calm — barely noticeable. Perfect for outdoor dining or relaxed activities.';
      else if (spd < 20) feel = 'Light breeze — pleasant and refreshing. No impact on daily plans.';
      else if (spd < 35) feel = 'Moderate wind — noticeable but manageable. Hold onto lightweight items!';
      else if (spd < 50) feel = 'Strong wind — secure outdoor furniture. Cycling or running may be challenging.';
      else               feel = 'Very strong winds — exercise caution outdoors. Some activities may not be advisable.';
      return `**Wind in ${city}:** ${spd} km/h from the ${dir}\n\n${feel}`;
    }
    default: {
      return `I'm **WeatherWise**, your weather companion for **${city}**!\n\nRight now it's **${temp}°C** with ${c.condition.text.toLowerCase()} — feels like ${feels}°C outside. Try one of the suggested prompts, or ask me anything about today's weather. I'm here to help! 🌤️`;
    }
  }
}

// ── CSS ─────────────────────────────────────────────────────────────────────────
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@200;300;400;500;600;700&family=Space+Mono:wght@400;700&display=swap');

.weatherwise {
  font-family: 'Outfit', sans-serif;
  --accent: #5B8DEF;
  --accent2: #A78BFA;
}
.ww-glass {
  background: rgba(255,255,255,0.04);
  backdrop-filter: blur(28px) saturate(160%);
  -webkit-backdrop-filter: blur(28px) saturate(160%);
  border: 1px solid rgba(255,255,255,0.07);
  border-radius: 20px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.04);
  transition: background 0.4s ease, border-color 0.4s ease;
}
.ww-pill {
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 9999px;
  backdrop-filter: blur(12px);
  transition: all 250ms ease;
}
.ww-pill:hover { background: rgba(255,255,255,0.09); border-color: rgba(255,255,255,0.15); }
.ww-label {
  font-size: 0.62rem; letter-spacing: 0.15em; text-transform: uppercase;
  color: rgba(240,244,255,0.40); font-weight: 600;
}
.ww-logo { font-family: 'Space Mono', monospace; letter-spacing: -0.04em; }

/* AI orb */
.ai-orb { position: relative; display: flex; align-items: center; justify-content: center; border-radius: 50%; }
.ai-orb-inner {
  background: linear-gradient(135deg, #3A6BE0 0%, #7C4DF0 100%);
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 0 20px rgba(91,141,239,0.5), 0 0 50px rgba(91,141,239,0.22);
  animation: ww-orb-glow 3s ease-in-out infinite;
  will-change: box-shadow;
  position: relative; z-index: 1;
}
.ai-orb-ring {
  position: absolute; border-radius: 50%;
  border: 1px solid rgba(91,141,239,0.22);
  animation: ww-ring-pulse 3s ease-in-out infinite;
  will-change: transform, opacity;
}
.ai-orb-ring-2 { animation-delay: 1s;   border-color: rgba(167,139,250,0.16); }
.ai-orb-ring-3 { animation-delay: 2s;   border-color: rgba(91,141,239,0.10); }

/* Bubbles */
.ww-msg { animation: ww-msg-in 0.32s cubic-bezier(0.2,0.8,0.2,1) forwards; opacity: 0; will-change: transform,opacity; }
.ww-bubble-ai {
  background: rgba(255,255,255,0.045);
  border: 1px solid rgba(255,255,255,0.08);
  border-bottom-left-radius: 6px !important;
  backdrop-filter: blur(24px);
}
.ww-bubble-user {
  background: rgba(91,141,239,0.15);
  border: 1px solid rgba(91,141,239,0.28);
  border-bottom-right-radius: 6px !important;
}

/* Typing dots */
.ww-dot {
  width: 7px; height: 7px; border-radius: 50%;
  background: rgba(240,244,255,0.45);
  animation: ww-dot-bounce 1.3s ease-in-out infinite;
  will-change: transform, opacity;
}
.ww-dot:nth-child(2) { animation-delay: 0.22s; }
.ww-dot:nth-child(3) { animation-delay: 0.44s; }

/* Prompt chips */
.ww-chip {
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 9999px;
  padding: 8px 16px;
  cursor: pointer;
  font-size: 0.81rem;
  font-family: 'Outfit', sans-serif;
  color: rgba(240,244,255,0.70);
  transition: all 220ms ease;
  white-space: nowrap;
  display: flex; align-items: center; gap: 7px;
  backdrop-filter: blur(12px);
}
.ww-chip:hover {
  background: rgba(91,141,239,0.14);
  border-color: rgba(91,141,239,0.35);
  color: #F0F4FF;
  transform: translateY(-2px);
  box-shadow: 0 4px 16px rgba(91,141,239,0.15);
}

/* Input */
.ww-textarea {
  background: transparent; border: none; outline: none; resize: none;
  font-family: 'Outfit', sans-serif; font-size: 0.94rem; line-height: 1.55;
  color: #F0F4FF; width: 100%; min-height: 24px; max-height: 140px;
}
.ww-textarea::placeholder { color: rgba(240,244,255,0.28); }

/* Scrollbar */
.ww-scroll::-webkit-scrollbar { display: none; }
.ww-scroll { -ms-overflow-style: none; scrollbar-width: none; }

/* Forecast rows */
.ww-frow { display: flex; align-items: center; gap: 10px; padding: 9px 0; border-bottom: 1px solid rgba(255,255,255,0.05); }
.ww-frow:last-child { border-bottom: none; }

/* Keyframes */
@keyframes ww-orb-glow {
  0%,100% { box-shadow: 0 0 20px rgba(91,141,239,0.5), 0 0 50px rgba(91,141,239,0.22); }
  50%      { box-shadow: 0 0 32px rgba(91,141,239,0.72), 0 0 80px rgba(91,141,239,0.32), 0 0 120px rgba(167,139,250,0.16); }
}
@keyframes ww-ring-pulse {
  0%,100% { transform: scale(1); opacity: 1; }
  50%     { transform: scale(1.14); opacity: 0.35; }
}
@keyframes ww-dot-bounce {
  0%,60%,100% { transform: translateY(0); opacity: 0.4; }
  30%          { transform: translateY(-7px); opacity: 1; }
}
@keyframes ww-msg-in {
  from { opacity: 0; transform: translateY(14px); }
  to   { opacity: 1; transform: translateY(0); }
}
@keyframes ww-shimmer {
  0%   { background-position: -400px 0; }
  100% { background-position:  400px 0; }
}
@keyframes ww-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes ww-dot-pulse {
  0%,100% { transform: scale(1); opacity: 1; }
  50%     { transform: scale(1.6); opacity: 0.5; }
}

/* Sidebar shimmer placeholders */
.ww-skel {
  border-radius: 8px;
  background: linear-gradient(90deg, rgba(255,255,255,0.04) 25%, rgba(255,255,255,0.09) 50%, rgba(255,255,255,0.04) 75%);
  background-size: 400px 100%;
  animation: ww-shimmer 1.5s infinite;
}

/* ── Light mode ── */
.weatherwise.light-mode { color: #0d1a2d; }
.weatherwise.light-mode [class*="text-white"] { color: rgba(13,26,45,0.88) !important; }

.weatherwise.light-mode .ww-glass {
  background: rgba(255,255,255,0.72) !important;
  border-color: rgba(13,26,45,0.07) !important;
  box-shadow: 0 8px 32px rgba(13,26,45,0.07), inset 0 1px 0 rgba(255,255,255,0.95) !important;
}
.weatherwise.light-mode .ww-pill {
  background: rgba(13,26,45,0.05) !important;
  border-color: rgba(13,26,45,0.10) !important;
}
.weatherwise.light-mode .ww-pill:hover {
  background: rgba(13,26,45,0.09) !important;
  border-color: rgba(13,26,45,0.17) !important;
}
.weatherwise.light-mode .ww-bubble-ai {
  background: rgba(255,255,255,0.76) !important;
  border-color: rgba(13,26,45,0.08) !important;
}
.weatherwise.light-mode .ww-bubble-user {
  background: rgba(91,141,239,0.14) !important;
  border-color: rgba(91,141,239,0.28) !important;
}
.weatherwise.light-mode .ww-chip {
  background: rgba(13,26,45,0.05) !important;
  border-color: rgba(13,26,45,0.10) !important;
  color: rgba(13,26,45,0.65) !important;
}
.weatherwise.light-mode .ww-chip:hover {
  background: rgba(91,141,239,0.12) !important;
  border-color: rgba(91,141,239,0.30) !important;
  color: #0d1a2d !important;
}
.weatherwise.light-mode .ww-textarea { color: #0d1a2d; }
.weatherwise.light-mode .ww-textarea::placeholder { color: rgba(13,26,45,0.28); }
.weatherwise.light-mode .ww-label { color: rgba(13,26,45,0.40) !important; }
.weatherwise.light-mode .ww-dot { background: rgba(13,26,45,0.32); }
.weatherwise.light-mode .ww-frow { border-bottom-color: rgba(13,26,45,0.06); }
.weatherwise.light-mode .ww-skel {
  background: linear-gradient(90deg, rgba(13,26,45,0.06) 25%, rgba(13,26,45,0.13) 50%, rgba(13,26,45,0.06) 75%) !important;
  background-size: 400px 100% !important;
}
`;

// ── Sub-components ───────────────────────────────────────────────────────────────

function AiOrb({ size = 52 }: { size?: number }) {
  const icon = Math.round(size * 0.4);
  return (
    <div className="ai-orb" style={{ width: size, height: size, flexShrink: 0 }}>
      <div className="ai-orb-ring"   style={{ width: size * 1.6,  height: size * 1.6  }} />
      <div className="ai-orb-ring ai-orb-ring-2" style={{ width: size * 1.28, height: size * 1.28 }} />
      <div className="ai-orb-ring ai-orb-ring-3" style={{ width: size * 1.1,  height: size * 1.1  }} />
      <div className="ai-orb-inner"  style={{ width: size, height: size }}>
        <Sparkles style={{ width: icon, height: icon, color: '#fff' }} strokeWidth={1.5} />
      </div>
    </div>
  );
}

function TypingBubble() {
  return (
    <div className="ww-msg" style={{ display: 'flex', alignItems: 'flex-end', gap: 12 }}>
      <AiOrb size={36} />
      <div className="ww-bubble-ai" style={{ borderRadius: 20, borderBottomLeftRadius: 6, padding: '14px 20px', display: 'flex', gap: 6, alignItems: 'center' }}>
        <div className="ww-dot" /><div className="ww-dot" /><div className="ww-dot" />
      </div>
    </div>
  );
}

// Render **bold** markdown in AI responses
function RichText({ text, isDark }: { text: string; isDark: boolean }) {
  const textColor = isDark ? '#F0F4FF' : '#0d1a2d';
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return <strong key={i} style={{ fontWeight: 600, color: textColor }}>{part.slice(2, -2)}</strong>;
        }
        return part.split('\n').map((line, j, arr) => (
          <span key={`${i}-${j}`}>{line}{j < arr.length - 1 && <br />}</span>
        ));
      })}
    </>
  );
}

// ── Main component ───────────────────────────────────────────────────────────────
export default function WeatherWise({ weather, isDark, setIsDark, onBack }: WeatherWiseProps) {
  const cur   = weather?.current;
  const loc   = weather?.location;
  const theme = cur ? getWeatherTheme(cur.condition.code, cur.is_day === 1) : 'default';

  const greeting: ChatMessage = {
    id: 'init', role: 'ai', time: new Date(),
    text: loc
      ? `Hi! I'm **WeatherWise**, your intelligent weather companion for **${loc.name}**.\n\nRight now it's **${Math.round(cur!.temp_c)}°C** with ${cur!.condition.text.toLowerCase()} conditions. Ask me anything about today's weather — I'll give you clear, actionable insights.`
      : `Hi! I'm **WeatherWise**, your intelligent weather companion.\n\nI'm loading your local weather data. Ask me anything once it's ready!`,
  };

  const [messages, setMessages]   = useState<ChatMessage[]>([greeting]);
  const [input, setInput]         = useState('');
  const [isTyping, setIsTyping]   = useState(false);
  const [showPrompts, setShowPrompts] = useState(true);
  const [mobileSidebar, setMobileSidebar] = useState(false);
  const endRef      = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Scroll to bottom on new messages
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, isTyping]);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [input]);

  const send = useCallback((text: string, promptKey?: string) => {
    if (!text.trim() || isTyping) return;
    setMessages(prev => [...prev, { id: Date.now().toString(), role: 'user', text: text.trim(), time: new Date() }]);
    setInput('');
    setShowPrompts(false);
    setIsTyping(true);
    const delay = 1100 + Math.random() * 900;
    setTimeout(() => {
      const reply = weather ? generateResponse(promptKey ?? 'generic', weather) : "Still loading weather data — please try again in a moment!";
      setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), role: 'ai', text: reply, time: new Date() }]);
      setIsTyping(false);
      setShowPrompts(true);
    }, delay);
  }, [isTyping, weather]);

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); }
  };

  // Derived styles
  const bgColor   = isDark ? PAGE_BG[theme]        : PAGE_BG_LIGHT[theme];
  const glowBg    = isDark ? PAGE_GLOW[theme]       : PAGE_GLOW_LIGHT[theme];
  const navBg     = isDark ? 'rgba(7,11,20,0.62)'   : 'rgba(232,237,248,0.84)';
  const navBorder = isDark ? '1px solid rgba(255,255,255,0.05)' : '1px solid rgba(13,26,45,0.08)';
  const sideB     = isDark ? '1px solid rgba(255,255,255,0.05)' : '1px solid rgba(13,26,45,0.07)';
  const mutedText = isDark ? 'rgba(240,244,255,0.42)' : 'rgba(13,26,45,0.42)';
  const bodyText  = isDark ? '#F0F4FF' : '#0d1a2d';

  const today = weather?.forecast.forecastday[0];
  const aqiIdx = cur?.air_quality?.['us-epa-index'];
  const aqiInfo = aqiIdx ? getAQIInfo(aqiIdx) : null;
  const WeatherIcon = cur ? getWeatherIcon(cur.condition.code, cur.is_day === 1) : Cloud;
  const canSend = input.trim().length > 0 && !isTyping;

  return (
    <div
      className={`weatherwise${!isDark ? ' light-mode' : ''}`}
      style={{ backgroundColor: bgColor, minHeight: '100dvh', width: '100%', position: 'relative', transition: 'background-color 0.5s ease', overflow: 'hidden' }}
    >
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      {/* ── Ambient background ── */}
      <div style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }}>
        <div style={{ position: 'absolute', inset: 0, background: glowBg, transition: 'background 0.5s ease' }} />
        <div style={{ position: 'absolute', bottom: 0, right: 0, width: '55vw', height: '55vh',
          background: 'radial-gradient(ellipse at bottom right, rgba(91,141,239,0.055), transparent 70%)' }} />
        <div style={{ position: 'absolute', top: '30%', left: '-8%', width: '42vw', height: '42vh',
          background: 'radial-gradient(ellipse, rgba(167,139,250,0.04), transparent 70%)' }} />
      </div>

      {/* ── Navbar ── */}
      <nav style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 50, height: 64,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 28px',
        background: navBg, backdropFilter: 'blur(22px)', WebkitBackdropFilter: 'blur(22px)',
        borderBottom: navBorder, transition: 'background 0.5s ease',
      }}>
        {/* Left: back + wordmark */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <button
            onClick={onBack}
            title="Back to Dashboard"
            className="ww-pill"
            style={{ width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', color: mutedText, cursor: 'pointer' }}
          >
            <ArrowLeft style={{ width: 16, height: 16 }} />
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AiOrb size={26} />
            <span className="ww-logo" style={{ fontSize: '1.08rem', fontWeight: 700, color: bodyText }}>
              Weather<span style={{ color: '#5B8DEF', fontWeight: 400 }}>Wise</span>
            </span>
          </div>
        </div>

        {/* Center: status chip */}
        <div className="ww-pill" style={{ padding: '6px 14px', display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.76rem', color: mutedText }}>
          <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#4ade80', boxShadow: '0 0 8px rgba(74,222,128,0.6)', animation: 'ww-dot-pulse 2s ease-in-out infinite' }} />
          <span style={{ display: 'none' }} className="sm-show">AI Assistant Online</span>
          <span>Online</span>
        </div>

        {/* Right: sidebar toggle (mobile) + dark/light */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={() => setMobileSidebar(o => !o)}
            className="ww-pill"
            style={{ width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', color: mutedText, cursor: 'pointer' }}
            title="Toggle weather sidebar"
          >
            <Activity style={{ width: 15, height: 15 }} />
          </button>
          <button
            onClick={() => setIsDark(d => !d)}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="ww-pill"
            style={{ width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', color: mutedText, cursor: 'pointer' }}
          >
            {isDark ? <Sun style={{ width: 15, height: 15 }} /> : <Moon style={{ width: 15, height: 15 }} />}
          </button>
        </div>
      </nav>

      {/* ── Body ── */}
      <div style={{ position: 'relative', zIndex: 10, display: 'flex', height: '100dvh', paddingTop: 64 }}>

        {/* ── Sidebar ── */}
        <aside style={{
          width: 292,
          flexShrink: 0,
          borderRight: sideB,
          padding: '24px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          overflowY: 'auto',
          transition: 'transform 0.3s ease, opacity 0.3s ease',
          // On small screens: overlay when open, hidden when closed
          position: mobileSidebar ? 'fixed' as const : undefined,
          top: mobileSidebar ? 64 : undefined,
          left: mobileSidebar ? 0 : undefined,
          bottom: mobileSidebar ? 0 : undefined,
          zIndex: mobileSidebar ? 40 : undefined,
          background: mobileSidebar ? (isDark ? 'rgba(7,11,20,0.95)' : 'rgba(240,244,252,0.97)') : undefined,
          backdropFilter: mobileSidebar ? 'blur(28px)' : undefined,
        }} className="ww-scroll">

          {/* ── Current weather card ── */}
          <div className="ww-glass" style={{ padding: 20 }}>
            <div className="ww-label" style={{ marginBottom: 16 }}>Current Conditions</div>

            {!weather ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[{ w: '75%', h: 18 }, { w: '50%', h: 14 }, { w: '90%', h: 52 }, { w: '60%', h: 14 }, { w: '80%', h: 14 }].map((s, i) => (
                  <div key={i} className="ww-skel" style={{ width: s.w, height: s.h }} />
                ))}
              </div>
            ) : (
              <>
                {/* City row */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
                  <div>
                    <div style={{ fontSize: '1.08rem', fontWeight: 600, color: bodyText, marginBottom: 4 }}>{loc?.name}</div>
                    <div style={{ fontSize: '0.76rem', color: mutedText, display: 'flex', alignItems: 'center', gap: 4 }}>
                      <MapPin style={{ width: 11, height: 11 }} /> {loc?.country}
                    </div>
                  </div>
                  <div style={{ padding: '8px', borderRadius: 14, background: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(13,26,45,0.05)' }}>
                    <WeatherIcon style={{ width: 26, height: 26, color: mutedText }} strokeWidth={1.5} />
                  </div>
                </div>

                {/* Big temperature */}
                <div style={{ fontSize: '3.8rem', fontWeight: 200, letterSpacing: '-0.045em', lineHeight: 1, color: bodyText, marginBottom: 6 }}>
                  {Math.round(cur!.temp_c)}<span style={{ fontSize: '2rem', opacity: 0.5 }}>°</span>
                </div>
                <div style={{ fontSize: '0.9rem', color: isDark ? 'rgba(240,244,255,0.62)' : 'rgba(13,26,45,0.62)', marginBottom: 3 }}>{cur!.condition.text}</div>
                <div style={{ fontSize: '0.76rem', color: mutedText }}>Feels like {Math.round(cur!.feelslike_c)}°C</div>

                {/* High / Low / Rain */}
                <div style={{ display: 'flex', gap: 0, marginTop: 18, borderTop: isDark ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(13,26,45,0.06)', paddingTop: 14 }}>
                  {[
                    { label: 'High', value: `${Math.round(today?.day.maxtemp_c ?? 0)}°`, color: bodyText },
                    { label: 'Low',  value: `${Math.round(today?.day.mintemp_c ?? 0)}°`, color: bodyText },
                    { label: 'Rain', value: `${today?.day.daily_chance_of_rain ?? 0}%`, color: '#5B8DEF' },
                  ].map(({ label, value, color }) => (
                    <div key={label} style={{ flex: 1 }}>
                      <div className="ww-label" style={{ marginBottom: 4 }}>{label}</div>
                      <div style={{ fontSize: '1.12rem', fontWeight: 500, color }}>{value}</div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* ── Today's summary ── */}
          {weather && (
            <div className="ww-glass" style={{ padding: 18 }}>
              <div className="ww-label" style={{ marginBottom: 14 }}>Today's Summary</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                {[
                  { Icon: Droplets, label: 'Humidity',   val: `${cur!.humidity}%`,                        col: '#5B8DEF' },
                  { Icon: Wind,     label: 'Wind',       val: `${Math.round(cur!.wind_kph)} km/h ${cur!.wind_dir}`, col: '#A78BFA' },
                  { Icon: Eye,      label: 'Visibility', val: `${Math.round(cur!.vis_km)} km`,             col: bodyText  },
                  { Icon: Gauge,    label: 'Pressure',   val: `${cur!.pressure_mb} hPa`,                   col: bodyText  },
                ].map(({ Icon, label, val, col }) => (
                  <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Icon style={{ width: 14, height: 14, color: isDark ? 'rgba(240,244,255,0.30)' : 'rgba(13,26,45,0.30)', flexShrink: 0 }} />
                    <span style={{ fontSize: '0.78rem', color: mutedText, flex: 1 }}>{label}</span>
                    <span style={{ fontSize: '0.82rem', fontWeight: 500, color: col }}>{val}</span>
                  </div>
                ))}
              </div>

              {/* AQI */}
              {aqiInfo && (
                <div style={{ marginTop: 13, paddingTop: 13, borderTop: isDark ? '1px solid rgba(255,255,255,0.05)' : '1px solid rgba(13,26,45,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <Activity style={{ width: 13, height: 13, color: isDark ? 'rgba(240,244,255,0.30)' : 'rgba(13,26,45,0.30)' }} />
                    <span style={{ fontSize: '0.76rem', color: mutedText }}>Air Quality</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <div style={{ width: 7, height: 7, borderRadius: '50%', background: aqiInfo.color, boxShadow: `0 0 6px ${aqiInfo.color}80` }} />
                    <span style={{ fontSize: '0.8rem', fontWeight: 500, color: aqiInfo.color }}>{aqiInfo.label}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Mini 3-day forecast ── */}
          {weather && (
            <div className="ww-glass" style={{ padding: 18 }}>
              <div className="ww-label" style={{ marginBottom: 14 }}>3-Day Forecast</div>
              {weather.forecast.forecastday.map((day, i) => {
                const DayIcon = getWeatherIcon(day.day.condition.code, true);
                return (
                  <div key={day.date} className="ww-frow">
                    <span style={{ fontSize: '0.82rem', fontWeight: i === 0 ? 600 : 400, color: i === 0 ? bodyText : mutedText, width: 38, flexShrink: 0 }}>{getDayLabel(day.date, i)}</span>
                    <DayIcon style={{ width: 15, height: 15, color: mutedText, flexShrink: 0 }} strokeWidth={1.5} />
                    {/* Temp bar */}
                    <div style={{ flex: 1, height: 3, background: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(13,26,45,0.07)', borderRadius: 99, overflow: 'hidden', position: 'relative', margin: '0 4px' }}>
                      <div style={{
                        position: 'absolute', height: '100%', borderRadius: 99,
                        background: 'linear-gradient(to right, rgba(91,141,239,0.55), rgba(167,139,250,0.95))',
                        left: `${Math.max(0, (day.day.mintemp_c + 10) * 2)}%`,
                        right: `${Math.max(0, 100 - (day.day.maxtemp_c + 10) * 2)}%`,
                      }} />
                    </div>
                    <span style={{ fontSize: '0.77rem', color: mutedText, width: 24, textAlign: 'right' }}>{Math.round(day.day.mintemp_c)}°</span>
                    <span style={{ fontSize: '0.82rem', fontWeight: 500, color: bodyText, width: 26, textAlign: 'right' }}>{Math.round(day.day.maxtemp_c)}°</span>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        {/* ── Mobile sidebar backdrop ── */}
        {mobileSidebar && (
          <div
            onClick={() => setMobileSidebar(false)}
            style={{ position: 'fixed', inset: 0, zIndex: 30, background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(2px)', top: 64 }}
          />
        )}

        {/* ── Chat main ── */}
        <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, position: 'relative', overflow: 'hidden' }}>

          {/* Message list */}
          <div className="ww-scroll" style={{ flex: 1, overflowY: 'auto', padding: '32px 28px 16px', display: 'flex', flexDirection: 'column', gap: 22 }}>
            {messages.map(msg => (
              <div key={msg.id} className="ww-msg" style={{ display: 'flex', flexDirection: msg.role === 'user' ? 'row-reverse' : 'row', alignItems: 'flex-end', gap: 12 }}>
                {msg.role === 'ai' && <AiOrb size={36} />}
                <div style={{ maxWidth: '72%', display: 'flex', flexDirection: 'column', alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start', gap: 5 }}>
                  <div
                    className={`${msg.role === 'ai' ? 'ww-bubble-ai' : 'ww-bubble-user'}`}
                    style={{ borderRadius: 20, padding: '13px 18px', fontSize: '0.92rem', lineHeight: 1.65, color: bodyText }}
                  >
                    <RichText text={msg.text} isDark={isDark} />
                  </div>
                  <div style={{ fontSize: '0.64rem', color: isDark ? 'rgba(240,244,255,0.25)' : 'rgba(13,26,45,0.28)', paddingLeft: msg.role === 'user' ? 0 : 6, paddingRight: msg.role === 'user' ? 6 : 0 }}>
                    {fmtTime(msg.time)}
                  </div>
                </div>
              </div>
            ))}

            {isTyping && <TypingBubble />}
            <div ref={endRef} style={{ height: 4 }} />
          </div>

          {/* ── Suggested prompts ── */}
          {showPrompts && !isTyping && (
            <div style={{ padding: '8px 28px 4px', animation: 'ww-fade-in 0.3s ease forwards' }}>
              <div className="ww-label" style={{ marginBottom: 9, paddingLeft: 2 }}>Suggested</div>
              <div className="ww-scroll" style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
                {PROMPTS.map(p => {
                  const Icon = p.icon;
                  return (
                    <button key={p.key} className="ww-chip" onClick={() => send(p.text, p.key)}>
                      <Icon style={{ width: 13, height: 13, flexShrink: 0 }} />
                      {p.text}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Input bar ── */}
          <div style={{ padding: '12px 28px 28px' }}>
            <div
              className="ww-glass"
              style={{ display: 'flex', alignItems: 'flex-end', gap: 12, padding: '14px 16px', background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.80)' }}
            >
              {/* Tiny orb in input */}
              <div style={{ flexShrink: 0, opacity: 0.55, paddingBottom: 2 }}>
                <AiOrb size={22} />
              </div>

              <textarea
                ref={textareaRef}
                className="ww-textarea"
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder="Ask anything about the weather…"
                rows={1}
                style={{ color: bodyText }}
              />

              {/* Send button */}
              <button
                onClick={() => send(input)}
                disabled={!canSend}
                style={{
                  width: 42, height: 42, borderRadius: '50%', flexShrink: 0,
                  background: canSend
                    ? 'linear-gradient(135deg, #3A6BE0, #7C4DF0)'
                    : isDark ? 'rgba(255,255,255,0.07)' : 'rgba(13,26,45,0.07)',
                  border: 'none',
                  cursor: canSend ? 'pointer' : 'default',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  transition: 'all 280ms cubic-bezier(0.34,1.56,0.64,1)',
                  boxShadow: canSend ? '0 0 18px rgba(91,141,239,0.45)' : 'none',
                  transform: canSend ? 'scale(1)' : 'scale(0.92)',
                }}
              >
                <Send style={{ width: 16, height: 16, color: canSend ? '#fff' : mutedText, transform: 'translateX(1px)' }} />
              </button>
            </div>

            <div style={{ textAlign: 'center', marginTop: 10, fontSize: '0.67rem', color: isDark ? 'rgba(240,244,255,0.18)' : 'rgba(13,26,45,0.20)' }}>
              WeatherWise uses real-time data · Gemini AI integration coming soon
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
