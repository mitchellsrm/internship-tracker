// Talks only to the small server on this computer.
const HEAD = { 'X-Tracker': '1' };
export const state = { data: null, listeners: new Set() };

export async function get(path) {
  const r = await fetch(path, { headers: HEAD });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `Error ${r.status}`);
  return r.json();
}

export async function post(path, body = {}) {
  let r;
  try {
    r = await fetch(path, { method: 'POST', headers: { ...HEAD, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Error("The app on your computer isn't answering. Check the Terminal window is still open, then try again.");
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || `Error ${r.status}`);
  await refresh();
  return data;
}

export async function refresh() {
  state.data = await get('/api/all');
  for (const fn of state.listeners) fn(state.data);
  return state.data;
}

export function onChange(fn) { state.listeners.add(fn); return () => state.listeners.delete(fn); }

// Long-poll: the server answers when anything changes (a search round lands, a CV is made).
export async function watch() {
  let v = state.data?.version ?? 0;
  for (;;) {
    try {
      const r = await get(`/api/wait?v=${v}`);
      if (r.version !== v) { v = r.version; await refresh(); }
    } catch {
      document.body.dataset.offline = 'true';
      await new Promise((res) => setTimeout(res, 3000));
      try { await refresh(); delete document.body.dataset.offline; v = state.data.version; } catch { /* still off */ }
    }
  }
}
