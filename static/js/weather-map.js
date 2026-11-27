import { setOptions, importLibrary } from '/vendor/googlemaps-loader.js';

const DEFAULT_COORDS = { lat: 23.8103, lng: 90.4125 }; // Dhaka, Bangladesh
const ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
const RADAR_MAX_ZOOM = 10;

let map = null;
let stationMarker = null;
let stationBadgeEl = null;
let MapCtor = null;
let ImageMapTypeCtor = null;
let SizeCtor = null;
let AdvancedMarkerCtor = null;
let ColorSchemeEnum = null;

let initPromise = null;
let currentLocation = null;
let currentWeather = null;
let pickLocationHandler = null;

// Radar state
let radarHost = '';
let radarFrames = [];
let radarIndex = 0;
let radarEnabled = true;
let radarPlaying = false;
let radarTimer = null;
let radarLayer = null;

function $(id) {
  return document.getElementById(id);
}

function showQuotaBanner() {
  const banner = $('gmp-quota-banner');
  if (banner) {
    banner.hidden = false;
  }
}

window.addEventListener('gmp-quota-exceeded', showQuotaBanner);

function setMapStatus(message, isVisible = true) {
  const statusEl = $('map-status-overlay');
  const textEl = $('map-status-text');
  if (!statusEl || !textEl) return;
  textEl.textContent = message;
  statusEl.hidden = !isVisible;
}

