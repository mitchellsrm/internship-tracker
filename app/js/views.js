// Find roles, Roles (the tracker), role detail, CVs, Your details, AI connection, Welcome.
import { h, icon, busy, toast, closesText, linkBadge, BAND_NAMES, niceDate, niceTime, copyText, daysUntil } from './util.js';
import { post, state } from './api.js';
import { reachMap, clusters } from './map.js';
import { taskList, progressOf } from './tasks.js';
import { setupComplete, firstOpenStep, STEPS, stepDone } from './setup.js';

const visibleRoles = (d, showHidden) => d.roles.roles.filter((r) => showHidden || !r.hidden);

// ------------------------------------------------------------------ welcome
export function welcomeView() {
  const demo = { home: 'Your town', commute: ['Next town'], move: ['A city you like'] };
  const d = state.data;
  const started = STEPS.some(([id]) => stepDone(id, d));
  return h('div', { class: 'welcome' },
    h('div', {},
      h('h1', { tabindex: '-1' }, 'Find internships you can actually get, and keep track of every one.'),
      h('p', { class: 'lead' }, 'Tell it about your degree and where you want to work, add your CV, and it searches the web, checks every link, writes a tailored CV for each role and tracks your applications.'),
      h('ol', {},
        h('li', {}, 'Answer seven short sets of questions (about ten minutes).'),
        h('li', {}, 'Connect a free AI, or copy and paste into one you already use.'),
        h('li', {}, 'Pick the roles you like and get a checked, one-page CV for each.')),
      h('div', { class: 'actions' }, h('a', { class: 'btn btn-primary', href: `#/setup/${firstOpenStep(d)}` }, started ? 'Carry on setting up' : 'Start setting up', icon('arrowRight'))),
      h('div', { class: 'promise' },
        h('span', {}, icon('check'), 'Free, and it runs on your own computer.'),
        h('span', {}, icon('check'), 'Your name and contact details never go to an AI.'),
        h('span', {}, icon('check'), 'No account, no tracking, nothing sold.'))),
    h('figure', { class: 'panel panel-pad' }, reachMap({ places: demo, compact: true, title: 'Example map: places drawn out from home' }),
      h('figcaption', {}, 'Your roles get drawn out from home, so the nearest ones come first.')));
}

