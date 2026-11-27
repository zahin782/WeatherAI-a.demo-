'use strict';

// ══════════════════════════════════════════════════════════════════════════════
// THEME MAPS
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

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════════════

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

function getAQIInfo(i) {
  const m = {
    1:{label:'Good',color:'#4ade80'},2:{label:'Moderate',color:'#facc15'},
    3:{label:'Unhealthy (Sensitive)',color:'#fb923c'},4:{label:'Unhealthy',color:'#f87171'},
    5:{label:'Very Unhealthy',color:'#c084fc'},6:{label:'Hazardous',color:'#be123c'}
  };
  return m[i] || {label:'N/A',color:'#8b949e'};
}

function getDayLabel(dateStr, i) {
  if (i === 0) return 'Today';
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('en-US',{weekday:'short'});
}

function fmtTime(d) {
  return new Date(d).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',hour12:true});
}

function escHtml(str) {
  return String(str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ══════════════════════════════════════════════════════════════════════════════
// MARKDOWN RENDERER
// ══════════════════════════════════════════════════════════════════════════════

function renderInline(str) {
  // Escape HTML then apply markdown
  let s = str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  s = s.replace(/\*\*([^*\n]+)\*\*/g,'<strong style="font-weight:600">$1</strong>');
  s = s.replace(/\*([^*\n]+)\*/g,'<em>$1</em>');
  return s;
}

function renderMarkdown(text, isDark) {
  const textColor   = isDark ? '#F0F4FF' : '#0d1a2d';
  const accentColor = '#5B8DEF';
  const lines = text.split('\n');
  let html = '';
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line === '') {
      html += `<div style="height:0.55em"></div>`;
      i++;
    } else if (line.startsWith('### ')) {
      html += `<div style="font-size:0.93rem;font-weight:700;margin-top:6px;margin-bottom:2px;color:${textColor}">${renderInline(line.slice(4))}</div>`;
      i++;
    } else if (line.startsWith('## ')) {
      html += `<div style="font-size:0.97rem;font-weight:700;margin-top:8px;margin-bottom:3px;color:${textColor}">${renderInline(line.slice(3))}</div>`;
      i++;
    } else if (line.startsWith('# ')) {
      html += `<div style="font-size:1.02rem;font-weight:700;margin-top:8px;margin-bottom:4px;color:${textColor}">${renderInline(line.slice(2))}</div>`;
      i++;
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      const items = [];
      while (i < lines.length && (lines[i].startsWith('- ') || lines[i].startsWith('* '))) {
        items.push(lines[i].slice(2)); i++;
      }
      html += `<div style="display:flex;flex-direction:column;gap:4px;margin:4px 0">`;
      for (const item of items) {
        html += `<div style="display:flex;align-items:flex-start;gap:8px;font-size:0.92rem;line-height:1.6">
          <span style="color:${accentColor};flex-shrink:0;margin-top:0.35em;font-size:0.55em">●</span>
          <span style="color:${textColor}">${renderInline(item)}</span>
        </div>`;
      }
      html += `</div>`;
    } else {
      const textLines = [];
      while (i < lines.length && lines[i] !== '' && !lines[i].startsWith('#') &&
             !lines[i].startsWith('- ') && !lines[i].startsWith('* ')) {
        textLines.push(lines[i]); i++;
      }
      html += `<span style="font-size:0.92rem;line-height:1.65;color:${textColor}">`;
      html += textLines.map((tl,ti) => renderInline(tl) + (ti < textLines.length-1 ? '<br>' : '')).join('');
      html += `</span>`;
    }
  }
  return html;
}

// ══════════════════════════════════════════════════════════════════════════════
// STATE
// ══════════════════════════════════════════════════════════════════════════════

const state = {
  weather: null,
  isDark: true,
  messages: [],
  history: [],         // Gemini conversation history [{role, parts:[{text}]}]
  isTyping: false,
  showPrompts: true,
  mobileSidebar: false
};

// ══════════════════════════════════════════════════════════════════════════════
// THEME APPLICATION
// ══════════════════════════════════════════════════════════════════════════════

