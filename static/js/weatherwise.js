'use strict';

// ── State ────────────────────────────────────────────────────────────────────

const DEFAULT_LOCATION = 'Dhaka, Bangladesh';

const state = {
  weather: null,
  theme: loadSavedTheme(),
  messages: [],
  history: [], // Conversation history: [{ role: 'user' | 'assistant', content }]
  isTyping: false,
  showPrompts: true,
  mobileSidebar: false,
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
    // Ignore storage errors
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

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

function getAQIInfo(index) {
  const map = {
    1: { label: 'Good', color: 'var(--sem-good)' },
    2: { label: 'Moderate', color: 'var(--sem-moderate)' },
    3: { label: 'Sensitive groups', color: 'var(--sem-high)' },
    4: { label: 'Unhealthy', color: 'var(--sem-unhealthy)' },
    5: { label: 'Very unhealthy', color: 'var(--sem-extreme)' },
    6: { label: 'Hazardous', color: 'var(--sem-unhealthy)' },
  };
  return map[index] || { label: 'Unavailable', color: 'var(--text-muted)' };
}

function getDayLabel(dateStr, index) {
  if (index === 0) return 'Today';
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' });
}

function fmtTime(date) {
  return new Date(date).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function refreshIcons() {
  if (window.lucide) {
    lucide.createIcons();
  }
}

// ── Markdown renderer (no italics, crisp structure) ──────────────────────────

function renderInline(str) {
  let out = escHtml(str);
  out = out.replace(/\*\*([^*\n]+)\*\*/g, '<strong class="md-strong">$1</strong>');
  // Avoid italic emphasis; render single-asterisk spans as clean medium weight
  out = out.replace(/\*([^*\n]+)\*/g, '<span class="md-strong">$1</span>');
  return out;
}

function renderMarkdown(text) {
  const lines = String(text || '').split('\n');
  let html = '';
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === '') {
      i++;
      continue;
    }

    if (line.startsWith('### ') || line.startsWith('## ') || line.startsWith('# ')) {
      const headingText = line.replace(/^#{1,3}\s+/, '');
      html += `<div class="md-h">${renderInline(headingText)}</div>`;
      i++;
      continue;
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      const items = [];
      while (i < lines.length && (lines[i].startsWith('- ') || lines[i].startsWith('* '))) {
        items.push(lines[i].slice(2));
        i++;
      }
      html += '<ul class="md-list">';
      for (const item of items) {
        html += `<li>${renderInline(item)}</li>`;
      }
      html += '</ul>';
      continue;
    }

    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].startsWith('#') &&
      !lines[i].startsWith('- ') &&
      !lines[i].startsWith('* ')
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    html += `<p class="md-p">${paraLines.map(renderInline).join('<br>')}</p>`;
  }

  return html;
}

// ── Theme ────────────────────────────────────────────────────────────────────

function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme);
  const btn = document.getElementById('ww-theme-btn');
  if (btn) {
    const iconName = state.theme === 'dark' ? 'sun' : 'moon';
    btn.innerHTML = `<i data-lucide="${iconName}" width="16" height="16" stroke-width="1.5"></i>`;
  }
  refreshIcons();
}

// ── Station readout sidebar & header strip ───────────────────────────────────

