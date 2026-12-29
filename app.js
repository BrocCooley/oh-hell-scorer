import * as G from './game.js';
import * as D from './store.js';
const { S } = D;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clone = o => structuredClone(o);

let page = 'home', modal = null, auth = { kind: 'in', err: '', busy: false }, showPast = false, setErr = '';
const game = () => S.games[S.view]?.data;
if (S.view && game()) page = 'play';

/* ---------- pieces ---------- */
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  back: svg('<path d="M15 5l-7 7 7 7"/>'), more: svg('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="4"/>'),
  grip: svg('<path d="M5 8h14M5 12h14M5 16h14"/>'), up: svg('<path d="M6 15l6-6 6 6"/>'), down: svg('<path d="M6 9l6 6 6-6"/>'), x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
};
const suit = {
  s: 'M12 2C9 6.500 3 9.500 3 14a4.300 4.300 0 0 0 7.600 2.800L9.500 22h5l-1.100-5.200A4.300 4.300 0 0 0 21 14c0-4.500-6-7.500-9-12z',
  h: 'M12 21C5 15.500 2 12 2 8a5 5 0 0 1 10-1.500A5 5 0 0 1 22 8c0 4-3 7.500-10 13z', d: 'M12 2l7.500 10L12 22 4.500 12z',
  c: 'M12 2a4.600 4.600 0 0 0-4 6.900A4.600 4.600 0 1 0 10.700 16L9.500 22h5l-1.200-6A4.600 4.600 0 1 0 16 8.900 4.600 4.600 0 0 0 12 2z',
};
const suits = `<div class="suits">${Object.values(suit).map(d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`).join('')}</div>`;
const day = t => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const nameList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.className = 'on';
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.className = ''; }, 3400);
}
const keep = g => { if (!D.save(g)) toast('This phone is not letting the app save. Turn off private browsing.'); };

/* ---------- pages ---------- */
const authPage = () => `<main class="page"><div class="wrap">
  <div class="hero"><h1>Oh Hell</h1>${suits}<p class="soft">Up and Down the River score sheet</p></div>
  <form class="frame" id="authform">
    <div class="seg"><button type="button" data-a="auth" data-v="in" aria-pressed="${auth.kind === 'in'}">Log in</button><button type="button" data-a="auth" data-v="new" aria-pressed="${auth.kind === 'new'}">New group</button></div>
    <label>Group name<input type="text" id="gname" maxlength="40" autocapitalize="words" autocomplete="username" required></label>
    <label>Group password<input type="password" id="gpass" maxlength="72" autocomplete="${auth.kind === 'in' ? 'current-password' : 'new-password'}" required></label>
    ${auth.kind === 'new' ? '<p class="soft">Everyone in the group shares this name and password. Use at least 6 characters, and not a password you use elsewhere.</p>' : ''}
    ${auth.err ? `<p class="err" role="alert">${esc(auth.err)}</p>` : ''}
    <button class="btn gold">${auth.busy ? 'One moment…' : auth.kind === 'in' ? 'Log in' : 'Create group'}</button>
  </form></div></main>`;

const sorted = () => D.games().sort((a, b) => b.startedAt - a.startedAt);
function gameRow(g) {
  const L = G.leaders(g).map(p => g.players[p].name), done = g.status === 'done';
  const top = L.length ? `${nameList(L)} ${done ? 'won' : L.length > 1 ? 'lead' : 'leads'} with ${G.total(g, G.leaders(g)[0])}` : 'No points yet';
  return `<button class="game" data-a="open" data-v="${esc(g.id)}"><span><b>${esc(top)}</b><span class="soft">${esc(day(g.startedAt))}, ${g.players.length} players, ${done ? `${g.rounds.length} rounds` : `round ${g.rounds.length + 1} of ${g.seq.length}`}</span></span><span class="tbl" style="display:grid;place-items:center">${done ? 'View' : 'Resume'}</span></button>`;
}
function homePage() {
  const all = sorted(), live = all.filter(g => g.status === 'active'), past = all.filter(g => g.status === 'done');
  return `<main class="page" data-keep="home"><div class="wrap">
  <div class="hero"><h1>Oh Hell</h1>${suits}<p>${esc(S.name)}</p></div>
  <button class="btn gold" data-a="setup" style="min-height:60px;font-size:20px">New game</button>
  ${live.length ? `<section class="frame"><h2>In progress</h2><div>${live.map(gameRow).join('')}</div></section>` : ''}
  <div class="row2"><button class="btn" data-a="stats">Player stats</button><button class="btn" data-a="past" aria-expanded="${showPast}">${showPast ? 'Hide past games' : `Past games (${past.length})`}</button></div>
  ${showPast ? `<section class="frame"><h2>Past games</h2>${past.length ? `<div>${past.map(gameRow).join('')}</div><button class="btn" data-a="csv">Download spreadsheet (CSV)</button>` : '<p class="soft">Finished games show up here.</p>'}</section>` : ''}
  <p class="soft" id="sync">${syncLine()}</p>
  <div class="row2"><button class="link" data-a="pass">Change password</button><button class="link" data-a="logout" style="text-align:right">Log out</button></div>
  </div></main>`;
}
const syncLine = () => D.pending() ? '<span class="dot off"></span>Saved on this phone, waiting to reach the group log' : '<span class="dot"></span>Everything is saved to the group log';

const seatRow = (name, i, n, extra) => `<li data-i="${i}"><span class="icon grip" data-drag aria-hidden="true">${I.grip}</span><span class="nm">${esc(name)}</span>${extra}
  <button class="icon" data-a="up" data-v="${i}" aria-label="Move ${esc(name)} up" ${i ? '' : 'style="visibility:hidden"'}>${I.up}</button>
  <button class="icon" data-a="down" data-v="${i}" aria-label="Move ${esc(name)} down" ${i < n - 1 ? '' : 'style="visibility:hidden"'}>${I.down}</button>`;

function setupPage() {
  const d = S.draft, n = d.names.length, have = new Set(d.names.map(G.key));
  const known = G.stats(D.games()).map(s => s.name).filter(x => !have.has(G.key(x)));
  const last = sorted()[0], top = d.top ?? G.suggestTop(n), over = n * top > 51;
  return `<main class="page" data-keep="setup"><div class="wrap">
  <div class="bar"><button class="icon" data-a="home" aria-label="Back">${I.back}</button><h1>New game</h1></div>
  <section class="frame"><h2>Players, in seating order</h2>
    ${n ? `<ul class="list" id="seats">${d.names.map((x, i) => seatRow(x, i, n, `<button class="dee" data-a="first" data-v="${i}" aria-pressed="${d.dealer === x}" aria-label="${esc(x)} deals first"><span>D</span></button>`) + `<button class="icon" data-a="drop" data-v="${i}" aria-label="Remove ${esc(x)}">${I.x}</button></li>`).join('')}</ul>
    <p class="soft">Drag to match the table, going around to the left. Tap D for whoever deals first.</p>` : '<p class="soft">Add everyone at the table, up to 10. You can fix the order afterwards.</p>'}
    ${n < 10 ? `<form class="row2" id="addform"><input type="text" id="pname" maxlength="20" placeholder="Player name" aria-label="Player name" autocapitalize="words" autocomplete="off" enterkeyhint="done"><button class="btn fix">Add</button></form>` : '<p class="soft">That is the full 10.</p>'}
    ${setErr ? `<p class="err" role="alert">${esc(setErr)}</p>` : ''}
    ${!n && last ? '<button class="btn" data-a="lineup">Same players as last game</button>' : ''}
    ${known.length && n < 10 ? `<div class="chips">${known.map(x => `<button class="chip" data-a="known" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : ''}
  </section>
  <section class="frame"><div class="pick"><h2>Highest hand</h2><div class="step"><button data-a="top" data-v="-1" aria-label="Lower" aria-disabled="${top <= 1}">−</button><span class="big">${top}</span><button data-a="top" data-v="1" aria-label="Higher" aria-disabled="${top >= 10}">+</button></div></div>
    <p class="${over ? 'err' : 'soft'}">${over ? `${n} players with ${top} cards each needs more than one deck. One deck fits ${G.suggestTop(n)}.` : `${top * 2} rounds: 1 up to ${top}, then ${top} back down to 1.`}</p></section>
  <button class="btn gold" data-a="start" style="min-height:60px;font-size:20px" aria-disabled="${n < 2}">Start game</button>
  </div></main>`;
}

const stepper = (p, bid, cards, act = 'bid', name = '', lo = bid <= 0, hi = bid >= cards) => `<div class="step"><button data-a="${act}" data-v="${p}" data-d="-1" aria-label="Lower bid for ${esc(name)}" aria-disabled="${lo}">−</button><span class="big">${bid}</span><button data-a="${act}" data-v="${p}" data-d="1" aria-label="Raise bid for ${esc(name)}" aria-disabled="${hi}">+</button></div>`;
const resBtn = (p, r, act = 'res', name = '') => `<button class="res ${r == null ? '' : r ? 'y' : 'n'}" data-a="${act}" data-v="${p}" aria-label="${esc(name)}: ${r == null ? 'no result yet' : r ? 'made it' : 'missed'}">${r == null ? 'Result' : r ? 'Made' : 'Missed'}</button>`;

function playPage(g) {
  const ps = G.active(g), cards = G.cardsNow(g), c = g.cur, sum = G.sumBids(c, ps), diff = sum - cards;
  const f = G.forbidden(c, ps, cards), bad = G.illegal(c, ps, cards), L = G.leaders(g), block = G.blocker(c, ps, cards);
  const dn = esc(g.players[c.dealer].name);
  return `<main class="play">
  <header class="top"><button class="icon" data-a="home" aria-label="Home">${I.back}</button><h1>Oh Hell</h1><span class="badge" data-n="${g.seq.length}">Round <span class="big">${g.rounds.length + 1}</span> / ${g.seq.length}</span><button class="tbl" data-a="table">Table</button><button class="icon" data-a="menu" aria-label="Game menu">${I.more}</button></header>
  <section class="sum"><div><span class="big">${cards}</span>${cards === 1 ? 'card' : 'cards'} each</div><div><span class="big">${sum}</span>total bid</div><div class="${diff > 0 ? 'over' : diff ? 'under' : 'even'}"><span class="big">${diff ? Math.abs(diff) : 'Even'}</span>${diff > 0 ? 'over' : diff ? 'under' : 'not allowed'}</div></section>
  <ul class="rows ${ps.length > 5 ? 'two' : ''}" style="--half:${Math.ceil(ps.length / 2)}" data-keep="rows">${ps.map(p => {
    const n = g.players[p].name;
    return `<li class="${L.includes(p) ? 'lead' : ''} ${bad && p === c.dealer ? 'bad' : ''}"><button class="who" data-a="who" data-v="${p}" aria-label="${esc(n)}, ${G.total(g, p)} points${p === c.dealer ? ', dealer' : ''}">${p === c.dealer ? '<span class="disc">D</span>' : ''}<span class="nm">${esc(n)}</span><span class="pt">${G.total(g, p)}</span></button>${stepper(p, G.bidOf(c, p), cards, 'bid', n, ...[-1, 1].map(d => G.stepBid(c, ps, cards, p, d) === G.bidOf(c, p)))}${resBtn(p, c.res[p], 'res', n)}</li>`;
  }).join('')}</ul>
  <footer class="foot">
    <div class="cant ${f == null ? '' : 'hot'} ${bad ? 'stop' : ''}" aria-live="polite">${f == null ? `<p>${dn} can bid anything<small>The bids are already over ${cards}</small></p>` : `<p>${dn} can’t bid${bad ? '<small>Change the dealer’s bid to go on</small>' : '<small>Dealer</small>'}</p><span class="big">${f}</span>`}</div>
    <div class="acts"><button class="btn" data-a="rest" aria-disabled="${bad || !ps.some(p => c.res[p] == null)}">Everyone else made it</button><button class="btn gold" data-a="score" aria-disabled="${!!block}">${g.rounds.length + 1 === g.seq.length ? 'Finish game' : 'Next round'}</button></div>
  </footer></main>`;
}

function tablePage(g) {
  const cols = g.seats, L = G.leaders(g), lc = p => L.includes(p) ? 'lead-c' : '', done = g.status === 'done';
  const row = (cards, i) => {
    const r = g.rounds[i], now = !done && i === g.rounds.length;
    if (!r && done) return '';
    const cells = cols.map(p => {
      if (r) {
        if (r.bids[p] == null) return `<td class="${lc(p)}"></td>`;
        const ok = r.res[p];
        return `<td class="${ok ? 'y' : 'n'} ${lc(p)}"><b>${r.bids[p]}</b><small>${ok ? '+' + G.points(r.bids[p], true) : 'miss'}</small></td>`;
      }
      return `<td class="${lc(p)}">${now && G.active(g).includes(p) ? `<b>${G.bidOf(g.cur, p)}</b>` : ''}</td>`;
    }).join('');
    return r ? `<tr class="past" data-a="edit" data-v="${i}"><td><button class="rn" data-a="edit" data-v="${i}" aria-label="Fix round ${i + 1}, ${cards} cards">${cards}</button></td>${cells}</tr>` : `<tr class="${now ? 'now' : 'next'}"><td>${cards}</td>${cells}</tr>`;
  };
  return `<main class="sheet"><header class="top"><button class="icon" data-a="${done ? 'home' : 'score-tab'}" aria-label="Back">${I.back}</button><h1>${done ? esc(day(g.startedAt)) : 'Round table'}</h1>${done ? '' : '<button class="tbl" data-a="score-tab">Scoring</button>'}<button class="icon" data-a="menu" aria-label="Game menu">${I.more}</button></header>
  <div class="scroll" data-keep="table"><table class="grid ${cols.length > 5 ? 'many' : ''}"><thead><tr><th>Cards</th>${cols.map(p => `<th class="${lc(p)}"><span>${esc(g.players[p].name)}</span></th>`).join('')}</tr></thead>
  <tbody>${g.seq.map(row).join('')}</tbody><tfoot><tr><td>Total</td>${cols.map(p => `<td class="${lc(p)}">${G.total(g, p)}</td>`).join('')}</tr></tfoot></table></div></main>`;
}

const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '–';
function statsPage() {
  const st = G.stats(D.games());
  return `<main class="page" data-keep="stats"><div class="wrap"><div class="bar"><button class="icon" data-a="home" aria-label="Back">${I.back}</button><h1>Player stats</h1></div>
  <section class="frame">${st.length ? `<table class="st"><thead><tr><th>Player</th><th>Games</th><th>Wins</th><th>Avg score</th><th>Bids made</th><th>Avg bid</th></tr></thead><tbody>${st.map(s => `<tr><td><button data-a="person" data-v="${esc(G.key(s.name))}">${esc(s.name)}</button></td><td>${s.games}</td><td>${s.wins}</td><td>${s.games ? Math.round(s.sum / s.games) : '–'}</td><td>${pct(s.made, s.rounds)}</td><td>${(s.bids / s.rounds).toFixed(1)}</td></tr>`).join('')}</tbody></table><p class="soft">Tap a name for more, or to fix a misspelling. Games and wins count finished games only.</p>` : '<p class="soft">Stats build up here as you play. Score a round to get started.</p>'}</section></div></main>`;
}

/* ---------- dialogs ---------- */
const DLG = {
  menu: g => `<h2>Game menu</h2>${g.status === 'active' ? `<button class="btn" data-a="seats">Players and seats</button>${g.rounds.length ? '<button class="btn" data-a="undo">Undo last round</button><button class="btn" data-a="ask-end">Finish game now</button>' : ''}` : '<button class="btn" data-a="reopen">Reopen game</button>'}<button class="btn red" data-a="ask-del">Delete game</button><p class="soft">${syncLine()}</p><button class="btn" data-a="close">Close</button>`,
  who: (g, m) => `<h2>${esc(g.players[m.p].name)}</h2>${g.cur.dealer === m.p ? '<p class="soft">Dealing this round.</p>' : '<button class="btn" data-a="deal">Make dealer this round</button>'}${G.active(g).length > 2 ? '<button class="btn" data-a="leave">Left the game</button>' : ''}<button class="btn" data-a="close">Close</button>`,
  seats: (g, m) => `<h2>Players and seats</h2><ul class="list" id="seats">${g.seats.map((p, i) => { const x = g.players[p]; return seatRow(x.name, i, g.seats.length, x.left ? `<button class="dealbtn" data-a="rejoin" data-v="${p}">Rejoin</button>` : '') + '</li>'; }).join('')}</ul>
    ${g.players.length < 10 ? `<form class="row2" id="lateform"><input type="text" id="lname" maxlength="20" placeholder="Late arrival" aria-label="Late arrival" autocapitalize="words" autocomplete="off"><button class="btn fix">Add</button></form><p class="soft">Late arrivals start with 0 points. If bidding has begun, they join next round.</p>` : ''}${m.err ? `<p class="err" role="alert">${esc(m.err)}</p>` : ''}<button class="btn gold" data-a="close">Done</button>`,
  edit: (g, m) => {
    const r = m.r, ps = g.seats.filter(p => r.bids[p] != null), sum = G.sumBids(r, ps), b = G.blocker(r, ps, r.cards);
    return `<h2>Fix round ${m.i + 1}</h2><p class="soft">${r.cards} ${r.cards === 1 ? 'card' : 'cards'} each, ${sum} bid. ${esc(g.players[r.dealer].name)} dealt.</p><ul class="rows">${ps.map(p => `<li><span class="who"><span class="nm">${esc(g.players[p].name)}</span></span>${stepper(p, r.bids[p], r.cards, 'ebid', g.players[p].name)}${resBtn(p, r.res[p], 'eres', g.players[p].name)}</li>`).join('')}</ul>
    ${b === 'illegal' ? `<p class="err">The bids can’t add up to exactly ${r.cards}.</p>` : b === 'allmade' ? '<p class="err">Someone must have missed.</p>' : ''}<div class="row2"><button class="btn" data-a="close">Cancel</button><button class="btn gold" data-a="esave" aria-disabled="${!!b}">Save</button></div>`;
  },
  confirm: (g, m) => `<h2>${esc(m.title)}</h2><p>${esc(m.text)}</p><div class="row2"><button class="btn" data-a="close">Cancel</button><button class="btn ${m.red ? 'red' : 'gold'}" data-a="${m.yes}">${esc(m.label)}</button></div>`,
  won: g => { const L = G.leaders(g); return `<div class="champ">${suits.replace('class="suits"', 'class="suits" style="margin:auto"')}<h2>${esc(nameList(L.map(p => g.players[p].name)) || 'Nobody')}</h2><p>${L.length > 1 ? 'share the win' : 'wins'} with ${L.length ? G.total(g, L[0]) : 0} points</p></div><button class="btn gold" data-a="close">See the table</button><button class="btn" data-a="home">Home</button>`; },
  person: (g, m) => {
    const s = G.stats(D.games()).find(x => G.key(x.name) === m.k);
    if (!s) return '<p>No rounds yet.</p><button class="btn" data-a="close">Close</button>';
    const f = [[pct(s.wins, s.games), 'games won'], [s.best ?? '–', 'best score'], [pct(s.made, s.rounds), `of ${s.rounds} bids made`], [(s.bids / s.rounds).toFixed(1), 'average bid'], [pct(s.zerosMade, s.zeros), `of ${s.zeros} zero bids made`], [s.streak, 'most made in a row']];
    return `<h2>${esc(s.name)}</h2><div class="facts">${f.map(([a, b]) => `<div><span class="big">${a}</span><span class="soft">${b}</span></div>`).join('')}</div><form id="renform" class="row2"><input type="text" id="rname" maxlength="20" value="${esc(s.name)}" aria-label="Name" autocomplete="off"><button class="btn fix">Rename</button></form><p class="soft">Renaming to another player’s name combines their stats.</p>${m.err ? `<p class="err" role="alert">${esc(m.err)}</p>` : ''}<button class="btn" data-a="close">Close</button>`;
  },
  pass: (g, m) => `<h2>Change group password</h2><form id="passform" style="display:grid;gap:12px"><label>New password<input type="password" id="npass" maxlength="72" autocomplete="new-password"></label><p class="soft">Every other phone will have to log in again.</p>${m.err ? `<p class="err" role="alert">${esc(m.err)}</p>` : ''}<div class="row2"><button type="button" class="btn" data-a="close">Cancel</button><button class="btn gold">Change</button></div></form>`,
  clash: (g, m) => { const e = S.games[m.id], n = x => `round ${x.rounds.length + 1}, ${x.rounds.length} scored`; return `<h2>Two phones scored this game</h2><p>Another phone changed it too. Which version is right?</p><button class="btn gold" data-a="mine">This phone (${n(e.data)})</button><button class="btn" data-a="theirs">The other phone (${n(e.conflict.data)})</button>`; },
};

/* ---------- drawing ---------- */
const drawn = {};
function put(el, html, slot) {
  if (drawn[slot] === html) return;
  const at = {};
  el.querySelectorAll('[data-keep]').forEach(x => { at[x.dataset.keep] = x.scrollTop; });
  const a = document.activeElement, f = el.contains(a) ? a : null;
  const typed = [...el.querySelectorAll('input')].map(i => [i.id, i.value, i.defaultValue]);
  const path = f && (f.id ? '#' + f.id : f.dataset.a ? `[data-a="${f.dataset.a}"]` + (f.dataset.v ? `[data-v="${CSS.escape(f.dataset.v)}"]` : '') + (f.dataset.d ? `[data-d="${f.dataset.d}"]` : '') : null);
  drawn[slot] = html; el.innerHTML = html;
  el.querySelectorAll('[data-keep]').forEach(x => { x.scrollTop = at[x.dataset.keep] ?? 0; });
  typed.forEach(([id, v, d]) => { const i = document.getElementById(id); if (i && i.defaultValue === d) i.value = v; });
  if (path) el.querySelector(path)?.focus({ preventScroll: true });
}
function draw() {
  if (dragging) return;
  const g = game();
  if (!S.token) { put($('#app'), authPage(), 'app'); modal = null; }
  else {
    if ((page === 'play' || page === 'table') && !g) page = 'home';
    if (page === 'play' && g.status === 'done') page = 'table';
    if (page === 'setup' && !S.draft) page = 'home';
    const clash = Object.entries(S.games).find(([, e]) => e.conflict);
    if (clash && !modal) modal = { t: 'clash', id: clash[0] };
    put($('#app'), page === 'play' ? playPage(g) : page === 'table' ? tablePage(g) : page === 'setup' ? setupPage() : page === 'stats' ? statsPage() : homePage(), 'app');
  }
  const was = !!drawn.modal;
  put($('#modal'), modal ? `<div class="veil" data-a="veil"><div class="dlg" role="dialog" aria-modal="true" tabindex="-1">${DLG[modal.t](g, modal)}</div></div>` : '', 'modal');
  $('#app').inert = !!modal;
  if (modal && !was) $('.dlg').focus();
  awake();
}
let lock = null;
async function awake() {
  const want = page === 'play' && S.token && document.visibilityState === 'visible';
  try {
    if (want && !lock) { lock = 'wait'; lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
    else if (!want && lock && lock !== 'wait') { lock.release(); lock = null; }
  } catch { lock = null; }
}

/* ---------- actions ---------- */
const go = p => { page = p; modal = null; draw(); };
const open = (t, x = {}) => { modal = { t, ...x }; draw(); };
const cycle = r => r == null ? true : r ? false : undefined;
const badName = (name, list) => !name ? 'Type a name first.' : list.some(x => G.key(x) === G.key(name)) ? `${name} is already in this game. Add an initial to tell them apart.` : list.length >= 10 ? 'Ten players is the limit.' : '';
const order = () => modal?.t === 'seats' ? game().seats : S.draft.names;
const orderDone = () => { if (modal?.t === 'seats') keep(game()); else D.persist(); draw(); };
function addDraft(name) {
  const d = S.draft; name = name.trim().replace(/\s+/g, ' ');
  setErr = badName(name, d.names);
  if (setErr) return false;
  d.names.push(name); d.dealer ??= name; D.persist(); return true;
}
function change(f) { const g = game(); f(g); keep(g); draw(); }

const A = {
  veil: (v, d, e) => { if (e.target.dataset.a === 'veil' && !['clash', 'won'].includes(modal.t)) A.close(); },
  close: () => { modal = null; draw(); },
  home: () => { S.view = null; D.persist(); go('home'); D.refresh().catch(() => {}); },
  auth: v => { auth.kind = v; auth.err = ''; draw(); },
  setup: () => { S.draft ??= { names: [], dealer: null, top: null }; setErr = ''; go('setup'); },
  stats: () => go('stats'),
  past: () => { showPast = !showPast; draw(); },
  open: v => { S.view = v; D.persist(); go(game().status === 'done' ? 'table' : 'play'); },
  table: () => go('table'), 'score-tab': () => go('play'),
  up: v => { const o = order(); [o[v - 1], o[v]] = [o[v], o[v - 1]]; orderDone(); },
  down: v => { const o = order(); [o[+v + 1], o[v]] = [o[v], o[+v + 1]]; orderDone(); },
  first: v => { S.draft.dealer = S.draft.names[v]; D.persist(); draw(); },
  drop: v => { const d = S.draft, [x] = d.names.splice(v, 1); if (d.dealer === x) d.dealer = d.names[0] ?? null; setErr = ''; D.persist(); draw(); },
  known: v => { addDraft(v); draw(); },
  lineup: () => { const g = sorted()[0]; g.seats.forEach(p => addDraft(g.players[p].name)); draw(); },
  top: (v, d) => { const x = S.draft; x.top = Math.max(1, Math.min(10, (x.top ?? G.suggestTop(x.names.length)) + +v)); D.persist(); draw(); },
  start: () => {
    const d = S.draft;
    if ($('#pname')?.value.trim()) { if (!addDraft($('#pname').value)) return draw(); $('#pname').value = ''; }
    if (d.names.length < 2) { setErr = 'Add at least two players.'; return draw(); }
    const g = G.newGame({ id: crypto.randomUUID(), names: d.names, top: d.top ?? G.suggestTop(d.names.length), dealer: Math.max(0, d.names.indexOf(d.dealer)), now: Date.now() });
    S.draft = null; S.view = g.id; keep(g); go('play');
  },
  bid: (v, d) => change(g => { g.cur.bids[v] = G.stepBid(g.cur, G.active(g), G.cardsNow(g), +v, +d); }),
  res: v => {
    const g = game();
    if (G.illegal(g.cur, G.active(g), G.cardsNow(g))) return toast(`${g.players[g.cur.dealer].name} has to change that bid first.`);
    change(g => { const r = cycle(g.cur.res[v]); if (r === undefined) delete g.cur.res[v]; else g.cur.res[v] = r; });
  },
  rest: () => {
    const g = game(), ps = G.active(g), c = g.cur;
    if (G.illegal(c, ps, G.cardsNow(g))) return toast(`${g.players[c.dealer].name} has to change that bid first.`);
    if (!ps.some(p => c.res[p] === false)) return toast('Mark who missed first (tap Result twice). Someone always does.');
    change(g => { for (const p of ps) g.cur.res[p] ??= true; });
  },
  score: () => {
    const g = game(), ps = G.active(g), b = G.blocker(g.cur, ps, G.cardsNow(g));
    if (b === 'illegal') return toast(`${g.players[g.cur.dealer].name} has to change that bid first.`);
    if (b === 'waiting') { const w = ps.filter(p => g.cur.res[p] == null).map(p => g.players[p].name); return toast(w.length > 3 ? `Still need ${w.length} results.` : `Still need a result for ${nameList(w)}.`); }
    if (b === 'allmade') return toast('Not everyone can make it. Someone missed.');
    change(g => G.scoreRound(g, Date.now()));
    if (game().status === 'done') open('won'); else { const r = $('.rows'); if (r) r.scrollTop = 0; }
  },
  menu: () => open('menu'),
  who: v => open('who', { p: +v }),
  deal: () => { const p = modal.p; modal = null; change(g => { g.cur.dealer = p; }); },
  leave: () => { const p = modal.p; modal = null; change(g => G.setLeft(g, p, true)); toast(`${game().players[p].name} is out. Their score stays in the table.`); },
  rejoin: v => change(g => G.setLeft(g, +v, false)),
  seats: () => open('seats'),
  undo: () => { modal = null; change(G.undoRound); go('play'); toast('Last round is open again.'); },
  reopen: () => {
    const g = game(); modal = null;
    if (g.rounds.length >= g.seq.length) G.undoRound(g); else { g.status = 'active'; g.endedAt = null; }
    keep(g); go('play');
  },
  'ask-end': () => open('confirm', { title: 'Finish now?', text: 'The game ends with the rounds scored so far, and the leader takes the win.', label: 'Finish', yes: 'end' }),
  end: () => { change(g => G.finish(g, Date.now())); open('won'); },
  'ask-del': () => open('confirm', { title: 'Delete this game?', text: 'It disappears from the group’s history and everyone’s stats.', label: 'Delete', yes: 'del', red: true }),
  del: () => { const id = S.view; S.view = null; D.remove(id); go('home'); },
  edit: v => open('edit', { i: +v, r: clone(game().rounds[v]) }),
  ebid: (v, d) => { const r = modal.r; r.bids[v] = Math.max(0, Math.min(r.cards, r.bids[v] + +d)); draw(); },
  eres: v => { modal.r.res[v] = !modal.r.res[v]; draw(); },
  esave: () => {
    const { r, i } = modal, g = game();
    if (G.blocker(r, g.seats.filter(p => r.bids[p] != null), r.cards)) return;
    modal = null; change(g => { g.rounds[i] = r; });
  },
  person: v => open('person', { k: v }),
  pass: () => open('pass'),
  logout: () => D.pending() ? open('confirm', { title: 'Log out now?', text: 'Some scores have not reached the group log yet and would be lost. Get a signal first if you can.', label: 'Log out anyway', yes: 'out', red: true }) : A.out(),
  out: () => { D.logout(); auth = { kind: 'in', err: '', busy: false }; go('home'); },
  mine: () => { D.resolve(modal.id, true); A.close(); }, theirs: () => { D.resolve(modal.id, false); A.close(); },
  csv: () => {
    const u = URL.createObjectURL(new Blob(['\ufeff' + G.csv(sorted().reverse())], { type: 'text/csv' }));
    const a = Object.assign(document.createElement('a'), { href: u, download: 'oh-hell-games.csv' });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  $('#toast').className = '';
  if (b) A[b.dataset.a](b.dataset.v, b.dataset.d, e);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && modal && modal.t !== 'clash') A.close(); });

const ERR = { name: 'Use 2 to 40 characters for the group name.', pass: 'Use at least 6 characters for the password.', taken: 'That group name is taken. Pick another, or log in.', wrong: 'That group name and password don’t match.', locked: 'Too many tries. Wait 15 minutes and try again.', busy: 'Too many new groups right now. Try again in an hour.', both: 'Those two have played in the same game, so they can’t be combined.', offline: 'This needs a signal. Try again once you are online.' };
const FORM = {
  authform: async () => {
    if (auth.busy) return;
    const n = $('#gname').value, p = $('#gpass').value;
    auth.busy = true; auth.err = ''; draw();
    try { const r = await D.enter(auth.kind, n, p); auth.err = r.error ? ERR[r.error] ?? 'That didn’t work. Try again.' : ''; } catch { auth.err = 'Can’t reach the group log. Check your signal.'; }
    auth.busy = false; if (S.token) page = 'home'; draw();
  },
  addform: () => { const i = $('#pname'); if (addDraft(i.value)) i.value = ''; draw(); $('#pname')?.focus(); },
  lateform: () => {
    const i = $('#lname'), name = i.value.trim().replace(/\s+/g, ' '), g = game();
    modal.err = badName(name, g.players.map(p => p.name));
    if (modal.err) return draw();
    i.value = ''; change(g => G.join(g, name));
  },
  renform: async () => {
    const n = $('#rname').value.trim().replace(/\s+/g, ' ');
    try { const r = await D.rename(modal.k, n); if (r.error) modal.err = ERR[r.error] ?? 'That didn’t work.'; else { modal = null; toast('Renamed.'); } } catch { modal.err = ERR.offline; }
    draw();
  },
  passform: async () => {
    try { const r = await D.changePass($('#npass').value); if (r.error) modal.err = ERR[r.error] ?? 'That didn’t work.'; else { modal = null; toast('Password changed.'); } } catch { modal.err = ERR.offline; }
    draw();
  },
};
document.addEventListener('submit', e => { e.preventDefault(); FORM[e.target.id]?.(); });

/* Drag to reorder: neighbours move around the held row, so the finger never loses it */
let dragging = null;
document.addEventListener('pointerdown', e => {
  const h = e.target.closest('[data-drag]');
  if (!h || dragging) return;
  e.preventDefault();
  dragging = { li: h.closest('li'), id: e.pointerId }; dragging.li.classList.add('drag');
});
addEventListener('pointermove', e => {
  if (!dragging || e.pointerId !== dragging.id) return;
  const { li } = dragging, mid = x => { const r = x.getBoundingClientRect(); return r.top + r.height / 2; };
  let p, n;
  while ((p = li.previousElementSibling) && e.clientY < mid(p)) li.after(p);
  while ((n = li.nextElementSibling) && e.clientY > mid(n)) li.before(n);
});
const drop = e => {
  if (!dragging || e.pointerId !== dragging.id) return;
  const o = order(), now = [...dragging.li.parentNode.children].map(x => o[x.dataset.i]);
  dragging = null; o.splice(0, o.length, ...now); drawn.app = drawn.modal = null; orderDone();
};
addEventListener('pointerup', drop); addEventListener('pointercancel', drop);

D.listen(what => {
  if (what === 'auth') auth = { kind: 'in', err: 'The group password changed. Log in again and your scores carry on.', busy: false };
  if (what === 'gone') toast('Another phone deleted this game.');
  draw();
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { D.refresh().catch(() => {}); awake(); } });
draw();
D.refresh().catch(() => {});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