function applyTheme() {
  const w = state.weather;
  const theme = w
    ? getWeatherTheme(w.current.condition.code, w.current.is_day === 1)
    : 'default';
  const isLight = !state.isDark;

  const root = document.getElementById('ww-root');
  root.style.backgroundColor = isLight ? PAGE_BG_LIGHT[theme] : PAGE_BG[theme];
  if (isLight) root.classList.add('light-mode'); else root.classList.remove('light-mode');

  document.getElementById('ww-glow').style.background = isLight ? PAGE_GLOW_LIGHT[theme] : PAGE_GLOW[theme];

  const navbar = document.getElementById('ww-navbar');
  navbar.style.background = isLight ? 'rgba(232,237,248,0.84)' : 'rgba(7,11,20,0.62)';
  navbar.style.borderBottom = isLight ? '1px solid rgba(13,26,45,0.08)' : '1px solid rgba(255,255,255,0.05)';

  const wordmark = document.getElementById('ww-wordmark');
  wordmark.style.color = isLight ? '#0d1a2d' : '#F0F4FF';

  const themeIcon = document.getElementById('ww-theme-icon');
  if (themeIcon) themeIcon.setAttribute('data-lucide', state.isDark ? 'sun' : 'moon');

  const mutedColor = isLight ? 'rgba(13,26,45,0.42)' : 'rgba(240,244,255,0.42)';
  document.querySelectorAll('.ww-pill').forEach(el => el.style.color = mutedColor);

  const footer = document.getElementById('ww-footer');
  if (footer) footer.style.color = isLight ? 'rgba(13,26,45,0.20)' : 'rgba(240,244,255,0.18)';

  const inputBar = document.getElementById('input-bar');
  if (inputBar) inputBar.style.background = isLight ? 'rgba(255,255,255,0.80)' : 'rgba(255,255,255,0.04)';

  const textarea = document.getElementById('chat-input');
  if (textarea) textarea.style.color = isLight ? '#0d1a2d' : '#F0F4FF';

  const sidebarEl = document.getElementById('ww-sidebar');
  if (sidebarEl) {
    sidebarEl.style.borderRight = isLight ? '1px solid rgba(13,26,45,0.07)' : '1px solid rgba(255,255,255,0.05)';
  }

  if (window.lucide) lucide.createIcons();
}

// ══════════════════════════════════════════════════════════════════════════════
// SIDEBAR RENDERING
// ══════════════════════════════════════════════════════════════════════════════