function renderSidebar() {
  const w = state.weather;
  if (!w) return;

  const cur = w.current;
  const loc = w.location;
  const days = w.forecast?.forecastday || [];
  const today = days[0];

  const summary = document.getElementById('station-summary');
  if (summary) {
    summary.textContent = `${loc.name} · ${Math.round(cur.temp_c)}°C · ${cur.condition.text}`;
  }

  const condIcon = getWeatherIconName(cur.condition.code, cur.is_day === 1);
  const aqiIdx = cur.air_quality?.['us-epa-index'];
  const aqiInfo = aqiIdx ? getAQIInfo(aqiIdx) : null;

  const readings = [
    { key: 'Humidity', val: `${cur.humidity}%` },
    { key: 'Wind', val: `${Math.round(cur.wind_kph)} km/h ${cur.wind_dir}` },
    { key: 'Visibility', val: `${Math.round(cur.vis_km)} km` },
    { key: 'Pressure', val: `${cur.pressure_mb} hPa` },
    { key: 'UV index', val: String(Math.round(cur.uv)) },
  ];

  const readingsHtml = readings
    .map(
      (r) => `
        <div class="ww-kv-row">
          <span class="ww-kv-key">${r.key}</span>
          <span class="ww-kv-val mono">${escHtml(r.val)}</span>
        </div>
      `
    )
    .join('');

  const aqiRowHtml = aqiInfo
    ? `
      <div class="ww-kv-row">
        <span class="ww-kv-key">Air quality</span>
        <span class="ww-kv-val">
          <span class="status-dot" style="background:${aqiInfo.color}"></span>
          <span>${aqiInfo.label}</span>
        </span>
      </div>
    `
    : '';

  const forecastHtml = days
    .map((day, idx) => {
      const icon = getWeatherIconName(day.day.condition.code, true);
      return `
        <div class="ww-forecast-row">
          <span class="ww-forecast-day ${idx === 0 ? 'is-today' : ''}">${getDayLabel(day.date, idx)}</span>
          <span class="ww-forecast-icon" aria-hidden="true">
            <i data-lucide="${icon}" width="16" height="16" stroke-width="1.5"></i>
          </span>
          <span class="ww-forecast-cond">${escHtml(day.day.condition.text)}</span>
          <span class="ww-forecast-low mono">${Math.round(day.day.mintemp_c)}°</span>
          <span class="ww-forecast-high mono">${Math.round(day.day.maxtemp_c)}°</span>
        </div>
      `;
    })
    .join('');

  document.getElementById('sidebar-content').innerHTML = `
    <section class="ww-section">
      <h2 class="ww-section-title">Current conditions</h2>
      <div class="ww-condition-card">
        <div class="ww-loc-name">${escHtml(loc.name)}</div>
        <div class="ww-loc-country">${escHtml(loc.country)}</div>
        <div class="ww-temp-line">
          <div class="ww-temp-big tabular">${Math.round(cur.temp_c)}°</div>
          <i data-lucide="${condIcon}" width="18" height="18" stroke-width="1.5" style="color:var(--text-secondary)"></i>
        </div>
        <div class="ww-cond-text">${escHtml(cur.condition.text)}</div>
        <div class="ww-feels mono">Feels like ${Math.round(cur.feelslike_c)}°C</div>
        <div class="ww-hl-grid">
          <div>
            <div class="ww-hl-label">High</div>
            <div class="ww-hl-val mono">${Math.round(today?.day?.maxtemp_c ?? cur.temp_c)}°</div>
          </div>
          <div>
            <div class="ww-hl-label">Low</div>
            <div class="ww-hl-val mono">${Math.round(today?.day?.mintemp_c ?? cur.temp_c)}°</div>
          </div>
          <div>
            <div class="ww-hl-label">Rain</div>
            <div class="ww-hl-val mono">${today?.day?.daily_chance_of_rain ?? 0}%</div>
          </div>
        </div>
      </div>
    </section>

    <section class="ww-section">
      <h2 class="ww-section-title">Readings</h2>
      <div class="ww-kv-list">
        ${readingsHtml}
        ${aqiRowHtml}
      </div>
    </section>

    <section class="ww-section">
      <h2 class="ww-section-title">3-day forecast</h2>
      <div class="ww-kv-list">${forecastHtml}</div>
    </section>
  `;

  refreshIcons();
}

// ── Chat rendering ───────────────────────────────────────────────────────────