// ------------------------------------------------------------------ find roles
export function findView() {
  const d = state.data;
  const ready = setupComplete(d);
  const prog = progressOf(d.tasks, ['search', 'repair']);
  const start = h('button', { type: 'button', class: 'btn btn-primary', disabled: !ready || prog.active }, icon('search'), d.roles.roles.length ? 'Find more roles' : 'Find roles');
  start.addEventListener('click', async () => { busy(start, true, 'Starting the search'); try { await post('/api/start/search'); } catch (e) { toast(e.message); busy(start, false); } });
  const kinds = d.profile.wants?.kinds || [];
  const head = h('div', { class: 'page-head' },
    h('div', {}, h('h1', { tabindex: '-1' }, 'Find roles'),
      h('p', {}, kinds.length ? `One search round for each kind of role: ${kinds.join(', ')}. Every link is opened and checked on this computer.` : 'Finish setting up first.')),
    h('div', { class: 'actions' }, start));
  const out = h('div', { class: 'stack-lg' }, head);
  if (!ready) out.append(h('div', { class: 'note note-soon' }, icon('info'), h('p', {}, 'Setup isn\u2019t finished yet. ', h('a', { href: `#/setup/${firstOpenStep(d)}` }, 'Go to the next setup step'), '.')));
  if (prog.active) {
    const pct = prog.total ? Math.round((prog.done / prog.total) * 100) : 0;
    out.append(h('div', { class: 'panel panel-pad' }, h('p', { role: 'status' }, h('strong', {}, `${prog.done} of ${prog.total} search steps done`), d.settings.mode === 'auto' ? '. You can leave this page; the search carries on while the app is open.' : '. Each step below needs you to copy and paste.'),
      h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': prog.total, 'aria-valuenow': prog.done, 'aria-label': 'Search progress' }, h('span', { style: `width:${pct}%` }))));
  }
  const list = taskList(d.tasks, ['search', 'repair']);
  if (list) out.append(h('section', { class: 'panel', 'aria-label': 'Search steps' }, list));
  else if (ready) out.append(h('div', { class: 'empty' }, h('h2', {}, 'No searches yet'), h('p', {}, 'Press Find roles. In automatic mode each round takes a minute or two.')));
  const vis = visibleRoles(d);
  if (vis.length) out.append(h('p', {}, h('a', { href: '#/roles' }, `See your ${vis.length} roles`), '.'));
  return out;
}

// ------------------------------------------------------------------ roles
const ui = { q: '', stage: '', place: '', closing: '', sort: 'deadline', dir: 1, showHidden: false };

export function rolesView() {
  const d = state.data;
  const all = visibleRoles(d, ui.showHidden);
  if (!d.roles.roles.length) {
    return h('div', { class: 'stack-lg' }, h('div', { class: 'page-head' }, h('h1', { tabindex: '-1' }, 'Roles')),
      h('div', { class: 'empty' }, h('h2', {}, 'No roles yet'),
        h('p', {}, setupComplete(d) ? 'Run a search and the roles it finds appear here, drawn on your map.' : 'Set up first, then run a search. The roles it finds appear here.'),
        h('a', { class: 'btn btn-primary', href: setupComplete(d) ? '#/find' : `#/setup/${firstOpenStep(d)}` }, setupComplete(d) ? 'Find roles' : 'Carry on setting up')));
  }
  const places = d.profile.places || {};
  const { byBand, remote } = clusters(places, all);
  const placeOf = new Map();
  for (const m of Object.values(byBand)) for (const cl of m.values()) for (const r of cl.roles) placeOf.set(r.id, cl.name);
  for (const r of remote.roles) placeOf.set(r.id, 'Remote');
  const stageOf = (r) => d.stages[r.id]?.stage || 'Not started';
  const q = ui.q.toLowerCase();
  let rows = all.filter((r) => (!q || `${r.company} ${r.title} ${r.loc}`.toLowerCase().includes(q))
    && (!ui.stage || stageOf(r) === ui.stage) && (!ui.place || placeOf.get(r.id) === ui.place)
    && (!ui.closing || ((n) => n !== null && n >= 0 && n <= Number(ui.closing))(daysUntil(r.deadline))));
  const key = {
    deadline: (r) => r.deadline || (r.status === 'soon' ? '9998' : '9999'),
    company: (r) => r.company.toLowerCase(), fit: (r) => -r.fit, place: (r) => ['home', 'move', 'country', 'abroad', 'remote'].indexOf(r.band) + (placeOf.get(r.id) || ''),
    stage: (r) => d.stage_names.indexOf(stageOf(r)),
  }[ui.sort];
  rows = [...rows].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0) * ui.dir);
  const active = [ui.stage, ui.place, ui.closing].filter(Boolean).length;
  const clear = () => { Object.assign(ui, { q: '', stage: '', place: '', closing: '' }); rerender(); };

  const rerender = () => document.dispatchEvent(new CustomEvent('rerender'));
  const sortBtn = (id, label, cls) => h('th', { scope: 'col', class: cls || null, 'aria-sort': ui.sort === id ? (ui.dir === 1 ? 'ascending' : 'descending') : null },
    h('button', { type: 'button', onclick: () => { ui.dir = ui.sort === id ? -ui.dir : 1; ui.sort = id; rerender(); } }, label,
      ui.sort === id ? h('span', { 'aria-hidden': 'true' }, ui.dir === 1 ? '\u2191' : '\u2193') : null));

  const search = h('input', { type: 'search', id: 'f-q', value: ui.q, placeholder: 'Company, role or place' });
  search.addEventListener('input', () => { ui.q = search.value; rerender(); requestAnimationFrame(() => { const s = document.getElementById('f-q'); s?.focus(); s?.setSelectionRange(s.value.length, s.value.length); }); });
  const sel = (id, label, opts, val, set) => {
    const s = h('select', { id }, opts.map(([v, t]) => h('option', { value: v, selected: v === val }, t)));
    s.addEventListener('change', () => { set(s.value); rerender(); });
    return h('div', { class: 'field' }, h('label', { for: id }, label), s);
  };
  const placeNames = [...new Set([...placeOf.values()])];
  const narrow = window.matchMedia('(max-width: 760px)').matches;
  const moreFilters = [
    sel('f-stage', 'Stage', [['', 'Any stage'], ...d.stage_names.map((s) => [s, s])], ui.stage, (v) => (ui.stage = v)),
    sel('f-place', 'Place', [['', 'All places'], ...placeNames.map((p) => [p, p])], ui.place, (v) => (ui.place = v)),
    sel('f-close', 'Closing', [['', 'Any time'], ['7', 'Within 7 days'], ['14', 'Within 14 days'], ['30', 'Within 30 days']], ui.closing, (v) => (ui.closing = v)),
    h('label', { class: 'check', for: 'f-hidden' }, h('input', { type: 'checkbox', id: 'f-hidden', checked: ui.showHidden, onchange: (e) => { ui.showHidden = e.target.checked; rerender(); } }), 'Show removed roles')];
  const filters = h('div', { class: 'filters', role: 'search', 'aria-label': 'Filter roles' },
    h('div', { class: 'field' }, h('label', { for: 'f-q' }, 'Search'), search),
    narrow ? h('details', { class: 'filters-more', open: active > 0 || ui.showHidden },
      h('summary', {}, active ? `More filters (${active} on)` : 'More filters'), h('div', { class: 'filters-more-body' }, ...moreFilters)) : moreFilters);

  const stageSelect = (r) => {
    const stage = h('select', { 'aria-label': `Stage for ${r.company}, ${r.title}` }, d.stage_names.map((s) => h('option', { selected: s === stageOf(r) }, s)));
    stage.addEventListener('change', async () => {
      const before = stageOf(r);
      try { await post(`/api/stage/${r.id}`, { stage: stage.value }); toast(`${r.company}: ${stage.value}.`, () => post(`/api/stage/${r.id}`, { stage: before })); }
      catch (e) { toast(e.message); stage.value = before; }
    });
    return stage;
  };
  const closes = (r) => { const c = closesText(r); return [h('span', { class: `badge b-${c.tone === 'soon' ? 'soon' : c.tone === 'bad' ? 'bad' : 'plain'}` }, c.tone === 'soon' ? icon('clock') : null, c.text), h('span', { class: 'small muted block' }, c.sub)]; };
  const fit = (r) => h('span', { class: 'fit-cell' }, h('span', { class: 'fit', 'aria-hidden': 'true' }, [1, 2, 3, 4, 5].map((i) => h('i', { class: i <= r.fit ? 'on' : '' }))), h('span', { class: 'small' }, `${r.fit} of 5`));
  const where = (r) => `${placeOf.get(r.id) || r.loc}, ${(BAND_NAMES[r.band] || '').toLowerCase()}`;
  // a link that passed its check needs no badge; only ones to look at get one
  const linkNote = (r) => (r.check?.status === 'ok' ? null : h('span', { class: 'block' }, linkBadge(r.check)));
  const roleCell = (r) => [h('a', { class: 'role-link', href: `#/roles/${r.id}` }, h('span', { class: 'company' }, r.company), h('span', { class: 'title' }, r.title)),
    h('span', { class: 'small muted role-place' }, where(r)), linkNote(r)];
  const allOk = all.every((r) => r.check?.status === 'ok');
  const table = narrow
    // phones get a list of cards: a five-column table can't be read at that width
    ? h('ul', { class: 'role-cards', 'aria-label': 'Your roles' }, rows.map((r) => h('li', { class: r.hidden ? 'is-hidden-role' : null },
      ...roleCell(r),
      h('div', { class: 'card-row' }, h('div', {}, ...closes(r)), fit(r)),
      h('div', { class: 'card-row' }, stageSelect(r)))))
    : h('table', { class: 'roles-table' },
      h('caption', { class: 'visually-hidden' }, 'Your roles. Column headers sort the table.'),
      h('thead', {}, h('tr', {}, sortBtn('company', 'Role'), sortBtn('place', 'Place', 'col-place'), sortBtn('deadline', 'Closes'), sortBtn('fit', 'Fit'), sortBtn('stage', 'Stage'))),
      h('tbody', {}, rows.map((r) => h('tr', { class: r.hidden ? 'is-hidden-role' : null },
        h('td', { class: 'col-role' }, ...roleCell(r)),
        h('td', { class: 'col-place' }, h('span', {}, placeOf.get(r.id) || r.loc), h('span', { class: 'small muted block' }, BAND_NAMES[r.band] || '')),
        h('td', {}, ...closes(r)),
        h('td', {}, fit(r)),
        h('td', {}, stageSelect(r))))));

  const soon = all.filter((r) => { const n = daysUntil(r.deadline); return n !== null && n >= 0 && n <= 14 && !['Applied', 'Offer', 'Rejected', 'Withdrawn'].includes(stageOf(r)); });
  const applied = all.filter((r) => !['Not started', 'CV ready'].includes(stageOf(r))).length;
  const ringCounts = ['home', 'move', 'country', 'abroad', 'remote'].map((b) => [b, all.filter((r) => r.band === b).length]).filter(([b, n]) => n || b === 'home');
  const mapBody = [h('div', { class: 'map-text' }, h('h2', { id: 'map-h' }, 'Your map'),
    h('p', { class: 'small muted' }, 'Rings go out from home. Select an underlined place to show only its roles; select it again to show all.'),
    h('ul', { class: 'ring-sum', 'aria-label': 'Roles in each ring' }, ringCounts.map(([b, n]) => h('li', {}, h('span', {}, BAND_NAMES[b]), h('strong', {}, String(n)))))),
  reachMap({ places, roles: all, stages: d.stages, selected: ui.place, onSelect: (p) => { ui.place = p; rerender(); } })];
  const mapPanel = narrow
    ? h('details', { class: 'panel map-panel', open: !!ui.place }, h('summary', {}, `Your map: ${ringCounts.map(([b, n]) => `${n} ${BAND_NAMES[b].toLowerCase()}`).join(', ')}`), ...mapBody)
    : h('aside', { class: 'panel map-panel', 'aria-labelledby': 'map-h' }, ...mapBody);
  return h('div', { class: 'stack-lg' },
    h('div', { class: 'page-head' }, h('div', {}, h('h1', { tabindex: '-1' }, 'Roles'),
      h('p', {}, `${all.length} roles, ${applied} applied.`, soon.length ? h('span', { class: 'b-soon strong' }, ` ${soon.length} close in the next 14 days and you haven\u2019t applied yet.`) : null)),
      h('div', { class: 'actions' }, h('a', { class: 'btn btn-secondary', href: '#/cvs' }, icon('cv'), 'Make CVs'), h('a', { class: 'btn btn-secondary', href: '#/find' }, icon('search'), 'Find more roles'))),
    h('div', { class: 'roles-layout' },
      h('section', { class: 'panel', 'aria-label': 'Roles table' }, filters,
        h('div', { class: 'results-line', role: 'status' }, h('span', {}, `Showing ${rows.length} of ${all.length}`, allOk ? '. Every link was opened and checked on this computer.' : '.'),
          (ui.q || active) ? h('button', { type: 'button', class: 'btn btn-quiet', onclick: clear }, 'Clear filters') : null),
        rows.length ? h('div', { class: 'table-wrap' }, table) : h('div', { class: 'panel-pad' }, h('p', {}, 'No roles match these filters. ', h('button', { type: 'button', class: 'btn btn-quiet', onclick: clear }, 'Clear filters')))),
      mapPanel));
}

