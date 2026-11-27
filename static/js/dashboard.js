'use strict';

// ══════════════════════════════════════════════════════════════════════════════
// THEME COLOUR MAPS
// ══════════════════════════════════════════════════════════════════════════════

const PAGE_BG = {
  'sunny':'#160800','clear-night':'#010209','cloudy':'#0c1118',
  'foggy':'#0b1410','rain':'#040c1c','thunder':'#020307',
  'snow':'#080e1c','default':'#070B14'
};
const PAGE_BG_LIGHT = {
  'sunny':'#fff6e0','clear-night':'#e8eef8','cloudy':'#e8edf4',
  'foggy':'#e8f0ec','rain':'#e0e8f5','thunder':'#e4e4f0',
  'snow':'#e8edf8','default':'#edf1f8'
};
const PAGE_GLOW = {
  'sunny':      'radial-gradient(ellipse 80% 40% at 50% -5%, rgba(255,120,0,0.18) 0%, transparent 70%)',
  'clear-night':'radial-gradient(ellipse 60% 30% at 70% 10%, rgba(60,80,200,0.07) 0%, transparent 60%)',
  'cloudy':     'radial-gradient(ellipse 70% 30% at 50% 0%, rgba(80,100,140,0.07) 0%, transparent 60%)',
  'foggy':      'radial-gradient(ellipse 70% 30% at 50% 20%, rgba(80,160,100,0.06) 0%, transparent 60%)',
  'rain':       'radial-gradient(ellipse 60% 25% at 50% 0%, rgba(40,80,180,0.09) 0%, transparent 60%)',
  'thunder':    'radial-gradient(ellipse 60% 25% at 50% 0%, rgba(60,40,120,0.1) 0%, transparent 60%)',
  'snow':       'radial-gradient(ellipse 60% 25% at 50% 0%, rgba(80,120,200,0.07) 0%, transparent 60%)',
  'default':    'radial-gradient(circle at 15% 50%, rgba(91,141,239,0.04), transparent 50%)'
};
const PAGE_GLOW_LIGHT = {
  'sunny':      'radial-gradient(ellipse 80% 40% at 50% -5%, rgba(255,160,0,0.14) 0%, transparent 70%)',
  'clear-night':'radial-gradient(ellipse 60% 30% at 70% 10%, rgba(80,110,180,0.09) 0%, transparent 60%)',
  'cloudy':     'radial-gradient(ellipse 70% 30% at 50% 0%, rgba(80,100,140,0.08) 0%, transparent 60%)',
  'foggy':      'radial-gradient(ellipse 70% 30% at 50% 20%, rgba(60,130,90,0.07) 0%, transparent 60%)',
  'rain':       'radial-gradient(ellipse 60% 25% at 50% 0%, rgba(40,80,180,0.10) 0%, transparent 60%)',
  'thunder':    'radial-gradient(ellipse 60% 25% at 50% 0%, rgba(60,40,120,0.09) 0%, transparent 60%)',
  'snow':       'radial-gradient(ellipse 60% 25% at 50% 0%, rgba(80,120,200,0.08) 0%, transparent 60%)',
  'default':    'radial-gradient(ellipse 60% 30% at 50% 0%, rgba(91,141,239,0.09) 0%, transparent 60%)'
};
const HERO_GRADIENT = {
  'sunny':      'linear-gradient(135deg,#3d1200 0%,#5c2200 45%,#1a0800 100%)',
  'clear-night':'linear-gradient(135deg,#020510 0%,#07091f 50%,#030312 100%)',
  'cloudy':     'linear-gradient(135deg,#10172a 0%,#1a2440 50%,#0c1122 100%)',
  'foggy':      'linear-gradient(135deg,#0d1e1a 0%,#162924 50%,#0a1410 100%)',
  'rain':       'linear-gradient(135deg,#050f22 0%,#0b1c38 50%,#040a1a 100%)',
  'thunder':    'linear-gradient(135deg,#04040c 0%,#070818 50%,#020208 100%)',
  'snow':       'linear-gradient(135deg,#0c1622 0%,#16243e 50%,#090f1e 100%)',
  'default':    'linear-gradient(135deg,#0F2557 0%,#1A1040 50%,#0D0D1A 100%)'
};
const HERO_GRADIENT_LIGHT = {
  'sunny':      'linear-gradient(135deg,#fff0bc 0%,#ffdda0 45%,#fff8e8 100%)',
  'clear-night':'linear-gradient(135deg,#ccd8ee 0%,#c4d0e8 50%,#ccd6ea 100%)',
  'cloudy':     'linear-gradient(135deg,#d4dcea 0%,#c8d4e2 50%,#ccd8e8 100%)',
  'foggy':      'linear-gradient(135deg,#d0e8de 0%,#c4e0d4 50%,#c8e4d8 100%)',
  'rain':       'linear-gradient(135deg,#c4d4ee 0%,#bccce8 50%,#c0d0ec 100%)',
  'thunder':    'linear-gradient(135deg,#c8c8d8 0%,#bcc0cc 50%,#c0c4d4 100%)',
  'snow':       'linear-gradient(135deg,#ccd8f0 0%,#c4d4ec 50%,#c8d8f0 100%)',
  'default':    'linear-gradient(135deg,#c8d4ee 0%,#bccce8 50%,#c0d0ec 100%)'
};

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════════════

function rng(min, max) { return min + Math.random() * (max - min); }

