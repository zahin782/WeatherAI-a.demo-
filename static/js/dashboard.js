'use strict';

// ── State ────────────────────────────────────────────────────────────────────

const DEFAULT_LOCATION = 'Dhaka, Bangladesh';

const state = {
  weather: null,
  query: '',
  loading: false,
  locLoading: false,
  error: null,
  theme: loadSavedTheme(),
  hourlyPoints: [],
  activeHourIndex: 0,
};

function loadSavedTheme() {
  try {
    return localStorage.getItem('weather_theme') === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function saveTheme(theme) {
  try {
    localStorage.setItem('weather_theme', theme);
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

function saveWeatherState(weather, query) {
  try {
    sessionStorage.setItem('weather', JSON.stringify(weather));
    const q = query || weather?.location?.name || '';
    if (q) {
      sessionStorage.setItem('weather_last_query', q);
      localStorage.setItem('weather_last_query', q);
    }
  } catch {
    // Ignore storage errors
  }
}

function loadCachedWeather() {
  try {
    const raw = sessionStorage.getItem('weather');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.current) return null;
    if (typeof parsed.location?.lat !== 'number' || typeof parsed.location?.lon !== 'number') {
      return null;
    }
    const locText = `${parsed.location?.name || ''} ${parsed.location?.country || ''}`;
    if (/[\u0980-\u09FF]/.test(locText)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function loadSavedQuery() {
  try {
    return sessionStorage.getItem('weather_last_query') || localStorage.getItem('weather_last_query') || '';
  } catch {
    return '';
  }
}

// ── Weather formatting helpers ───────────────────────────────────────────────

function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getWeatherIconName(code, isDay) {
  if (code === 1000) return isDay ? 'sun' : 'moon';
  if ([1003, 1006, 1009].includes(code)) return 'cloud';
  if ([1030, 1135, 1147].includes(code)) return 'cloud-fog';
  if ([1087, 1273, 1276, 1279, 1282].includes(code)) return 'cloud-lightning';
  if ([1066, 1114, 1117, 1210, 1213, 1216, 1219, 1222, 1225, 1255, 1258].includes(code)) {
    return 'cloud-snow';
  }
  return 'cloud-rain';
}

function getUVInfo(uv) {
  if (uv <= 2) return { label: 'Low', color: 'var(--sem-good)' };
  if (uv <= 5) return { label: 'Moderate', color: 'var(--sem-moderate)' };
  if (uv <= 7) return { label: 'High', color: 'var(--sem-high)' };
  if (uv <= 10) return { label: 'Very high', color: 'var(--sem-unhealthy)' };
  return { label: 'Extreme', color: 'var(--sem-extreme)' };
}

function getAQIInfo(index) {
  const levels = {
    1: { label: 'Good', color: 'var(--sem-good)' },
    2: { label: 'Moderate', color: 'var(--sem-moderate)' },
    3: { label: 'Sensitive groups', color: 'var(--sem-high)' },
    4: { label: 'Unhealthy', color: 'var(--sem-unhealthy)' },
    5: { label: 'Very unhealthy', color: 'var(--sem-extreme)' },
    6: { label: 'Hazardous', color: 'var(--sem-unhealthy)' },
  };
  return levels[index] || { label: 'Unavailable', color: 'var(--text-muted)' };
}

function getHumidityLabel(h) {
  if (h < 30) return 'Very dry';
  if (h < 50) return 'Dry';
  if (h < 70) return 'Comfortable';
  if (h < 85) return 'Humid';
  return 'Very humid';
}

function getRainLabel(p) {
  if (p < 20) return 'Unlikely today';
  if (p < 60) return 'Possible later';
  return 'Likely today';
}

function getPressureLabel(mb) {
  if (mb < 1000) return 'Low';
  if (mb <= 1022) return 'Normal';
  return 'High';
}

function getVisibilityLabel(km) {
  if (km < 1) return 'Very poor';
  if (km < 4) return 'Poor';
  if (km < 10) return 'Moderate';
  return 'Clear';
}

function getDayName(dateStr, index) {
  if (index === 0) return 'Today';
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' });
}

function parseClockMinutes(clockStr) {
  const match = String(clockStr || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return null;
  let hours = Number(match[1]) % 12;
  const minutes = Number(match[2]);
  if (match[3].toUpperCase() === 'PM') hours += 12;
  return hours * 60 + minutes;
}

function getDaylightProgress(localtime, sunriseStr, sunsetStr) {
  const rise = parseClockMinutes(sunriseStr);
  const set = parseClockMinutes(sunsetStr);
  if (rise === null || set === null || set <= rise) return 50;

  const localDate = localtime ? new Date(localtime.replace(' ', 'T')) : new Date();
  const nowMin = localDate.getHours() * 60 + localDate.getMinutes();
  const pct = ((nowMin - rise) / (set - rise)) * 100;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

function extract24HourPoints(weather) {
  const days = weather.forecast?.forecastday || [];
  const allHours = [
    ...(days[0]?.hour || []),
    ...(days[1]?.hour || []),
  ];

  if (allHours.length === 0) return [];

  const localPrefix = (weather.location?.localtime || '')
    .replace(' ', 'T')
    .slice(0, 13);

  let startIndex = localPrefix
    ? allHours.findIndex((h) => h.time.replace(' ', 'T').slice(0, 13) >= localPrefix)
    : 0;
  if (startIndex < 0) startIndex = 0;

  const window24 = allHours.slice(startIndex, startIndex + 24);
  const sampled = [];
  for (let i = 0; i < window24.length; i += 2) {
    const h = window24[i];
    const hourNum = Number((h.time.split(' ')[1] || '00:00').split(':')[0]);
    const label = i === 0 ? 'Now' : `${hourNum % 12 || 12} ${hourNum >= 12 ? 'PM' : 'AM'}`;
    sampled.push({
      label,
      temp: Math.round(h.temp_c),
      rain: Math.round(h.chance_of_rain ?? 0),
      condition: h.condition?.text || '',
    });
  }

  return sampled;
}

// ── Theme & Icons ────────────────────────────────────────────────────────────

function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme);
  const btn = document.getElementById('theme-btn');
  if (btn) {
    const iconName = state.theme === 'dark' ? 'sun' : 'moon';
    btn.innerHTML = `<i data-lucide="${iconName}" width="16" height="16" stroke-width="1.5"></i>`;
  }
  if (window.WeatherEnv) {
    window.WeatherEnv.applyWeatherBackground(state.weather, state.theme);
  }
  refreshIcons();
}

function refreshIcons() {
  if (window.lucide) {
    lucide.createIcons();
  }
}

// ── Weather API ──────────────────────────────────────────────────────────────

async function fetchWeather(query) {
  state.loading = true;
  state.error = null;
  updateSearchIcon(true);
  render();

  try {
    const res = await fetch(`/api/weather?q=${encodeURIComponent(query)}`);
    if (res.status === 400 || res.status === 404) {
      const body = await res.json().catch(() => ({}));
      const code = body?.error?.code;
      state.error = code === 1006 || res.status === 400 ? 'not_found' : 'network';
      state.weather = null;
    } else if (!res.ok) {
      state.error = 'network';
      state.weather = null;
    } else {
      state.weather = await res.json();
      state.query = query;
      state.hourlyPoints = extract24HourPoints(state.weather);
      state.activeHourIndex = 0;
      saveWeatherState(state.weather, query);
    }
  } catch {
    state.error = 'network';
    state.weather = null;
  }

  state.loading = false;
  updateSearchIcon(false);
  render();
}

function setLocateButtonLoading(loading) {
  const btn = document.getElementById('locate-btn');
  if (!btn) return;
  btn.disabled = loading;
  btn.innerHTML = loading
    ? '<i data-lucide="loader-2" width="16" height="16" stroke-width="1.5" class="loader-spin"></i>'
    : '<i data-lucide="locate-fixed" width="16" height="16" stroke-width="1.5"></i>';
  refreshIcons();
}

async function requestLocation() {
  if (state.locLoading) return;
  state.locLoading = true;
  setLocateButtonLoading(true);

  if (!state.weather) {
    document.getElementById('loader-text').textContent = 'Detecting location';
    document.getElementById('initial-loader').style.display = 'flex';
  }

  try {
    const detected = window.WeatherEnv
      ? await window.WeatherEnv.detectUserLocation()
      : DEFAULT_LOCATION;
    state.locLoading = false;
    setLocateButtonLoading(false);
    await fetchWeather(detected);
  } catch {
    state.locLoading = false;
    setLocateButtonLoading(false);
    if (!state.weather) {
      await fetchWeather(DEFAULT_LOCATION);
    }
  }
}

function updateSearchIcon(loading) {
  const wrap = document.getElementById('search-icon-wrap');
  if (!wrap) return;
  wrap.innerHTML = loading
    ? '<i data-lucide="loader-2" width="16" height="16" stroke-width="1.5" class="loader-spin"></i>'
    : '<i data-lucide="search" width="16" height="16" stroke-width="1.5"></i>';
  refreshIcons();
}

// ── 24-hour SVG temperature & rain curve ─────────────────────────────────────

function buildSmoothPath(coords) {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;

  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function renderHourlyChartSvg(points, activeIndex, containerWidth) {
  if (!points.length) {
    return '<div class="panel-meta">Hourly data unavailable</div>';
  }

  const width = Math.max(320, Math.round(containerWidth || 680));
  const height = 220;
  const padLeft = 40;
  const padRight = 20;
  const padTop = 16;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const temps = points.map((p) => p.temp);
  const rawMin = Math.min(...temps);
  const rawMax = Math.max(...temps);
  const minT = Math.floor(rawMin - 2);
  const maxT = Math.ceil(rawMax + 2);
  const spanT = Math.max(4, maxT - minT);

  const stepX = points.length > 1 ? plotW / (points.length - 1) : 0;

  const coords = points.map((p, i) => ({
    x: padLeft + i * stepX,
    y: padTop + ((maxT - p.temp) / spanT) * plotH,
    ...p,
  }));

  const curvePath = buildSmoothPath(coords);
  const baselineY = padTop + plotH;
  const areaPath =
    `${curvePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} ` +
    `L ${coords[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`;

  // 3 horizontal grid ticks (max, mid, min)
  const yTicks = [maxT, Math.round((maxT + minT) / 2), minT];
  const gridHtml = yTicks
    .map((t) => {
      const y = padTop + ((maxT - t) / spanT) * plotH;
      return `
        <line class="chart-grid-line" x1="${padLeft}" y1="${y.toFixed(1)}" x2="${width - padRight}" y2="${y.toFixed(1)}" />
        <text class="chart-axis-text" x="${padLeft - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end">${t}°</text>
      `;
    })
    .join('');

  // Subtle baseline rain bars
  const maxRainBarH = 44;
  const rainBarsHtml = coords
    .map((pt, i) => {
      if (pt.rain <= 0) return '';
      const barH = Math.max(4, (pt.rain / 100) * maxRainBarH);
      const isActive = i === activeIndex;
      return `<rect
        class="chart-rain-bar ${isActive ? 'is-active' : ''}"
        x="${(pt.x - 5).toFixed(1)}"
        y="${(baselineY - barH).toFixed(1)}"
        width="10"
        height="${barH.toFixed(1)}"
        rx="2"
      />`;
    })
    .join('');

  // Active guide line & points
  const activePt = coords[activeIndex] || coords[0];
  const guideHtml = `<line class="chart-guide" x1="${activePt.x.toFixed(1)}" y1="${padTop}" x2="${activePt.x.toFixed(1)}" y2="${baselineY}" />`;

  const dotsHtml = coords
    .map((pt, i) => {
      const isActive = i === activeIndex;
      if (!isActive && i !== 0) return '';
      return `<circle class="chart-dot ${isActive ? 'is-active' : ''}" cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="${isActive ? 4.5 : 3}" />`;
    })
    .join('');

  // X-axis labels (show every second slot or active slot for calm spacing)
  const xLabelsHtml = coords
    .map((pt, i) => {
      const show = i === 0 || i === activeIndex || i % 2 === 0;
      if (!show) return '';
      return `<text class="chart-axis-text ${i === activeIndex ? 'is-active' : ''}" x="${pt.x.toFixed(1)}" y="${height - 8}" text-anchor="middle">${escHtml(pt.label)}</text>`;
    })
    .join('');

  // Interactive hover columns
  const colW = Math.max(24, stepX);
  const hitsHtml = coords
    .map((pt, i) => {
      const x = Math.max(padLeft - 10, pt.x - colW / 2);
      return `<rect class="chart-hit" data-hour-index="${i}" x="${x.toFixed(1)}" y="${padTop}" width="${colW.toFixed(1)}" height="${plotH + padBottom}" />`;
    })
    .join('');

  return `
    <svg class="forecast-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="24-hour temperature and rain forecast">
      <defs>
        <linearGradient id="tempAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.18" />
          <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.0" />
        </linearGradient>
      </defs>
      ${gridHtml}
      ${rainBarsHtml}
      <path d="${areaPath}" fill="url(#tempAreaGrad)" />
      <path class="chart-curve" d="${curvePath}" />
      ${guideHtml}
      ${dotsHtml}
      ${xLabelsHtml}
      ${hitsHtml}
    </svg>
  `;
}

function mountHourlyChart() {
  const wrap = document.getElementById('hourly-chart-wrap');
  if (!wrap || !state.hourlyPoints.length) return;
  wrap.innerHTML = renderHourlyChartSvg(
    state.hourlyPoints,
    state.activeHourIndex,
    wrap.clientWidth
  );
  bindChartListeners();
}

function updateChartSelection(index) {
  if (index === state.activeHourIndex) return;
  if (index < 0 || index >= state.hourlyPoints.length) return;
  state.activeHourIndex = index;

  mountHourlyChart();

  const readout = document.getElementById('hourly-readout');
  const pt = state.hourlyPoints[index];
  if (readout && pt) {
    readout.innerHTML = formatHourlyReadout(pt);
  }
}

function formatHourlyReadout(pt) {
  if (!pt) return '';
  return `
    <span>${escHtml(pt.label)}</span>
    <span class="chart-readout-temp">${pt.temp}°C</span>
    <span>${pt.rain}% rain</span>
  `;
}

function bindChartListeners() {
  document.querySelectorAll('.chart-hit').forEach((el) => {
    const idx = Number(el.getAttribute('data-hour-index'));
    el.addEventListener('mouseenter', () => updateChartSelection(idx));
    el.addEventListener('click', () => updateChartSelection(idx));
  });
}

// ── Rendering ────────────────────────────────────────────────────────────────

function render() {
  if (window.WeatherEnv) {
    window.WeatherEnv.applyWeatherBackground(state.weather, state.theme);
  }

  const loader = document.getElementById('initial-loader');
  const content = document.getElementById('content');
  const isLoading = state.loading || state.locLoading;

  if (isLoading && !state.weather && !state.error) {
    loader.style.display = 'flex';
    content.innerHTML = '';
    if (window.WeatherMap) {
      window.WeatherMap.syncWeather(null, state.theme);
    }
    return;
  }

  loader.style.display = 'none';

  if (state.error) {
    content.innerHTML = renderError(state.error);
    attachErrorListeners();
    if (window.WeatherMap) {
      window.WeatherMap.syncWeather(null, state.theme);
    }
    refreshIcons();
    return;
  }

  if (!state.weather) return;

  content.innerHTML = renderDashboard(state.weather);
  mountHourlyChart();
  if (window.WeatherMap) {
    window.WeatherMap.syncWeather(state.weather, state.theme);
  }
  refreshIcons();
}

function renderError(type) {
  const isNotFound = type === 'not_found';
  return `
    <div class="panel error-panel enter">
      <h2 class="error-title">${isNotFound ? 'City not found' : 'Unable to load weather'}</h2>
      <p class="error-desc">${
        isNotFound
          ? `No station matched "${escHtml(state.query)}". Try another city name.`
          : 'Could not reach the weather service. Check your connection and try again.'
      }</p>
      <div>
        <button id="error-action-btn" class="secondary-btn" type="button">
          ${isNotFound ? 'Clear search' : 'Retry'}
        </button>
      </div>
    </div>
  `;
}

function attachErrorListeners() {
  const btn = document.getElementById('error-action-btn');
  if (!btn) return;
  if (state.error === 'not_found') {
    btn.addEventListener('click', () => {
      state.error = null;
      state.query = '';
      const input = document.getElementById('search-input');
      input.value = '';
      updateClearButton('');
      input.focus();
      fetchWeather(loadSavedQuery() || DEFAULT_LOCATION);
    });
  } else {
    btn.addEventListener('click', () => fetchWeather(state.query || loadSavedQuery() || DEFAULT_LOCATION));
  }
}

function renderDashboard(weather) {
  const cur = weather.current;
  const loc = weather.location;
  const days = weather.forecast?.forecastday || [];
  const today = days[0];

  const localObj = loc.localtime ? new Date(loc.localtime.replace(' ', 'T')) : null;
  const localDate = localObj
    ? localObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
    : '';
  const localTime = localObj
    ? localObj.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
    : '';

  const condIcon = getWeatherIconName(cur.condition.code, cur.is_day === 1);
  const uvInfo = getUVInfo(cur.uv);
  const aqiIndex = cur.air_quality?.['us-epa-index'] ?? 1;
  const aqiInfo = getAQIInfo(aqiIndex);
  const pm25 = cur.air_quality ? Math.round(cur.air_quality.pm2_5) : null;

  const sunrise = today?.astro?.sunrise || '--:--';
  const sunset = today?.astro?.sunset || '--:--';
  const daylightPct = getDaylightProgress(loc.localtime, sunrise, sunset);

  // Compute global 3-day range for calibrated forecast bars
  const allLows = days.map((d) => d.day.mintemp_c);
  const allHighs = days.map((d) => d.day.maxtemp_c);
  const globalMin = allLows.length ? Math.min(...allLows) : 0;
  const globalMax = allHighs.length ? Math.max(...allHighs) : 30;
  const globalSpan = Math.max(4, globalMax - globalMin);

  const forecastRowsHtml = days
    .map((day, idx) => {
      const icon = getWeatherIconName(day.day.condition.code, true);
      const leftPct = ((day.day.mintemp_c - globalMin) / globalSpan) * 100;
      const widthPct = Math.max(12, ((day.day.maxtemp_c - day.day.mintemp_c) / globalSpan) * 100);
      const rainPct = day.day.daily_chance_of_rain;
      return `
        <div class="forecast-row">
          <span class="forecast-day ${idx === 0 ? 'is-today' : ''}">${getDayName(day.date, idx)}</span>
          <span class="forecast-icon" aria-hidden="true">
            <i data-lucide="${icon}" width="16" height="16" stroke-width="1.5"></i>
          </span>
          <span class="forecast-low mono">${Math.round(day.day.mintemp_c)}°</span>
          <div class="range-track">
            <div class="range-fill ${idx === 0 ? 'is-today' : ''}" style="left:${leftPct.toFixed(1)}%;width:${Math.min(100 - leftPct, widthPct).toFixed(1)}%"></div>
          </div>
          <span class="forecast-high mono">${Math.round(day.day.maxtemp_c)}°</span>
          <span class="forecast-rain mono">${rainPct > 0 ? `${rainPct}%` : '—'}</span>
        </div>
      `;
    })
    .join('');

  const activePoint = state.hourlyPoints[state.activeHourIndex] || state.hourlyPoints[0];

  return `
    <section class="obs-header enter">
      <div class="obs-title-group">
        <h1 class="obs-city">${escHtml(loc.name)}</h1>
        <span class="obs-country">${escHtml(loc.country)}</span>
      </div>
      <div class="obs-meta mono">
        <span class="status-dot" style="background: var(--sem-good)"></span>
        <span>Observed ${escHtml(localDate)}${localTime ? ` · ${escHtml(localTime)}` : ''}</span>
      </div>
    </section>

    <div class="dash-grid">
      <!-- Current observation -->
      <section class="panel current-panel col-current enter">
        <div>
          <div class="panel-header">
            <h2 class="panel-title">Current conditions</h2>
            <span class="panel-meta mono">H ${Math.round(today?.day?.maxtemp_c ?? cur.temp_c)}° · L ${Math.round(today?.day?.mintemp_c ?? cur.temp_c)}°</span>
          </div>

          <div class="current-temp-row">
            <div class="current-temp tabular">${Math.round(cur.temp_c)}°</div>
          </div>

          <div class="current-condition-block">
            <div class="current-condition">
              <i data-lucide="${condIcon}" width="18" height="18" stroke-width="1.5"></i>
              <span>${escHtml(cur.condition.text)}</span>
            </div>
            <div class="current-sub mono">Feels like ${Math.round(cur.feelslike_c)}°C</div>
          </div>
        </div>

        <div class="daylight-block">
          <div class="daylight-track" aria-hidden="true">
            <div class="daylight-fill" style="width:${daylightPct}%"></div>
            <div class="daylight-dot" style="left:${daylightPct}%"></div>
          </div>
          <div class="daylight-labels mono">
            <span>Sunrise <strong>${escHtml(sunrise)}</strong></span>
            <span>Sunset <strong>${escHtml(sunset)}</strong></span>
          </div>
        </div>
      </section>

      <!-- 24-hour forecast chart -->
      <section class="panel chart-panel col-chart enter-delay-1">
        <div class="panel-header">
          <h2 class="panel-title">24-hour forecast</h2>
          <div id="hourly-readout" class="chart-readout mono">
            ${formatHourlyReadout(activePoint)}
          </div>
        </div>

        <div id="hourly-chart-wrap" class="chart-wrap">
          ${renderHourlyChartSvg(state.hourlyPoints, state.activeHourIndex)}
        </div>

        <div class="chart-legend">
          <div class="chart-legend-items">
            <span class="legend-item"><span class="legend-line"></span>Temperature (°C)</span>
            <span class="legend-item"><span class="legend-bar"></span>Rain chance</span>
          </div>
          <span class="mono">Hover to inspect hours</span>
        </div>
      </section>

      <!-- Atmospheric readings (6 crisp stat cards) -->
      <section class="col-metrics metrics-grid enter-delay-2" aria-label="Atmospheric readings">
        <div class="stat-card">
          <span class="stat-label">Humidity</span>
          <div>
            <div class="stat-value mono">${cur.humidity}<span class="stat-unit">%</span></div>
            <div class="stat-note">${getHumidityLabel(cur.humidity)}</div>
          </div>
        </div>

        <div class="stat-card">
          <span class="stat-label">Wind</span>
          <div>
            <div class="stat-value mono">${Math.round(cur.wind_kph)}<span class="stat-unit">km/h</span></div>
            <div class="stat-note">From ${escHtml(cur.wind_dir)}</div>
          </div>
        </div>

        <div class="stat-card">
          <span class="stat-label">Rain chance</span>
          <div>
            <div class="stat-value mono">${today?.day?.daily_chance_of_rain ?? 0}<span class="stat-unit">%</span></div>
            <div class="stat-note">${getRainLabel(today?.day?.daily_chance_of_rain ?? 0)}</div>
          </div>
        </div>

        <div class="stat-card">
          <span class="stat-label">Pressure</span>
          <div>
            <div class="stat-value mono">${cur.pressure_mb}<span class="stat-unit">hPa</span></div>
            <div class="stat-note">${getPressureLabel(cur.pressure_mb)}</div>
          </div>
        </div>

        <div class="stat-card">
          <span class="stat-label">Visibility</span>
          <div>
            <div class="stat-value mono">${Math.round(cur.vis_km)}<span class="stat-unit">km</span></div>
            <div class="stat-note">${getVisibilityLabel(cur.vis_km)}</div>
          </div>
        </div>

        <div class="stat-card">
          <span class="stat-label">UV index</span>
          <div>
            <div class="stat-value mono">${Math.round(cur.uv)}</div>
            <div class="stat-note">
              <span class="status-dot" style="background:${uvInfo.color}"></span>
              <span>${uvInfo.label}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- Right column: 3-day outlook + Air quality -->
      <aside class="col-side enter-delay-2">
        <section class="panel">
          <div class="panel-header">
            <h2 class="panel-title">3-day forecast</h2>
            <span class="panel-meta mono">Low / High</span>
          </div>
          <div class="forecast-list">${forecastRowsHtml}</div>
        </section>

        <section class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Air quality</h2>
            <span class="panel-meta mono">US EPA ${aqiIndex}</span>
          </div>
          <div class="aqi-row">
            <div class="stat-value mono">
              ${pm25 !== null ? pm25 : '—'}${pm25 !== null ? '<span class="stat-unit">µg/m³ PM2.5</span>' : ''}
            </div>
            <div class="aqi-status">
              <span class="status-dot" style="background:${aqiInfo.color}"></span>
              <span>${aqiInfo.label}</span>
            </div>
          </div>
        </section>
      </aside>
    </div>
  `;
}

// ── Event listeners & init ───────────────────────────────────────────────────

function updateClearButton(value) {
  const clearBtn = document.getElementById('clear-btn');
  const keycap = document.getElementById('search-keycap');
  const hasValue = Boolean(value);
  if (clearBtn) clearBtn.style.display = hasValue ? 'inline-flex' : 'none';
  if (keycap) keycap.style.display = hasValue ? 'none' : 'inline-block';
}

function initListeners() {
  const form = document.getElementById('search-form');
  const input = document.getElementById('search-input');
  const clearBtn = document.getElementById('clear-btn');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const query = input.value.trim();
    if (query) {
      state.query = query;
      fetchWeather(query);
    }
  });

  input.addEventListener('input', (e) => {
    updateClearButton(e.target.value);
  });

  clearBtn.addEventListener('click', () => {
    input.value = '';
    updateClearButton('');
    input.focus();
  });

  // Keyboard shortcut: "/" focuses search, Escape blurs
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== input && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      input.focus();
    } else if (e.key === 'Escape' && document.activeElement === input) {
      input.blur();
    }
  });

  window.addEventListener('resize', () => {
    if (state.weather) mountHourlyChart();
  });

  document.getElementById('locate-btn').addEventListener('click', requestLocation);

  document.getElementById('theme-btn').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    saveTheme(state.theme);
    applyTheme();
  });

  document.getElementById('ai-btn').addEventListener('click', () => {
    if (state.weather) {
      saveWeatherState(state.weather, state.query);
    }
    window.location.href = '/weatherwise';
  });
}

function bindWeatherMap() {
  if (!window.WeatherMap) return;
  window.WeatherMap.setPickLocationHandler((lat, lng) => {
    const coordQuery = `${lat.toFixed(4)},${lng.toFixed(4)}`;
    state.query = coordQuery;
    fetchWeather(coordQuery);
  });
  if (state.weather) {
    window.WeatherMap.syncWeather(state.weather, state.theme);
  }
}

function init() {
  applyTheme();
  initListeners();
  bindWeatherMap();

  // Preserve the current location when returning from WeatherWise or reloading
  const cached = loadCachedWeather();
  const savedQuery = loadSavedQuery();

  if (cached) {
    state.weather = cached;
    state.query = savedQuery || cached.location?.name || DEFAULT_LOCATION;
    state.hourlyPoints = extract24HourPoints(cached);
    state.activeHourIndex = 0;
    render();
    return;
  }

  document.getElementById('loader-text').textContent = 'Loading weather';
  fetchWeather(savedQuery || DEFAULT_LOCATION);
}

document.addEventListener('DOMContentLoaded', init);
window.addEventListener('load', bindWeatherMap);
