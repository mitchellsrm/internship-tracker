// The Reach map: rings drawn out from home. Each role is a mark under the place it is in:
// an open circle (not applied), a filled circle (applied) or a diamond (closes within 14 days).
// Selecting a place filters the roles table.
import { h, daysUntil } from './util.js';

const C = 180;
const RINGS = { home: 74, move: 112, country: 146, abroad: 176 };
const MID = { home: 46, move: 93, country: 129, abroad: 161 };
const RING_NAME = { home: 'Home and commutable', move: 'Would move', country: 'Rest of the country', abroad: 'Abroad' };
const APPLIED = new Set(['Applied', 'Online tests', 'Interview', 'Assessment centre', 'Final interview', 'Offer']);
const PER_ROW = 7, STEP = 12, MAX_MARKS = 14;

function angles(n, ring) {
  // commutable places sit in the lower half of the home ring; other rings leave the top clear for the ring's name
  if (ring === 'home') return n === 1 ? [90] : Array.from({ length: n }, (_, i) => 35 + (110 * i) / (n - 1));
  const start = { move: -30, country: -22, abroad: -38 }[ring] ?? -30;
  const span = 240;
  if (n === 1) return [start + 120];
  return Array.from({ length: n }, (_, i) => start + (span * i) / (n - 1));
}

const pt = (deg, r) => [C + r * Math.cos((deg * Math.PI) / 180), C + r * Math.sin((deg * Math.PI) / 180)];

export function clusters(places, roles) {
  const home = (places?.home || '').trim();
  const byBand = { home: new Map(), move: new Map(), country: new Map(), abroad: new Map() };
  const add = (band, name) => { if (name && !byBand[band].has(name.toLowerCase())) byBand[band].set(name.toLowerCase(), { name, band, roles: [] }); };
  if (home) add('home', home);
  for (const p of places?.commute || []) add('home', p);
  for (const p of places?.move || []) add('move', p);
  const remote = { name: 'Remote', band: 'remote', roles: [] };
  for (const r of roles || []) {
    if (r.band === 'remote') { remote.roles.push(r); continue; }
    const band = byBand[r.band] ? r.band : 'abroad';
    let key = '';
    const cand = [r.place, r.city].filter(Boolean).map((s) => s.toLowerCase());
    for (const [k] of byBand[band]) if (cand.some((c) => c === k || c.includes(k) || k.includes(c))) { key = k; break; }
    if (!key) {
      const name = band === 'abroad' ? (r.country || 'Abroad') : (r.city || r.country || 'Other');
      add(band, name); key = name.toLowerCase();
    }
    byBand[band].get(key).roles.push(r);
  }
  // keep each ring readable: at most 6 labels, the rest grouped
  for (const band of ['move', 'country', 'abroad']) {
    const list = [...byBand[band].values()].sort((a, b) => b.roles.length - a.roles.length);
    if (list.length > 6) {
      const rest = { name: band === 'abroad' ? 'Other countries' : 'Other places', band, roles: list.slice(5).flatMap((x) => x.roles), group: list.slice(5).map((x) => x.name) };
      byBand[band] = new Map(list.slice(0, 5).map((x) => [x.name.toLowerCase(), x]).concat([[rest.name.toLowerCase(), rest]]));
    }
  }
  return { byBand, remote };
}

const soonOf = (r, stages) => {
  const n = daysUntil(r.deadline);
  const st = stages[r.id]?.stage;
  return n !== null && n >= 0 && n <= 14 && !APPLIED.has(st) && !['Rejected', 'Withdrawn'].includes(st);
};

