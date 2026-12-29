import assert from 'node:assert/strict';
import test from 'node:test';
import * as G from './game.js';
const mk = (n = 4, top = 3) => G.newGame({ id: 'x', names: 'ABCDEFGHIJ'.slice(0, n).split(''), top, dealer: 0, now: 1 });

test('scoring', () => {
  assert.deepEqual([[1, 1], [3, 1], [0, 1], [0, 0], [4, 0]].map(([b, m]) => G.points(b, !!m)), [11, 13, 5, 0, 0]);
});
test('top hand is played twice', () => assert.deepEqual(G.sequence(3), [1, 2, 3, 3, 2, 1]));
test('suggested top fits one deck', () => {
  for (let n = 2; n <= 10; n++) assert.ok(n * G.suggestTop(n) < 52);
  assert.equal(G.suggestTop(10), 5); assert.equal(G.suggestTop(5), 10);
});
test('forbidden number', () => {
  const ps = [0, 1, 2], r = { dealer: 0, bids: { 1: 2, 2: 1 }, res: {} };
  assert.equal(G.forbidden(r, ps, 5), 2);
  assert.equal(G.forbidden(r, ps, 3), 0);
  assert.equal(G.forbidden(r, ps, 2), null);
});
test('dealer stepper can never land on the forbidden number', () => {
  for (let cards = 1; cards <= 10; cards++) for (let o = 0; o <= cards + 2; o++) for (let b = 0; b <= cards; b++) for (const d of [1, -1]) {
    const r = { dealer: 0, bids: { 0: b, 1: o }, res: {} }, n = G.stepBid(r, [0, 1], cards, 0, d);
    assert.ok(n >= 0 && n <= cards);
    if (n !== b) assert.notEqual(n + o, cards);
  }
});
test('non-dealers are not restricted', () => assert.equal(G.stepBid({ dealer: 0, bids: {}, res: {} }, [0, 1], 1, 1, 1), 1));
test('blockers', () => {
  const ps = [0, 1];
  assert.equal(G.blocker({ dealer: 0, bids: { 1: 1 }, res: {} }, ps, 1), 'illegal');
  assert.equal(G.blocker({ dealer: 0, bids: {}, res: { 0: true } }, ps, 1), 'waiting');
  assert.equal(G.blocker({ dealer: 0, bids: {}, res: { 0: true, 1: true } }, ps, 1), 'allmade');
  assert.equal(G.blocker({ dealer: 0, bids: {}, res: { 0: true, 1: false } }, ps, 1), null);
});
test('full game: rotation, totals, finish, undo', () => {
  const g = mk();
  const dealers = [];
  while (g.status === 'active') {
    dealers.push(g.cur.dealer);
    g.cur.bids = { 1: G.cardsNow(g) + 0, 2: 1 };
    g.cur.res = { 0: true, 1: false, 2: true, 3: false };
    G.scoreRound(g, 9);
  }
  assert.deepEqual(dealers, [0, 1, 2, 3, 0, 1]);
  assert.deepEqual([0, 1, 2, 3].map(p => G.total(g, p)), [30, 0, 66, 0]);
  assert.deepEqual(G.leaders(g), [2]);
  G.undoRound(g);
  assert.equal(g.status, 'active'); assert.equal(g.rounds.length, 5); assert.equal(g.cur.dealer, 1); assert.equal(g.cur.res[2], true);
});
test('leaving and joining', () => {
  const g = mk(3);
  g.cur.res = { 0: true, 1: false, 2: true }; G.scoreRound(g);
  assert.equal(g.cur.dealer, 1);
  G.setLeft(g, 1, true);
  assert.equal(g.cur.dealer, 2); assert.deepEqual(G.active(g), [0, 2]);
  g.cur.bids = { 0: 1 }; G.join(g, 'Z');
  assert.deepEqual(G.active(g), [0, 2]); g.players[3].from = 1;
  g.cur.bids = {};
  assert.equal(G.total(g, 3), 0); assert.equal(G.nextSeat(g, 2), 3); assert.equal(G.nextSeat(g, 0), 2);
  g.cur.res = { 0: false, 2: true, 3: false }; G.scoreRound(g);
  G.finish(g, 5);
  const s = Object.fromEntries(G.stats([g]).map(x => [x.name, x]));
  assert.equal(s.B.games, 0); assert.equal(s.B.rounds, 1); assert.equal(s.C.wins, 1); assert.equal(s.Z.games, 1);
});
test('ties share first; stats merge by name', () => {
  const a = mk(2), b = mk(2); b.players[0].name = ' a ';
  for (const g of [a, b]) { g.cur.res = { 0: true, 1: true }; G.scoreRound(g); G.finish(g, 1); }
  const s = G.stats([a, b]);
  assert.equal(s.length, 2); assert.ok(s.every(x => x.wins === 2 && x.games === 2));
  assert.equal(G.csv([a]).split('\r\n').length, 3);
});
test('names are capitalized', () => {
  assert.deepEqual(['ryan', '  grandma   sue ', 'mary-jane', 'DJ', 'McKay', 'élise', 'mike b', ''].map(G.tidy),
    ['Ryan', 'Grandma Sue', 'Mary-Jane', 'DJ', 'McKay', 'Élise', 'Mike B', '']);
});
