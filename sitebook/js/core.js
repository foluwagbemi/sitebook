'use strict';
/* Core: helpers, router, small UI kit, photo tools. Screens live in the other files. */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = p => p + Math.random().toString(36).slice(2, 8);
const DAY = 864e5;
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fdate = ts => { const d = new Date(ts); return `${WD[d.getDay()]} ${d.getDate()} ${MO[d.getMonth()]}`; };
const fdateLong = ts => { const d = new Date(ts); return `${d.getDate()} ${MO[d.getMonth()]} ${d.getFullYear()}`; };
const ftime = ts => { const d = new Date(ts); let h = d.getHours(); const m = String(d.getMinutes()).padStart(2, '0'); const ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return `${h}:${m} ${ap}`; };
const dayKey = ts => { const d = new Date(ts); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
const sameDay = (a, b) => dayKey(a) === dayKey(b);
const inputDate = ts => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const initials = n => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
const money = n => '₦' + Number(n || 0).toLocaleString('en-NG');
const num = n => Number(n || 0).toLocaleString('en-NG');
const plural = (n, a, b) => `${n} ${n === 1 ? a : b || a + 's'}`;
const getp = (o, p) => p.split('.').reduce((x, k) => (x == null ? x : x[k]), o);
const setp = (o, p, v) => { const k = p.split('.'); const last = k.pop(); const t = k.reduce((x, key) => (x[key] ??= {}), o); t[last] = v; };

let S = null;            // saved state (see data.js)
let D = {};              // drafts, not saved
const A = {};            // click actions, filled by every file
const screens = {}, meta = {};
const reg = (name, m, fn) => { screens[name] = fn; meta[name] = m; };
const nav = { stack: [] };
let overlay = '';
let pendingFn = null;

function save() {
  try { localStorage.setItem('sitebook.v1', JSON.stringify(S)); }
  catch (e) { toast('Phone storage is full. Remove some photos or plans.'); }
}
const cur = () => nav.stack[nav.stack.length - 1];
function go(name, p = {}, o = {}) {
  if (o.root) nav.stack = [];
  else if (o.replace) nav.stack.pop();
  nav.stack.push({ name, p });
  overlay = '';
  render(false);
}
function back() { if (nav.stack.length > 1) { nav.stack.pop(); overlay = ''; render(false); } }
const rerender = () => render(true);

function render(keep) {
  const c = cur(); if (!c) return;
  const def = screens[c.name](c.p || {});
  const app = $('#app');
  const scroll = keep ? ($('.bd', app)?.scrollTop || 0) : 0;
  const net = S.ui.offline ? '<span class="net off">No signal</span>' : '<span class="net">Online</span>';
  let h = `<button class="demo-pill" data-a="demoSheet" aria-label="Open demo tools">Demo</button>`;
  if (!def.bare) h += `<div class="sb"><span>${ftime(Date.now())}</span>${def.net || net}</div>`;
  if (def.title) {
    const canBack = def.back !== false && nav.stack.length > 1;
    h += `<header class="hd">${canBack ? `<button class="bk" data-a="back" aria-label="Back">‹</button>` : ''}<div class="tt"><h1>${esc(def.title)}</h1>${def.sub ? `<p>${esc(def.sub)}</p>` : ''}</div>${def.action ? `<button class="ac" ${def.action.attrs}>${esc(def.action.label)}</button>` : ''}</header>`;
  }
  h += `<div class="bd${def.center ? ' center' : ''}">${def.body}</div>`;
  if (def.footer) h += `<div class="ft">${def.footer}</div>`;
  if (def.tabs) h += tabBar(def.tabs);
  const hadOverlay = !!$('.ov', app);
  app.classList.toggle('enter', !keep);
  app.innerHTML = h + overlay;
  if (!hadOverlay) $('.ov', app)?.classList.add('new');
  const bd = $('.bd', app); if (bd && scroll) bd.scrollTop = scroll;
  def.mount?.();
  renderSide();
}
const ICONS = {
  home: 'M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5', history: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7',
  stock: 'M12 3l9 5v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v8', plans: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
  alerts: 'M6 16V10a6 6 0 0112 0v6l2 2H4zM10 21h4', settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5a2 2 0 100 4 2 2 0 100-4M8 15a2 2 0 100 4 2 2 0 100-4'
};
ICONS.projects = ICONS.home;
const icon = id => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[id]}"/></svg>`;
if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) document.documentElement.classList.add('ios');
function tabBar(t) {
  return `<nav class="tb">${t.items.map(i => `<button class="${i.id === t.on ? 'on' : ''}" data-a="tab" data-go="${i.go}" data-p='${esc(JSON.stringify(i.p || {}))}'><i>${icon(i.id)}</i>${esc(i.label)}${i.badge ? `<span class="dot">${i.badge}</span>` : ''}</button>`).join('')}</nav>`;
}

