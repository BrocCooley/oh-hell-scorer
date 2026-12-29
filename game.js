// Pure game rules: no DOM, no network. Tested by test.mjs.
export const key = s => String(s ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
// Tidy a typed name: "grandma sue" -> "Grandma Sue". Other capitals (DJ, McKay) stay as typed.
export const tidy = s => String(s ?? '').trim().replace(/\s+/g, ' ').replace(/(^|[ -])(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase());
export const points = (bid, made) => made ? (bid === 0 ? 5 : 10 + bid) : 0;

// 1..top, then top..1 (the top hand is played twice)
export const sequence = top => {
  const up = Array.from({ length: top }, (_, i) => i + 1);
  return [...up, ...up.slice().reverse()];
};
// Biggest hand one 52-card deck allows, with a card left to turn up for trump
export const suggestTop = n => Math.max(1, Math.min(10, Math.floor(51 / Math.max(n, 1))));

export function newGame({ id, names, top, dealer, now }) {
  return {
    id, startedAt: now, endedAt: null, status: 'active', top, seq: sequence(top),
    players: names.map(name => ({ name })), seats: names.map((_, i) => i),
    rounds: [], cur: { dealer, bids: {}, res: {} },
  };
}
// Late arrivals carry `from`: the first round they take part in
const isIn = (g, p) => !g.players[p].left && (g.players[p].from ?? 0) <= g.rounds.length;
export const active = g => g.seats.filter(p => isIn(g, p));
export function join(g, name) {
  const busy = Object.keys(g.cur.bids).length + Object.keys(g.cur.res).length > 0;
  g.players.push({ name, from: g.rounds.length + (busy ? 1 : 0) });
  g.seats.push(g.players.length - 1);
}
export const cardsNow = g => g.seq[g.rounds.length];
export const bidOf = (r, p) => r.bids[p] ?? 0;
export const sumBids = (r, ps) => ps.reduce((s, p) => s + bidOf(r, p), 0);

// The one number the dealer may not say, or null if every number is allowed
export function forbidden(r, ps, cards) {
  const f = cards - sumBids(r, ps.filter(p => p !== r.dealer));
  return f >= 0 && f <= cards ? f : null;
}
export const illegal = (r, ps, cards) => sumBids(r, ps) === cards;

// Next allowed bid for a player, skipping the dealer's forbidden number
export function stepBid(r, ps, cards, p, d) {
  const now = bidOf(r, p), no = p === r.dealer ? forbidden(r, ps, cards) : null;
  let n = now + d;
  if (n === no) n += d;
  return n < 0 || n > cards ? now : n;
}
// 'illegal' | 'waiting' | 'allmade' | null (ready to score)
export function blocker(r, ps, cards) {
  if (illegal(r, ps, cards)) return 'illegal';
  if (ps.some(p => r.res[p] == null)) return 'waiting';
  return ps.every(p => r.res[p]) ? 'allmade' : null;
}
export function nextSeat(g, p) {
  const s = g.seats, i = s.indexOf(p);
  for (let k = 1; k <= s.length; k++) {
    const q = s[(i + k) % s.length];
    if (isIn(g, q)) return q;
  }
  return p;
}
export function scoreRound(g, now) {
  const ps = active(g), cards = cardsNow(g), c = g.cur;
  const bids = {}, res = {};
  for (const p of ps) { bids[p] = bidOf(c, p); res[p] = !!c.res[p]; }
  g.rounds.push({ cards, dealer: c.dealer, bids, res });
  g.cur = { dealer: nextSeat(g, c.dealer), bids: {}, res: {} };
  if (g.rounds.length >= g.seq.length) finish(g, now);
}
export function finish(g, now) { g.status = 'done'; g.endedAt = now; }

export function undoRound(g) {
  const r = g.rounds.pop();
  if (!r) return;
  g.status = 'active'; g.endedAt = null;
  g.cur = { dealer: r.dealer, bids: { ...r.bids }, res: { ...r.res } };
  if (!isIn(g, g.cur.dealer)) g.cur.dealer = nextSeat(g, g.cur.dealer);
}
export const total = (g, p) =>
  g.rounds.reduce((s, r) => s + (r.bids[p] == null ? 0 : points(r.bids[p], r.res[p])), 0);

// Everyone tied for first; nobody until a round has been scored
export function leaders(g) {
  const ps = active(g), t = ps.map(p => total(g, p)), m = Math.max(...t);
  return g.rounds.length && m > 0 ? ps.filter((_, i) => t[i] === m) : [];
}
export function setLeft(g, p, left) {
  g.players[p].left = left || undefined;
  if (left) {
    delete g.cur.bids[p]; delete g.cur.res[p];
    if (g.cur.dealer === p) g.cur.dealer = nextSeat(g, p);
  }
}

export function stats(games) {
  const m = new Map();
  for (const g of [...games].sort((a, b) => a.startedAt - b.startedAt)) {
    const win = g.status === 'done' ? leaders(g) : [];
    g.players.forEach((pl, p) => {
      const rs = g.rounds.filter(r => r.bids[p] != null);
      if (!rs.length) return;
      const k = key(pl.name);
      const s = m.get(k) ?? { games: 0, wins: 0, sum: 0, best: null, rounds: 0, made: 0, bids: 0, zeros: 0, zerosMade: 0, streak: 0, run: 0 };
      m.set(k, s);
      s.name = pl.name;
      for (const r of rs) {
        s.rounds++; s.bids += r.bids[p];
        if (r.res[p]) { s.made++; s.run++; s.streak = Math.max(s.streak, s.run); } else s.run = 0;
        if (r.bids[p] === 0) { s.zeros++; if (r.res[p]) s.zerosMade++; }
      }
      if (g.status === 'done' && !pl.left) {
        const t = total(g, p);
        s.games++; s.sum += t; s.best = Math.max(s.best ?? 0, t);
        if (win.includes(p)) s.wins++;
      }
    });
  }
  return [...m.values()].sort((a, b) => b.wins - a.wins || b.made / b.rounds - a.made / a.rounds);
}

export function csv(games) {
  const q = v => { v = String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const out = [['Game started', 'Game ID', 'Status', 'Round', 'Cards', 'Dealer', 'Seat', 'Player', 'Bid', 'Result', 'Points', 'Running total']];
  for (const g of games) {
    const d = new Date(g.startedAt), z = n => String(n).padStart(2, '0');
    const when = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`;
    const run = {};
    g.rounds.forEach((r, i) => g.seats.forEach((p, seat) => {
      if (r.bids[p] == null) return;
      const pt = points(r.bids[p], r.res[p]);
      run[p] = (run[p] ?? 0) + pt;
      out.push([when, g.id, g.status === 'done' ? 'finished' : 'in progress', i + 1, r.cards, g.players[r.dealer].name, seat + 1, g.players[p].name, r.bids[p], r.res[p] ? 'made' : 'missed', pt, run[p]]);
    }));
  }
  return out.map(r => r.map(q).join(',')).join('\r\n');
}
