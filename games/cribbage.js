const { standardDeck, fail, log, tr, cardName } = require('./util');

// Traditional Cribbage for 2-4 players (4 = two teams, partners sit opposite).
// Every point is counted automatically, with a breakdown so players can learn the scoring.
const LENGTHS = ['121 points (full game)', '61 points (short game)'];

const val = (c) => Math.min(10, c.r);

module.exports = {
  id: 'cribbage',
  name: 'Cribbage',
  icon: '📍',
  min: 2,
  max: 4,
  blurb: 'Make 15s, pairs and runs, peg your points and race around the board to 121.',
  classic: true,
  options: [
    { key: 'length', label: 'Game length', type: 'choice', min: 0, max: 1, default: 0, choices: LENGTHS },
  ],
  video: 'https://www.youtube.com/watch?v=iOWXJ-D2_rY',
  goal: 'Be the first to move your peg all the way around the board (121 points) by scoring card combinations.',
  rules: [
    'Deal: 6 cards each for 2 players, 5 each for 3 or 4 players. With 4 players, partners sit opposite and score together.',
    'The crib: everyone secretly throws cards into the crib, an extra hand that belongs to the dealer (2 cards each with 2 players, 1 each with 3 or 4; with 3 players one more card comes from the deck). You keep 4 cards.',
    'The starter: the top card of the deck is turned up. It counts as a fifth card for every hand. If it is a jack, the dealer pegs 2 ("his heels").',
    'Pegging: starting left of the dealer, take turns playing one card face up and saying the running count. Picture cards are 10, aces 1. The count can never go above 31.',
    'While pegging you score: making the count 15 (2 points), making it exactly 31 (2), a pair with the card before (2), three of a kind (6), four of a kind (12), and a run of 3 or more of the last cards played, in any order (1 per card).',
    'If you can\'t play without going over 31 you say "Go" (here it happens automatically). The last player who could play scores 1 point for the go, then the count starts again from 0. The very last card of the pegging also scores 1.',
    'The show: each hand is counted with the starter, starting left of the dealer. The dealer counts last, then counts the crib too.',
    'Hand points: every combination of cards that adds up to 15 (2 each), every pair (2 each), every run of 3 or more (1 per card), a flush of 4 cards of one suit in your hand (4, or 5 if the starter matches; the crib only counts a 5-card flush), and the jack of the starter\'s suit in your hand ("nobs", 1).',
    'The deal passes to the left after every hand. The first to reach the finish wins at once, even in the middle of a hand.',
    'There is no timer. During the show, press "Next" on any phone to see the next hand counted.',
  ],
  changes: [
    'All points are counted for you and shown with a breakdown, so nobody misses points and there is no "muggins".',
    'The game picks the first dealer instead of cutting the cards, and there are no skunk bonuses.',
    'You can choose a short game to 61 points.',
  ],

  setup(names, opts = {}) {
    const o = opts.options || {};
    const n = names.length;
    const sides = n === 4 ? 2 : n;
    const st = {
      names,
      teams: n === 4,
      target: Number(o.length) === 1 ? 61 : 121,
      scores: Array(sides).fill(0),
      prev: Array(sides).fill(0),
      dealer: (opts.round || 0) % n,
      handNo: 0,
      over: false,
      winner: null,
      log: [],
    };
    newHand(st, true);
    return st;
  },

  act(st, p, a) {
    if (st.over) fail('Game is over');
    switch (a.type) {
      case 'discard': {
        if (st.phase !== 'discard') fail('The crib is already full');
        if (st.thrown[p]) fail('You already threw your cards');
        const need = st.names.length === 2 ? 2 : 1;
        const ids = Array.isArray(a.cardIds) ? a.cardIds : [];
        if (ids.length !== need) fail(need === 1 ? 'Pick 1 card for the crib' : 'Pick 2 cards for the crib');
        if (new Set(ids).size !== ids.length) fail('Duplicate card');
        const hand = st.hands[p];
        if (ids.some((id) => !hand.find((c) => c.id === id))) fail('You do not have that card');
        for (const id of ids) st.crib.push(hand.splice(hand.findIndex((c) => c.id === id), 1)[0]);
        st.thrown[p] = true;
        log(st, '{name} threw to the crib.', { name: st.names[p] });
        if (st.thrown.every(Boolean)) startPegging(st);
        break;
      }
      case 'play': {
        if (st.phase !== 'peg') fail('Wait for the pegging');
        if (st.turn !== p) fail('Not your turn');
        const hand = st.hands[p];
        const c = hand.find((x) => x.id === a.cardId);
        if (!c) fail('You do not have that card');
        if (st.count + val(c) > 31) fail('That card would take the count over 31');
        hand.splice(hand.indexOf(c), 1);
        st.pile.push(c);
        st.played[p].push(c);
        st.count += val(c);
        st.last = p;
        const parts = pegParts(st.pile, st.count);
        const pts = parts.reduce((s, x) => s + x.pts, 0);
        st.event = { p, card: c, count: st.count, parts, pts };
        if (pts) log(st, '{name} plays {card} ({count}) and pegs {n}.', { name: st.names[p], card: cardName(c), count: st.count, n: pts });
        else log(st, '{name} plays {card} ({count}).', { name: st.names[p], card: cardName(c), count: st.count });
        if (pts && score(st, p, pts)) return;
        advance(st);
        break;
      }
      case 'next': {
        if (st.phase !== 'show') fail('Nothing to show yet');
        if (st.show.idx < st.show.entries.length - 1) {
          st.show.idx++;
          revealShow(st);
        } else {
          st.dealer = (st.dealer + 1) % st.names.length;
          newHand(st);
        }
        break;
      }
      default:
        fail('Unknown action');
    }
  },

  boardView(st) {
    return {
      names: st.names,
      teams: st.teams,
      target: st.target,
      scores: st.scores,
      prev: st.prev,
      dealer: st.dealer,
      handNo: st.handNo,
      phase: st.phase,
      thrown: st.thrown,
      cribCount: st.crib.length,
      starter: st.starter,
      heels: st.heels,
      count: st.count,
      pile: st.pile,
      played: st.played,
      counts: st.hands.map((h) => h.length),
      turn: st.phase === 'peg' ? st.turn : null,
      event: st.event,
      goes: st.goes,
      show: st.phase === 'show' ? { entry: st.show.entries[st.show.idx], idx: st.show.idx, total: st.show.entries.length } : null,
      over: st.over,
      winner: st.winner,
      log: st.log,
    };
  },

  playerView(st, p) {
    const v = this.boardView(st);
    v.me = p;
    v.hand = st.hands[p];
    v.kept = st.kept[p];
    v.need = st.names.length === 2 ? 2 : 1;
    return v;
  },
};