// ------------------------------------------------------------------ role detail
export function roleView(id) {
  const d = state.data;
  const r = d.roles.roles.find((x) => x.id === id);
  if (!r) return h('div', {}, h('a', { class: 'back', href: '#/roles' }, icon('arrowLeft'), 'All roles'), h('p', {}, 'That role isn\u2019t in your list.'));
  const st = d.stages[r.id] || {};
  const c = closesText(r);
  const cv = d.cvs[r.id];
  const notes = h('textarea', { id: 'notes', rows: 6 }); notes.value = st.notes || '';
  const saved = h('span', { class: 'small muted', role: 'status' });
  let timer;
  notes.addEventListener('input', () => { clearTimeout(timer); saved.textContent = 'Saving\u2026'; timer = setTimeout(async () => { await post(`/api/stage/${r.id}`, { notes: notes.value }); saved.textContent = 'Saved'; }, 600); });
  const stage = h('select', { id: 'stage' }, d.stage_names.map((s) => h('option', { selected: s === (st.stage || 'Not started') }, s)));
  stage.addEventListener('change', async () => { await post(`/api/stage/${r.id}`, { stage: stage.value }); toast(`Stage: ${stage.value}.`); });
  const hide = h('button', { type: 'button', class: 'btn btn-danger' }, icon('hide'), r.hidden ? 'Put back in my list' : 'Remove from my list');
  hide.addEventListener('click', async () => {
    await post(`/api/role/${r.id}/hide`, { hidden: !r.hidden });
    toast(r.hidden ? 'Put back.' : `Removed ${r.company}.`, r.hidden ? null : () => post(`/api/role/${r.id}/hide`, { hidden: false }));
  });
  return h('div', {},
    h('a', { class: 'back', href: '#/roles' }, icon('arrowLeft'), 'All roles'),
    h('div', { class: 'detail' },
      h('article', { class: 'panel panel-pad stack-lg' },
        h('header', {}, h('p', { class: 'muted' }, r.company), h('h1', { tabindex: '-1' }, r.title)),
        h('div', { class: 'actions' },
          h('a', { class: 'btn btn-primary', href: r.link, target: '_blank', rel: 'noopener noreferrer' }, r.link_kind === 'programme' ? 'Open the scheme\u2019s page' : 'Open the advert', icon('external'), h('span', { class: 'visually-hidden' }, ' (opens in a new tab)')),
          linkBadge(r.check)),
        h('dl', {},
          h('dt', {}, 'Closes'), h('dd', {}, c.sub ? `${c.text}, ${c.sub}` : c.text),
          h('dt', {}, 'Where'), h('dd', {}, `${r.loc || 'Not stated'}${r.remote ? ', remote' : ''}. ${BAND_NAMES[r.band] || ''}`),
          h('dt', {}, 'Pay'), h('dd', {}, r.pay || 'Not stated'),
          h('dt', {}, 'Fit'), h('dd', {}, `${r.fit} of 5. ${r.why || ''}`),
          r.elig ? [h('dt', {}, 'Eligibility'), h('dd', {}, r.elig)] : null,
          h('dt', {}, 'Found on'), h('dd', {}, `${r.source || 'the web'}, ${niceDate(r.found)}`),
          h('dt', {}, 'Link check'), h('dd', {}, r.check?.note || 'Not checked yet.')),
        r.reqs?.length ? h('section', { class: 'stack' }, h('h2', {}, 'What they ask for'), h('ul', {}, r.reqs.map((x) => h('li', {}, x)))) : null,
        cv?.gaps?.length ? h('section', { class: 'stack' }, h('h2', {}, 'Interview prep'), gapList(cv.gaps)) : null),
      h('aside', { class: 'stack-lg' },
        h('section', { class: 'panel panel-pad stack' }, h('h2', { style: 'font-size:var(--t-lead)' }, 'Your application'),
          h('div', { class: 'field' }, h('label', { for: 'stage' }, 'Stage'), stage),
          h('div', { class: 'field' }, h('label', { for: 'notes' }, 'Notes', h('span', { class: 'hint' }, 'Saved as you type.')), notes, saved)),
        h('section', { class: 'panel panel-pad stack' }, h('h2', { style: 'font-size:var(--t-lead)' }, 'Your CV for this role'),
          cv?.status === 'ready' ? h('div', { class: 'actions' }, h('a', { class: 'btn btn-secondary', href: `#/cvs/${r.id}` }, 'View CV and letter'))
            : cv?.status === 'queued' ? h('p', { class: 'muted' }, 'Being written now.') : h('div', { class: 'actions' }, h('a', { class: 'btn btn-secondary', href: `#/cvs?pick=${r.id}` }, 'Make a CV for this role'))),
        h('div', {}, hide))));
}

