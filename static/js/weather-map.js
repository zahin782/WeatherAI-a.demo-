import * as L from '/vendor/leaflet/leaflet-src.esm.js';

const DEFAULT_COORDS = { lat: 23.8103, lng: 90.4125 }; // Dhaka, Bangladesh
const RADAR_MAX_ZOOM = 10;

const BASE_LAYER_CONFIGS = {
  roadmap: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    options: {
      maxZoom: 19,
      maxNativeZoom: 19,
      crossOrigin: true,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    },
  },
  hybrid: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    options: {
      maxZoom: 19,
      maxNativeZoom: 18,
      crossOrigin: true,
      attribution:
        'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    },
  },
  terrain: {
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    options: {
      subdomains: 'abc',
      maxZoom: 19,
      maxNativeZoom: 17,
      crossOrigin: true,
      attribution:
        'Map data: &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors, <a href="https://viewfinderpanoramas.org" target="_blank" rel="noopener noreferrer">SRTM</a> | Map style: &copy; <a href="https://opentopomap.org" target="_blank" rel="noopener noreferrer">OpenTopoMap</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer">CC-BY-SA</a>)',
    },
  },
};

let map = null;
let baseLayers = {};
let activeBaseType = 'roadmap';
let activeBaseLayer = null;
let stationMarker = null;
let resizeObserver = null;
let themeObserver = null;
let fullscreenBtn = null;
let controlsBound = false;

let currentLocation = null;
let currentWeather = null;
let currentTheme = 'dark';
let pickLocationHandler = null;

// Radar state (RainViewer)
let radarHost = '';
let radarFrames = [];
let radarIndex = 0;
let radarEnabled = true;
let radarPlaying = false;
let radarTimer = null;
let activeRadarLayer = null;
const radarLayerCache = new Map();

function $(id) {
  return document.getElementById(id);
}