function renderMessages() {
  const list = document.getElementById('messages-list');

  list.innerHTML = state.messages
    .map((msg, idx) => {
      const timeStr = fmtTime(msg.time);

      if (msg.role === 'user') {
        return `
          <div class="ww-msg ww-msg-user">
            <div class="ww-bubble-user">${renderMarkdown(msg.text)}</div>
            <div class="ww-msg-meta mono">${timeStr}</div>
          </div>
        `;
      }

      const contentHtml =
        renderMarkdown(msg.text) + (msg.isStreaming ? '<span class="ww-cursor"></span>' : '');
      const errorClass = msg.isError ? ' ww-bubble-error' : '';

      return `
        <div class="ww-msg ww-msg-ai" data-msg-idx="${idx}">
          <div class="ww-msg-meta">
            <span class="ww-msg-sender">WeatherWise</span>
            <span class="mono">${timeStr}</span>
          </div>
          <div class="ww-bubble-ai${errorClass}">${contentHtml}</div>
        </div>
      `;
    })
    .join('');

  const typing = document.getElementById('typing-indicator');
  typing.style.display = state.isTyping ? 'block' : 'none';

  const promptsRow = document.getElementById('prompts-row');
  promptsRow.style.display = state.showPrompts && !state.isTyping ? 'flex' : 'none';

  scrollToBottom();
}

function updateStreamingBubble(msgIdx, text, done) {
  const el = document.querySelector(`[data-msg-idx="${msgIdx}"] .ww-bubble-ai`);
  if (el) {
    el.innerHTML = renderMarkdown(text) + (done ? '' : '<span class="ww-cursor"></span>');
  }
  scrollToBottom();
}

function scrollToBottom() {
  const anchor = document.getElementById('scroll-anchor');
  if (anchor) anchor.scrollIntoView({ behavior: 'smooth' });
}

function updateSendButton() {
  const btn = document.getElementById('send-btn');
  const input = document.getElementById('chat-input');
  const canSend = input.value.trim().length > 0 && !state.isTyping;
  btn.disabled = !canSend;
  btn.classList.toggle('is-ready', canSend);
}

// ── SSE streaming chat ───────────────────────────────────────────────────────

async function sendMessage(text) {
  const input = document.getElementById('chat-input');
  const userText = (typeof text === 'string' ? text : input.value).trim();
  if (!userText || state.isTyping) return;

  state.messages.push({ role: 'user', text: userText, time: new Date() });
  input.value = '';
  input.style.height = 'auto';
  state.showPrompts = false;
  state.isTyping = true;
  renderMessages();
  updateSendButton();

  const aiMsgIdx = state.messages.length;

  try {
    const resp = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: userText,
        weather: state.weather,
        history: state.history,
      }),
    });

    if (!resp.ok) {
      const errBody = await resp.json().catch(() => ({}));
      throw new Error(errBody.error || `Request failed (${resp.status})`);
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let accumulated = '';
    let firstChunk = true;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;

        let data;
        try {
          data = JSON.parse(line.slice(6));
        } catch {
          continue;
        }

        if (data.error) {
          state.isTyping = false;
          state.messages.push({
            role: 'ai',
            text: data.error,
            time: new Date(),
            isError: true,
          });
          state.showPrompts = true;
          renderMessages();
          updateSendButton();
          return;
        }

        if (data.content) {
          if (firstChunk) {
            state.isTyping = false;
            state.messages.push({
              role: 'ai',
              text: '',
              time: new Date(),
              isStreaming: true,
            });
            renderMessages();
            firstChunk = false;
          }
          accumulated += data.content;
          state.messages[aiMsgIdx].text = accumulated;
          updateStreamingBubble(aiMsgIdx, accumulated, false);
        }

        if (data.done) {
          if (firstChunk) {
            state.isTyping = false;
            state.messages.push({
              role: 'ai',
              text: 'No response was returned.',
              time: new Date(),
              isError: true,
            });
          } else {
            state.messages[aiMsgIdx].isStreaming = false;
            updateStreamingBubble(aiMsgIdx, accumulated, true);
          }

          if (accumulated) {
            state.history.push(
              { role: 'user', content: userText },
              { role: 'assistant', content: accumulated }
            );
          }

          state.showPrompts = true;
          renderMessages();
          updateSendButton();
          return;
        }
      }
    }
  } catch (err) {
    state.isTyping = false;
    if (state.messages[aiMsgIdx]?.isStreaming) {
      state.messages.splice(aiMsgIdx, 1);
    }
    state.messages.push({
      role: 'ai',
      text: err instanceof Error ? err.message : 'Unable to reach WeatherWise.',
      time: new Date(),
      isError: true,
    });
    state.showPrompts = true;
    renderMessages();
    updateSendButton();
  }
}