// facts are numbered E1, E2 for the AI; people see the fact itself
export function withFacts(text) {
  const ev = Object.fromEntries((state.data.evidence?.items || []).map((i) => [i.id, i.quote]));
  return String(text || '').replace(/\b(E\d{1,3})\b/g, (m) => (ev[m] ? `your line \u2018${ev[m].replace(/^[\u2013\u2014-]\s*/, '').slice(0, 70)}${ev[m].length > 70 ? '\u2026' : ''}\u2019` : m));
}

function gapList(gaps) {
  const tone = { met: ['b-ok', 'check', 'You have it'], partial: ['b-soon', 'info', 'Partly'], gap: ['b-bad', 'alert', 'Gap'] };
  return h('ul', { class: 'gap-list' }, gaps.map((g) => {
    const [cls, ic, word] = tone[g.status] || tone.gap;
    return h('li', {}, h('span', { class: `badge ${cls}` }, icon(ic), word), h('div', {}, h('strong', {}, g.req), h('p', { class: 'small muted' }, withFacts(g.note))));
  }));
}

// ------------------------------------------------------------------ CVs
const PICKED = new Set();
export function cvsView(pick) {
  const d = state.data;
  const roles = visibleRoles(d);
  const ready = roles.filter((r) => d.cvs[r.id]?.status === 'ready');
  const making = roles.filter((r) => d.cvs[r.id]?.status === 'queued');
  const rest = roles.filter((r) => !d.cvs[r.id]?.status).sort((a, b) => b.fit - a.fit);
  const chosen = PICKED;
  if (pick) chosen.add(pick);
  for (const id of [...chosen]) if (!rest.some((r) => r.id === id)) chosen.delete(id);
  const count = h('span', { class: 'small muted', 'aria-live': 'polite' }, '');
  const go = h('button', { type: 'button', class: 'btn btn-primary' }, 'Make CVs');
  const sync = () => {
    go.disabled = !chosen.size;
    go.textContent = chosen.size ? `Make ${chosen.size} CV${chosen.size === 1 ? '' : 's'}` : 'Make CVs';
    count.textContent = chosen.size ? '' : 'Tick the roles you want CVs for.';
  };
  go.addEventListener('click', async () => { busy(go, true, 'Starting'); try { await post('/api/start/cvs', { ids: [...chosen] }); PICKED.clear(); toast('Writing your CVs. They appear here as each one is checked.'); } catch (e) { toast(e.message); busy(go, false); } });
  sync();
  const pickTable = rest.length ? h('table', {}, h('caption', { class: 'visually-hidden' }, 'Roles without a CV yet'),
    h('thead', {}, h('tr', {}, h('th', { scope: 'col', class: 'col-pick' }, h('span', { class: 'visually-hidden' }, 'Choose')), h('th', { scope: 'col' }, h('span', {}, 'Role')), h('th', { scope: 'col' }, h('span', {}, 'Fit')), h('th', { scope: 'col' }, h('span', {}, 'Closes')))),
    h('tbody', {}, rest.map((r) => {
      const cb = h('input', { type: 'checkbox', id: `pick-${r.id}`, checked: chosen.has(r.id), onchange: (e) => { e.target.checked ? chosen.add(r.id) : chosen.delete(r.id); sync(); tr.classList.toggle('is-picked', e.target.checked); } });
      // the whole row picks the role, not just the small box
      const tr = h('tr', { class: 'pick-row' + (chosen.has(r.id) ? ' is-picked' : '') }, h('td', { class: 'col-pick' }, cb),
        h('td', {}, h('label', { for: `pick-${r.id}`, class: 'role-link' }, h('span', { class: 'company' }, r.company), h('span', { class: 'title' }, r.title))),
        h('td', {}, `${r.fit} of 5`), h('td', {}, closesText(r).text));
      tr.addEventListener('click', (e) => { if (e.target === cb || e.target.closest('label')) return; cb.click(); });
      return tr;
    }))) : null;
  const tasks = taskList(d.tasks, ['cvs', 'letters']);
  const active = progressOf(d.tasks, ['cvs', 'letters']).active;
  return h('div', { class: 'stack-lg' },
    h('div', { class: 'page-head' }, h('div', {}, h('h1', { tabindex: '-1' }, 'CVs'),
      h('p', {}, 'Each CV is written for one role from your checked facts, then checked line by line. Anything your facts don\u2019t back up is taken out before you see it.'))),
    !d.evidence?.confirmed ? h('div', { class: 'note note-soon' }, icon('info'), h('p', {}, 'Check your facts first. ', h('a', { href: '#/setup/facts' }, 'Go to Check your facts'), '.')) : null,
    ready.length ? h('section', { class: 'panel', 'aria-labelledby': 'ready-h' }, h('h2', { id: 'ready-h', class: 'panel-pad', style: 'padding-bottom:0' }, `Ready (${ready.length})`),
      h('ul', { class: 'tasks' }, ready.map((r) => h('li', {}, h('span', { class: 't-icon t-done' }, icon('check')),
        h('div', {}, h('div', { class: 't-title' }, `${r.company}: ${r.title}`), h('div', { class: 't-meta' }, cvMeta(d.cvs[r.id]))),
        h('div', { class: 'actions' }, h('a', { class: 'btn btn-secondary', href: `#/cvs/${r.id}` }, 'View CV and letter'),
          h('a', { class: 'btn btn-quiet', href: `/cvs/${r.id}.pdf?download=1`, download: '' }, icon('download'), 'Download')))))) : null,
    (tasks && (active || making.length)) ? h('section', { class: 'panel', 'aria-label': 'CV steps' }, tasks) : null,
    rest.length ? h('section', { class: 'panel', 'aria-labelledby': 'pick-h' },
      h('div', { class: 'page-head panel-pad', style: 'margin:0' }, h('div', {}, h('h2', { id: 'pick-h' }, 'Choose roles for new CVs'),
        h('p', { class: 'small' }, 'Best fit first. Four CVs use one AI request, so pick the ones you\u2019ll really apply to.')), h('div', { class: 'actions' }, count, go)),
      h('div', { class: 'table-wrap' }, pickTable))
      : (!ready.length ? h('div', { class: 'empty' }, h('h2', {}, 'No roles yet'), h('p', {}, 'Find roles first, then come back to make CVs.'), h('a', { class: 'btn btn-primary', href: '#/find' }, 'Find roles')) : null));
}

