(() => {
  let sel = []; // phone: cards picked for the crib

  const val = (c) => Math.min(10, c.r);
  const cards = (list, cls = 'mid') => `<div class="cb-cards" dir="ltr">${list.map((c) => U.card(c, cls)).join('')}</div>`;
  const nm = (v, i) => ({ raw: `<b>${U.bdi(v.names[i])}</b>`, text: v.names[i] });
  // Name of a side: one player, or "A & B" for a team of 4
  const sideName = (v, s) => (v.teams ? T('{a} & {b}', { a: U.bdi(v.names[s]), b: U.bdi(v.names[s + 2]) }) : U.bdi(v.names[s]));
  const sideOf = (v, p) => (v.teams ? p % 2 : p);
  const sides = (v) => (v.teams ? [0, 1] : v.names.map((_, i) => i));

  // One line of a score breakdown, e.g. "Fifteen  5♥ K♠  +2"
  function partLabel(x) {
    switch (x.k) {
      case 'fifteen': return T('Fifteen');
      case 'thirtyone': return T('Thirty-one');
      case 'pair': return x.n === 2 ? T('Pair') : x.n === 3 ? T('Three of a kind') : T('Four of a kind');
      case 'run': return T('Run of {n}', { n: x.n });
      case 'flush': return T('Flush of {n}', { n: x.n });
      case 'nobs': return T('Nobs (jack of the starter\'s suit)');
      default: return '';
    }
  }
  function breakdown(parts, total) {
    if (!parts.length) return `<p class="muted center">${T('No points: this hand scores 0.')}</p>`;
    return `<table class="cb-break"><tbody>${parts.map((x) => `<tr><td>${partLabel(x)}</td><td>${x.cards ? `<span class="cb-mini" dir="ltr">${x.cards.map((c) => U.card(c, 'sm')).join('')}</span>` : ''}</td><td class="cb-pts"><bdi dir="ltr">+${x.pts}</bdi></td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="2">${T('Total')}</td><td class="cb-pts">${total}</td></tr></tfoot></table>`;
  }

  // The peg board: a track per player (or team) with a front and back peg.
  function pegBoard(v) {
    const per = 60;
    const lanes = v.target > 61 ? 2 : 1;
    const W = 12 + per * 14 + 11 * 6 + 30;
    const x = (i) => 10 + i * 14 + Math.floor(i / 5) * 6; // hole i (0-59) in a lane
    const hole = (pt) => { // point 1..target -> [lane, index], finish = target
      const k = pt - 1;
      return [Math.floor(k / per), k % per];
    };
    const rows = sides(v).map((s) => {
      const pc = `var(--p${s})`;
      const H = lanes * 16 + 6;
      let svg = '';
      for (let l = 0; l < lanes; l++) for (let i = 0; i < per; i++) svg += `<circle cx="${x(i)}" cy="${10 + l * 16}" r="3.2" class="cb-hole"/>`;
      const fx = W - 14;
      svg += `<circle cx="${fx}" cy="${H / 2}" r="5" class="cb-hole cb-finish"/>`;
      const peg = (pt, back) => {
        if (pt <= 0) return `<circle cx="2" cy="${back ? 10 : 10 + (lanes - 1) * 16}" r="${back ? 3.5 : 5}" style="fill:${pc}" opacity="${back ? 0.45 : 1}"/>`;
        if (pt >= v.target) return `<circle cx="${fx}" cy="${H / 2}" r="6" style="fill:${pc}"/>`;
        const [l, i] = hole(pt);
        return `<circle cx="${x(i)}" cy="${10 + l * 16}" r="${back ? 4 : 5.5}" style="fill:${pc}" opacity="${back ? 0.45 : 1}" ${back ? '' : 'class="cb-front"'}/>`;
      };
      svg += peg(v.prev[s], true) + peg(v.scores[s], false);
      const isDealer = v.teams ? sideOf(v, v.dealer) === s : v.dealer === s;
      return `<div class="cb-track pc${s} ${v.over && v.winner === s ? 'win' : ''}">
        <div class="cb-who"><span class="dot"></span>${sideName(v, s)}${isDealer && !v.over ? ` <span class="pill" title="${T('Dealer: the crib is theirs this hand')}">🃏 ${T('Crib')}</span>` : ''}</div>
        <svg viewBox="-4 0 ${W + 4} ${H}" class="cb-svg" preserveAspectRatio="xMinYMid meet" dir="ltr">${svg}</svg>
        <div class="cb-score">${v.scores[s]}</div>
      </div>`;
    });
    return `<div class="cb-board">${rows.join('')}<div class="muted cb-goal">${T('First to {n} wins', { n: v.target })}</div></div>`;
  }

  function lastEvent(v) {
    const e = v.event;
    if (!e) return '';
    const bits = e.parts.map((x) => `${partLabel(x)} <bdi dir="ltr">+${x.pts}</bdi>`);
    if (e.go) bits.push(e.go.last ? T('Last card +1 for {name}', { name: U.bdi(v.names[e.go.p]) }) : T('Go +1 for {name}', { name: U.bdi(v.names[e.go.p]) }));
    if (!bits.length) return '';
    return `<div class="cb-event">⭐ ${bits.join(' · ')}</div>`;
  }

  function pegging(v, size) {
    return `<div class="cb-peg">
      <div class="cb-starter"><div class="muted">${T('Starter')}</div>${U.card(v.starter, size === 'big' ? 'mid' : 'sm')}</div>
      <div class="cb-count"><div class="muted">${T('Count')}</div><div class="cb-num">${v.count}</div></div>
      <div class="grow">${v.pile.length ? cards(v.pile, size === 'big' ? 'mid' : 'sm') : `<p class="muted">${T('New count: any card can be played')}</p>`}</div>
    </div>${lastEvent(v)}`;
  }

  function showEntry(v, size) {
    const e = v.show.entry;
    const title = e.crib ? T('{name}\'s crib', { name: nm(v, e.p) }) : T('{name}\'s hand', { name: nm(v, e.p) });
    return `<h3>${title} <span class="muted" style="font-weight:400">(${v.show.idx + 1}/${v.show.total})</span></h3>
      <div class="cb-peg">${cards(e.cards, size)}<span class="cb-plus">+</span><div class="cb-starter">${U.card(v.starter, `${size} glow`)}<div class="muted">${T('Starter')}</div></div></div>
      ${breakdown(e.parts, e.total)}`;
  }

  function seats(v) {
    return `<div class="tp-seats">${v.names.map((n, i) => {
      let badge = '';
      if (v.phase === 'discard') badge = v.thrown[i] ? '✅' : '⏳';
      else if (v.phase === 'peg' && v.goes.includes(i)) badge = `<span class="pill">${T('Go')}</span>`;
      return `<div class="tp-seat pc${i} ${v.turn === i ? 'now' : ''}">
        <span class="badge">${badge}</span>
        <div class="dd-name"><span class="dot"></span>${U.bdi(n)}${v.dealer === i ? ' 🃏' : ''}</div>
        <div class="tp-backs">${Array.from({ length: v.counts[i] }, () => '<span class="tp-back"></span>').join('')}</div>
        ${v.phase === 'peg' && v.played[i].length ? `<div class="cb-mini" dir="ltr">${v.played[i].map((c) => U.card(c, 'sm dim')).join('')}</div>` : ''}
      </div>`;
    }).join('')}</div>`;
  }

  function headline(v) {
    if (v.over) return `🏆 ${T('{name} wins Cribbage!', { name: { raw: `<b>${sideName(v, v.winner)}</b>`, text: v.names[v.winner] } })}`;
    if (v.phase === 'discard') return T('Everyone: throw cards into {name}\'s crib', { name: nm(v, v.dealer) });
    if (v.phase === 'peg') return T('{name} to play', { name: nm(v, v.turn) });
    return T('The show: counting the hands');
  }

  GameUI.cribbage = {
    board(root, v) {
      let mid = '';
      if (v.phase === 'peg') mid = `<div class="panel">${pegging(v, 'big')}</div>`;
      else if (v.show) mid = `<div class="panel">${showEntry(v, 'mid')}${!v.over ? `<div class="muted center">${T('Press "Next" on any phone')}</div>` : ''}</div>`;
      root.innerHTML = `<div class="banner ${v.over ? 'win' : ''}">${T('Hand {n}', { n: v.handNo })} · ${headline(v)}</div>
        <div class="panel">${pegBoard(v)}</div>
        ${v.heels && v.phase === 'peg' ? `<div class="cb-event">⭐ ${T('His heels! {name} pegs 2 for the jack.', { name: nm(v, v.dealer) })}</div>` : ''}
        ${mid}
        <div class="panel">${seats(v)}</div>`;
    },

    player(root, v, ctx) {
      const me = ctx.seat;
      const rerender = () => GameUI.cribbage.player(root, v, ctx);
      const ids = v.hand.map((c) => c.id);
      sel = sel.filter((id) => ids.includes(id));
      if (v.phase !== 'discard' || v.thrown[me]) sel = [];
      const mySide = sideOf(v, me);
      const top = `<div class="panel row" style="justify-content:space-between;margin-bottom:10px"><span>${T('Hand {n}', { n: v.handNo })}${v.dealer === me ? ` · 🃏 ${T('your crib')}` : ''}</span><b>${T('{n} / {m} points', { n: v.scores[mySide], m: v.target })}</b></div>`;
      let main = '', hand = '', actions = '';
      const sorted = [...v.hand].sort((a, b) => a.r - b.r || a.s.localeCompare(b.s));

      if (v.over) {
        const won = v.winner === mySide;
        main = `<div class="status ${won ? 'go' : ''}">${won ? T('🏆 You win!') : T('Game over')}</div><div class="panel">${pegBoard(v)}</div>`;
      } else if (v.phase === 'discard') {
        if (!v.thrown[me]) {
          const whose = v.dealer === me ? T('your crib') : T('{name}\'s crib', { name: U.bdi(v.names[v.dealer]) });
          main = `<div class="status go">${T.n(v.need, 'Pick 1 card for {crib}', 'Pick {n} cards for {crib}', { crib: whose })}</div>
            <p class="muted">${v.dealer === me ? T('The crib is yours: throw cards that score together.') : T('The crib belongs to the dealer: avoid throwing them 5s, pairs or cards that make 15.')}</p>`;
          hand = `<div class="hand cb-hand">${sorted.map((c) => U.card(c, `mid tap ${sel.includes(c.id) ? 'sel' : ''}`)).join('')}</div>`;
          actions = `<button id="throw" ${sel.length === v.need ? '' : 'disabled'}>${T('Throw to the crib')}</button>`;
        } else {
          main = `<div class="status">${T('Waiting for everyone to throw…')}</div>`;
          hand = `<div class="hand cb-hand">${sorted.map((c) => U.card(c, 'mid')).join('')}</div>`;
        }
      } else if (v.phase === 'peg') {
        const mine = v.turn === me;
        main = `<div class="status ${mine ? 'go' : ''}">${mine ? T('Your turn: play a card') : T('{name} to play', { name: U.bdi(v.names[v.turn]) })}</div>
          <div class="panel">${pegging(v, 'sm')}</div>`;
        hand = v.hand.length
          ? `<div class="hand cb-hand">${sorted.map((c) => { const ok = mine && v.count + val(c) <= 31; return U.card(c, `mid ${ok ? 'tap' : ''} ${mine && !ok ? 'dim' : ''}`); }).join('')}</div>
            ${mine ? `<p class="muted center">${T('Tap a card to play it. Dim cards would go over 31.')}</p>` : ''}`
          : `<p class="muted">${T('You have played all your cards.')}</p>`;
      } else if (v.phase === 'show') {
        main = `<div class="panel">${showEntry(v, 'sm')}</div>`;
        actions = `<button id="next">${v.show.idx < v.show.total - 1 ? T('Next') : T('Deal the next hand')} <span class="flip-rtl">▶</span></button>`;
      }

      const kept = `<h3 style="margin-top:12px">${T('Your kept cards')}</h3><div class="cb-mini" dir="ltr">${v.kept.map((c) => U.card(c, 'sm')).join('')}</div>`;
      root.innerHTML = `${top}${main}
        ${hand ? `<h3 style="margin-top:12px">${T('Your hand')} <span class="muted" style="font-weight:400">(${v.hand.length})</span></h3>${hand}` : ''}
        ${v.phase === 'show' ? kept : ''}
        ${actions ? `<div class="actions">${actions}</div>` : ''}`;

      U.on(root, '.cb-hand .card.tap', async (el) => {
        const id = Number(el.dataset.id);
        if (v.phase === 'discard') {
          if (sel.includes(id)) sel = sel.filter((x) => x !== id);
          else sel = [...sel, id].slice(-v.need);
          rerender();
        } else if (v.phase === 'peg') {
          await ctx.send({ type: 'play', cardId: id });
        }
      });
      U.on(root, '#throw', async () => { const r = await ctx.send({ type: 'discard', cardIds: sel }); if (r && r.ok) sel = []; });
      U.on(root, '#next', () => ctx.send({ type: 'next' }));
    },
  };
})();