const side = (st, p) => (st.teams ? p % 2 : p);

// Add points for player p's side. Returns true if that wins the game.
function score(st, p, pts) {
  const s = side(st, p);
  st.prev[s] = st.scores[s];
  st.scores[s] = Math.min(st.target, st.scores[s] + pts);
  if (st.scores[s] >= st.target) {
    st.over = true;
    st.winner = s;
    st.turn = null;
    const who = st.teams ? tr('{a} & {b}', { a: st.names[s], b: st.names[s + 2] }) : st.names[s];
    log(st, '🏆 {name} wins Cribbage!', { name: who });
    return true;
  }
  return false;
}

// ---- dealing and crib ----
function newHand(st, first) {
  const n = st.names.length;
  if (!first) st.handNo++;
  else st.handNo = 1;
  const deck = standardDeck();
  const size = n === 2 ? 6 : 5;
  st.hands = st.names.map(() => deck.splice(0, size));
  st.crib = n === 3 ? [deck.pop()] : [];
  st.deck = deck;
  st.kept = st.names.map(() => []);
  st.thrown = st.names.map(() => false);
  st.played = st.names.map(() => []);
  st.phase = 'discard';
  st.starter = null;
  st.heels = false;
  st.count = 0;
  st.pile = [];
  st.turn = null;
  st.last = null;
  st.event = null;
  st.goes = [];
  st.show = null;
  log(st, 'Hand {n}: {name} deals. Choose cards for the crib.', { n: st.handNo, name: st.names[st.dealer] });
}

function startPegging(st) {
  st.kept = st.hands.map((h) => h.slice());
  st.starter = st.deck.pop();
  st.phase = 'peg';
  log(st, 'The starter card is {card}.', { card: cardName(st.starter) });
  if (st.starter.r === 11) {
    st.heels = true;
    log(st, 'His heels! {name} pegs 2 for the jack.', { name: st.names[st.dealer] });
    if (score(st, st.dealer, 2)) return;
  }
  st.turn = (st.dealer + 1) % st.names.length;
}