function renderSidebar() {
  const w = state.weather;
  if (!w) return; // keep skeleton

  const c   = w.current;
  const loc = w.location;
  const forecast = w.forecast;
  const today = forecast.forecastday[0];
  const isLight = !state.isDark;

  const bodyText = isLight ? '#0d1a2d' : '#F0F4FF';
  const muted    = isLight ? 'rgba(13,26,45,0.42)' : 'rgba(240,244,255,0.42)';
  const iconBg   = isLight ? 'rgba(13,26,45,0.05)' : 'rgba(255,255,255,0.05)';
  const divLine  = isLight ? '1px solid rgba(13,26,45,0.06)' : '1px solid rgba(255,255,255,0.06)';

  const condIcon = getWeatherIconName(c.condition.code, c.is_day === 1);
  const aqiIdx   = c.air_quality?.['us-epa-index'];
  const aqiInfo  = aqiIdx ? getAQIInfo(aqiIdx) : null;

  // 3-day mini forecast rows
  const forecastRows = forecast.forecastday.map((day,i) => {
    const icon = getWeatherIconName(day.day.condition.code, true);
    const lPct = Math.max(0,(day.day.mintemp_c+10)*2);
    const rPct = Math.max(0,100-(day.day.maxtemp_c+10)*2);
    return `<div class="ww-frow">
      <span style="font-size:0.82rem;font-weight:${i===0?600:400};color:${i===0?bodyText:muted};width:38px;flex-shrink:0">${getDayLabel(day.date,i)}</span>
      <i data-lucide="${icon}" style="width:15px;height:15px;color:${muted};flex-shrink:0;stroke-width:1.5"></i>
      <div style="flex:1;height:3px;background:${isLight?'rgba(13,26,45,0.07)':'rgba(255,255,255,0.07)'};border-radius:99px;overflow:hidden;position:relative;margin:0 4px">
        <div style="position:absolute;height:100%;border-radius:99px;background:linear-gradient(to right,rgba(91,141,239,0.55),rgba(167,139,250,0.95));left:${lPct}%;right:${rPct}%"></div>
      </div>
      <span style="font-size:0.77rem;color:${muted};width:24px;text-align:right">${Math.round(day.day.mintemp_c)}°</span>
      <span style="font-size:0.82rem;font-weight:500;color:${bodyText};width:26px;text-align:right">${Math.round(day.day.maxtemp_c)}°</span>
    </div>`;
  }).join('');

  const summaryItems = [
    {icon:'droplets', label:'Humidity',   val:`${c.humidity}%`,                          col:'#5B8DEF'},
    {icon:'wind',     label:'Wind',       val:`${Math.round(c.wind_kph)} km/h ${c.wind_dir}`, col:'#A78BFA'},
    {icon:'eye',      label:'Visibility', val:`${Math.round(c.vis_km)} km`,              col:bodyText},
    {icon:'gauge',    label:'Pressure',   val:`${c.pressure_mb} hPa`,                    col:bodyText}
  ].map(({icon,label,val,col}) =>
    `<div style="display:flex;align-items:center;gap:10px">
      <i data-lucide="${icon}" style="width:14px;height:14px;color:${muted};flex-shrink:0"></i>
      <span style="font-size:0.78rem;color:${muted};flex:1">${label}</span>
      <span style="font-size:0.82rem;font-weight:500;color:${col}">${escHtml(val)}</span>
    </div>`
  ).join('');

  document.getElementById('sidebar-content').innerHTML = `
    <!-- Current conditions card -->
    <div class="ww-glass" style="padding:20px">
      <div class="ww-label" style="margin-bottom:16px">Current Conditions</div>
      <div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:14px">
        <div>
          <div style="font-size:1.08rem;font-weight:600;color:${bodyText};margin-bottom:4px">${escHtml(loc.name)}</div>
          <div style="font-size:0.76rem;color:${muted};display:flex;align-items:center;gap:4px">
            <i data-lucide="map-pin" style="width:11px;height:11px"></i> ${escHtml(loc.country)}
          </div>
        </div>
        <div style="padding:8px;border-radius:14px;background:${iconBg}">
          <i data-lucide="${condIcon}" style="width:26px;height:26px;color:${muted};stroke-width:1.5"></i>
        </div>
      </div>
      <div style="font-size:3.8rem;font-weight:200;letter-spacing:-0.045em;line-height:1;color:${bodyText};margin-bottom:6px">
        ${Math.round(c.temp_c)}<span style="font-size:2rem;opacity:0.5">°</span>
      </div>
      <div style="font-size:0.9rem;color:${isLight?'rgba(13,26,45,0.62)':'rgba(240,244,255,0.62)'};margin-bottom:3px">${escHtml(c.condition.text)}</div>
      <div style="font-size:0.76rem;color:${muted}">Feels like ${Math.round(c.feelslike_c)}°C</div>
      <div style="display:flex;margin-top:18px;border-top:${divLine};padding-top:14px">
        ${[
          {label:'High',value:`${Math.round(today.day.maxtemp_c)}°`,color:bodyText},
          {label:'Low', value:`${Math.round(today.day.mintemp_c)}°`,color:bodyText},
          {label:'Rain',value:`${today.day.daily_chance_of_rain}%`, color:'#5B8DEF'}
        ].map(({label,value,color})=>`<div style="flex:1">
          <div class="ww-label" style="margin-bottom:4px">${label}</div>
          <div style="font-size:1.12rem;font-weight:500;color:${color}">${value}</div>
        </div>`).join('')}
      </div>
    </div>

    <!-- Today's summary -->
    <div class="ww-glass" style="padding:18px">
      <div class="ww-label" style="margin-bottom:14px">Today's Summary</div>
      <div style="display:flex;flex-direction:column;gap:11px">${summaryItems}</div>
      ${aqiInfo ? `
      <div style="margin-top:13px;padding-top:13px;border-top:${isLight?'1px solid rgba(13,26,45,0.06)':'1px solid rgba(255,255,255,0.05)'};
        display:flex;align-items:center;justify-content:space-between">
        <div style="display:flex;align-items:center;gap:7px">
          <i data-lucide="activity" style="width:13px;height:13px;color:${muted}"></i>
          <span style="font-size:0.76rem;color:${muted}">Air Quality</span>
        </div>
        <div style="display:flex;align-items:center;gap:6px">
          <div style="width:7px;height:7px;border-radius:50%;background:${aqiInfo.color};box-shadow:0 0 6px ${aqiInfo.color}80"></div>
          <span style="font-size:0.8rem;font-weight:500;color:${aqiInfo.color}">${aqiInfo.label}</span>
        </div>
      </div>` : ''}
    </div>

    <!-- Mini 3-day forecast -->
    <div class="ww-glass" style="padding:18px">
      <div class="ww-label" style="margin-bottom:14px">3-Day Forecast</div>
      ${forecastRows}
    </div>`;

  if (window.lucide) lucide.createIcons();
}