function getDocumentTheme() {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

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

function applyMapThemeAttributes() {
  const canvas = $('weather-map-canvas');
  if (!canvas) return;
  canvas.dataset.mapTheme = currentTheme;
  canvas.dataset.baseType = activeBaseType;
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
  if (!map) return;

  const badge = buildStationBadge(weather);
  const icon = L.divIcon({
    className: 'map-station-div-icon',
    html: badge,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });

  if (!stationMarker) {
    stationMarker = L.marker([lat, lng], {
      icon,
      title: weather?.location?.name || 'Weather station',
      interactive: false,
      keyboard: false,
      zIndexOffset: 500,
    }).addTo(map);
    return;
  }

  stationMarker.setLatLng([lat, lng]);
  stationMarker.setIcon(icon);
  stationMarker.options.title = weather?.location?.name || 'Weather station';
}

function setBaseMapType(mapType) {
  if (!map || !BASE_LAYER_CONFIGS[mapType]) return;

  const nextLayer = baseLayers[mapType];
  if (!nextLayer) return;

  if (activeBaseLayer && activeBaseLayer !== nextLayer && map.hasLayer(activeBaseLayer)) {
    map.removeLayer(activeBaseLayer);
  }

  if (!map.hasLayer(nextLayer)) {
    nextLayer.addTo(map);
  }

  activeBaseLayer = nextLayer;
  activeBaseType = mapType;
  applyMapThemeAttributes();
}

function getOrCreateRadarLayer(frame) {
  if (!radarHost || !frame?.path) return null;

  const cached = radarLayerCache.get(frame.path);
  if (cached) return cached;

  const tileUrl = `${radarHost}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`;
  const layer = L.tileLayer(tileUrl, {
    pane: 'radarPane',
    tileSize: 256,
    opacity: 0.65,
    minZoom: 1,
    maxNativeZoom: RADAR_MAX_ZOOM,
    maxZoom: 19,
    zIndex: 200,
    crossOrigin: true,
    attribution:
      'Radar &copy; <a href="https://www.rainviewer.com/" target="_blank" rel="noopener noreferrer">RainViewer</a>',
  });

  radarLayerCache.set(frame.path, layer);
  return layer;
}

function clearRadarLayer() {
  if (map && activeRadarLayer && map.hasLayer(activeRadarLayer)) {
    map.removeLayer(activeRadarLayer);
  }
  activeRadarLayer = null;
}

function applyRadarFrame() {
  if (!map) return;

  const timeEl = $('radar-time');
  const sliderEl = $('radar-slider');

  if (!radarEnabled || !radarFrames.length) {
    clearRadarLayer();
    if (timeEl) {
      timeEl.textContent = radarEnabled ? 'Radar unavailable' : 'Radar off';
    }
    return;
  }

  const clampedIndex = Math.max(0, Math.min(radarFrames.length - 1, radarIndex));
  radarIndex = clampedIndex;
  const frame = radarFrames[clampedIndex];
  const nextLayer = getOrCreateRadarLayer(frame);

  if (nextLayer && nextLayer !== activeRadarLayer) {
    const previousLayer = activeRadarLayer;
    nextLayer.addTo(map);
    if (previousLayer && map.hasLayer(previousLayer)) {
      map.removeLayer(previousLayer);
    }
    activeRadarLayer = nextLayer;
  } else if (nextLayer && !map.hasLayer(nextLayer)) {
    nextLayer.addTo(map);
    activeRadarLayer = nextLayer;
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
    radarLayerCache.clear();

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
    // Radar overlay is optional; keep base map working cleanly
  }
}

function getMapStage() {
  return $('weather-map-canvas')?.closest('.map-stage') || null;
}

function isStageFullscreen() {
  const stage = getMapStage();
  if (!stage) return false;
  return (
    document.fullscreenElement === stage ||
    stage.classList.contains('is-pseudo-fullscreen')
  );
}

function updateFullscreenButtonState() {
  if (!fullscreenBtn) return;
  const active = isStageFullscreen();
  fullscreenBtn.setAttribute('aria-pressed', String(active));
  fullscreenBtn.setAttribute(
    'aria-label',
    active ? 'Exit fullscreen map' : 'Enter fullscreen map'
  );
  fullscreenBtn.title = active ? 'Exit fullscreen' : 'Fullscreen';
  fullscreenBtn.innerHTML = active
    ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>'
    : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';
}

async function toggleFullscreen() {
  const stage = getMapStage();
  if (!stage) return;

  if (document.fullscreenElement === stage) {
    try {
      await document.exitFullscreen();
    } catch {
      stage.classList.remove('is-pseudo-fullscreen');
    }
  } else if (stage.classList.contains('is-pseudo-fullscreen')) {
    stage.classList.remove('is-pseudo-fullscreen');
    document.body.classList.remove('map-pseudo-fullscreen-open');
  } else if (typeof stage.requestFullscreen === 'function') {
    try {
      await stage.requestFullscreen();
    } catch {
      // Fallback for restricted iframe contexts where native Fullscreen API is blocked
      stage.classList.add('is-pseudo-fullscreen');
      document.body.classList.add('map-pseudo-fullscreen-open');
    }
  } else {
    stage.classList.add('is-pseudo-fullscreen');
    document.body.classList.add('map-pseudo-fullscreen-open');
  }

  updateFullscreenButtonState();
  requestAnimationFrame(() => {
    if (map) map.invalidateSize();
  });
}

function addFullscreenControl(leafletMap) {
  const FullscreenControl = L.Control.extend({
    options: { position: 'topright' },
    onAdd() {
      const container = L.DomUtil.create(
        'div',
        'leaflet-bar leaflet-control map-fullscreen-control'
      );
      const btn = L.DomUtil.create('button', 'map-fullscreen-btn', container);
      btn.type = 'button';
      fullscreenBtn = btn;
      updateFullscreenButtonState();

      L.DomEvent.disableClickPropagation(container);
      L.DomEvent.on(btn, 'click', (e) => {
        L.DomEvent.preventDefault(e);
        void toggleFullscreen();
      });

      return container;
    },
  });

  new FullscreenControl().addTo(leafletMap);

  document.addEventListener('fullscreenchange', () => {
    const stage = getMapStage();
    if (stage && document.fullscreenElement !== stage) {
      stage.classList.remove('is-pseudo-fullscreen');
      document.body.classList.remove('map-pseudo-fullscreen-open');
    }
    updateFullscreenButtonState();
    requestAnimationFrame(() => {
      if (map) map.invalidateSize();
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const stage = getMapStage();
      if (stage?.classList.contains('is-pseudo-fullscreen')) {
        stage.classList.remove('is-pseudo-fullscreen');
        document.body.classList.remove('map-pseudo-fullscreen-open');
        updateFullscreenButtonState();
        requestAnimationFrame(() => {
          if (map) map.invalidateSize();
        });
      }
    }
  });
}

function bindMapControls() {
  if (controlsBound) return;
  controlsBound = true;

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
        const targetZoom = Math.max(map.getZoom() || 0, 7);
        map.setView([currentLocation.lat, currentLocation.lng], targetZoom, {
          animate: true,
        });
      }
    });
  }

  document.querySelectorAll('[data-map-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mapType = btn.getAttribute('data-map-type');
      if (!map || !mapType || !BASE_LAYER_CONFIGS[mapType]) return;
      setBaseMapType(mapType);
      document.querySelectorAll('[data-map-type]').forEach((other) => {
        const active = other === btn;
        other.classList.toggle('is-active', active);
        other.setAttribute('aria-pressed', String(active));
      });
    });
  });
}