// ---- pegging ----
function pegParts(pile, count) {
  const parts = [];
  const lastCard = pile[pile.length - 1];
  if (count === 15) parts.push({ k: 'fifteen', pts: 2 });
  if (count === 31) parts.push({ k: 'thirtyone', pts: 2 });
  let same = 1;
  for (let i = pile.length - 2; i >= 0 && pile[i].r === lastCard.r; i--) same++;
  if (same >= 2) parts.push({ k: 'pair', n: same, pts: { 2: 2, 3: 6, 4: 12 }[same], cards: pile.slice(-same) });
  for (let len = pile.length; len >= 3; len--) {
    const tail = pile.slice(-len);
    if (isRun(tail)) { parts.push({ k: 'run', n: len, pts: len, cards: tail }); break; }
  }
  return parts;
}

function isRun(cards) {
  const rs = cards.map((c) => c.r).sort((a, b) => a - b);
  return rs.every((r, i) => i === 0 || r === rs[i - 1] + 1);
}

const canPlay = (st, q) => st.hands[q].some((c) => st.count + val(c) <= 31);

// After a card is played: find who plays next, award the go, or reset the count.
function advance(st) {
  const n = st.names.length;
  if (st.count < 31) {
    for (let k = 1; k <= n; k++) {
      const q = (st.last + k) % n;
      if (canPlay(st, q)) { st.turn = q; return; }
      if (st.hands[q].length && q !== st.last && !st.goes.includes(q)) {
        st.goes.push(q);
        log(st, '{name} says Go.', { name: st.names[q] });
      }
    }
    // Nobody can play: the last player scores the go (or the last card).
    const done = st.hands.every((h) => !h.length);
    st.event = { ...st.event, go: { p: st.last, last: done } };
    log(st, done ? '{name} pegs 1 for the last card.' : '{name} pegs 1 for the go.', { name: st.names[st.last] });
    if (score(st, st.last, 1)) return;
  }
  st.count = 0;
  st.pile = [];
  st.goes = [];
  if (st.hands.every((h) => !h.length)) return startShow(st);
  for (let k = 1; k <= n; k++) {
    const q = (st.last + k) % n;
    if (st.hands[q].length) { st.turn = q; break; }
  }
  log(st, 'The count starts again from 0.');
}

// ---- the show ----
function startShow(st) {
  const n = st.names.length;
  st.phase = 'show';
  st.turn = null;
  const entries = [];
  for (let k = 1; k <= n; k++) {
    const p = (st.dealer + k) % n;
    entries.push({ p, crib: false, cards: st.kept[p], ...countHand(st.kept[p], st.starter, false) });
  }
  entries.push({ p: st.dealer, crib: true, cards: st.crib, ...countHand(st.crib, st.starter, true) });
  st.show = { entries, idx: 0 };
  revealShow(st);
}

function revealShow(st) {
  const e = st.show.entries[st.show.idx];
  log(st, e.crib ? 'The crib scores {n} for {name}.' : '{name}\'s hand scores {n}.', { name: st.names[e.p], n: e.total });
  if (e.total) score(st, e.p, e.total);
}

function subsets(cards) {
  const out = [];
  for (let m = 1; m < 1 << cards.length; m++) out.push(cards.filter((_, i) => m & (1 << i)));
  return out;
}

// Score 4 cards + starter. Returns { parts, total } with every combination listed.
function countHand(hand, starter, isCrib) {
  const all = hand.concat([starter]);
  const subs = subsets(all);
  const parts = [];
  for (const s of subs) if (s.length >= 2 && s.reduce((t, c) => t + val(c), 0) === 15) parts.push({ k: 'fifteen', pts: 2, cards: s });
  for (const s of subs) if (s.length === 2 && s[0].r === s[1].r) parts.push({ k: 'pair', n: 2, pts: 2, cards: s });
  for (let len = 5; len >= 3; len--) {
    const runs = subs.filter((s) => s.length === len && isRun(s));
    if (runs.length) {
      runs.forEach((s) => parts.push({ k: 'run', n: len, pts: len, cards: s.slice().sort((a, b) => a.r - b.r) }));
      break;
    }
  }
  if (hand.length === 4 && hand.every((c) => c.s === hand[0].s)) {
    if (starter.s === hand[0].s) parts.push({ k: 'flush', n: 5, pts: 5, cards: all });
    else if (!isCrib) parts.push({ k: 'flush', n: 4, pts: 4, cards: hand });
  }
  const nob = hand.find((c) => c.r === 11 && c.s === starter.s);
  if (nob) parts.push({ k: 'nobs', pts: 1, cards: [nob] });
  return { parts, total: parts.reduce((t, x) => t + x.pts, 0) };
}

module.exports._test = { countHand, pegParts };