// ══════════════════════════════════════════════════════════════════════════════
// CHAT RENDERING
// ══════════════════════════════════════════════════════════════════════════════

function makeOrbHtml(size) {
  return `<div class="ai-orb" style="width:${size}px;height:${size}px;flex-shrink:0">
    <div class="ai-orb-ring" style="width:${size*1.6}px;height:${size*1.6}px"></div>
    <div class="ai-orb-ring ai-orb-ring-2" style="width:${size*1.28}px;height:${size*1.28}px"></div>
    <div class="ai-orb-ring ai-orb-ring-3" style="width:${size*1.1}px;height:${size*1.1}px"></div>
    <div class="ai-orb-inner" style="width:${size}px;height:${size}px">
      <i data-lucide="sparkles" style="width:${Math.round(size*0.4)}px;height:${Math.round(size*0.4)}px;color:#fff;stroke-width:1.5"></i>
    </div>
  </div>`;
}

function renderMessages() {
  const isDark = state.isDark;
  const bodyText = isDark ? '#F0F4FF' : '#0d1a2d';

  const list = document.getElementById('messages-list');
  list.innerHTML = state.messages.map((msg,idx) => {
    const isUser = msg.role === 'user';
    const timeStr = fmtTime(msg.time);
    const bubbleHtml = renderMarkdown(msg.text, isDark)
      + (msg.isStreaming ? '<span class="ww-cursor"></span>' : '');

    if (isUser) {
      return `<div class="ww-msg" style="display:flex;flex-direction:row-reverse;align-items:flex-end;gap:12px">
        <div style="max-width:72%;display:flex;flex-direction:column;align-items:flex-end;gap:5px">
          <div class="ww-bubble-user" style="border-radius:20px;padding:13px 18px;font-size:0.92rem;line-height:1.65;color:${bodyText}">
            ${renderMarkdown(msg.text, isDark)}
          </div>
          <div style="font-size:0.64rem;color:${isDark?'rgba(240,244,255,0.25)':'rgba(13,26,45,0.28)'};padding-right:6px">${timeStr}</div>
        </div>
      </div>`;
    }
    return `<div class="ww-msg" data-msg-idx="${idx}" style="display:flex;align-items:flex-end;gap:12px">
      ${makeOrbHtml(36)}
      <div style="max-width:72%;display:flex;flex-direction:column;align-items:flex-start;gap:5px">
        <div class="ww-bubble-ai" style="border-radius:20px;padding:13px 18px;font-size:0.92rem;line-height:1.65;color:${bodyText}">
          ${bubbleHtml}
        </div>
        <div style="font-size:0.64rem;color:${isDark?'rgba(240,244,255,0.25)':'rgba(13,26,45,0.28)'};padding-left:6px">${timeStr}</div>
      </div>
    </div>`;
  }).join('');

  // Typing indicator
  const typing = document.getElementById('typing-indicator');
  typing.style.display = state.isTyping ? 'block' : 'none';

  // Prompts
  const promptsRow = document.getElementById('prompts-row');
  promptsRow.style.display = (state.showPrompts && !state.isTyping) ? 'block' : 'none';

  if (window.lucide) lucide.createIcons();
  scrollToBottom();
}

function updateStreamingBubble(msgIdx, text, done) {
  const isDark = state.isDark;
  const bodyText = isDark ? '#F0F4FF' : '#0d1a2d';
  const el = document.querySelector(`[data-msg-idx="${msgIdx}"] .ww-bubble-ai`);
  if (el) {
    el.innerHTML = renderMarkdown(text, isDark) + (done ? '' : '<span class="ww-cursor"></span>');
    el.style.color = bodyText;
  }
  scrollToBottom();
}