// ── Weather bootstrap ────────────────────────────────────────────────────────

async function fetchWeather(query) {
  try {
    const res = await fetch(`/api/weather?q=${encodeURIComponent(query)}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function initWeather() {
  let stored = null;
  let savedQuery = '';
  try {
    stored = JSON.parse(sessionStorage.getItem('weather') || 'null');
    savedQuery =
      sessionStorage.getItem('weather_last_query') ||
      localStorage.getItem('weather_last_query') ||
      '';
  } catch {
    stored = null;
  }

  if (stored?.current) {
    state.weather = stored;
    finishWeatherInit();
    return;
  }

  const query = savedQuery || DEFAULT_LOCATION;
  const w = await fetchWeather(query);
  if (w) {
    state.weather = w;
    try {
      sessionStorage.setItem('weather', JSON.stringify(w));
      sessionStorage.setItem('weather_last_query', query);
      localStorage.setItem('weather_last_query', query);
    } catch {
      // Ignore storage errors
    }
  }
  finishWeatherInit();
}

function finishWeatherInit() {
  if (state.messages.length === 1 && state.messages[0].id === 'init' && state.weather) {
    const loc = state.weather.location;
    const cur = state.weather.current;
    state.messages[0].text =
      `Live observation for **${loc.name}**: **${Math.round(cur.temp_c)}°C**, ${cur.condition.text.toLowerCase()}. ` +
      'Ask about rain timing, clothing, air quality, or outdoor plans.';
  }
  renderSidebar();
  renderMessages();
}

// ── Mobile sidebar drawer ────────────────────────────────────────────────────

function setMobileSidebar(open) {
  state.mobileSidebar = open;
  document.getElementById('ww-sidebar').classList.toggle('is-open', open);
  document.getElementById('ww-backdrop').classList.toggle('is-open', open);
}

// ── Event listeners & init ───────────────────────────────────────────────────

function initListeners() {
  document.getElementById('back-btn').addEventListener('click', () => {
    window.location.href = '/';
  });

  document.getElementById('ww-theme-btn').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    saveTheme(state.theme);
    applyTheme();
  });

  document.getElementById('sidebar-toggle').addEventListener('click', () => {
    setMobileSidebar(!state.mobileSidebar);
  });

  document.getElementById('ww-backdrop').addEventListener('click', () => {
    setMobileSidebar(false);
  });

  document.querySelectorAll('.ww-prompt-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prompt = btn.getAttribute('data-prompt');
      if (prompt) sendMessage(prompt);
    });
  });

  const textarea = document.getElementById('chat-input');
  textarea.addEventListener('input', () => {
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 140) + 'px';
    updateSendButton();
  });
  textarea.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  document.getElementById('send-btn').addEventListener('click', () => sendMessage());
}

function init() {
  applyTheme();

  state.messages = [
    {
      id: 'init',
      role: 'ai',
      time: new Date(),
      text: 'Loading local station observations. Ask about today’s forecast, clothing, or air quality once ready.',
    },
  ];

  initListeners();
  renderMessages();
  updateSendButton();
  initWeather();
}

document.addEventListener('DOMContentLoaded', init);
