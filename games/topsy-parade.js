const { fail, log, shuffle, tr } = require('./util');

// Original shedding game: every card has a number at each end and your hand order is fixed.
// Lead the parade with a stronger group of neighbouring cards, or recruit a card from the
// ends of the parade into your hand to build better groups.
const ROUND_CHOICES = ['One per player', '1 round', '2 rounds', '3 rounds'];

module.exports = {
  id: 'topsy-parade',
  name: 'Topsy Parade',
  icon: '🥁',
  min: 3,
  max: 5,
  blurb: 'Your hand order is locked! Lead the parade with neighbouring cards, or recruit a card to fix your hand.',
  options: [
    { key: 'rounds', label: 'Rounds', type: 'choice', min: 0, max: 3, default: 0, choices: ROUND_CHOICES },
  ],
  original: 'Scout',
  video: 'https://www.youtube.com/watch?v=Ymb0YsMzP2M',
  goal: 'Score the most points by leading the parade with strong groups of cards, and recruiting cards to improve your hand.',
  rules: [
    'Every card has a number at each end. Only the number at the top counts. You can never rearrange the cards in your hand.',
    'Before each round, look at your hand and decide once: keep it, or flip the whole hand upside down. Flipping reverses the order and shows the other number on every card.',
    'On your turn do one of two things: lead or recruit.',
    'Lead: play cards that sit next to each other in your hand. They must be all the same number (a band, like 7-7-7) or count up or down by one (a march, like 4-5-6 or 6-5-4). A single card counts too.',
    'Your group must beat the group leading the parade: more cards always wins. With the same number of cards, a band beats a march. Otherwise the higher numbers win. You win the cards you beat: each one is worth 1 point.',
    'Recruit: take one card from either end of the leading group, turn it upside down if you like, and slide it anywhere into your hand. The player who led that group gets a 📣 cheer, worth 1 point.',
    'Once per round you can use your 🎟️ ticket to recruit and then lead in the same turn.',
    'If a recruit takes the last card of the leading group, the next player can lead anything.',
    'The round ends when someone plays their last card, or when everyone else recruits in a row and play comes back to the player who led.',
    'Scoring: +1 for every card won and every cheer, −1 for every card left in your hand. The player who ended the round loses nothing for their hand. After the last round, most points wins.',
    'There is no timer. Press "Next round" on any phone to carry on.',
  ],
  changes: [
    'Same rules as Scout with our own names: Show is "lead", Scout is "recruit", and the Scout & Show chip is the 🎟️ ticket.',
    'For 3 to 5 players (no 2-player variant).',
  ],

  setup(names, opts = {}) {
    const o = opts.options || {};
    const n = names.length;
    const ri = Math.max(0, Math.min(3, Number(o.rounds) || 0));
    const st = {
      names,
      rounds: ri === 0 ? n : ri,
      round: 0,
      firstSeat: (opts.round || 0) % n,
      scores: names.map(() => 0),
      history: [],
      over: false,
      winners: null,
      log: [],
    };
    newRound(st);
    return st;
  },

  act(st, p, a) {
    if (st.over) fail('Game is over');
    switch (a.type) {
      case 'flip': {
        if (st.phase !== 'flip') fail('You can only flip your hand before the round starts');
        if (st.ready[p]) fail('You already chose');
        st.hands[p] = flipHand(st.hands[p]);
        st.flipped[p] = !st.flipped[p];
        break;
      }
      case 'ready': {
        if (st.phase !== 'flip') fail('The round has already started');
        st.ready[p] = true;
        if (st.ready.every(Boolean)) {
          st.phase = 'play';
          st.turn = st.starter;
          log(st, 'Everyone is ready. {name} leads first.', { name: st.names[st.turn] });
        }
        break;
      }
      case 'play': {
        myTurn(st, p);
        const hand = st.hands[p];
        const ids = Array.isArray(a.cardIds) ? a.cardIds : [];
        if (!ids.length) fail('Pick cards to play');
        if (new Set(ids).size !== ids.length) fail('Duplicate card');
        const idx = ids.map((id) => hand.findIndex((c) => c.id === id));
        if (idx.some((i) => i < 0)) fail('You do not have that card');
        idx.sort((x, y) => x - y);
        if (idx[idx.length - 1] - idx[0] !== idx.length - 1) fail('Pick cards that sit next to each other in your hand');
        const cards = hand.slice(idx[0], idx[0] + idx.length);
        const g = group(cards);
        if (!g) fail('Those cards are not a band (same number) or a march (counting up or down)');
        if (st.lead.length && !beats(g, group(st.lead))) fail('That group is not strong enough to beat the parade');
        const beaten = st.lead.length;
        st.won[p] += beaten;
        hand.splice(idx[0], idx.length);
        st.lead = cards;
        st.leader = p;
        st.combo = null;
        const what = describeLog(cards);
        if (beaten) log(st, '{name} leads with {what} and wins {k} cards.', { name: st.names[p], what, k: beaten });
        else log(st, '{name} leads with {what}.', { name: st.names[p], what });
        if (!hand.length) return endRound(st, p, 'empty');
        st.turn = next(st, p);
        break;
      }
      case 'recruit': {
        myTurn(st, p);
        if (st.combo) fail('Now lead with a group, or undo');
        if (!st.lead.length) fail('There is nothing to recruit. Lead with a group');
        if (a.combo && st.ticketUsed[p]) fail('You already used your ticket this round');
        const hand = st.hands[p];
        const at = Number(a.at);
        if (!Number.isInteger(at) || at < 0 || at > hand.length) fail('Pick where to put the card');
        const snapshot = a.combo ? JSON.stringify({ hand, lead: st.lead, leader: st.leader, cheers: st.cheers }) : null;
        const card = a.end === 'last' ? st.lead.pop() : st.lead.shift();
        const placed = a.turn ? { ...card, f: !card.f } : { ...card };
        hand.splice(at, 0, placed);
        const leader = st.leader;
        st.cheers[leader]++;
        log(st, '{name} recruits a {v} from {owner}\'s group.', { name: st.names[p], v: top(placed), owner: st.names[leader] });
        if (!st.lead.length) st.leader = null;
        if (a.combo) {
          st.ticketUsed[p] = true;
          st.combo = { p, snapshot };
          break;
        }
        st.turn = next(st, p);
        if (st.leader !== null && st.turn === st.leader) return endRound(st, st.leader, 'loop');
        break;
      }
      case 'undo': {
        if (!st.combo || st.combo.p !== p) fail('Nothing to undo');
        const s = JSON.parse(st.combo.snapshot);
        st.hands[p] = s.hand;
        st.lead = s.lead;
        st.leader = s.leader;
        st.cheers = s.cheers;
        st.ticketUsed[p] = false;
        st.combo = null;
        log(st, '{name} changes their mind.', { name: st.names[p] });
        break;
      }
      case 'next': {
        if (st.phase !== 'result') fail('Finish this round first');
        newRound(st);
        break;
      }
      default:
        fail('Unknown action');
    }
  },

  boardView(st) {
    return {
      names: st.names,
      round: st.round,
      rounds: st.rounds,
      phase: st.phase,
      turn: st.phase === 'play' ? st.turn : null,
      lead: st.lead,
      leader: st.leader,
      combo: st.combo ? st.combo.p : null,
      handCounts: st.hands.map((h) => h.length),
      won: st.won,
      cheers: st.cheers,
      ticketUsed: st.ticketUsed,
      ready: st.ready,
      scores: st.scores,
      result: st.result,
      history: st.history,
      over: st.over,
      winners: st.winners,
      log: st.log,
    };
  },

  playerView(st, p) {
    const v = this.boardView(st);
    v.me = p;
    v.hand = st.hands[p];
    v.flipped = st.flipped[p];
    return v;
  },
};