/* ---------- UI kit ---------- */
const pid = path => 'f-' + path.replace(/\W+/g, '-');
const val = path => { const [r, ...rest] = path.split('.'); return getp(r === 'S' ? S : D, rest.join('.')); };
const put = (path, v) => { const [r, ...rest] = path.split('.'); setp(r === 'S' ? S : D, rest.join('.'), v); };
function field(label, path, o = {}) {
  const v = esc(val(path) ?? ''); const id = pid(path);
  let ctl;
  if (o.area) ctl = `<textarea class="input" id="${id}" data-bind="${path}" placeholder="${esc(o.ph || '')}">${v}</textarea>`;
  else if (o.options) ctl = `<select class="input" id="${id}" data-bind="${path}">${o.options.map(([k, l]) => `<option value="${esc(k)}" ${String(val(path)) === String(k) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  else ctl = `<input class="input" id="${id}" data-bind="${path}" type="${o.type || 'text'}" value="${v}" placeholder="${esc(o.ph || '')}" ${o.mode ? `inputmode="${o.mode}"` : ''} ${o.auto ? `autocomplete="${o.auto}"` : 'autocomplete="off"'}>`;
  return `<div class="field"><label for="${id}">${esc(label)}</label>${ctl}${o.hint ? `<span class="hint">${o.hint}</span>` : ''}${o.err ? `<span class="err">${esc(o.err)}</span>` : ''}</div>`;
}
const toggle = (path, label, sub = '') => `<button class="tog" data-a="tog" data-path="${path}" role="switch" aria-checked="${!!val(path)}"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><span class="sw ${val(path) ? 'on' : ''}"></span></button>`;
const chips = (path, opts) => `<div class="chips">${opts.map(o => { const [k, l] = Array.isArray(o) ? o : [o, o]; return `<button class="chip ${String(val(path)) === String(k) ? 'on' : ''}" data-a="pick" data-path="${path}" data-v="${esc(k)}">${esc(l)}</button>`; }).join('')}</div>`;
const seg = (path, opts) => `<div class="seg">${opts.map(([k, l]) => `<button class="${String(val(path)) === String(k) ? 'on' : ''}" data-a="pick" data-path="${path}" data-v="${esc(k)}">${esc(l)}</button>`).join('')}</div>`;
const stepper = (path, o = {}) => `<div class="stepper ${o.sm ? 'sm' : ''}"><button data-a="step" data-path="${path}" data-d="-${o.step || 1}" data-min="${o.min ?? 0}" aria-label="Less">−</button><output>${num(val(path) || 0)}</output><button data-a="step" data-path="${path}" data-d="${o.step || 1}" data-max="${o.max ?? 99999}" aria-label="More">+</button></div>`;
const btn = (label, attrs = '', cls = '') => `<button class="btn ${cls}" ${attrs}>${label}</button>`;
const listItem = (title, sub, right, attrs = '', lead = '') => `<button class="li" ${attrs}>${lead}<span class="x"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>${right ?? '<span class="go">›</span>'}</button>`;
const steps = (n, total) => `<div class="steps">${Array.from({ length: total }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>`;
const empty = (title, text, action = '') => `<div class="empty"><b>${title}</b><span>${text}</span>${action}</div>`;
const tag = (t, c = '') => `<span class="tag ${c}">${esc(t)}</span>`;

function openSheet(html) { overlay = `<div class="ov" data-a="ovClose"><div class="sheet" data-stop>${html}</div></div>`; render(true); }
function closeSheet() { overlay = ''; render(true); }
function confirmDlg(o) { pendingFn = o.fn; overlay = `<div class="ov mid" data-a="ovClose"><div class="dlg" data-stop><h2>${esc(o.title)}</h2><p class="hint">${esc(o.msg || '')}</p>${btn(esc(o.ok || 'Confirm'), 'data-a="dlgOk"', o.danger ? 'danger' : '')}${btn('Cancel', 'data-a="ovClose" data-force', 'ghost')}</div></div>`; render(true); }
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; $('#app').appendChild(t); setTimeout(() => t.remove(), 2400); }
function showPhoto(src, caption = '') { overlay = `<div class="lightbox"><div class="top"><span>${esc(caption)}</span><button data-a="ovClose" data-force style="color:#fff;font-weight:700">Close</button></div><div class="pic"><img id="lb-img" src="${src}" alt="${esc(caption)}"></div><div class="top" style="justify-content:center;gap:24px"><button data-a="zoom" data-z="-0.25" style="color:#fff;font-size:20px">−</button><button data-a="zoom" data-z="0.25" style="color:#fff;font-size:20px">+</button></div></div>`; render(true); }
function copyText(text, msg = 'Copied') {
  const fallback = () => openSheet(`<h2>Copy this text</h2><textarea class="input" id="copy-box" rows="8" readonly>${esc(text)}</textarea><p class="hint">Select all and copy. Your browser blocked automatic copying here.</p>${btn('Done', 'data-a="ovClose" data-force')}`);
  try { navigator.clipboard.writeText(text).then(() => toast(msg), fallback); } catch (e) { fallback(); }
}