function cvMeta(cv) {
  const bits = [`Made ${niceDate(cv.made)}`];
  if (cv.removed?.length) bits.push(`${cv.removed.length} line${cv.removed.length === 1 ? '' : 's'} your facts don\u2019t back up taken out`);
  if (cv.letter) bits.push('cover letter draft ready');
  return bits.join(', ') + '.';
}

export function cvView(id) {
  const d = state.data;
  const r = d.roles.roles.find((x) => x.id === id), cv = d.cvs[id];
  if (!r || !cv || cv.status !== 'ready') return h('div', {}, h('a', { class: 'back', href: '#/cvs' }, icon('arrowLeft'), 'All CVs'), h('p', {}, 'This CV isn\u2019t ready yet.'));
  const copyBtn = h('button', { type: 'button', class: 'btn btn-secondary' }, icon('copy'), 'Copy the letter');
  copyBtn.addEventListener('click', () => copyText(cv.letter, copyBtn));
  const fails = (cv.warnings || []).filter((w) => w.level === 'FAIL');
  const warns = (cv.warnings || []).filter((w) => w.level === 'WARN');
  return h('div', {},
    h('a', { class: 'back', href: '#/cvs' }, icon('arrowLeft'), 'All CVs'),
    h('div', { class: 'page-head' }, h('div', {}, h('p', { class: 'muted' }, r.company), h('h1', { tabindex: '-1' }, `CV for ${r.title}`)),
      h('div', { class: 'actions' }, h('a', { class: 'btn btn-primary', href: `/cvs/${id}.pdf?download=1`, download: '' }, icon('download'), 'Download the PDF'),
        h('a', { class: 'btn btn-secondary', href: `#/roles/${id}` }, 'Role and stage'))),
    h('div', { class: 'cv-view' },
      pdfPreview(`/cvs/${id}.pdf?v=${encodeURIComponent(cv.made || '')}${cv.attempt || ''}`, `Preview of your one-page CV for ${r.company}, ${r.title}. Download the PDF to read or send it.`),
      h('div', { class: 'stack-lg' },
        (cv.removed?.length || fails.length || warns.length) ? h('section', { class: 'panel panel-pad stack' }, h('h2', { style: 'font-size:var(--t-lead)' }, 'Checks'),
          cv.removed?.length ? h('div', { class: 'note note-good' }, icon('check'), h('div', {}, h('p', {}, 'Taken out because your facts don\u2019t back them up:'), h('ul', { class: 'small' }, cv.removed.map((x) => h('li', {}, x))))) : h('div', { class: 'note note-good' }, icon('check'), h('p', {}, 'Every line is backed by your facts.')),
          fails.length ? h('div', { class: 'note note-soon' }, icon('info'), h('div', {}, h('p', {}, 'Check these headings against your own records:'), h('ul', { class: 'small' }, fails.map((w) => h('li', {}, `${w.text}: ${w.msg}`))))) : null,
          warns.length ? h('details', {}, h('summary', { class: 'btn btn-quiet' }, `${warns.length} suggestion${warns.length === 1 ? '' : 's'} to consider`), h('ul', { class: 'small' }, warns.map((w) => h('li', {}, `${w.text ? '\u201c' + w.text.slice(0, 80) + '\u201d ' : ''}${w.msg}.`)))) : null) : null,
        cv.letter ? h('section', { class: 'panel panel-pad stack' }, h('h2', { style: 'font-size:var(--t-lead)' }, 'Cover letter draft'),
          h('p', { class: 'small muted' }, 'Fill in the bracketed line and your name before you send it.'),
          cv.letter_flags?.length ? h('p', { class: 'small b-soon' }, `Consider rewording: ${cv.letter_flags.join(', ')}.`) : null,
          h('div', { class: 'letter' }, cv.letter), h('div', { class: 'actions' }, copyBtn)) : null,
        cv.gaps?.length ? h('section', { class: 'panel panel-pad stack' }, h('h2', { style: 'font-size:var(--t-lead)' }, 'Interview prep'), gapList(cv.gaps)) : null)));
}

