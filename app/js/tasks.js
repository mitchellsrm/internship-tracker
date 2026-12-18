// One row per AI step. In copy-and-paste mode a waiting step opens its paste box.
import { h, icon, niceTime, copyText, busy, toast } from './util.js';
import { get, post, state } from './api.js';

const STATUS = {
  queued: ['t-queued', 'clock', 'Waiting its turn'],
  running: ['t-run', 'refresh', 'Working on it now'],
  done: ['t-done', 'check', 'Done'],
  waiting: ['t-wait', 'copy', 'Needs you: copy and paste'],
  paused: ['t-wait', 'pause', 'Paused'],
  failed: ['t-bad', 'alert', "Didn't work"],
  skipped: ['t-queued', 'x', 'Skipped'],
};

const CHATS = [
  ['Gemini', 'https://gemini.google.com/app'],
  ['ChatGPT', 'https://chatgpt.com/'],
  ['Copilot', 'https://copilot.microsoft.com/'],
];

export function taskRow(t, { open = false } = {}) {
  let [cls, ic, label] = STATUS[t.status] || STATUS.queued;
  // a finished step that produced nothing is not a success: no green tick
  if (t.status === 'done' && /^0 /.test(t.summary || '')) cls = 't-queued';
  let meta = label;
  if (t.status === 'done' && t.summary) meta = t.summary;
  if (t.status === 'paused' && t.retry_at) meta = `${t.error || 'Paused.'} Carries on at ${niceTime(t.retry_at)}, while this app is open.`;
  if ((t.status === 'failed' || t.status === 'queued' || t.status === 'waiting') && t.error) meta = `${label}. ${t.error}`;
  const li = h('li', { 'data-task': t.id },
    h('span', { class: `t-icon ${cls}` }, icon(ic)),
    h('div', {}, h('div', { class: 't-title' }, t.title), h('div', { class: 't-meta', role: t.status === 'running' ? 'status' : null }, meta)),
    h('div', { class: 'actions' },
      t.status === 'failed' ? h('button', { class: 'btn btn-secondary', type: 'button', onclick: (e) => act(e, t, 'retry') }, 'Try again') : null,
      (t.status === 'failed' || t.status === 'waiting') ? h('button', { class: 'btn btn-quiet', type: 'button', onclick: (e) => act(e, t, 'skip') }, 'Skip this step') : null));
  if (t.status === 'waiting' || (t.status === 'failed' && state.data?.settings?.mode === 'manual')) li.append(pasteBox(t, open));
  return li;
}

async function act(e, t, what) {
  busy(e.currentTarget, true);
  try { await post(`/api/task/${t.id}/${what}`); } catch (err) { toast(err.message); busy(e.currentTarget, false); }
}

function pasteBox(t) {
  const ta = h('textarea', { id: `ans-${t.id}`, rows: 6, placeholder: 'Paste the whole reply here, including the code block.' });
  const err = h('p', { class: 'field-error', role: 'alert' });
  const copyBtn = h('button', { class: 'btn btn-primary', type: 'button' }, icon('copy'), 'Copy the prompt');
  copyBtn.addEventListener('click', async () => {
    const { prompt } = await get(`/api/task/${t.id}/prompt`);
    copyText(prompt, copyBtn);
  });
  const use = h('button', { class: 'btn btn-primary', type: 'button' }, 'Use this answer');
  use.addEventListener('click', async () => {
    err.textContent = '';
    if (!ta.value.trim()) { err.textContent = 'Paste the reply into the box first.'; ta.setAttribute('aria-invalid', 'true'); ta.focus(); return; }
    busy(use, true, 'Reading the answer');
    try { const r = await post(`/api/task/${t.id}/answer`, { text: ta.value }); toast(r.summary || 'Done.'); }
    catch (x) { err.textContent = x.message; busy(use, false); ta.setAttribute('aria-invalid', 'true'); }
  });
  return h('div', { class: 'paste-box' },
    h('ol', {},
      h('li', {}, copyBtn),
      h('li', {}, 'Open a new chat in any AI and paste it in. ', t.search ? h('strong', {}, 'This step searches the web, so use one that can: Gemini, Copilot, or ChatGPT with web search on. ') : null,
        ...CHATS.flatMap(([n, u], i) => [i ? ', ' : 'Open ', h('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, n, h('span', { class: 'visually-hidden' }, ' (opens in a new tab)'))]), '.'),
      h('li', {}, h('label', { for: `ans-${t.id}` }, 'Paste its whole reply here'), ta, err)),
    h('div', { class: 'actions' }, use));
}

export function taskList(tasks, kinds) {
  const list = tasks.filter((t) => !kinds || kinds.includes(t.kind));
  if (!list.length) return null;
  return h('ul', { class: 'tasks', 'aria-live': 'polite' }, list.map((t) => taskRow(t)));
}

export function progressOf(tasks, kinds) {
  const list = tasks.filter((t) => kinds.includes(t.kind) && t.status !== 'skipped');
  const done = list.filter((t) => t.status === 'done').length;
  return { total: list.length, done, active: list.some((t) => ['queued', 'running', 'paused', 'waiting'].includes(t.status)) };
}