// A card is { id, a, b, f }: a and b are its two numbers, f = turned over (b on top).
const top = (c) => (c.f ? c.b : c.a);

function flipHand(h) {
  return h.slice().reverse().map((c) => ({ ...c, f: !c.f }));
}

// { kind: 'band'|'march', n, hi } or null if the cards are not a valid group.
function group(cards) {
  const v = cards.map(top);
  if (v.every((x) => x === v[0])) return { kind: 'band', n: v.length, hi: v[0] };
  const d = v[1] - v[0];
  if (Math.abs(d) !== 1) return null;
  for (let i = 1; i < v.length; i++) if (v[i] - v[i - 1] !== d) return null;
  return { kind: 'march', n: v.length, hi: Math.max(...v) };
}
// Log text for a group, e.g. "a band of 3 × 7" (translated in the browser).
function describeLog(cards) {
  const g = group(cards);
  if (g.n === 1) return tr('a single {v}', { v: g.hi });
  if (g.kind === 'band') return tr('a band of {n} × {v}', { n: g.n, v: g.hi });
  return tr('a march {lo}–{hi}', { lo: Math.min(...cards.map(top)), hi: g.hi });
}
function beats(g, h) {
  if (g.n !== h.n) return g.n > h.n;
  if (g.kind !== h.kind) return g.kind === 'band';
  return g.hi > h.hi;
}