function scrollToBottom() {
  const anchor = document.getElementById('scroll-anchor');
  if (anchor) anchor.scrollIntoView({behavior:'smooth'});
}

function updateSendButton() {
  const btn  = document.getElementById('send-btn');
  const input= document.getElementById('chat-input');
  const can  = input.value.trim().length > 0 && !state.isTyping;
  btn.disabled = !can;
  btn.style.background = can
    ? 'linear-gradient(135deg,#3A6BE0,#7C4DF0)'
    : (state.isDark ? 'rgba(255,255,255,0.07)' : 'rgba(13,26,45,0.07)');
  btn.style.cursor   = can ? 'pointer' : 'default';
  btn.style.boxShadow= can ? '0 0 18px rgba(91,141,239,0.45)' : 'none';
  btn.style.transform= can ? 'scale(1)' : 'scale(0.92)';
  const icon = btn.querySelector('i');
  if (icon) icon.style.color = can ? '#fff' : (state.isDark ? 'rgba(240,244,255,0.42)' : 'rgba(13,26,45,0.42)');
}

// ══════════════════════════════════════════════════════════════════════════════
// GEMINI CHAT (SSE streaming)
// ══════════════════════════════════════════════════════════════════════════════

async function sendMessage(text) {
  const userText = (typeof text === 'string' ? text : document.getElementById('chat-input').value).trim();
  if (!userText || state.isTyping) return;

  // Add user message
  state.messages.push({role:'user', text:userText, time:new Date()});
  document.getElementById('chat-input').value = '';
  state.showPrompts = false;
  state.isTyping    = true;
  renderMessages();
  updateSendButton();

  const aiMsgIdx = state.messages.length; // index of the AI message we're about to add

  try {
    const resp = await fetch('/api/chat', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({
        message: userText,
        weather: state.weather,
        history: state.history
      })
    });

    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

    const reader  = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer      = '';
    let accumulated = '';
    let firstChunk  = true;

    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, {stream:true});
      const lines = buffer.split('\n');
      buffer = lines.pop();

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        let data;
        try { data = JSON.parse(line.slice(6)); } catch(e) { continue; }

        if (data.error) {
          state.isTyping = false;
          state.messages.push({role:'ai', text:'⚠️ ' + data.error, time:new Date()});
          state.showPrompts = true;
          renderMessages(); updateSendButton(); return;
        }

        if (data.content) {
          if (firstChunk) {
            // Switch from TypingBubble to streaming message
            state.isTyping = false;
            state.messages.push({role:'ai', text:'', time:new Date(), isStreaming:true});
            renderMessages();
            firstChunk = false;
          }
          accumulated += data.content;
          state.messages[aiMsgIdx].text = accumulated;
          updateStreamingBubble(aiMsgIdx, accumulated, false);
        }

        if (data.done) {
          if (firstChunk) {
            // No content came through at all
            state.isTyping = false;
            state.messages.push({role:'ai', text:'(No response)', time:new Date()});
          } else {
            state.messages[aiMsgIdx].isStreaming = false;
            updateStreamingBubble(aiMsgIdx, accumulated, true);
          }
          // Update Gemini history
          state.history.push(
            {role:'user',  parts:[{text:userText}]},
            {role:'model', parts:[{text:accumulated}]}
          );
          state.showPrompts = true;
          renderMessages();
          updateSendButton();
          return;
        }
      }
    }
  } catch(err) {
    state.isTyping = false;
    // Remove empty streaming message if it was added
    if (state.messages[aiMsgIdx] && state.messages[aiMsgIdx].isStreaming) {
      state.messages.splice(aiMsgIdx,1);
    }
    state.messages.push({role:'ai', text:`⚠️ ${err.message}`, time:new Date()});
    state.showPrompts = true;
    renderMessages();
    updateSendButton();
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// WEATHER LOADING
// ══════════════════════════════════════════════════════════════════════════════

async function fetchWeather(q) {
  try {
    const res = await fetch(`/api/weather?q=${encodeURIComponent(q)}`);
    if (!res.ok) return;
    return await res.json();
  } catch(e) { return null; }
}

async function initWeather() {
  // Try sessionStorage first (passed from dashboard)
  let stored = null;
  try { stored = JSON.parse(sessionStorage.getItem('weather')); } catch(e){}
  if (stored && stored.current) {
    state.weather = stored;
    finishWeatherInit();
    return;
  }
  // Fetch fresh
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      async pos => {
        const w = await fetchWeather(`${pos.coords.latitude},${pos.coords.longitude}`);
        if (w) state.weather = w;
        finishWeatherInit();
      },
      async () => {
        const w = await fetchWeather('Tokyo');
        if (w) state.weather = w;
        finishWeatherInit();
      },
      {timeout:6000}
    );
  } else {
    const w = await fetchWeather('Tokyo');
    if (w) state.weather = w;
    finishWeatherInit();
  }
}

