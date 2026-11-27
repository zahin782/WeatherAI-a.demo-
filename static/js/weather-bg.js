'use strict';

// ── Shared dynamic weather background (dark + light tuned) & location detector ─

(function () {
  const PAGE_BG_DARK = {
    sunny: '#160800',
    'clear-night': '#030612',
    cloudy: '#0c1118',
    foggy: '#0b1410',
    rain: '#040c1c',
    thunder: '#04050c',
    snow: '#080e1c',
    default: '#111318',
  };

  const PAGE_BG_LIGHT = {
    sunny: '#fdf5e6',
    'clear-night': '#edf1f8',
    cloudy: '#eef1f6',
    foggy: '#edf3f0',
    rain: '#e8eef7',
    thunder: '#eaeaf2',
    snow: '#eef3fa',
    default: '#f6f7fa',
  };

  const PAGE_GLOW_DARK = {
    sunny:
      'radial-gradient(ellipse 80% 42% at 50% -5%, rgba(255,130,0,0.18) 0%, transparent 70%)',
    'clear-night':
      'radial-gradient(ellipse 65% 35% at 75% 8%, rgba(70,100,210,0.10) 0%, transparent 65%)',
    cloudy:
      'radial-gradient(ellipse 70% 35% at 50% 0%, rgba(90,115,155,0.10) 0%, transparent 65%)',
    foggy:
      'radial-gradient(ellipse 70% 35% at 50% 20%, rgba(80,160,110,0.08) 0%, transparent 65%)',
    rain:
      'radial-gradient(ellipse 65% 30% at 50% 0%, rgba(45,90,190,0.12) 0%, transparent 65%)',
    thunder:
      'radial-gradient(ellipse 65% 30% at 50% 0%, rgba(70,50,140,0.14) 0%, transparent 65%)',
    snow:
      'radial-gradient(ellipse 65% 30% at 50% 0%, rgba(90,130,210,0.10) 0%, transparent 65%)',
    default: 'none',
  };

  const PAGE_GLOW_LIGHT = {
    sunny:
      'radial-gradient(ellipse 75% 40% at 65% -5%, rgba(245,165,36,0.22) 0%, transparent 70%)',
    'clear-night':
      'radial-gradient(ellipse 65% 35% at 75% 8%, rgba(79,112,186,0.12) 0%, transparent 65%)',
    cloudy:
      'radial-gradient(ellipse 70% 35% at 50% 0%, rgba(100,120,152,0.11) 0%, transparent 65%)',
    foggy:
      'radial-gradient(ellipse 70% 35% at 50% 20%, rgba(72,136,105,0.10) 0%, transparent 65%)',
    rain:
      'radial-gradient(ellipse 65% 30% at 50% 0%, rgba(56,102,190,0.12) 0%, transparent 65%)',
    thunder:
      'radial-gradient(ellipse 65% 30% at 50% 0%, rgba(82,70,145,0.12) 0%, transparent 65%)',
    snow:
      'radial-gradient(ellipse 65% 30% at 50% 0%, rgba(85,128,205,0.12) 0%, transparent 65%)',
    default: 'none',
  };

  function rng(min, max) {
    return min + Math.random() * (max - min);
  }

  const RAIN_DROPS = Array.from({ length: 65 }, () => ({
    left: `${rng(0, 100)}%`,
    delay: `${rng(0, 1.8)}s`,
    dur: `${rng(0.45, 0.85)}s`,
    h: rng(14, 26),
    op: rng(0.28, 0.6),
  }));

  const HEAVY_DROPS = Array.from({ length: 90 }, () => ({
    left: `${rng(0, 100)}%`,
    delay: `${rng(0, 1.2)}s`,
    dur: `${rng(0.3, 0.65)}s`,
    h: rng(18, 32),
    op: rng(0.32, 0.68),
  }));

  const SNOW_FLAKES = Array.from({ length: 75 }, () => ({
    left: `${rng(0, 100)}%`,
    delay: `${rng(0, 8)}s`,
    dur: `${rng(5, 14)}s`,
    size: rng(3, 7),
    op: rng(0.45, 0.85),
    swayDur: `${rng(3, 7)}s`,
    swayDelay: `${rng(0, 3)}s`,
    swayAmt: rng(12, 32),
  }));

  const STARS = Array.from({ length: 110 }, () => ({
    left: `${rng(0, 100)}%`,
    top: `${rng(0, 72)}%`,
    size: rng(1.2, 2.6),
    delay: `${rng(0, 5)}s`,
    dur: `${rng(2, 5)}s`,
    op: rng(0.35, 0.85),
  }));

  const SHOOTING_STARS = Array.from({ length: 3 }, () => ({
    top: `${rng(6, 32)}%`,
    left: `${rng(12, 70)}%`,
    delay: `${rng(2, 14)}s`,
    dur: `${rng(1.6, 3)}s`,
  }));

  const CLOUD_BLOBS = Array.from({ length: 6 }, (_, i) => ({
    top: `${rng(4, 52)}%`,
    w: rng(220, 460),
    h: rng(90, 150),
    blur: rng(38, 68),
    dur: `${rng(24, 55)}s`,
    delay: `${rng(-25, 0)}s`,
    op: rng(0.06, 0.14),
    dir: i % 2 === 0 ? 0 : 1,
  }));

  const FOG_BANDS = Array.from({ length: 5 }, (_, i) => ({
    top: `${8 + i * 16}%`,
    h: rng(80, 150),
    blur: rng(32, 58),
    dur: `${rng(18, 40)}s`,
    delay: `${rng(-20, 0)}s`,
    op: rng(0.07, 0.15),
    dir: i % 2 === 0 ? 1 : -1,
  }));

  let activeRenderKey = null;
  let lightningTimer = null;

  function getWeatherTheme(code, isDay) {
    if (code === 1000) return isDay ? 'sunny' : 'clear-night';
    if ([1003, 1006, 1009].includes(code)) return isDay ? 'cloudy' : 'clear-night';
    if ([1030, 1135, 1147].includes(code)) return 'foggy';
    if ([1087, 1273, 1276, 1279, 1282].includes(code)) return 'thunder';
    if (
      [
        1063, 1150, 1153, 1168, 1171, 1180, 1183, 1186, 1189, 1192, 1195, 1198, 1201, 1240, 1243,
        1246,
      ].includes(code)
    ) {
      return 'rain';
    }
    if (
      [1066, 1114, 1117, 1210, 1213, 1216, 1219, 1222, 1225, 1255, 1258, 1261, 1264].includes(code)
    ) {
      return 'snow';
    }
    return isDay ? 'sunny' : 'clear-night';
  }

  function renderParticles(weatherTheme, isLight) {
    switch (weatherTheme) {
      case 'sunny': {
        const sunCore = isLight
          ? 'radial-gradient(circle at 40% 40%, #fff4c2, #fbbf24 60%, #f59e0b)'
          : 'radial-gradient(circle at 40% 40%, #ffe066, #ffaa00 55%, #ff6600)';
        const sunShadow = isLight
          ? '0 0 50px rgba(245,158,11,0.35), 0 0 110px rgba(245,158,11,0.18)'
          : '0 0 60px rgba(255,180,0,0.7), 0 0 120px rgba(255,120,0,0.4), 0 0 240px rgba(255,80,0,0.2)';
        const ray1 = isLight ? 'rgba(245,158,11,0.08)' : 'rgba(255,180,0,0.09)';
        const ray2 = isLight ? 'rgba(245,158,11,0.04)' : 'rgba(255,160,0,0.04)';
        const halo = isLight
          ? 'radial-gradient(ellipse,rgba(245,165,36,0.16) 0%,rgba(245,158,11,0.04) 45%,transparent 70%)'
          : 'radial-gradient(ellipse,rgba(255,120,0,0.13) 0%,rgba(255,60,0,0.04) 40%,transparent 70%)';

        return `
          <div style="position:absolute;top:-10%;left:50%;transform:translateX(-50%);width:160vw;height:60vw;
            background:${halo};animation:sunny-breathe 6s ease-in-out infinite"></div>
          <div style="position:absolute;top:7%;left:66%;width:136px;height:136px;border-radius:50%;
            background:${sunCore};box-shadow:${sunShadow};
            animation:sun-pulse 5s ease-in-out infinite"></div>
          <div style="position:absolute;top:7%;left:66%;width:320px;height:320px;margin-left:-92px;margin-top:-92px;
            background:repeating-conic-gradient(${ray1} 0deg 7deg,transparent 7deg 18deg);
            border-radius:50%;animation:sun-rotate 28s linear infinite"></div>
          <div style="position:absolute;top:7%;left:66%;margin-left:-162px;margin-top:-162px;width:460px;height:460px;
            background:repeating-conic-gradient(${ray2} 0deg 4deg,transparent 4deg 9deg);
            border-radius:50%;animation:sun-rotate 50s linear infinite reverse"></div>
        `;
      }

      case 'clear-night': {
        const starColor = isLight ? '#5a74a8' : '#ffffff';
        const starScale = isLight ? 0.45 : 1;
        const streakColor = isLight ? 'rgba(72,102,168,0.55)' : 'rgba(255,255,255,0.85)';
        const moonFill = isLight ? '#8ba4d6' : '#dce8ff';
        const moonGlow = isLight
          ? 'drop-shadow(0 0 18px rgba(96,128,196,0.28))'
          : 'drop-shadow(0 0 24px rgba(170,205,255,0.45))';

        const stars = STARS.map(
          (s) =>
            `<div style="position:absolute;left:${s.left};top:${s.top};width:${s.size}px;height:${s.size}px;
              border-radius:50%;background:${starColor};opacity:${(s.op * starScale).toFixed(2)};
              animation:star-twinkle ${s.dur} ease-in-out ${s.delay} infinite"></div>`
        ).join('');

        const shooting = SHOOTING_STARS.map(
          (ss) =>
            `<div style="position:absolute;left:${ss.left};top:${ss.top};
              animation:shooting-star ${ss.dur} ease-out ${ss.delay} infinite">
              <div style="width:72px;height:1.5px;background:linear-gradient(to right,transparent,${streakColor},transparent);border-radius:2px"></div>
            </div>`
        ).join('');

        // True SVG crescent moon — never uses an overlapping dark cutout circle
        return `
          ${stars}${shooting}
          <svg width="68" height="68" viewBox="0 0 68 68"
            style="position:absolute;top:11%;right:12%;filter:${moonGlow};opacity:${isLight ? 0.65 : 0.92}">
            <path d="M44 10A24 24 0 1 0 58 46A19 19 0 1 1 44 10Z" fill="${moonFill}" />
          </svg>
        `;
      }

      case 'cloudy': {
        const blobColor = isLight ? 'rgba(130,152,188,1)' : 'rgba(200,220,255,1)';
        const opBoost = isLight ? 1.5 : 1;
        return CLOUD_BLOBS.map(
          (c) =>
            `<div style="position:absolute;top:${c.top};width:${c.w}px;height:${c.h}px;
              background:${blobColor};border-radius:50%;filter:blur(${c.blur}px);
              opacity:${Math.min(0.24, c.op * opBoost).toFixed(2)};
              animation:cloud-drift-${c.dir} ${c.dur} linear ${c.delay} infinite"></div>`
        ).join('');
      }

      case 'foggy': {
        const bandColor = isLight ? 'rgba(110,155,135,1)' : 'rgba(180,210,195,1)';
        const opBoost = isLight ? 1.25 : 1;
        return FOG_BANDS.map(
          (f) =>
            `<div style="position:absolute;top:${f.top};left:-30%;width:160%;height:${f.h}px;
              background:${bandColor};filter:blur(${f.blur}px);
              opacity:${Math.min(0.22, f.op * opBoost).toFixed(2)};
              animation:fog-drift-${f.dir > 0 ? 'r' : 'l'} ${f.dur} ease-in-out ${f.delay} infinite"></div>`
        ).join('');
      }

      case 'rain':
      case 'thunder': {
        const heavy = weatherTheme === 'thunder';
        const drops = heavy ? HEAVY_DROPS : RAIN_DROPS;
        const w = heavy ? 1.5 : 1;
        const grad = isLight
          ? heavy
            ? 'linear-gradient(to bottom,transparent,rgba(55,95,175,0.55))'
            : 'linear-gradient(to bottom,transparent,rgba(65,112,195,0.45))'
          : heavy
            ? 'linear-gradient(to bottom,transparent,rgba(160,200,255,0.65))'
            : 'linear-gradient(to bottom,transparent,rgba(174,214,241,0.55))';

        return drops
          .map(
            (d) =>
              `<div style="position:absolute;left:${d.left};top:-30px;width:${w}px;height:${d.h}px;
                background:${grad};animation:rain-fall ${d.dur} linear ${d.delay} infinite;
                opacity:${d.op}"></div>`
          )
          .join('');
      }

      case 'snow': {
        const flakeBg = isLight ? 'rgba(92,134,206,0.65)' : 'rgba(220,235,255,0.9)';
        const flakeShadow = isLight
          ? '0 0 3px rgba(92,134,206,0.35)'
          : '0 0 2px rgba(200,220,255,0.5)';
        return SNOW_FLAKES.map(
          (f) =>
            `<div style="position:absolute;left:${f.left};top:-10px;
              animation:snow-sway ${f.swayDur} ease-in-out ${f.swayDelay} infinite alternate;
              --sw:${f.swayAmt}px">
              <div style="width:${f.size}px;height:${f.size}px;border-radius:50%;background:${flakeBg};
                animation:snow-fall ${f.dur} linear ${f.delay} infinite;opacity:${f.op};
                box-shadow:${flakeShadow}"></div>
            </div>`
        ).join('');
      }

      default:
        return '';
    }
  }

  function triggerLightningFlash(isLight) {
    const el = document.getElementById('lightning-flash');
    if (!el) return;
    el.style.background = isLight ? 'rgba(130, 155, 220, 0.16)' : 'rgba(200, 220, 255, 0.18)';
    el.style.animation = 'none';
    void el.offsetHeight;
    el.style.display = 'block';
    el.style.animation = 'lightning-flash 0.55s ease-out forwards';
    setTimeout(() => {
      el.style.display = 'none';
    }, 600);
  }

  function startLightning(isLight) {
    stopLightning();
    const schedule = () => {
      lightningTimer = setTimeout(() => {
        triggerLightningFlash(isLight);
        schedule();
      }, 1800 + Math.random() * 4500);
    };
    lightningTimer = setTimeout(() => {
      triggerLightningFlash(isLight);
      schedule();
    }, 1000 + Math.random() * 2000);
  }

  function stopLightning() {
    if (lightningTimer) {
      clearTimeout(lightningTimer);
      lightningTimer = null;
    }
  }

  function applyWeatherBackground(weather, uiTheme) {
    const weatherTheme = weather?.current?.condition
      ? getWeatherTheme(weather.current.condition.code, weather.current.is_day === 1)
      : 'default';

    const isLight = uiTheme === 'light';
    const renderKey = `${weatherTheme}:${isLight ? 'light' : 'dark'}`;
    const bgColor = isLight ? PAGE_BG_LIGHT[weatherTheme] : PAGE_BG_DARK[weatherTheme];
    const glow = isLight ? PAGE_GLOW_LIGHT[weatherTheme] : PAGE_GLOW_DARK[weatherTheme];

    const bgEl = document.getElementById('weather-bg');
    const glowEl = document.getElementById('bg-glow');
    const particlesEl = document.getElementById('bg-particles');

    if (bgEl) bgEl.style.backgroundColor = bgColor;
    if (glowEl) glowEl.style.background = glow;

    if (particlesEl && activeRenderKey !== renderKey) {
      particlesEl.innerHTML = renderParticles(weatherTheme, isLight);
      activeRenderKey = renderKey;
    }

    if (weatherTheme === 'thunder') {
      startLightning(isLight);
    } else {
      stopLightning();
    }
  }

  /**
   * Reliable location detector:
   * 1. Browser GPS geolocation (exact coordinates)
   * 2. Browser-side IP geolocation (GeoJS, resolves user's public IP)
   * 3. Server-side /api/locate fallback
   * 4. Default city: Dhaka, Bangladesh
   */
  async function detectUserLocation() {
    if (navigator.geolocation) {
      const gpsQuery = await new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve(`${pos.coords.latitude.toFixed(4)},${pos.coords.longitude.toFixed(4)}`),
          () => resolve(null),
          { enableHighAccuracy: false, timeout: 5000, maximumAge: 300000 }
        );
      });
      if (gpsQuery) return gpsQuery;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const resp = await fetch('https://get.geojs.io/v1/ip/geo.json', { signal: controller.signal });
      clearTimeout(timer);
      if (resp.ok) {
        const data = await resp.json();
        if (data.latitude && data.longitude) {
          return `${data.latitude},${data.longitude}`;
        }
        if (data.city) return data.city;
      }
    } catch {
      // Fall through to server IP lookup
    }

    try {
      const resp = await fetch('/api/locate');
      if (resp.ok) {
        const data = await resp.json();
        if (data.query) return data.query;
      }
    } catch {
      // Fall through to default city
    }

    return 'Dhaka, Bangladesh';
  }

  window.WeatherEnv = {
    applyWeatherBackground,
    detectUserLocation,
  };
})();