function getWeatherTheme(code, isDay) {
  if (code === 1000) return isDay ? 'sunny' : 'clear-night';
  if ([1003,1006,1009].includes(code)) return isDay ? 'cloudy' : 'clear-night';
  if ([1030,1135,1147].includes(code)) return 'foggy';
  if ([1087,1273,1276,1279,1282].includes(code)) return 'thunder';
  if ([1063,1150,1153,1168,1171,1180,1183,1186,1189,1192,1195,1198,1201,1240,1243,1246].includes(code)) return 'rain';
  if ([1066,1114,1117,1210,1213,1216,1219,1222,1225,1255,1258,1261,1264].includes(code)) return 'snow';
  return isDay ? 'sunny' : 'clear-night';
}

function getWeatherIconName(code, isDay) {
  if (code === 1000) return isDay ? 'sun' : 'moon';
  if (code === 1003) return 'cloud-fog';
  if ([1006,1009].includes(code)) return 'cloud';
  if ([1030,1135,1147].includes(code)) return 'cloud-fog';
  if ([1087,1273,1276,1279,1282].includes(code)) return 'cloud-lightning';
  if ([1066,1114,1117,1210,1213,1216,1219,1222,1225,1255,1258].includes(code)) return 'cloud';
  return 'cloud-rain';
}

function getUVInfo(uv) {
  if (uv <= 2)  return { label:'Low',       color:'#4ade80' };
  if (uv <= 5)  return { label:'Moderate',  color:'#facc15' };
  if (uv <= 7)  return { label:'High',      color:'#fb923c' };
  if (uv <= 10) return { label:'Very High', color:'#f87171' };
  return            { label:'Extreme',    color:'#c084fc' };
}

function getAQIInfo(idx) {
  const m = {
    1:{label:'Good',                 color:'#4ade80',pct:10},
    2:{label:'Moderate',             color:'#facc15',pct:30},
    3:{label:'Unhealthy (Sensitive)',color:'#fb923c',pct:50},
    4:{label:'Unhealthy',            color:'#f87171',pct:70},
    5:{label:'Very Unhealthy',       color:'#c084fc',pct:85},
    6:{label:'Hazardous',            color:'#be123c',pct:100}
  };
  return m[idx] || {label:'N/A',color:'#8b949e',pct:0};
}

function getPressureLabel(mb) { return mb < 1000 ? 'Low' : mb <= 1022 ? 'Normal' : 'High'; }
function getVisibilityLabel(km) {
  if (km < 1) return 'Very Poor'; if (km < 4) return 'Poor';
  if (km < 10) return 'Moderate'; return 'Clear';
}
function getHumidityLabel(h) {
  if (h < 30) return 'Very Dry'; if (h < 50) return 'Dry';
  if (h < 70) return 'Comfortable'; if (h < 85) return 'Humid'; return 'Very Humid';
}
function getRainLabel(p) {
  if (p < 20) return 'Unlikely today'; if (p < 60) return 'Possible later'; return 'Likely today';
}
function getDayName(dateStr, i) {
  if (i === 0) return 'Today';
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('en-US',{weekday:'short'});
}
function windDirToDeg(d) {
  const m = {N:0,NNE:22,NE:45,ENE:67,E:90,ESE:112,SE:135,SSE:157,
             S:180,SSW:202,SW:225,WSW:247,W:270,WNW:292,NW:315,NNW:337};
  return m[d] || 0;
}
function splitTime(t) {
  const p = (t || '').trim().split(' '); return {hm:p[0]||'--:--',ampm:p[1]||''};
}
function get24HourSlots(forecast) {
  const all = [...forecast.forecastday[0].hour, ...(forecast.forecastday[1]?.hour||[])];
  const now = new Date();
  const curStr = now.toISOString().slice(0,13);
  let si = all.findIndex(h => h.time.replace(' ','T').slice(0,13) >= curStr);
  if (si < 0) si = 0;
  return all.slice(si, si+10).map((h,i) => {
    const d = new Date(h.time); const hrs = d.getHours();
    return {
      time: i===0 ? 'Now' : `${hrs%12||12} ${hrs>=12?'PM':'AM'}`,
      temp: Math.round(h.temp_c), code: h.condition.code,
      isDay: h.is_day===1, active: i===0
    };
  });
}

// ══════════════════════════════════════════════════════════════════════════════
// PARTICLE ARRAYS (computed once at load)
// ══════════════════════════════════════════════════════════════════════════════

const RAIN_DROPS = Array.from({length:65},(_,i)=>({
  id:i,left:`${rng(0,100)}%`,delay:`${rng(0,1.8)}s`,dur:`${rng(0.45,0.85)}s`,h:rng(14,26),op:rng(0.25,0.6)
}));
const HEAVY_DROPS = Array.from({length:90},(_,i)=>({
  id:i,left:`${rng(0,100)}%`,delay:`${rng(0,1.2)}s`,dur:`${rng(0.3,0.65)}s`,h:rng(18,32),op:rng(0.3,0.7)
}));
const SNOW_FLAKES = Array.from({length:80},(_,i)=>({
  id:i,left:`${rng(0,100)}%`,delay:`${rng(0,8)}s`,dur:`${rng(5,14)}s`,
  size:rng(3,8),op:rng(0.5,0.9),swayDur:`${rng(3,7)}s`,swayDelay:`${rng(0,3)}s`,swayAmt:rng(12,35)
}));
const STARS = Array.from({length:130},(_,i)=>({
  id:i,left:`${rng(0,100)}%`,top:`${rng(0,72)}%`,
  size:rng(1,2.8),delay:`${rng(0,5)}s`,dur:`${rng(2,5)}s`,op:rng(0.4,0.95)
}));
const SHOOTING_STARS = Array.from({length:4},(_,i)=>({
  id:i,top:`${rng(5,35)}%`,left:`${rng(10,70)}%`,delay:`${rng(2,14)}s`,dur:`${rng(1.5,3)}s`
}));
const CLOUD_BLOBS = Array.from({length:6},(_,i)=>({
  id:i,top:`${rng(2,55)}%`,w:rng(220,480),h:rng(90,160),blur:rng(35,70),
  dur:`${rng(22,55)}s`,delay:`${rng(-25,0)}s`,op:rng(0.055,0.14),
  dir: i%2===0 ? 0 : 1
}));
const FOG_BANDS = Array.from({length:5},(_,i)=>({
  id:i,top:`${8+i*16}%`,h:rng(80,160),blur:rng(30,60),
  dur:`${rng(18,40)}s`,delay:`${rng(-20,0)}s`,op:rng(0.06,0.16),dir:i%2===0?1:-1
}));

