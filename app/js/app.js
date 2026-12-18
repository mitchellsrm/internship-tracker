// Shell and routing. Routes: #/welcome #/setup/<step> #/find #/roles #/roles/<id> #/cvs #/cvs/<id> #/details #/ai
import { h, icon, logo } from './util.js';
import { refresh, watch, onChange, state } from './api.js';
import { setupView, setupComplete, firstOpenStep, STEPS, stepDone } from './setup.js';
import { welcomeView, findView, rolesView, roleView, cvsView, cvView, detailsView, aiView } from './views.js';

const NAV = [
  ['roles', 'Roles', 'map'],
  ['find', 'Find roles', 'search'],
  ['cvs', 'CVs', 'cv'],
  ['details', 'Your details', 'user'],
  ['ai', 'AI connection', 'plug'],
];

function route() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query] = raw.split('?');
  const [a = '', b = ''] = path.split('/');
  return { a, b, query: new URLSearchParams(query || '') };
}

function drawRail(cur) {
  const d = state.data;
  const rail = document.getElementById('rail');
  const working = d.tasks.filter((t) => ['queued', 'running'].includes(t.status)).length;
  const waiting = d.tasks.filter((t) => t.status === 'waiting').length;
  const paused = d.tasks.find((t) => t.status === 'paused');
  const roles = d.roles.roles.filter((r) => !r.hidden).length;
  const setupLeft = STEPS.filter(([id]) => !stepDone(id, d)).length;
  const items = setupComplete(d) ? NAV : [['setup', 'Set up', 'pen'], ...NAV];
  const status = waiting ? ['Needs you', `${waiting} step${waiting === 1 ? '' : 's'} to copy and paste`]
    : working ? ['Working', `${working} AI step${working === 1 ? '' : 's'} in progress`]
    : paused ? ['Paused', 'Free allowance used for now'] : ['All saved', 'On this computer'];
  rail.replaceChildren(
    h('a', { class: 'brand', href: '#/' + (setupComplete(d) ? 'roles' : 'welcome') }, logo(), 'Internship Tracker'),
    h('nav', { 'aria-label': 'Main' }, h('ul', {}, items.map(([id, label, ic]) => h('li', {},
      h('a', { href: id === 'setup' ? `#/setup/${firstOpenStep(d)}` : `#/${id}`, 'aria-current': cur === id ? 'page' : null }, icon(ic), label,
        id === 'roles' && roles ? h('span', { class: 'count' }, h('span', { class: 'visually-hidden' }, ', '), String(roles)) : null,
        id === 'setup' && setupLeft ? h('span', { class: 'count' }, h('span', { class: 'visually-hidden' }, ', steps left: '), String(setupLeft)) : null,
        id === 'ai' && waiting ? h('span', { class: 'count' }, h('span', { class: 'visually-hidden' }, ', waiting: '), String(waiting)) : null))))),
    h('div', { class: 'status', role: 'status' }, h('strong', {}, status[0]), status[1]));
}

let lastKey = '';
function render(focus) {
  const d = state.data;
  let { a, b, query } = route();
  if (!a) a = setupComplete(d) ? 'roles' : 'welcome';
  const main = document.getElementById('main');
  const views = {
    welcome: () => welcomeView(), setup: () => setupView(b || firstOpenStep(d)), find: () => findView(),
    roles: () => (b ? roleView(b) : rolesView()), cvs: () => (b ? cvView(b) : cvsView(query.get('pick'))),
    details: () => detailsView(), ai: () => aiView(),
  };
  const key = `${a}/${b || (a === 'setup' ? firstOpenStep(d) : '')}`;
  // setup steps hold half-typed answers: only the fact check redraws when data changes in the background
  if (!focus && a === 'setup' && !key.endsWith('/facts') && key === lastKey) { drawRail('setup'); return; }
  const view = (views[a] || views.welcome)();
  drawRail(a === 'setup' ? 'setup' : a);
  // keep what the person is typing: only redraw when nothing in main has unsaved input focus
  const active = document.activeElement;
  const typing = !focus && active && main.contains(active) && /^(INPUT|TEXTAREA)$/.test(active.tagName) && active.type !== 'checkbox' && active.type !== 'radio';
  if (typing && active.id !== 'f-q') return;
  const y = window.scrollY;
  main.replaceChildren(view);
  document.title = `${(main.querySelector('h1')?.textContent || 'Internship Tracker').slice(0, 60)} \u00b7 Internship Tracker`;
  if (focus || key !== lastKey) { window.scrollTo(0, 0); (main.querySelector('h1') || main).focus({ preventScroll: true }); }
  else window.scrollTo(0, y);
  lastKey = key;
}

window.addEventListener('hashchange', () => render(true));
// the roles list switches between a table and cards at phone width
window.matchMedia('(max-width: 760px)').addEventListener('change', () => render(false));
document.addEventListener('rerender', () => render(false));

(async () => {
  try { await refresh(); }
  catch {
    document.getElementById('main').replaceChildren(h('p', { role: 'alert' }, "The app on your computer isn't answering. Check the Terminal window is still open, then reload this page."));
    return;
  }
  render(true);
  onChange(() => render(false));
  watch();
})();