/* ---------- events ---------- */
Object.assign(A, {
  back: () => back(),
  tab: el => go(el.dataset.go, JSON.parse(el.dataset.p || '{}'), { root: true }),
  tog: el => { put(el.dataset.path, !val(el.dataset.path)); save(); rerender(); },
  pick: el => { put(el.dataset.path, el.dataset.v); save(); rerender(); },
  step: el => { const p = el.dataset.path; const n = Number(val(p) || 0) + Number(el.dataset.d); const lo = el.dataset.min !== undefined ? Number(el.dataset.min) : -Infinity; const hi = el.dataset.max !== undefined ? Number(el.dataset.max) : Infinity; put(p, Math.min(hi, Math.max(lo, n))); rerender(); },
  ovClose: (el, e) => { if (e.target.closest('[data-stop]') && !el.hasAttribute('data-force')) return; closeSheet(); },
  dlgOk: () => { const f = pendingFn; pendingFn = null; overlay = ''; render(true); f?.(); },
  zoom: el => { const im = $('#lb-img'); const s = Number(im.dataset.s || 1) + Number(el.dataset.z); im.dataset.s = Math.max(.5, Math.min(4, s)); im.style.transform = `scale(${im.dataset.s})`; },
  photo: el => showPhoto(el.dataset.src || el.currentSrc || el.querySelector('img')?.src, el.dataset.cap || ''),
  copy: el => copyText(el.dataset.text, el.dataset.msg || 'Copied'),
});
document.addEventListener('click', e => {
  const t = e.target.closest('[data-a],[data-go]'); if (!t || !$('#app').contains(t) && !$('#side').contains(t)) return;
  if (t.dataset.a === 'tab') return A.tab(t);
  if (t.dataset.go && !t.dataset.a) { go(t.dataset.go, JSON.parse(t.dataset.p || '{}')); return; }
  const fn = A[t.dataset.a]; if (fn) fn(t, e);
});
document.addEventListener('input', e => { const t = e.target; if (t.dataset?.bind) { put(t.dataset.bind, t.type === 'checkbox' ? t.checked : t.value); if (t.dataset.bind.startsWith('S.')) save(); } });
document.addEventListener('change', e => { const t = e.target; if (t.dataset?.bind && t.tagName === 'SELECT') { put(t.dataset.bind, t.value); if (t.dataset.bind.startsWith('S.')) save(); } });

/* ---------- photos: compress and stamp date, time and project ---------- */
const QUAL = { low: { dim: 560, q: .45 }, medium: { dim: 720, q: .6 }, high: { dim: 960, q: .72 } };
function stampCanvas(c, text) {
  const x = c.getContext('2d'); const h = Math.max(12, Math.round(c.width * .05));
  x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(0, c.height - h * 1.7, c.width, h * 1.7);
  x.fillStyle = '#fff'; x.font = `600 ${h}px sans-serif`; x.fillText(text, h * .5, c.height - h * .55);
}
function photoFromFile(file, stamp, quality) {
  const { dim, q } = QUAL[quality || 'medium'];
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onerror = rej;
    r.onload = () => {
      const im = new Image(); im.onerror = rej;
      im.onload = () => {
        const k = Math.min(1, dim / Math.max(im.width, im.height));
        const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        if (stamp) stampCanvas(c, stamp);
        res(c.toDataURL('image/jpeg', q));
      };
      im.src = r.result;
    };
    r.readAsDataURL(file);
  });
}
function samplePhoto(stamp, seed = 0) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 480; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 480); g.addColorStop(0, '#9ccbe8'); g.addColorStop(.62, '#e9f2f7'); g.addColorStop(.62, '#b9a27c'); g.addColorStop(1, '#8e7a58');
  x.fillStyle = g; x.fillRect(0, 0, 640, 480);
  const rows = 4 + (seed % 4);
  for (let r = 0; r < rows; r++) for (let i = 0; i < 9; i++) { x.fillStyle = r % 2 ? '#b8bcc0' : '#a7acb1'; x.fillRect(90 + i * 52 + (r % 2 ? 26 : 0), 300 - r * 26, 48, 22); }
  x.fillStyle = '#6b6f73'; x.fillRect(60, 300, 18, -(rows * 26)); x.fillStyle = '#e0a63a'; x.fillRect(500, 60, 6, 240); x.fillRect(430, 60, 140, 6);
  stampCanvas(c, stamp); return c.toDataURL('image/jpeg', .6);
}