// ══════════════════════════════════════════════════════════════════════════════
// STATE
// ══════════════════════════════════════════════════════════════════════════════

const state = {
  weather: null, query: '', loading: false, locLoading: false,
  error: null, isDark: true, lightningTimer: null
};

// ══════════════════════════════════════════════════════════════════════════════
// BACKGROUND RENDERERS
// ══════════════════════════════════════════════════════════════════════════════

function renderSunnyBg() {
  return `<div class="abs-fill" style="overflow:hidden">
    <div style="position:absolute;top:-10%;left:50%;transform:translateX(-50%);width:160vw;height:60vw;
      background:radial-gradient(ellipse,rgba(255,120,0,0.13) 0%,rgba(255,60,0,0.04) 40%,transparent 70%);
      animation:sunny-breathe 6s ease-in-out infinite"></div>
    <div style="position:absolute;top:6%;left:62%;width:160px;height:160px;border-radius:50%;
      background:radial-gradient(circle at 40% 40%,#ffe066,#ffaa00 55%,#ff6600);
      box-shadow:0 0 60px rgba(255,180,0,0.7),0 0 120px rgba(255,120,0,0.4),0 0 240px rgba(255,80,0,0.2);
      animation:sun-pulse 5s ease-in-out infinite;will-change:transform,box-shadow"></div>
    <div style="position:absolute;top:6%;left:62%;width:360px;height:360px;margin-left:-100px;margin-top:-100px;
      background:repeating-conic-gradient(rgba(255,180,0,0.09) 0deg 7deg,transparent 7deg 18deg);
      border-radius:50%;animation:sun-rotate 28s linear infinite;will-change:transform"></div>
    <div style="position:absolute;top:6%;left:62%;margin-left:-180px;margin-top:-180px;width:520px;height:520px;
      background:repeating-conic-gradient(rgba(255,160,0,0.04) 0deg 4deg,transparent 4deg 9deg);
      border-radius:50%;animation:sun-rotate 50s linear infinite reverse;will-change:transform"></div>
  </div>`;
}

function renderNightBg() {
  const stars = STARS.map(s=>`<div style="position:absolute;left:${s.left};top:${s.top};width:${s.size}px;height:${s.size}px;
    border-radius:50%;background:#fff;opacity:${s.op};
    animation:star-twinkle ${s.dur} ease-in-out ${s.delay} infinite;will-change:opacity,transform"></div>`).join('');
  const shooting = SHOOTING_STARS.map(ss=>`<div style="position:absolute;left:${ss.left};top:${ss.top};
    animation:shooting-star ${ss.dur} ease-out ${ss.delay} infinite;will-change:transform,opacity;pointer-events:none">
    <div style="width:80px;height:1.5px;background:linear-gradient(to right,transparent,rgba(255,255,255,0.9),transparent);border-radius:2px"></div>
    </div>`).join('');
  return `<div class="abs-fill" style="overflow:hidden">
    ${stars}${shooting}
    <div style="position:absolute;top:8%;right:16%;width:68px;height:68px;border-radius:50%;
      background:radial-gradient(circle at 38% 38%,#eef4ff,#b8cef0);
      box-shadow:0 0 30px rgba(180,210,255,0.45),0 0 80px rgba(140,180,255,0.18);
      animation:moon-glow 7s ease-in-out infinite;will-change:box-shadow">
      <div style="position:absolute;top:-4px;left:10px;width:68px;height:68px;border-radius:50%;
        background:${PAGE_BG['clear-night']};opacity:0.85"></div>
    </div>
    <div style="position:absolute;top:5%;right:12%;width:25vw;height:25vw;
      background:radial-gradient(circle,rgba(100,140,255,0.06),transparent 70%)"></div>
  </div>`;
}

function renderCloudyBg() {
  const blobs = CLOUD_BLOBS.map(c=>`<div style="position:absolute;top:${c.top};width:${c.w}px;height:${c.h}px;
    background:rgba(200,220,255,1);border-radius:50%;filter:blur(${c.blur}px);opacity:${c.op};
    animation:cloud-drift-${c.dir} ${c.dur} linear ${c.delay} infinite;will-change:transform"></div>`).join('');
  return `<div class="abs-fill" style="overflow:hidden">
    ${blobs}
    <div style="position:absolute;inset:0;background:linear-gradient(to bottom,rgba(60,80,120,0.08),transparent 60%)"></div>
  </div>`;
}