function finishWeatherInit() {
  // Update greeting if it hasn't been replaced
  if (state.messages.length === 1 && state.messages[0].id === 'init' && state.weather) {
    const loc = state.weather.location;
    const cur = state.weather.current;
    state.messages[0].text = `Hi! I'm **WeatherWise**, your intelligent weather companion for **${loc.name}**.\n\nRight now it's **${Math.round(cur.temp_c)}°C** with ${cur.condition.text.toLowerCase()} conditions. Ask me anything about today's weather — I'll give you clear, actionable insights.`;
  }
  renderSidebar();
  applyTheme();
  renderMessages();
}

// ══════════════════════════════════════════════════════════════════════════════
// MOBILE SIDEBAR
// ══════════════════════════════════════════════════════════════════════════════

function openMobileSidebar() {
  state.mobileSidebar = true;
  const sidebar  = document.getElementById('ww-sidebar');
  const backdrop = document.getElementById('ww-backdrop');
  const isDark   = state.isDark;
  sidebar.style.position        = 'fixed';
  sidebar.style.top             = '64px';
  sidebar.style.left            = '0';
  sidebar.style.bottom          = '0';
  sidebar.style.zIndex          = '40';
  sidebar.style.background      = isDark ? 'rgba(7,11,20,0.95)' : 'rgba(240,244,252,0.97)';
  sidebar.style.backdropFilter  = 'blur(28px)';
  sidebar.style.width           = '292px';
  backdrop.style.display        = 'block';
}

function closeMobileSidebar() {
  state.mobileSidebar = false;
  const sidebar  = document.getElementById('ww-sidebar');
  const backdrop = document.getElementById('ww-backdrop');
  sidebar.style.position = '';
  sidebar.style.top = sidebar.style.left = sidebar.style.bottom = '';
  sidebar.style.zIndex = sidebar.style.background = sidebar.style.backdropFilter = '';
  backdrop.style.display = 'none';
}

// ══════════════════════════════════════════════════════════════════════════════
// EVENT LISTENERS & INIT
// ══════════════════════════════════════════════════════════════════════════════

function initListeners() {
  document.getElementById('back-btn').addEventListener('click', () => {
    window.location.href = '/';
  });

  document.getElementById('ww-theme-btn').addEventListener('click', () => {
    state.isDark = !state.isDark;
    applyTheme();
    renderMessages();
    updateSendButton();
  });

  document.getElementById('sidebar-toggle').addEventListener('click', () => {
    if (state.mobileSidebar) closeMobileSidebar(); else openMobileSidebar();
  });

  document.getElementById('ww-backdrop').addEventListener('click', closeMobileSidebar);

  const textarea = document.getElementById('chat-input');
  textarea.addEventListener('input', () => {
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 140) + 'px';
    updateSendButton();
  });
  textarea.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  });

  document.getElementById('send-btn').addEventListener('click', sendMessage);
}

function init() {
  if (window.lucide) lucide.createIcons();

  // Initial greeting (weather-agnostic)
  state.messages = [{
    id: 'init', role: 'ai', time: new Date(),
    text: "Hi! I'm **WeatherWise**, your intelligent weather companion.\n\nI'm loading your local weather data. Ask me anything once it's ready!"
  }];

  // Apply dark nav immediately
  const navbar = document.getElementById('ww-navbar');
  navbar.style.background    = 'rgba(7,11,20,0.62)';
  navbar.style.borderBottom  = '1px solid rgba(255,255,255,0.05)';

  const sidebar = document.getElementById('ww-sidebar');
  sidebar.style.borderRight  = '1px solid rgba(255,255,255,0.05)';

  initListeners();
  renderMessages();
  updateSendButton();
  initWeather();
}

document.addEventListener('DOMContentLoaded', init);