function mark(r, x, y, stages) {
  const st = stages[r.id]?.stage || 'Not started';
  if (soonOf(r, stages)) return h('rect', { x: (x - 4.5).toFixed(1), y: (y - 4.5).toFixed(1), width: 9, height: 9, transform: `rotate(45 ${x.toFixed(1)} ${y.toFixed(1)})`, class: 'mark is-soon', 'aria-hidden': 'true' });
  return h('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 5, class: 'mark' + (APPLIED.has(st) ? ' is-applied' : ''), 'aria-hidden': 'true' });
}

export function reachMap({ places, roles = [], stages = {}, selected = '', onSelect, compact = false, title = 'Map of roles by distance from home' }) {
  const { byBand, remote } = clusters(places, roles);
  const svg = h('svg', { class: 'reach' + (selected ? ' has-selection' : ''), viewBox: '0 0 360 360', role: 'group', 'aria-label': title });
  svg.append(h('title', { text: title }));
  svg.append(h('circle', { cx: C, cy: C, r: RINGS.abroad, class: 'ring ring-fill-2' }));
  svg.append(h('circle', { cx: C, cy: C, r: RINGS.country, class: 'ring' }));
  svg.append(h('circle', { cx: C, cy: C, r: RINGS.move, class: 'ring ring-fill-1' }));
  svg.append(h('circle', { cx: C, cy: C, r: RINGS.home, class: 'ring ring-home' }));
  for (const band of ['home', 'move', 'country', 'abroad']) {
    svg.append(h('text', { x: C, y: C - RINGS[band] + 15, 'text-anchor': 'middle', class: 'ring-label', 'aria-hidden': 'true', text: RING_NAME[band] }));
  }
  const homeName = places?.home || 'Home';

  const placeEl = (cl, x, y, anchor) => {
    const count = cl.roles.length;
    const soon = cl.roles.filter((r) => soonOf(r, stages)).length;
    const visible = `${cl.name}${count ? ` ${count}` : ''}${soon ? `, ${soon} soon` : ''}`;
    const said = `${visible}: ${count} role${count === 1 ? '' : 's'}${soon ? `, ${soon} closing within 14 days` : ''}${cl.group ? ` in ${cl.group.join(', ')}` : ''}`;
    const interactive = !!onSelect && count > 0;
    const isSel = !!selected && selected === cl.name;
    const g = h('g', {
      class: 'place' + (isSel ? ' is-selected' : '') + (count || compact ? '' : ' is-empty') + (selected && !isSel ? ' is-dimmed' : ''),
      tabindex: interactive ? 0 : null, role: interactive ? 'button' : null,
      'aria-pressed': interactive ? String(isSel) : null, 'aria-label': interactive ? said : null,
    });
    const shown = compact ? [] : cl.roles.slice(0, MAX_MARKS);
    const rows = Math.ceil(shown.length / PER_ROW);
    const labelW = Math.max(36, visible.length * 8.2);
    const marksW = Math.min(shown.length, PER_ROW) * STEP;
    const w = Math.max(labelW, marksW);
    const x0 = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x;
    g.append(h('rect', { class: 'halo', x: x0 - 5, y: y - 17, width: w + 10, height: 23 + rows * STEP, rx: 6 }));
    const t = h('text', { x, y, 'text-anchor': anchor, class: 'place-label' }, cl.name);
    if (count) t.append(h('tspan', { class: 'place-count' }, ` ${count}`));
    if (soon) t.append(h('tspan', { class: 'place-soon' }, `, ${soon} soon`));
    g.append(t);
    // marks in tidy rows under the label
    shown.forEach((r, i) => {
      const row = Math.floor(i / PER_ROW), col = i % PER_ROW;
      const rowW = Math.min(PER_ROW, shown.length - row * PER_ROW) * STEP;
      const left = anchor === 'end' ? x - rowW : anchor === 'middle' ? x - rowW / 2 : x;
      g.append(mark(r, left + STEP / 2 + col * STEP, y + 13 + row * STEP, stages));
    });
    if (interactive) {
      const act = () => onSelect(isSel ? '' : cl.name);
      g.addEventListener('click', act);
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
    }
    return g;
  };

  for (const band of ['home', 'move', 'country', 'abroad']) {
    const list = [...byBand[band].values()];
    if (band === 'home') {
      const homeCl = list.find((c) => c.name.toLowerCase() === homeName.toLowerCase()) || { name: homeName, roles: [] };
      svg.append(h('circle', { cx: C, cy: C - 32, r: 3.5, class: 'home-mark', 'aria-hidden': 'true' }));
      svg.append(placeEl(homeCl, C, C - 8, 'middle'));
      const others = list.filter((c) => c !== homeCl).slice(0, 3);
      angles(others.length, 'home').forEach((deg, i) => {
        const [px, py] = pt(deg, MID.home);
        svg.append(placeEl(others[i], px, py + 4, 'middle'));
      });
      continue;
    }
    angles(list.length, band).forEach((deg, i) => {
      const [px, py] = pt(deg, MID[band]);
      svg.append(placeEl(list[i], px, py, px < C - 24 ? 'end' : px > C + 24 ? 'start' : 'middle'));
    });
  }
  const wrap = h('div', { class: 'reach-wrap' }, svg);
  if (remote.roles.length || places?.remote) {
    const sel = selected === 'Remote';
    wrap.append(h('button', { type: 'button', class: 'chip', 'aria-pressed': String(sel), disabled: !onSelect || !remote.roles.length, onclick: () => onSelect?.(sel ? '' : 'Remote') },
      `Remote ${remote.roles.length}`));
  }
  if (!compact) {
    const key = (shape, cls) => h('svg', { viewBox: '0 0 14 14', width: 14, height: 14, 'aria-hidden': 'true' },
      shape === 'd' ? h('rect', { x: 2.5, y: 2.5, width: 9, height: 9, transform: 'rotate(45 7 7)', class: `mark ${cls}` }) : h('circle', { cx: 7, cy: 7, r: 5, class: `mark ${cls}` }));
    wrap.append(h('ul', { class: 'map-key', 'aria-label': 'Map key' },
      h('li', {}, key('c', ''), 'Not applied'),
      h('li', {}, key('c', 'is-applied'), 'Applied'),
      h('li', {}, key('d', 'is-soon'), 'Closes within 14 days, not applied')));
  }
  return wrap;
}