function renderFoggyBg() {
  const bands = FOG_BANDS.map(f=>`<div style="position:absolute;top:${f.top};left:-30%;width:160%;height:${f.h}px;
    background:rgba(180,210,195,1);filter:blur(${f.blur}px);opacity:${f.op};
    animation:fog-drift-${f.dir>0?'r':'l'} ${f.dur} ease-in-out ${f.delay} infinite;will-change:transform"></div>`).join('');
  return `<div class="abs-fill" style="overflow:hidden">
    ${bands}
    <div style="position:absolute;inset:0;background:radial-gradient(ellipse 120% 50% at 50% 60%,rgba(140,180,160,0.07),transparent 70%)"></div>
  </div>`;
}

function renderRainBg(heavy) {
  const drops = heavy ? HEAVY_DROPS : RAIN_DROPS;
  const w = heavy ? 1.5 : 1;
  const grad = heavy
    ? 'linear-gradient(to bottom,transparent,rgba(160,200,255,0.65))'
    : 'linear-gradient(to bottom,transparent,rgba(174,214,241,0.55))';
  return `<div class="abs-fill" style="overflow:hidden">${
    drops.map(d=>`<div style="position:absolute;left:${d.left};top:-30px;width:${w}px;height:${d.h}px;
      background:${grad};animation:rain-fall ${d.dur} linear ${d.delay} infinite;
      will-change:transform;opacity:${d.op}"></div>`).join('')
  }</div>`;
}

function renderSnowBg() {
  const flakes = SNOW_FLAKES.map(f=>`<div style="position:absolute;left:${f.left};top:-10px;
    animation:snow-sway ${f.swayDur} ease-in-out ${f.swayDelay} infinite alternate;
    will-change:transform;--sw:${f.swayAmt}px">
    <div style="width:${f.size}px;height:${f.size}px;border-radius:50%;background:rgba(220,235,255,0.9);
      animation:snow-fall ${f.dur} linear ${f.delay} infinite;opacity:${f.op};
      box-shadow:0 0 2px rgba(200,220,255,0.5);will-change:transform,opacity"></div>
    </div>`).join('');
  return `<div class="abs-fill" style="overflow:hidden">
    ${flakes}
    <div style="position:absolute;inset:0;background:linear-gradient(to bottom,rgba(80,110,200,0.04),transparent 50%)"></div>
  </div>`;
}

function renderParticles(theme) {
  switch(theme) {
    case 'sunny':       return renderSunnyBg();
    case 'clear-night': return renderNightBg();
    case 'cloudy':      return renderCloudyBg();
    case 'foggy':       return renderFoggyBg();
    case 'rain':        return renderRainBg(false);
    case 'thunder':     return renderRainBg(true);
    case 'snow':        return renderSnowBg();
    default:            return '';
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// THEME APPLICATION
// ══════════════════════════════════════════════════════════════════════════════

function applyTheme(theme) {
  const app = document.getElementById('app');
  const isLight = !state.isDark;
  app.style.backgroundColor = isLight ? PAGE_BG_LIGHT[theme] : PAGE_BG[theme];
  if (isLight) app.classList.add('light-mode'); else app.classList.remove('light-mode');
  document.getElementById('bg-glow').style.background = isLight ? PAGE_GLOW_LIGHT[theme] : PAGE_GLOW[theme];
  const navbar = document.getElementById('navbar');
  navbar.style.background = isLight ? 'rgba(232,237,248,0.80)' : 'rgba(7,11,20,0.60)';
  navbar.style.borderBottom = isLight ? '1px solid rgba(13,26,45,0.08)' : '1px solid rgba(255,255,255,0.05)';
  document.getElementById('bg-particles').innerHTML = renderParticles(theme);
  const themeIcon = document.getElementById('theme-icon');
  if (themeIcon) themeIcon.setAttribute('data-lucide', state.isDark ? 'sun' : 'moon');
  if (window.lucide) lucide.createIcons();
}

// ══════════════════════════════════════════════════════════════════════════════
// LIGHTNING
// ══════════════════════════════════════════════════════════════════════════════

function triggerFlash() {
  const el = document.getElementById('lightning-flash');
  if (!el) return;
  el.style.animation = 'none';
  el.offsetHeight; // reflow
  el.style.display = 'block';
  el.style.animation = 'lightning-flash 0.55s ease-out forwards';
  setTimeout(() => { el.style.display = 'none'; }, 600);
}

function startLightning() {
  stopLightning();
  const schedule = () => {
    state.lightningTimer = setTimeout(() => { triggerFlash(); schedule(); }, 1800 + Math.random()*4500);
  };
  state.lightningTimer = setTimeout(() => { triggerFlash(); schedule(); }, 1000 + Math.random()*2000);
}

function stopLightning() {
  if (state.lightningTimer) { clearTimeout(state.lightningTimer); state.lightningTimer = null; }
}

// ══════════════════════════════════════════════════════════════════════════════
// WEATHER API
// ══════════════════════════════════════════════════════════════════════════════

async function fetchWeather(q) {
  state.loading = true; state.error = null;
  updateSearchIcon(true);
  render();
  try {
    const res = await fetch(`/api/weather?q=${encodeURIComponent(q)}`);
    if (res.status === 400 || res.status === 404) {
      const body = await res.json().catch(()=>({}));
      const code = body?.error?.code;
      state.error = (code === 1006 || res.status === 400) ? 'not_found' : 'network';
      state.weather = null;
    } else if (!res.ok) {
      state.error = 'network'; state.weather = null;
    } else {
      state.weather = await res.json();
      // Pass weather to WeatherWise if navigated later
      try { sessionStorage.setItem('weather', JSON.stringify(state.weather)); } catch(e){}
    }
  } catch(e) { state.error = 'network'; state.weather = null; }
  state.loading = false;
  updateSearchIcon(false);
  render();
}

function requestLocation() {
  if (!navigator.geolocation) { fetchWeather('Tokyo'); return; }
  state.locLoading = true;
  document.getElementById('loader-text').textContent = 'Detecting your location…';
  document.getElementById('initial-loader').style.display = 'flex';
  navigator.geolocation.getCurrentPosition(
    pos => { state.locLoading = false; fetchWeather(`${pos.coords.latitude},${pos.coords.longitude}`); },
    ()  => { state.locLoading = false; if (!state.weather) fetchWeather('Tokyo'); },
    { timeout: 6000 }
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// SEARCH UI
// ══════════════════════════════════════════════════════════════════════════════

function updateSearchIcon(loading) {
  const wrap = document.getElementById('search-icon-wrap');
  if (!wrap) return;
  if (loading) {
    wrap.innerHTML = '<i data-lucide="loader-2" style="width:16px;height:16px;color:#5B8DEF" class="loader-spin"></i>';
  } else {
    wrap.innerHTML = '<i data-lucide="search" style="width:16px;height:16px"></i>';
  }
  if (window.lucide) lucide.createIcons();
}

// ══════════════════════════════════════════════════════════════════════════════
// RENDERING
// ══════════════════════════════════════════════════════════════════════════════

function render() {
  const theme = state.weather
    ? getWeatherTheme(state.weather.current.condition.code, state.weather.current.is_day === 1)
    : 'default';

  applyTheme(theme);

  const loader = document.getElementById('initial-loader');
  const content = document.getElementById('content');
  const isLoading = state.loading || state.locLoading;

  if (isLoading && !state.weather && !state.error) {
    loader.style.display = 'flex'; content.innerHTML = ''; return;
  }
  loader.style.display = 'none';

  if (state.error) {
    content.innerHTML = renderErrorContent(state.error);
    if (window.lucide) lucide.createIcons();
    attachErrorListeners(); return;
  }

  if (!state.weather) return;

  content.innerHTML = renderFullDashboard(theme);
  if (window.lucide) lucide.createIcons();

  if (theme === 'thunder') startLightning(); else stopLightning();
}

function renderErrorContent(type) {
  const isNotFound = type === 'not_found';
  return `<div class="glass-panel p-10 flex flex-col items-center gap-4 text-center stagger-1">
    <i data-lucide="alert-circle" style="width:48px;height:48px;color:${isNotFound?'rgba(248,113,113,0.8)':'rgba(251,146,60,0.8)'}"></i>
    <div>
      <h3 style="font-size:1.125rem;font-weight:600;color:white;margin-bottom:4px">${isNotFound?'City not found':'Connection error'}</h3>
      <p style="color:rgba(240,244,255,0.5);font-size:0.875rem;max-width:300px">${
        isNotFound ? `We couldn't find "${state.query}". Try a different city name.`
                   : 'Failed to load weather data. Please check your connection.'
      }</p>
    </div>
    <button id="error-action-btn" class="glass-pill" style="padding:8px 20px;font-size:0.875rem;color:rgba(240,244,255,0.8);cursor:pointer;border:none;margin-top:8px">
      ${isNotFound ? 'Try again' : 'Retry'}
    </button>
  </div>`;
}

function attachErrorListeners() {
  const btn = document.getElementById('error-action-btn');
  if (!btn) return;
  if (state.error === 'not_found') {
    btn.onclick = () => { state.error = null; state.query = ''; document.getElementById('search-input').value=''; render(); };
  } else {
    btn.onclick = () => fetchWeather(state.weather?.location?.name || 'Tokyo');
  }
}

function renderFullDashboard(theme) {
  const w = state.weather;
  const c = w.current;
  const loc = w.location;
  const forecast = w.forecast;
  const today = forecast.forecastday[0];
  const isLight = !state.isDark;

  const heroGrad = isLight ? HERO_GRADIENT_LIGHT[theme] : HERO_GRADIENT[theme];
  const uvInfo   = getUVInfo(c.uv);
  const aqiIdx   = c.air_quality?.['us-epa-index'] ?? 1;
  const aqiInfo  = getAQIInfo(aqiIdx);
  const slots    = get24HourSlots(forecast);
  const sunrise  = splitTime(today.astro?.sunrise || '');
  const sunset   = splitTime(today.astro?.sunset  || '');
  const bodyText = isLight ? '#0d1a2d' : '#F0F4FF';
  const muted    = isLight ? 'rgba(13,26,45,0.5)' : 'rgba(240,244,255,0.5)';
  const muted2   = isLight ? 'rgba(13,26,45,0.4)' : 'rgba(240,244,255,0.4)';

  const localTime = loc.localtime ? new Date(loc.localtime).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',hour12:true}) : '';
  const localDate = loc.localtime ? new Date(loc.localtime).toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'}) : '';

  // Hero day/night illustration
  const heroIcon = c.is_day === 1
    ? `<i data-lucide="sun" style="width:128px;height:128px;color:#fde047;position:absolute;top:16px;right:32px;stroke-width:1" class="animate-spin-slow animate-pulse-glow"></i>
       <i data-lucide="cloud-fog" style="width:160px;height:160px;color:rgba(255,255,255,0.9);position:absolute;bottom:32px;left:16px;stroke-width:1"></i>`
    : `<i data-lucide="moon" style="width:112px;height:112px;color:#bfdbfe;position:absolute;top:24px;right:40px;stroke-width:1" class="animate-pulse-glow"></i>
       <i data-lucide="cloud-fog" style="width:160px;height:160px;color:rgba(255,255,255,0.5);position:absolute;bottom:32px;left:16px;stroke-width:1"></i>`;

  // 3-day forecast rows
  const forecastRows = forecast.forecastday.map((day,i) => {
    const icon = getWeatherIconName(day.day.condition.code, true);
    const leftPct  = Math.max(0,(day.day.mintemp_c+10)*2);
    const rightPct = Math.max(0,100-(day.day.maxtemp_c+10)*2);
    return `<div style="display:flex;align-items:center;gap:16px;cursor:pointer">
      <span style="width:48px;font-size:0.875rem;font-weight:${i===0?600:400};color:${i===0?bodyText:muted}">${getDayName(day.date,i)}</span>
      <i data-lucide="${icon}" style="width:20px;height:20px;stroke-width:1.5;color:${muted}"></i>
      <div style="flex:1;display:flex;align-items:center;gap:12px">
        <span style="color:${muted};font-size:0.75rem;width:24px;text-align:right">${Math.round(day.day.mintemp_c)}°</span>
        <div style="height:6px;flex:1;background:rgba(255,255,255,0.05);border-radius:9999px;overflow:hidden;position:relative">
          <div style="position:absolute;height:100%;border-radius:9999px;
            background:linear-gradient(to right,rgba(91,141,239,0.4),rgba(167,139,250,0.8));
            left:${leftPct}%;right:${rightPct}%"></div>
        </div>
        <span style="color:${bodyText};font-size:0.75rem;width:24px;font-weight:500">${Math.round(day.day.maxtemp_c)}°</span>
      </div>
      <div style="width:40px;text-align:right;font-size:0.75rem;color:rgba(91,141,239,0.8);font-weight:500">
        ${day.day.daily_chance_of_rain > 0 ? day.day.daily_chance_of_rain+'%' : ''}
      </div>
    </div>`;
  }).join('');

  // 24h slots
  const hourSlots = slots.map(slot => {
    const icon = getWeatherIconName(slot.code, slot.isDay);
    const active = slot.active;
    return `<div style="display:flex;flex-direction:column;align-items:center;gap:12px;min-width:72px;padding:12px;
      border-radius:16px;transition:all 0.3s;
      ${active ? 'background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.2);box-shadow:0 4px 20px rgba(255,255,255,0.05);transform:scale(1.05)' : 'border:1px solid transparent'}">
      <span style="font-size:0.75rem;font-weight:600;color:${active?bodyText:muted}">${slot.time}</span>
      <i data-lucide="${icon}" style="width:24px;height:24px;stroke-width:1.5;color:${active?bodyText:muted}"></i>
      <span style="font-size:1rem;font-weight:500;color:${active?bodyText:'rgba(240,244,255,0.9)'}">${slot.temp}°</span>
    </div>`;
  }).join('');

  return `<div class="grid grid-cols-1 lg:grid-cols-12 gap-6">

  <!-- Left col -->
  <div class="lg:col-span-5 flex flex-col gap-6">

    <!-- Hero -->
    <div class="glass-panel hoverable hero-panel stagger-1"
      style="padding:40px;display:flex;flex-direction:column;justify-content:space-between;min-height:420px;background:${heroGrad}">
      <div style="position:relative;z-index:10;display:flex;justify-content:space-between;align-items:flex-start">
        <div>
          <h1 style="font-size:clamp(2rem,5vw,3rem);font-weight:700;letter-spacing:-0.03em;margin-bottom:4px;color:white">${escHtml(loc.name)}</h1>
          <p style="color:rgba(255,255,255,0.6);font-weight:500;font-size:1.125rem;display:flex;align-items:center;gap:6px">
            <i data-lucide="map-pin" style="width:16px;height:16px"></i> ${escHtml(loc.country)}
          </p>
        </div>
        <div style="text-align:right">
          <div class="label-text">${localDate}</div>
          <div style="color:rgba(255,255,255,0.4);font-size:0.75rem;margin-top:4px">${localTime}</div>
        </div>
      </div>
      <!-- Floating icon -->
      <div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:256px;height:256px;
        pointer-events:none;opacity:0.9;mix-blend-mode:screen;display:flex;align-items:center;justify-content:center">
        <div class="animate-float" style="position:relative;width:100%;height:100%">${heroIcon}</div>
      </div>
      <!-- Temp & condition -->
      <div style="position:relative;z-index:10;margin-top:auto">
        <div class="temp-text animate-pulse-glow" style="color:white;letter-spacing:-0.04em">${Math.round(c.temp_c)}°</div>
        <div style="display:flex;align-items:baseline;gap:16px;margin-top:8px;flex-wrap:wrap">
          <h2 style="font-size:1.5rem;font-weight:600;color:white">${escHtml(c.condition.text)}</h2>
          <span style="color:rgba(255,255,255,0.5);font-size:0.875rem;font-weight:500">Feels like ${Math.round(c.feelslike_c)}°C</span>
        </div>
      </div>
    </div>

    <!-- 3-day forecast -->
    <div class="glass-panel hoverable p-6 stagger-3" style="flex:1">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:24px">
        <h3 class="label-text" style="display:flex;align-items:center;gap:8px">
          <i data-lucide="navigation" style="width:14px;height:14px"></i> 3-Day Forecast
        </h3>
      </div>
      <div style="display:flex;flex-direction:column;gap:16px">${forecastRows}</div>
    </div>
  </div>

  <!-- Right col -->
  <div class="lg:col-span-7 flex flex-col gap-6">

    <!-- 24h forecast -->
    <div class="glass-panel hoverable p-6 stagger-2">
      <div style="display:flex;align-items:center;margin-bottom:24px">
        <h3 class="label-text" style="display:flex;align-items:center;gap:8px">
          <i data-lucide="activity" style="width:14px;height:14px"></i> 24-Hour Forecast
        </h3>
      </div>
      <div style="display:flex;overflow-x:auto;gap:16px;padding-bottom:8px" class="hide-scrollbar">${hourSlots}</div>
    </div>

    <!-- Metric grid -->
    <div class="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-6 stagger-4">

      <!-- Humidity -->
      <div class="glass-panel hoverable p-5" style="display:flex;flex-direction:column;gap:16px">
        <div style="display:flex;align-items:center;gap:8px;color:${muted}">
          <i data-lucide="droplets" style="width:16px;height:16px"></i>
          <span class="label-text">Humidity</span>
        </div>
        <div>
          <div style="font-size:1.875rem;font-weight:600;color:${bodyText}">${c.humidity}<span style="font-size:1.25rem;color:${muted}">%</span></div>
          <div style="font-size:0.75rem;color:${muted};margin-top:8px">${getHumidityLabel(c.humidity)}</div>
        </div>
        <div style="margin-top:auto;height:6px;background:rgba(255,255,255,0.1);border-radius:9999px;overflow:hidden">
          <div style="height:100%;background:#5B8DEF;border-radius:9999px;box-shadow:0 0 10px rgba(91,141,239,0.5);width:${c.humidity}%"></div>
        </div>
      </div>

      <!-- Wind -->
      <div class="glass-panel hoverable p-5" style="display:flex;flex-direction:column;gap:16px">
        <div style="display:flex;align-items:center;gap:8px;color:${muted}">
          <i data-lucide="wind" style="width:16px;height:16px"></i>
          <span class="label-text">Wind</span>
        </div>
        <div>
          <div style="font-size:1.875rem;font-weight:600;color:${bodyText}">${Math.round(c.wind_kph)}<span style="font-size:1.25rem;color:${muted}"> km/h</span></div>
          <div style="font-size:0.75rem;color:${muted};margin-top:8px">Direction: ${c.wind_dir}</div>
        </div>
        <div style="margin-top:auto;display:flex;align-items:center;justify-content:center;height:48px;width:48px;
          border-radius:50%;border:1px solid rgba(255,255,255,0.1);position:relative;margin-left:auto;margin-right:auto">
          <div style="position:absolute;inset:8px;border:1px solid rgba(255,255,255,0.05);border-radius:50%"></div>
          <i data-lucide="navigation" style="width:16px;height:16px;color:#A78BFA;fill:#A78BFA;transform:rotate(${windDirToDeg(c.wind_dir)}deg);transition:transform 0.7s"></i>
        </div>
      </div>

      <!-- Rain -->
      <div class="glass-panel hoverable p-5" style="display:flex;flex-direction:column;gap:16px">
        <div style="display:flex;align-items:center;gap:8px;color:${muted}">
          <i data-lucide="umbrella" style="width:16px;height:16px"></i>
          <span class="label-text">Rain Prob.</span>
        </div>
        <div>
          <div style="font-size:1.875rem;font-weight:600;color:${bodyText}">${today.day.daily_chance_of_rain}<span style="font-size:1.25rem;color:${muted}">%</span></div>
          <div style="font-size:0.75rem;color:${muted};margin-top:8px">${getRainLabel(today.day.daily_chance_of_rain)}</div>
        </div>
        <div style="margin-top:auto;height:6px;background:rgba(255,255,255,0.1);border-radius:9999px;overflow:hidden">
          <div style="height:100%;background:rgba(255,255,255,0.8);border-radius:9999px;width:${today.day.daily_chance_of_rain}%"></div>
        </div>
      </div>

      <!-- Pressure -->
      <div class="glass-panel hoverable p-5" style="display:flex;flex-direction:column;gap:16px">
        <div style="display:flex;align-items:center;gap:8px;color:${muted}">
          <i data-lucide="gauge" style="width:16px;height:16px"></i>
          <span class="label-text">Pressure</span>
        </div>
        <div>
          <div style="font-size:1.875rem;font-weight:600;color:${bodyText}">${c.pressure_mb}<span style="font-size:1.25rem;color:${muted}"> hPa</span></div>
          <div style="font-size:0.75rem;color:#34d399;margin-top:8px">${getPressureLabel(c.pressure_mb)}</div>
        </div>
      </div>

      <!-- Visibility -->
      <div class="glass-panel hoverable p-5" style="display:flex;flex-direction:column;gap:16px">
        <div style="display:flex;align-items:center;gap:8px;color:${muted}">
          <i data-lucide="eye" style="width:16px;height:16px"></i>
          <span class="label-text">Visibility</span>
        </div>
        <div>
          <div style="font-size:1.875rem;font-weight:600;color:${bodyText}">${Math.round(c.vis_km)}<span style="font-size:1.25rem;color:${muted}"> km</span></div>
          <div style="font-size:0.75rem;color:${muted};margin-top:8px">${getVisibilityLabel(c.vis_km)}</div>
        </div>
      </div>

      <!-- UV -->
      <div class="glass-panel hoverable p-5" style="display:flex;flex-direction:column;gap:16px">
        <div style="display:flex;align-items:center;gap:8px;color:${muted}">
          <i data-lucide="sun" style="width:16px;height:16px"></i>
          <span class="label-text">UV Index</span>
        </div>
        <div>
          <div style="font-size:1.875rem;font-weight:600;color:${bodyText}">${Math.round(c.uv)}</div>
          <div style="font-size:0.75rem;margin-top:8px;color:${uvInfo.color}">${uvInfo.label}</div>
        </div>
        <div style="margin-top:auto;height:6px;background:rgba(255,255,255,0.1);border-radius:9999px;overflow:hidden">
          <div style="height:100%;background:linear-gradient(to right,#4ade80,#facc15,#ef4444);border-radius:9999px;
            width:${Math.min((c.uv/11)*100,100)}%"></div>
        </div>
      </div>

      <!-- AQI -->
      <div class="glass-panel hoverable p-5" style="display:flex;flex-direction:column;gap:16px">
        <div style="display:flex;align-items:center;gap:8px;color:${muted}">
          <i data-lucide="activity" style="width:16px;height:16px"></i>
          <span class="label-text">Air Quality</span>
        </div>
        <div>
          <div style="font-size:1.875rem;font-weight:600;color:${bodyText}">
            ${c.air_quality ? Math.round(c.air_quality.pm2_5) : 'N/A'}
            ${c.air_quality ? `<span style="font-size:0.875rem;color:${muted2};margin-left:4px">µg/m³</span>` : ''}
          </div>
          <div style="font-size:0.75rem;margin-top:8px;color:${aqiInfo.color}">${aqiInfo.label}</div>
        </div>
        <div style="margin-top:auto;height:6px;background:rgba(255,255,255,0.1);border-radius:9999px;overflow:hidden">
          <div style="height:100%;border-radius:9999px;width:${aqiInfo.pct}%;
            background-color:${aqiInfo.color};box-shadow:0 0 8px ${aqiInfo.color}80"></div>
        </div>
      </div>

      <!-- Sunrise -->
      <div class="glass-panel hoverable p-5" style="display:flex;flex-direction:column;gap:16px">
        <div style="display:flex;align-items:center;gap:8px;color:${muted}">
          <i data-lucide="sun" style="width:16px;height:16px"></i>
          <span class="label-text">Sunrise</span>
        </div>
        <div style="margin-top:8px">
          <div style="font-size:1.875rem;font-weight:600;color:${bodyText}">${sunrise.hm}<span style="font-size:1.25rem;color:${muted}"> ${sunrise.ampm}</span></div>
          <div style="font-size:0.75rem;color:${muted};margin-top:8px">Sunset: ${today.astro?.sunset||''}</div>
        </div>
      </div>

      <!-- Sunset -->
      <div class="glass-panel hoverable p-5" style="display:flex;flex-direction:column;gap:16px">
        <div style="display:flex;align-items:center;gap:8px;color:${muted}">
          <i data-lucide="sunset" style="width:16px;height:16px"></i>
          <span class="label-text">Sunset</span>
        </div>
        <div style="margin-top:8px">
          <div style="font-size:1.875rem;font-weight:600;color:${bodyText}">${sunset.hm}<span style="font-size:1.25rem;color:${muted}"> ${sunset.ampm}</span></div>
          <div style="font-size:0.75rem;color:${muted};margin-top:8px">Sunrise: ${today.astro?.sunrise||''}</div>
        </div>
      </div>

    </div><!-- /metric grid -->
  </div><!-- /right col -->