function formatRadarTime(unixSeconds) {
  if (!unixSeconds) return '—';
  const date = new Date(unixSeconds * 1000);
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function formatCoords(lat, lng) {
  const latHem = lat >= 0 ? 'N' : 'S';
  const lngHem = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}°${latHem}, ${Math.abs(lng).toFixed(2)}°${lngHem}`;
}

function buildStationBadge(weather) {
  const el = document.createElement('div');
  el.className = 'map-station-pin';

  const tempSpan = document.createElement('span');
  tempSpan.className = 'map-station-temp mono';
  tempSpan.textContent =
    typeof weather?.current?.temp_c === 'number'
      ? `${Math.round(weather.current.temp_c)}°`
      : '—';

  const nameSpan = document.createElement('span');
  nameSpan.className = 'map-station-name';
  nameSpan.textContent = weather?.location?.name || 'Station';

  el.appendChild(tempSpan);
  el.appendChild(nameSpan);
  return el;
}

function updateStationMarker(lat, lng, weather) {
  if (!map || !AdvancedMarkerCtor) return;
  const position = { lat, lng };

  const badge = buildStationBadge(weather);

  if (!stationMarker) {
    stationMarker = new AdvancedMarkerCtor({
      map,
      position,
      title: weather?.location?.name || 'Weather station',
    });
    stationMarker.append(badge);
    stationBadgeEl = badge;
    return;
  }

  stationMarker.position = position;
  stationMarker.title = weather?.location?.name || 'Weather station';
  if (stationBadgeEl && stationBadgeEl.parentNode === stationMarker) {
    stationMarker.removeChild(stationBadgeEl);
  }
  stationMarker.append(badge);
  stationBadgeEl = badge;
}

function buildRadarImageMapType(frame) {
  if (!ImageMapTypeCtor || !SizeCtor || !radarHost || !frame?.path) return null;

  return new ImageMapTypeCtor({
    name: 'Precipitation Radar',
    tileSize: new SizeCtor(256, 256),
    opacity: 0.65,
    maxZoom: RADAR_MAX_ZOOM,
    getTileUrl(coord, zoom) {
      if (zoom < 1 || zoom > RADAR_MAX_ZOOM) return '';
      const scale = 1 << zoom;
      if (coord.y < 0 || coord.y >= scale) return '';
      const wrappedX = ((coord.x % scale) + scale) % scale;
      return `${radarHost}${frame.path}/256/${zoom}/${wrappedX}/${coord.y}/2/1_1.png`;
    },
  });
}

function applyRadarFrame() {
  if (!map) return;

  map.overlayMapTypes.clear();

  const timeEl = $('radar-time');
  const sliderEl = $('radar-slider');

  if (!radarEnabled || !radarFrames.length) {
    if (timeEl) {
      timeEl.textContent = radarEnabled ? 'Radar unavailable' : 'Radar off';
    }
    return;
  }

  const clampedIndex = Math.max(0, Math.min(radarFrames.length - 1, radarIndex));
  radarIndex = clampedIndex;
  const frame = radarFrames[clampedIndex];

  radarLayer = buildRadarImageMapType(frame);
  if (radarLayer) {
    map.overlayMapTypes.push(radarLayer);
  }

  if (timeEl) {
    const isLatest = clampedIndex === radarFrames.length - 1;
    timeEl.textContent = isLatest
      ? `Live · ${formatRadarTime(frame.time)}`
      : formatRadarTime(frame.time);
  }
  if (sliderEl) {
    sliderEl.value = String(clampedIndex);
  }
}

function stopRadarPlayback() {
  radarPlaying = false;
  if (radarTimer) {
    clearInterval(radarTimer);
    radarTimer = null;
  }
  updateRadarPlayButton();
}

function toggleRadarPlayback() {
  if (!radarFrames.length) return;
  if (!radarEnabled) {
    radarEnabled = true;
    updateRadarToggleButton();
  }

  if (radarPlaying) {
    stopRadarPlayback();
    return;
  }

  radarPlaying = true;
  updateRadarPlayButton();
  radarTimer = setInterval(() => {
    if (!radarFrames.length) return;
    radarIndex = (radarIndex + 1) % radarFrames.length;
    applyRadarFrame();
  }, 850);
}

function updateRadarPlayButton() {
  const btn = $('radar-play-btn');
  if (!btn) return;
  btn.setAttribute('aria-pressed', String(radarPlaying));
  btn.title = radarPlaying ? 'Pause radar loop' : 'Play radar loop';
  btn.innerHTML = radarPlaying
    ? '<i data-lucide="pause" width="14" height="14" stroke-width="1.5"></i>'
    : '<i data-lucide="play" width="14" height="14" stroke-width="1.5"></i>';
  if (window.lucide) window.lucide.createIcons();
}

function updateRadarToggleButton() {
  const btn = $('map-radar-toggle');
  const controls = $('radar-timeline-bar');
  if (btn) {
    btn.classList.toggle('is-active', radarEnabled);
    btn.setAttribute('aria-pressed', String(radarEnabled));
  }
  if (controls) {
    controls.classList.toggle('is-disabled', !radarEnabled);
  }
}

async function loadRadarFrames() {
  try {
    const res = await fetch('/api/radar');
    if (!res.ok) return;
    const data = await res.json();
    if (!Array.isArray(data.frames) || !data.frames.length) return;

    radarHost = data.host || 'https://tilecache.rainviewer.com';
    radarFrames = data.frames;
    radarIndex = radarFrames.length - 1;

    const sliderEl = $('radar-slider');
    if (sliderEl) {
      sliderEl.max = String(Math.max(0, radarFrames.length - 1));
      sliderEl.value = String(radarIndex);
      sliderEl.disabled = false;
    }

    const playBtn = $('radar-play-btn');
    if (playBtn) playBtn.disabled = false;

    applyRadarFrame();
  } catch {
    // Radar overlay is optional; keep base Google Map working cleanly
  }
}

function bindMapControls() {
  const radarToggle = $('map-radar-toggle');
  if (radarToggle) {
    radarToggle.addEventListener('click', () => {
      radarEnabled = !radarEnabled;
      if (!radarEnabled) stopRadarPlayback();
      updateRadarToggleButton();
      applyRadarFrame();
    });
  }

  const playBtn = $('radar-play-btn');
  if (playBtn) {
    playBtn.addEventListener('click', toggleRadarPlayback);
  }

  const sliderEl = $('radar-slider');
  if (sliderEl) {
    sliderEl.addEventListener('input', (e) => {
      stopRadarPlayback();
      radarEnabled = true;
      updateRadarToggleButton();
      radarIndex = Number(e.target.value) || 0;
      applyRadarFrame();
    });
  }

  const recenterBtn = $('map-recenter-btn');
  if (recenterBtn) {
    recenterBtn.addEventListener('click', () => {
      if (map && currentLocation) {
        map.panTo(currentLocation);
        if ((map.getZoom() || 0) < 6) {
          map.setZoom(7);
        }
      }
    });
  }

  document.querySelectorAll('[data-map-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mapType = btn.getAttribute('data-map-type');
      if (!map || !mapType) return;
      map.setMapTypeId(mapType);
      document.querySelectorAll('[data-map-type]').forEach((other) => {
        const active = other === btn;
        other.classList.toggle('is-active', active);
        other.setAttribute('aria-pressed', String(active));
      });
    });
  });
}

async function ensureMapInitialized(initialCoords, initialTheme) {
  if (map) return true;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const canvas = $('weather-map-canvas');
    if (!canvas) return false;

    setMapStatus('Loading Google Maps…', true);

    let config;
    try {
      const res = await fetch('/api/config/maps');
      if (res.status === 429) {
        showQuotaBanner();
        setMapStatus('Google Maps quota reached.', true);
        return false;
      }
      if (!res.ok) {
        setMapStatus('Unable to load map configuration.', true);
        return false;
      }
      config = await res.json();
    } catch {
      setMapStatus('Unable to reach server for map configuration.', true);
      return false;
    }

    if (!config?.configured || !config.apiKey) {
      setMapStatus('Set GOOGLE_MAPS_API_KEY in .env to enable the interactive map.', true);
      return false;
    }

    try {
      setOptions({
        key: config.apiKey,
        v: 'weekly',
        language: 'en',
      });

      const [mapsLib, markerLib, coreLib] = await Promise.all([
        importLibrary('maps'),
        importLibrary('marker'),
        importLibrary('core'),
      ]);

      MapCtor = mapsLib.Map;
      ImageMapTypeCtor = mapsLib.ImageMapType;
      AdvancedMarkerCtor = markerLib.AdvancedMarkerElement;
      SizeCtor = coreLib.Size;
      ColorSchemeEnum = coreLib.ColorScheme;

      const colorScheme =
        initialTheme === 'light' ? ColorSchemeEnum.LIGHT : ColorSchemeEnum.DARK;

      map = new MapCtor(canvas, {
        center: initialCoords || DEFAULT_COORDS,
        zoom: 7,
        mapId: 'DEMO_MAP_ID',
        colorScheme,
        mapTypeId: 'roadmap',
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
        zoomControl: true,
        gestureHandling: 'cooperative',
        internalUsageAttributionIds: [ATTRIBUTION_ID],
      });

      map.addListener('click', (event) => {
        if (!event.latLng || typeof pickLocationHandler !== 'function') return;
        const lat = event.latLng.lat();
        const lng = event.latLng.lng();
        pickLocationHandler(lat, lng);
      });

      setMapStatus('', false);
      bindMapControls();
      updateRadarToggleButton();
      updateRadarPlayButton();
      void loadRadarFrames();
      return true;
    } catch (err) {
      const msg = String(err || '');
      if (msg.includes('Quota') || msg.includes('OVER_QUERY_LIMIT') || msg.includes('429')) {
        showQuotaBanner();
      }
      setMapStatus('Unable to load Google Maps. Check your network or API key.', true);
      return false;
    }
  })();

  return initPromise;
}

async function syncWeather(weather, theme) {
  const section = $('weather-map-section');
  if (!section) return;

  if (!weather?.location) {
    section.hidden = true;
    return;
  }

  section.hidden = false;
  currentWeather = weather;

  const lat =
    typeof weather.location.lat === 'number' && !Number.isNaN(weather.location.lat)
      ? weather.location.lat
      : DEFAULT_COORDS.lat;
  const lng =
    typeof weather.location.lon === 'number' && !Number.isNaN(weather.location.lon)
      ? weather.location.lon
      : DEFAULT_COORDS.lng;

  currentLocation = { lat, lng };

  const coordsEl = $('map-coords-readout');
  if (coordsEl) {
    coordsEl.textContent = formatCoords(lat, lng);
  }

  const ready = await ensureMapInitialized(currentLocation, theme);
  if (!ready || !map) return;

  map.panTo(currentLocation);
  updateStationMarker(lat, lng, weather);
}

function setPickLocationHandler(handler) {
  pickLocationHandler = handler;
}

window.WeatherMap = {
  syncWeather,
  setPickLocationHandler,
};
