const { fail, log, shuffle } = require('./util');
const crypto = require('crypto');

// Original bluffing game: every player has dumplings, mostly tasty, one stuffed with a fire pepper.
// Stack them face down, then dare each other to eat as many as possible without biting the pepper.
const TASTY = 3;

module.exports = {
  id: 'dumpling-dare',
  name: 'Dumpling Dare',
  icon: '🥟',
  min: 3,
  max: 8,
  blurb: 'Hide a fire pepper among your dumplings. Dare to eat the most without getting burned!',
  options: [
    { key: 'wins', label: 'Successful dares to win', type: 'number', min: 1, max: 3, default: 2 },
  ],
  rules: [
    'Everyone starts with 4 dumplings on their phone: 3 tasty ones 🥟 and 1 stuffed with a fire pepper 🌶️. Nobody else can see which is which.',
    'Each round starts with everyone secretly putting one dumpling face down on their plate.',
    'Then, taking turns, you either put one more dumpling on top of your plate, or start the dare by saying how many dumplings you can eat without biting a pepper.',
    'Once the dare starts, each player in turn raises the number or passes. Passing means you are out of the dare until next round. The dare can never be more than the number of dumplings on the table. When everyone else has passed, the highest bidder has to eat.',
    'The eater always eats their own plate first, from the top down. Then they pick other players\' plates one dumpling at a time, always from the top.',
    'Eat the number you dared without biting a pepper and you score a successful dare. The first player to reach the target (2 by default) wins.',
    'Bite a pepper and you lose one of your dumplings at random, for good. Only you find out whether it was a tasty one or your pepper. Run out of dumplings and you are out of the game.',
    'After a success the eater starts the next round. After a pepper, the pepper\'s owner starts. If only one player is left in the game, they win.',
    'There is no timer. Press "Next round" on any phone to carry on.',
  ],

  setup(names, opts = {}) {
    const o = opts.options || {};
    let id = 0;
    const st = {
      names,
      wins: Math.max(1, Math.min(3, o.wins || 2)),
      discs: names.map(() => shuffle([...Array.from({ length: TASTY }, () => ({ id: id++, k: 'tasty' })), { id: id++, k: 'pepper' }])),
      points: names.map(() => 0),
      out: names.map(() => false),
      starter: 0,
      round: 0,
      over: false,
      winner: null,
      log: [],
    };
    newRound(st);
    return st;
  },

  act(st, p, a) {
    if (st.over) fail('Game is over');
    if (st.out[p] && a.type !== 'next') fail('You are out of this game');
    switch (a.type) {
      case 'place': {
        if (st.phase === 'place') {
          if (st.stack[p].length) fail('Wait for everyone to put down a dumpling');
        } else if (st.phase === 'turn') {
          if (p !== st.turn) fail('Not your turn');
        } else fail('You cannot add a dumpling now');
        const d = hand(st, p).find((x) => x.id === a.discId);
        if (!d) fail('Pick a dumpling from your hand');
        st.stack[p].push(d.id);
        if (st.phase === 'place') {
          if (alive(st).every((i) => st.stack[i].length)) {
            st.phase = 'turn';
            st.turn = st.starter;
            log(st, 'Every plate is set. {name} goes first.', { name: st.names[st.turn] });
          }
        } else {
          log(st, '{name} adds a dumpling.', { name: st.names[p] });
          st.turn = nextAlive(st, p);
        }
        break;
      }
      case 'bid': {
        const n = Math.floor(Number(a.n));
        const total = tableCount(st);
        if (st.phase === 'turn') {
          if (p !== st.turn) fail('Not your turn');
          if (!(n >= 1 && n <= total)) fail('Dare between 1 and {max}', { max: total });
          st.passed = {};
          log(st, '{name} starts the dare: {n}!', { name: st.names[p], n });
        } else if (st.phase === 'bid') {
          if (p !== st.turn) fail('Not your turn');
          if (!(n > st.bid && n <= total)) fail('Dare between {min} and {max}', { min: st.bid + 1, max: total });
          log(st, '{name} raises to {n}!', { name: st.names[p], n });
        } else fail('You cannot dare now');
        st.bid = n;
        st.bidder = p;
        st.phase = 'bid';
        if (n === total) startEating(st);
        else advanceBid(st, p);
        break;
      }
      case 'pass': {
        if (st.phase !== 'bid') fail('Nothing to pass on');
        if (p !== st.turn) fail('Not your turn');
        st.passed[p] = true;
        log(st, '{name} passes.', { name: st.names[p] });
        advanceBid(st, p);
        break;
      }
      case 'eat': {
        if (st.phase !== 'eat') fail('Nobody is eating now');
        if (p !== st.bidder) fail('Only the eater picks');
        const t = a.target;
        if (!Number.isInteger(t) || t < 0 || t >= st.names.length || t === p) fail('Pick another player\'s plate');
        if (st.revealed[t].length >= st.stack[t].length) fail('That plate is empty');
        reveal(st, t);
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
      wins: st.wins,
      round: st.round,
      phase: st.phase,
      turn: st.phase === 'turn' || st.phase === 'bid' ? st.turn : null,
      starter: st.starter,
      bid: st.bid,
      bidder: st.bidder,
      passed: st.names.map((_, i) => !!(st.passed && st.passed[i])),
      total: tableCount(st),
      eaten: st.eaten,
      plates: st.stack.map((s) => s.length),
      revealed: st.revealed.map((r) => r.map((id) => kindOf(st, id))),
      handCounts: st.names.map((_, i) => hand(st, i).length),
      discCounts: st.discs.map((d) => d.length),
      points: st.points,
      out: st.out,
      result: st.result && { success: st.result.success, eater: st.result.eater, owner: st.result.owner, knockedOut: st.result.knockedOut },
      over: st.over,
      winner: st.winner,
      log: st.log,
    };
  },

  playerView(st, p) {
    const v = this.boardView(st);
    v.me = p;
    v.hand = hand(st, p);
    v.myPlate = st.stack[p].map((id) => kindOf(st, id));
    v.myDiscs = st.discs[p].map((d) => d.k);
    v.lost = st.result && st.result.eater === p && !st.result.success ? st.result.lost : null;
    return v;
  },
};

function alive(st) {
  return st.names.map((_, i) => i).filter((i) => !st.out[i]);
}
function nextAlive(st, i) {
  const n = st.names.length;
  for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (!st.out[j]) return j; }
  return i;
}
function hand(st, p) {
  return st.discs[p].filter((d) => !st.stack[p].includes(d.id));
}
function kindOf(st, id) {
  for (const ds of st.discs) for (const d of ds) if (d.id === id) return d.k;
  return st.lostKinds[id];
}
function tableCount(st) {
  return st.stack.reduce((s, x) => s + x.length, 0);
}