function observeDocumentTheme() {
  if (themeObserver) return;
  themeObserver = new MutationObserver(() => {
    const nextTheme = getDocumentTheme();
    if (nextTheme !== currentTheme) {
      currentTheme = nextTheme;
      applyMapThemeAttributes();
    }
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
}

function ensureMapInitialized(initialCoords, initialTheme) {
  if (map) return true;

  const canvas = $('weather-map-canvas');
  if (!canvas) return false;

  currentTheme = initialTheme || getDocumentTheme();

  try {
    map = L.map(canvas, {
      center: [
        initialCoords?.lat ?? DEFAULT_COORDS.lat,
        initialCoords?.lng ?? DEFAULT_COORDS.lng,
      ],
      zoom: 7,
      minZoom: 2,
      maxZoom: 19,
      zoomControl: false,
      worldCopyJump: true,
      attributionControl: true,
    });

    // Dedicated pane keeps RainViewer radar independent of base map & dark-mode tile filters
    const radarPane = map.createPane('radarPane');
    radarPane.style.zIndex = '450';
    radarPane.style.pointerEvents = 'none';

    // Build all three attributed base layers
    baseLayers = {
      roadmap: L.tileLayer(
        BASE_LAYER_CONFIGS.roadmap.url,
        BASE_LAYER_CONFIGS.roadmap.options
      ),
      hybrid: L.tileLayer(
        BASE_LAYER_CONFIGS.hybrid.url,
        BASE_LAYER_CONFIGS.hybrid.options
      ),
      terrain: L.tileLayer(
        BASE_LAYER_CONFIGS.terrain.url,
        BASE_LAYER_CONFIGS.terrain.options
      ),
    };

    setBaseMapType(activeBaseType);

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    addFullscreenControl(map);

    map.on('click', (event) => {
      if (!event.latlng || typeof pickLocationHandler !== 'function') return;
      pickLocationHandler(event.latlng.lat, event.latlng.lng);
    });

    const stage = getMapStage();
    if (stage && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        if (map) map.invalidateSize();
      });
      resizeObserver.observe(stage);
    }

    observeDocumentTheme();
    setMapStatus('', false);
    bindMapControls();
    updateRadarToggleButton();
    updateRadarPlayButton();
    void loadRadarFrames();
    return true;
  } catch {
    setMapStatus('Unable to initialize the interactive weather map.', true);
    return false;
  }
}

async function syncWeather(weather, theme) {
  const section = $('weather-map-section');
  if (!section) return;

  if (theme === 'light' || theme === 'dark') {
    currentTheme = theme;
    applyMapThemeAttributes();
  }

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

  const ready = ensureMapInitialized(currentLocation, currentTheme);
  if (!ready || !map) return;

  requestAnimationFrame(() => {
    if (!map || !currentLocation) return;
    map.invalidateSize();
    map.panTo([currentLocation.lat, currentLocation.lng], { animate: true });
  });

  updateStationMarker(lat, lng, weather);
}

function setPickLocationHandler(handler) {
  pickLocationHandler = handler;
}

window.WeatherMap = {
  syncWeather,
  setPickLocationHandler,
};
