// Small helpers. Everything that came from an AI or a web page is set as text, never as HTML.

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(
    ['svg', 'path', 'circle', 'g', 'text', 'line', 'rect', 'polyline', 'title', 'tspan'].includes(tag)
      ? 'http://www.w3.org/2000/svg' : 'http://www.w3.org/1999/xhtml', tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.setAttribute('class', v);
    else if (k === 'text') el.textContent = v;
    else if (k === 'style') el.style.cssText = v; // CSSOM, allowed under the strict CSP
    else if (k === 'value' && 'value' in el) el.value = v;
    else if (k === 'checked' || k === 'selected' || k === 'disabled') { el[k] = !!v; if (v && k === 'disabled') el.setAttribute('disabled', ''); }
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  append(el, kids);
  return el;
}

function append(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k === null || k === undefined || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}

const PATHS = {
  map: 'M9 4 3 6.5v13L9 17l6 2.5 6-2.5V4l-6 2.5L9 4Zm0 0v13m6-10.5v13',
  roles: 'M4 6h16M4 12h16M4 18h10',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 2-4-4',
  cv: 'M7 3h7l4 4v14H7V3Zm7 0v4h4M10 12h5M10 16h5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0',
  plug: 'M9 3v5m6-5v5M7 8h10v3a5 5 0 0 1-10 0V8Zm5 8v5',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v5l3 2',
  alert: 'M12 9v4m0 4h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-11v6m0-9h.01',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5V11Z',
  external: 'M14 4h6v6m0-6L10 14M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  copy: 'M9 9h11v11H9V9Zm-5 6V4h11',
  arrowLeft: 'M19 12H5m6-7-7 7 7 7',
  arrowRight: 'M5 12h14m-6-7 7 7-7 7',
  x: 'M6 6l12 12M18 6 6 18',
  pause: 'M9 5v14m6-14v14',
  dot: 'M12 12h.01',
  download: 'M12 4v11m-5-5 5 5 5-5M5 20h14',
  refresh: 'M20 11a8 8 0 0 0-14.9-3.5M4 4v4h4m-4 5a8 8 0 0 0 14.9 3.5M20 20v-4h-4',
  pen: 'm4 20 4-1 11-11-3-3L5 16l-1 4Z',
  hide: 'M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.4 5.2A9.8 9.8 0 0 1 12 5c5 0 9 4.5 10 7a12 12 0 0 1-3 4.1M6.1 6.1C3.9 7.6 2.5 9.8 2 12c1 2.5 5 7 10 7a9.8 9.8 0 0 0 4.4-1',
};

export function icon(name, label) {
  const s = h('svg', { class: 'icon', viewBox: '0 0 24 24', 'aria-hidden': label ? null : 'true', role: label ? 'img' : null, 'aria-label': label || null });
  s.append(h('path', { d: PATHS[name] || PATHS.dot }));
  return s;
}

export function logo() {
  const s = h('svg', { viewBox: '0 0 32 32', width: 28, height: 28, 'aria-hidden': 'true' });
  s.append(h('circle', { cx: 16, cy: 16, r: 14, fill: 'none', stroke: '#c9a27f', 'stroke-width': 1.5 }));
  s.append(h('circle', { cx: 16, cy: 16, r: 8.5, fill: 'none', stroke: '#c9a27f', 'stroke-width': 1.5 }));
  s.append(h('circle', { cx: 16, cy: 16, r: 3.2, fill: '#fff' }));
  s.append(h('circle', { cx: 25.5, cy: 10, r: 2.4, fill: '#9fd0f5' }));
  return s;
}

export const today = () => new Date().toISOString().slice(0, 10);

export function daysUntil(iso) {
  if (!iso) return null;
  const a = new Date(today() + 'T00:00:00Z'), b = new Date(iso + 'T00:00:00Z');
  return Math.round((b - a) / 86400000);
}

export function niceDate(iso) {
  if (!iso) return '';
  const d = new Date(iso + 'T12:00:00Z');
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function niceTime(isoDateTime) {
  const d = new Date(isoDateTime);
  return d.toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
}

export function closesText(role) {
  const n = daysUntil(role.deadline);
  const note = (role.deadline_note || '').replace(/^\s*(rolling|estimated from last year's round)\s*[:.,-]?\s*/i, '').trim();
  if (role.status === 'soon') return { text: 'Not open yet', sub: note ? `Last year: ${note.charAt(0).toLowerCase()}${note.slice(1)}`.replace(/ last year\.?$/i, '') : 'Check back later', tone: 'plain' };
  if (n === null) return { text: 'No deadline', sub: 'Rolling: apply early', tone: 'plain' };
  if (n < 0) return { text: 'Closed', sub: niceDate(role.deadline), tone: 'bad' };
  if (n === 0) return { text: 'Closes today', sub: niceDate(role.deadline), tone: 'soon' };
  if (n <= 14) return { text: `Closes in ${n} day${n === 1 ? '' : 's'}`, sub: niceDate(role.deadline), tone: 'soon' };
  return { text: niceDate(role.deadline), sub: `in ${n} days`, tone: 'plain' };
}

// one name for each ring, used on the map, the ring summary, the table and in setup
export const BAND_NAMES = { home: 'Home and commutable', move: 'Would move', country: 'Rest of the country', abroad: 'Abroad', remote: 'Remote' };

export function linkBadge(check) {
  const c = check || {};
  const map = {
    ok: ['check', 'b-ok', 'Link checked'],
    loads: ['check', 'b-plain', 'Page loads'],
    blocked: ['info', 'b-plain', 'Open to confirm'],
    broken: ['alert', 'b-bad', 'Link broken'],
    closed: ['alert', 'b-bad', 'Closed'],
  };
  const [ic, cls, txt] = map[c.status] || ['clock', 'b-plain', 'Not checked yet'];
  return h('span', { class: `badge ${cls}`, title: c.note || '' }, icon(ic), txt);
}

let toastTimer;
export function toast(msg, undo) {
  document.querySelector('.toast')?.remove();
  const t = h('div', { class: 'toast', role: 'status' }, msg, undo ? h('button', { type: 'button', onclick: () => { undo(); t.remove(); } }, 'Undo') : null);
  document.body.append(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), undo ? 7000 : 3500);
}

export async function copyText(text, btn) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = h('textarea', { style: 'position:fixed;opacity:0' }); ta.value = text; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }
  if (btn) { const old = btn.lastChild.textContent; btn.lastChild.textContent = 'Copied'; setTimeout(() => (btn.lastChild.textContent = old), 2000); }
}

export function busy(btn, on, text) {
  if (!btn) return;
  if (on) {
    btn.dataset.label = btn.textContent;
    btn.classList.add('is-busy'); btn.setAttribute('aria-disabled', 'true'); btn.disabled = true;
    btn.replaceChildren(h('span', { class: 'spinner', 'aria-hidden': 'true' }), text || btn.dataset.label);
  } else {
    btn.classList.remove('is-busy'); btn.removeAttribute('aria-disabled'); btn.disabled = false;
    btn.replaceChildren(btn.dataset.label || '');
  }
}