</div>`;
}

function escHtml(str) {
  return String(str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ══════════════════════════════════════════════════════════════════════════════
// EVENT LISTENERS & INIT
// ══════════════════════════════════════════════════════════════════════════════

function initListeners() {
  // Search form
  document.getElementById('search-form').addEventListener('submit', e => {
    e.preventDefault();
    const q = document.getElementById('search-input').value.trim();
    if (q) { state.query = q; fetchWeather(q); }
  });

  // Search input clear button
  document.getElementById('search-input').addEventListener('input', e => {
    const val = e.target.value;
    const clearBtn = document.getElementById('clear-btn');
    clearBtn.style.display = val ? 'flex' : 'none';
  });
  document.getElementById('clear-btn').addEventListener('click', () => {
    document.getElementById('search-input').value = '';
    document.getElementById('clear-btn').style.display = 'none';
    document.getElementById('search-input').focus();
  });

  // Locate button
  document.getElementById('locate-btn').addEventListener('click', requestLocation);

  // Dark/light toggle
  document.getElementById('theme-btn').addEventListener('click', () => {
    state.isDark = !state.isDark;
    render();
  });

  // Weather AI button
  document.getElementById('ai-btn').addEventListener('click', () => {
    if (state.weather) {
      try { sessionStorage.setItem('weather', JSON.stringify(state.weather)); } catch(e){}
    }
    window.location.href = '/weatherwise';
  });
}

function init() {
  if (window.lucide) lucide.createIcons();
  initListeners();
  // Apply default dark navbar immediately
  const navbar = document.getElementById('navbar');
  navbar.style.background = 'rgba(7,11,20,0.60)';
  navbar.style.borderBottom = '1px solid rgba(255,255,255,0.05)';
  requestLocation();
}

document.addEventListener('DOMContentLoaded', init);