// The CV is drawn with the bundled PDF reader, so the preview looks the same in every browser.
const PREVIEWS = new Map();
function pdfPreview(url, label) {
  const box = h('div', { class: 'cv-frame', role: 'img', 'aria-label': label });
  if (PREVIEWS.has(url)) { box.append(PREVIEWS.get(url)); return box; }
  (async () => {
    try {
      const pdfjs = await import('../vendor/pdfjs/pdf.min.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
      const pdf = await pdfjs.getDocument({ url, isEvalSupported: false }).promise;
      const page = await pdf.getPage(1);
      const base = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: (Math.max(box.clientWidth, 420) / base.width) * Math.min(window.devicePixelRatio || 1, 2) });
      const canvas = h('canvas', { width: Math.floor(vp.width), height: Math.floor(vp.height) });
      await page.render({ canvas, viewport: vp }).promise;
      PREVIEWS.set(url, canvas);
      document.querySelectorAll('.cv-frame').forEach((el) => { if (el.getAttribute('aria-label') === label) el.replaceChildren(canvas); });
    } catch {
      box.replaceChildren(h('p', { class: 'panel-pad' }, 'The preview couldn\u2019t be drawn. Download the PDF to see your CV.'));
    }
  })();
  return box;
}

// ------------------------------------------------------------------ your details
export function detailsView() {
  const d = state.data, p = d.profile;
  return h('div', { class: 'stack-lg', style: 'max-width:52rem' },
    h('div', { class: 'page-head' }, h('div', {}, h('h1', { tabindex: '-1' }, 'Your details'), h('p', {}, 'Everything here is stored in the my-data folder next to the app, on this computer only.'))),
    h('ul', { class: 'evidence-list' },
      [['study', 'Your studies', p.study && `${p.study.degree}, ${p.study.university}, graduating ${p.study.graduation_year}`],
        ['wants', 'What you want', p.wants && `${p.wants.season}: ${(p.wants.kinds || []).join(', ')}`],
        ['places', 'Where', p.places && [p.places.home, ...(p.places.commute || []), ...(p.places.move || [])].filter(Boolean).join(', ')],
        ['rights', 'Right to work', p.rights && (p.rights.work_rights || []).join(', ')],
        ['cv', 'Your CV', d.has_cv ? `Saved, with ${d.private.name || 'your'}\u2019s details kept private` : ''],
        ['ai', 'AI connection', d.settings.mode === 'manual' ? 'Copy and paste' : d.settings.has_key ? `Gemini key ending ${d.settings.key_hint}` : ''],
        ['facts', 'Your facts', d.evidence.items.length ? `${d.evidence.items.length} facts` : '']].map(([s, l, v]) =>
        h('li', { class: 'with-tick' }, h('span', { class: 'eid', 'aria-hidden': 'true' }, stepDone(s, d) ? icon('check') : ''), h('span', {}, h('strong', {}, l), h('span', { class: 'where' }, v || 'Not answered yet')),
          h('a', { class: 'btn btn-quiet', href: `#/setup/${s}` }, 'Change', h('span', { class: 'visually-hidden' }, ` ${l}`))))));
}