function newRound(st) {
  st.round++;
  st.phase = 'place';
  st.stack = st.names.map(() => []);
  st.revealed = st.names.map(() => []);
  st.lostKinds = {};
  st.turn = null;
  st.bid = null;
  st.bidder = null;
  st.passed = {};
  st.eaten = 0;
  st.result = null;
  log(st, 'Round {n}: everyone, put one dumpling on your plate.', { n: st.round });
}

function advanceBid(st, from) {
  const left = alive(st).filter((i) => i !== st.bidder && !st.passed[i]);
  if (!left.length) return startEating(st);
  let j = nextAlive(st, from);
  while (st.passed[j] || j === st.bidder) j = nextAlive(st, j);
  st.turn = j;
}

function startEating(st) {
  st.phase = 'eat';
  st.turn = null;
  log(st, '{name} must eat {n} dumplings, starting with their own plate.', { name: st.names[st.bidder], n: st.bid });
  // The eater's own plate always goes first, top down.
  const me = st.bidder;
  while (st.phase === 'eat' && st.revealed[me].length < st.stack[me].length) reveal(st, me);
}

function reveal(st, t) {
  const s = st.stack[t];
  const id = s[s.length - 1 - st.revealed[t].length];
  st.revealed[t].push(id);
  if (kindOf(st, id) === 'pepper') return burned(st, t);
  st.eaten++;
  if (st.eaten >= st.bid) succeed(st);
}

function succeed(st) {
  const e = st.bidder;
  st.points[e]++;
  st.result = { success: true, eater: e };
  st.starter = e;
  st.phase = 'result';
  log(st, '😋 {name} ate {n} without a pepper!', { name: st.names[e], n: st.bid });
  if (st.points[e] >= st.wins) {
    st.over = true;
    st.winner = e;
    log(st, '🏆 {name} wins Dumpling Dare!', { name: st.names[e] });
  }
}

function burned(st, owner) {
  const e = st.bidder;
  const own = owner === e;
  log(st, own ? '🔥 {name} bit their own pepper!' : '🔥 {name} bit {owner}\'s pepper!', { name: st.names[e], owner: st.names[owner] });
  const lost = st.discs[e].splice(crypto.randomInt(st.discs[e].length), 1)[0];
  st.lostKinds[lost.id] = lost.k;
  const knockedOut = !st.discs[e].length;
  if (knockedOut) {
    st.out[e] = true;
    log(st, '{name} has no dumplings left and is out.', { name: st.names[e] });
  } else log(st, '{name} loses a dumpling.', { name: st.names[e] });
  st.result = { success: false, eater: e, owner, lost: lost.k, knockedOut };
  st.phase = 'result';
  st.starter = !st.out[owner] ? owner : nextAlive(st, e);
  const left = alive(st);
  if (left.length === 1) {
    st.over = true;
    st.winner = left[0];
    log(st, '🏆 {name} is the last one standing!', { name: st.names[left[0]] });
  }
}
