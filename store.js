// Saves every change on the phone first, then syncs it to the group's private log.
// The key below is meant to be public: it can only call the oh_* functions, which check the group login.
const URL_ = 'https://ycnymcfwfnfurbmtpwak.supabase.co/rest/v1/rpc/';
const KEY = 'sb_publishable_AsO9mLGHXIFlKnTGklWdDA_eDgq-Dqs';
const SLOT = 'ohhell.v1';

export const S = { token: null, name: null, dev: crypto.randomUUID(), games: {}, dels: [], view: null, draft: null };
try { Object.assign(S, JSON.parse(localStorage.getItem(SLOT)) ?? {}); } catch { /* first run or blocked storage */ }

let onChange = () => {}, timer = 0, busy = false;
export const listen = f => { onChange = f; };
export function persist() {
  try { localStorage.setItem(SLOT, JSON.stringify(S)); return true; } catch { return false; }
}

async function rpc(fn, args) {
  const r = await fetch(URL_ + fn, {
    method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(args), signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw new Error('http ' + r.status);
  return r.json();
}
const authed = async (fn, args = {}) => {
  const r = await rpc(fn, { p_token: S.token, ...args });
  if (r.error === 'auth') { S.token = null; persist(); onChange('auth'); }
  return r;
};

export const games = () => Object.values(S.games).map(e => e.data);
export const pending = () => Object.values(S.games).filter(e => e.dirty).length + S.dels.length;

export async function enter(kind, name, pass) {
  const r = await rpc(kind === 'new' ? 'oh_create_group' : 'oh_login', { p_name: name, p_pass: pass });
  if (r.error) return r;
  // Same group again (say, after a password change): keep anything not yet synced
  if (S.name !== r.name) Object.assign(S, { games: {}, dels: [], view: null, draft: null });
  S.token = r.token; S.name = r.name; persist();
  await refresh().catch(() => {});
  return r;
}
export function logout() {
  const t = S.token;
  Object.assign(S, { token: null, name: null, games: {}, dels: [], view: null, draft: null });
  persist();
  rpc('oh_logout', { p_token: t }).catch(() => {});
}

export function save(g) {
  const e = S.games[g.id] ??= { rev: 0 };
  g.dev = S.dev;
  e.data = g; e.dirty = true; e.ver = (e.ver ?? 0) + 1;
  const ok = persist();
  clearTimeout(timer); timer = setTimeout(flush, 1200);
  return ok;
}
export function remove(id) {
  delete S.games[id]; S.dels.push(id); persist(); flush();
}

export async function flush() {
  if (busy || !S.token) return;
  busy = true;
  let again = false;
  try {
    for (const [id, e] of Object.entries(S.games)) {
      if (!e.dirty || e.conflict) continue;
      const ver = e.ver;
      const r = await authed('oh_save_game', { p_id: id, p_rev: e.rev, p_data: e.data });
      if (S.games[id] !== e) continue;
      if (r.rev && !r.error) { e.rev = r.rev; if (e.ver === ver) e.dirty = false; else again = true; }
      else if (r.error === 'conflict') {
        // Our own earlier save whose reply got lost, or a real clash with another phone
        if (r.data.dev === S.dev) { e.rev = r.rev; again = true; } else e.conflict = { rev: r.rev, data: r.data };
      } else if (r.error === 'gone') { delete S.games[id]; if (S.view === id) S.view = null; onChange('gone'); }
      else if (r.error === 'auth') break;
      persist();
    }
    for (const id of [...S.dels]) {
      const r = await authed('oh_delete_game', { p_id: id });
      if (r.error) break;
      S.dels = S.dels.filter(x => x !== id); persist();
    }
  } catch { /* no signal: everything stays queued */ }
  busy = false;
  onChange('sync');
  if (again) { clearTimeout(timer); timer = setTimeout(flush, 300); }
}
export function resolve(id, mine) {
  const e = S.games[id], c = e.conflict;
  delete e.conflict; e.rev = c.rev;
  if (!mine) { e.data = c.data; e.dirty = false; }
  persist(); flush();
}

export async function refresh() {
  if (!S.token) return;
  await flush();
  const before = new Map(Object.entries(S.games).map(([id, e]) => [id, e.rev]));
  const r = await authed('oh_state');
  if (r.error) return;
  const seen = new Set();
  for (const s of r.games) {
    seen.add(s.id);
    const e = S.games[s.id];
    if (S.dels.includes(s.id) || (e && (e.dirty || e.rev >= s.rev))) continue;
    S.games[s.id] = { rev: s.rev, data: s.data, dirty: false };
  }
  for (const [id, e] of Object.entries(S.games))
    if (!seen.has(id) && !e.dirty && before.get(id) === e.rev && e.rev > 0) { delete S.games[id]; if (S.view === id) S.view = null; }
  persist(); onChange('sync');
}
export async function rename(old, name) {
  await flush();
  if (pending()) return { error: 'offline' };
  const r = await authed('oh_rename_player', { p_old: old, p_new: name });
  if (!r.error) await refresh();
  return r;
}
export const changePass = pass => authed('oh_change_password', { p_pass: pass });

addEventListener('online', () => refresh().catch(() => {}));
setInterval(() => { if (pending()) flush(); }, 20000);