function myTurn(st, p) {
  if (st.phase !== 'play') fail('Wait for the round to start');
  if (p !== st.turn) fail('Not your turn');
}
function next(st, p) {
  return (p + 1) % st.names.length;
}

function deal(n) {
  const cards = [];
  let id = 0;
  for (let a = 1; a <= 10; a++) for (let b = a + 1; b <= 10; b++) {
    if (n === 3 && b === 10) continue; // 36 cards, 12 each
    if (n === 4 && a === 9 && b === 10) continue; // 44 cards, 11 each
    cards.push({ id: id++, a, b, f: Math.random() < 0.5 });
  }
  shuffle(cards);
  const per = Math.floor(cards.length / n);
  return Array.from({ length: n }, (_, i) => cards.slice(i * per, (i + 1) * per));
}

function newRound(st) {
  const n = st.names.length;
  st.round++;
  st.phase = 'flip';
  st.hands = deal(n);
  st.flipped = st.names.map(() => false);
  st.ready = st.names.map(() => false);
  st.won = st.names.map(() => 0);
  st.cheers = st.names.map(() => 0);
  st.ticketUsed = st.names.map(() => false);
  st.lead = [];
  st.leader = null;
  st.combo = null;
  st.starter = (st.firstSeat + st.round - 1) % n;
  st.turn = null;
  st.result = null;
  log(st, 'Round {n}: look at your hand and choose whether to flip it.', { n: st.round });
}

function endRound(st, ender, why) {
  st.phase = 'result';
  st.turn = null;
  st.combo = null;
  const rows = st.names.map((_, i) => {
    const left = i === ender ? 0 : st.hands[i].length;
    const pts = st.won[i] + st.cheers[i] - left;
    return { won: st.won[i], cheers: st.cheers[i], left, safe: i === ender && st.hands[i].length > 0, pts };
  });
  rows.forEach((r, i) => { st.scores[i] += r.pts; });
  st.result = { ender, why, rows };
  st.history.push(rows.map((r) => r.pts));
  if (why === 'empty') log(st, '{name} played their last card! The round is over.', { name: st.names[ender] });
  else log(st, 'Nobody could beat {name}. The round is over.', { name: st.names[ender] });
  if (st.round >= st.rounds) {
    st.over = true;
    const best = Math.max(...st.scores);
    st.winners = st.names.map((_, i) => i).filter((i) => st.scores[i] === best);
    if (st.winners.length === 1) log(st, '🏆 {name} wins Topsy Parade!', { name: st.names[st.winners[0]] });
    else log(st, '🏆 A tie at the top!');
  }
}

module.exports._test = { group, beats, flipHand, top, deal };