// ------------------------------------------------------------------ AI connection
export function aiView() {
  const d = state.data, s = d.settings;
  const waiting = d.tasks.filter((t) => ['waiting', 'paused', 'failed', 'queued', 'running'].includes(t.status));
  const forget = h('button', { type: 'button', class: 'btn btn-danger' }, 'Forget my key');
  forget.addEventListener('click', async () => { if (confirm('Forget the Gemini key saved on this computer? The app switches to copy and paste.')) { await post('/api/settings', { forget_key: true }); toast('Key forgotten.'); } });
  const toggle = h('button', { type: 'button', class: 'btn btn-secondary' }, s.mode === 'manual' ? 'Switch to automatic' : 'Switch to copy and paste');
  toggle.addEventListener('click', async () => {
    if (s.mode === 'manual' && !s.has_key) { location.hash = '#/setup/ai'; return; }
    await post('/api/settings', { mode: s.mode === 'manual' ? 'auto' : 'manual' });
  });
  const paused = d.tasks.find((t) => t.status === 'paused');
  return h('div', { class: 'stack-lg', style: 'max-width:60rem' },
    h('div', { class: 'page-head' }, h('div', {}, h('h1', { tabindex: '-1' }, 'AI connection'),
      h('p', {}, s.mode === 'manual' ? 'Copy and paste: you run each step in any AI chat.' : s.has_key ? `Automatic, using Google Gemini with your free key (ending ${s.key_hint.replace('\u2026', '')}).` : 'Not connected yet.')),
      h('div', { class: 'actions' }, toggle)),
    s.search_ok === false ? h('div', { class: 'note note-soon' }, icon('info'), h('p', {}, 'Web search isn\u2019t available on your key right now, so search steps ask you to paste into the Gemini app.')) : null,
    paused ? h('div', { class: 'note note-soon' }, icon('pause'), h('p', {}, `The free allowance is used up for now. Work carries on at ${niceTime(paused.retry_at)} if the app is open.`)) : null,
    h('section', { class: 'stack' }, h('h2', {}, 'Steps in progress'),
      waiting.length ? h('div', { class: 'panel' }, taskList(waiting)) : h('p', { class: 'muted' }, 'Nothing waiting.')),
    h('section', { class: 'stack' }, h('h2', {}, 'Finished steps'),
      h('div', { class: 'panel' }, taskList(d.tasks.filter((t) => t.status === 'done').slice(-12).reverse()) || h('p', { class: 'panel-pad muted' }, 'None yet.'))),
    s.has_key ? h('section', { class: 'stack danger-zone' }, h('h2', {}, 'Your key'),
      h('p', {}, 'Your Gemini key is saved in the my-data folder on this computer. Forgetting it deletes it here; the key itself still works until you delete it in Google AI Studio.'),
      h('div', { class: 'actions' }, forget)) : null);
}
