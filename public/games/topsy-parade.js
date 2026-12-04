(() => {
  // Phone-only state: selected hand cards, recruit mode and the card being recruited.
  let sel = []; // card ids, always neighbours in the hand
  let mode = null; // null | 'recruit' | 'combo'
  let pick = null; // { end: 'first'|'last', turn: bool }

  const top = (c) => (c.f ? c.b : c.a);
  const bot = (c) => (c.f ? c.a : c.b);
  const hue = (n) => (n * 36 + 200) % 360;
  const card = (c, cls = '', attrs = '') => `<div class="tp-card ${cls}" style="--ct:${hue(top(c))};--cb:${hue(bot(c))}" ${attrs}><span class="tp-top">${top(c)}</span><span class="tp-bot">${bot(c)}</span></div>`;
  // Numbers that may be negative stay left-to-right in Hebrew.
  const num = (n, plus) => `<bdi dir="ltr">${plus && n > 0 ? '+' : ''}${n}</bdi>`;
  const pts = (n) => T('{n} pts', { n: { raw: num(n), text: String(n) } });
  const row = (cards, cls = '') => `<div class="tp-row ${cls}" dir="ltr">${cards.join('')}</div>`;

  function group(cards) {
    if (!cards.length) return null;
    const v = cards.map(top);
    if (v.every((x) => x === v[0])) return { kind: 'band', n: v.length, hi: v[0], lo: v[0] };
    const d = v[1] - v[0];
    if (Math.abs(d) !== 1) return null;
    for (let i = 1; i < v.length; i++) if (v[i] - v[i - 1] !== d) return null;
    return { kind: 'march', n: v.length, hi: Math.max(...v), lo: Math.min(...v) };
  }
  function beats(g, h) {
    if (!h) return true;
    if (g.n !== h.n) return g.n > h.n;
    if (g.kind !== h.kind) return g.kind === 'band';
    return g.hi > h.hi;
  }
  function describe(g) {
    if (!g) return '';
    if (g.n === 1) return T('Single {v}', { v: g.hi });
    if (g.kind === 'band') return T('Band of {n} × {v}', { n: g.n, v: g.hi });
    return T('March {lo}–{hi}', { lo: g.lo, hi: g.hi });
  }

  function parade(v, size) {
    if (!v.lead.length) return `<div class="tp-empty muted">${T('Nobody is leading yet')}</div>`;
    return `${row(v.lead.map((c) => card(c, size)), 'tp-lead')}
      <div class="tp-desc">${describe(group(v.lead))} · ${T('led by {name}', { name: `<span class="pc${v.leader}"><b>${U.bdi(v.names[v.leader])}</b></span>` })}</div>`;
  }

  function headline(v) {
    const nm = (i) => ({ raw: `<b>${U.bdi(v.names[i])}</b>`, text: v.names[i] });
    if (v.over) {
      return v.winners.length === 1
        ? `🏆 ${T('{name} wins Topsy Parade!', { name: nm(v.winners[0]) })}`
        : `🏆 ${T('A tie between {names}!', { names: { raw: U.nameList(v, v.winners), text: tieText(v) } })}`;
    }
    if (v.phase === 'flip') return T('Everyone: keep your hand or flip it upside down');
    if (v.phase === 'play') {
      if (v.combo !== null) return T('{name} used their ticket and must now lead', { name: nm(v.combo) });
      return T('{name}: lead or recruit?', { name: nm(v.turn) });
    }
    return resultText(v);
  }
  function tieText(v) {
    return v.winners.map((i) => v.names[i]).join(' / ');
  }
  function resultText(v) {
    const r = v.result;
    if (!r) return '';
    const name = { raw: `<b>${U.bdi(v.names[r.ender])}</b>`, text: v.names[r.ender] };
    return r.why === 'empty' ? T('{name} played their last card! The round is over.', { name }) : T('Nobody could beat {name}. The round is over.', { name });
  }

  function badge(v, i) {
    if (v.phase === 'flip') return v.ready[i] ? '✅' : '⏳';
    if (v.leader === i && v.phase === 'play') return '🥁';
    return '';
  }

  function seats(v) {
    return `<div class="tp-seats">${v.names.map((n, i) => `<div class="tp-seat pc${i} ${v.turn === i ? 'now' : ''}">
      <span class="badge">${badge(v, i)}</span>
      <div class="dd-name"><span class="dot"></span>${U.bdi(n)}</div>
      <div class="tp-backs">${Array.from({ length: Math.min(v.handCounts[i], 14) }, () => '<span class="tp-back"></span>').join('')}</div>
      <div class="tp-stats"><span title="${T('Cards in hand')}">✋ ${v.handCounts[i]}</span><span title="${T('Cards won')}">🃏 ${v.won[i]}</span><span title="${T('Cheers')}">📣 ${v.cheers[i]}</span><span title="${T('Ticket')}" class="${v.ticketUsed[i] ? 'used' : ''}">🎟️</span></div>
      <div class="tp-score">${pts(v.scores[i])}</div>
    </div>`).join('')}</div>`;
  }

  function resultTable(v) {
    const r = v.result;
    if (!r) return '';
    const order = v.names.map((_, i) => i).sort((a, b) => v.scores[b] - v.scores[a]);
    return `<table class="tp-table"><thead><tr><th></th><th>🃏 <span class="tp-hw">${T('won')}</span></th><th>📣 <span class="tp-hw">${T('cheers')}</span></th><th>✋ <span class="tp-hw">${T('left')}</span></th><th>${T('Round')}</th><th>${T('Total')}</th></tr></thead><tbody>
      ${order.map((i) => { const x = r.rows[i]; return `<tr class="pc${i} ${v.over && v.winners.includes(i) ? 'win' : ''}"><td><span class="dot"></span>${U.bdi(v.names[i])}</td><td>${num(x.won, true)}</td><td>${num(x.cheers, true)}</td><td>${x.safe ? `<span title="${T('Ended the round, so the hand is safe')}">🛡️</span>` : num(-x.left)}</td><td><b>${num(x.pts, true)}</b></td><td><b>${num(v.scores[i])}</b></td></tr>`; }).join('')}
    </tbody></table>`;
  }

  GameUI['topsy-parade'] = {
    board(root, v) {
      const sub = v.phase === 'result' && !v.over ? `<div class="muted" style="font-size:.6em;margin-top:6px">${T('Press "Next round" on any phone')}</div>` : '';
      root.innerHTML = `<div class="banner ${v.over ? 'win' : ''}">${T('Round {n} of {m}', { n: v.round, m: v.rounds })}</div>
        <div class="panel"><div class="dd-head">${headline(v)}${sub}</div></div>
        ${v.phase === 'result' ? `<div class="panel">${resultTable(v)}</div>` : `<div class="panel tp-stage"><h3>🥁 ${T('Leading the parade')}</h3>${parade(v, 'big')}</div>`}
        <div class="panel">${seats(v)}</div>
        <div class="panel muted" style="font-size:.9em">${T('Band: same numbers. March: counting up or down. More cards beat fewer; a band beats a march of the same size; otherwise higher wins.')}</div>`;
    },

    player(root, v, ctx) {
      const me = ctx.seat;
      const hand = v.hand;
      const myTurn = v.phase === 'play' && v.turn === me;
      const comboNow = v.combo === me;
      if (!myTurn) { mode = null; pick = null; }
      if (comboNow) { mode = null; pick = null; }
      if (mode && !v.lead.length) { mode = null; pick = null; }
      const ids = hand.map((c) => c.id);
      sel = sel.filter((id) => ids.includes(id));
      const selIdx = sel.map((id) => ids.indexOf(id)).sort((a, b) => a - b);
      const chosen = selIdx.map((i) => hand[i]);
      const g = group(chosen);
      const strong = g && beats(g, group(v.lead));
      const rerender = () => GameUI['topsy-parade'].player(root, v, ctx);

      let main = '', handHTML = '', actions = '';
      const plainHand = () => row(hand.map((c) => card(c)), 'tp-hand');
      const selectHand = () => row(hand.map((c) => card(c, `tap ${sel.includes(c.id) ? 'sel' : ''}`, `data-id="${c.id}"`)), 'tp-hand');

      if (v.over) {
        main = `<div class="status ${v.winners.includes(me) ? 'go' : ''}">${v.winners.includes(me) ? T('🏆 You win!') : T('Game over')}</div><div class="panel">${resultTable(v)}</div>`;
      } else if (v.phase === 'flip') {
        if (!v.ready[me]) {
          main = `<div class="status go">${T('Keep your hand, or flip the whole hand upside down?')}</div>
            <p class="muted">${T('You can\'t rearrange your cards, so look for neighbours that make bands and marches.')}</p>`;
          handHTML = plainHand();
          actions = `<button class="secondary" id="flip">⟲ ${T('Flip hand')}</button><button id="ready">${T('Keep this way')} ✓</button>`;
        } else {
          main = `<div class="status">${T('Waiting for everyone to choose…')}</div>`;
          handHTML = plainHand();
        }
      } else if (v.phase === 'play' && myTurn && mode) {
        const ends = v.lead.length === 1 ? ['first'] : ['first', 'last'];
        const endCard = (e) => (e === 'first' ? v.lead[0] : v.lead[v.lead.length - 1]);
        main = `<div class="status go">${mode === 'combo' ? '🎟️ ' : ''}${T('Recruit a card from either end of the parade')}</div>
          <div class="tp-pickends" dir="ltr">${ends.map((e) => {
            const c = endCard(e);
            const shown = pick && pick.end === e && pick.turn ? { ...c, f: !c.f } : c;
            return card(shown, `big tap ${pick && pick.end === e ? 'sel' : ''}`, `data-end="${e}"`);
          }).join(`<span class="muted tp-mid">${v.lead.length > 2 ? '…' : ''}</span>`)}</div>`;
        if (pick) {
          main += `<div class="center" style="margin:8px 0"><button class="secondary small" id="turn">⟲ ${T('Turn it over')}</button></div>
            <p class="muted center">${T('Tap a ＋ to slide it into your hand')}</p>`;
          handHTML = `<div class="tp-row tp-hand" dir="ltr">${hand.map((c, i) => `<button class="tp-slot" data-at="${i}">＋</button>${card(c)}`).join('')}<button class="tp-slot" data-at="${hand.length}">＋</button></div>`;
        } else {
          main += `<p class="muted center">${T('Tap the card you want')}</p>`;
          handHTML = plainHand();
        }
        actions = `<button class="ghost" id="cancel">${T('Cancel')}</button>`;
      } else if (v.phase === 'play' && myTurn) {
        main = `<div class="status go">${comboNow ? T('🎟️ Now lead with a group (or undo)') : T('Your turn: lead or recruit')}</div>
          <div class="panel tp-mini"><div class="muted">${T('Leading the parade')}</div>${parade(v, 'sm')}</div>
          <p class="muted center" style="margin:6px 0">${sel.length ? `${g ? describe(g) : T('Not a band or a march')}${g ? ` · ${strong ? T('beats the parade ✓') : T('too weak')}` : ''}` : T('Tap neighbouring cards to pick a group')}</p>`;
        handHTML = selectHand();
        actions = `<button id="play" ${strong ? '' : 'disabled'}>${T('Lead ({n})', { n: sel.length })}</button>`;
        if (comboNow) actions += `<button class="ghost" id="undo">${T('Undo')}</button>`;
        else if (v.lead.length) {
          actions += `<button class="secondary" id="recruit">${T('Recruit')}</button>`;
          if (!v.ticketUsed[me]) actions += `<button class="secondary" id="combo">🎟️ ${T('Recruit & lead')}</button>`;
        }
      } else if (v.phase === 'play') {
        main = `<div class="status">${v.combo !== null ? T('{name} used their ticket and must now lead', { name: U.bdi(v.names[v.combo]) }) : T('{name}\'s turn', { name: U.bdi(v.names[v.turn]) })}</div>
          <div class="panel tp-mini"><div class="muted">${T('Leading the parade')}</div>${parade(v, 'sm')}</div>`;
        handHTML = plainHand();
      } else if (v.phase === 'result') {
        main = `<div class="panel">${resultText(v)}</div><div class="panel">${resultTable(v)}</div>`;
        actions = `<button id="next">${T('Next round')} <span class="flip-rtl">▶</span></button>`;
      }

      const stats = `<span>🃏 ${v.won[me]} · 📣 ${v.cheers[me]} · <span class="${v.ticketUsed[me] ? 'tp-used' : ''}">🎟️</span></span>`;
      root.innerHTML = `<div class="panel row" style="justify-content:space-between;margin-bottom:10px"><span>${T('Round {n} of {m}', { n: v.round, m: v.rounds })}</span>${v.over ? '' : stats}<b>${pts(v.scores[me])}</b></div>
        ${main}
        ${handHTML ? `<h3 style="margin-top:12px">${T('Your hand')} <span class="muted" style="font-weight:400">(${hand.length})</span></h3>${handHTML}` : ''}
        ${actions ? `<div class="actions">${actions}</div>` : ''}`;

      U.on(root, '.tp-hand .tp-card.tap', (el) => {
        const id = Number(el.dataset.id);
        const i = ids.indexOf(id);
        if (!sel.length) sel = [id];
        else if (sel.includes(id)) {
          const lo = selIdx[0], hi = selIdx[selIdx.length - 1];
          if (i === lo || i === hi) sel = sel.filter((x) => x !== id);
          else sel = [id];
        } else if (i === selIdx[0] - 1 || i === selIdx[selIdx.length - 1] + 1) sel = [...sel, id];
        else sel = [id];
        rerender();
      });
      U.on(root, '#flip', () => ctx.send({ type: 'flip' }));
      U.on(root, '#ready', () => ctx.send({ type: 'ready' }));
      U.on(root, '#play', async () => { const r = await ctx.send({ type: 'play', cardIds: sel }); if (r && r.ok) sel = []; });
      U.on(root, '#recruit', () => { mode = 'recruit'; pick = null; sel = []; rerender(); });
      U.on(root, '#combo', () => { mode = 'combo'; pick = null; sel = []; rerender(); });
      U.on(root, '#cancel', () => { mode = null; pick = null; rerender(); });
      U.on(root, '[data-end]', (el) => { pick = { end: el.dataset.end, turn: pick && pick.end === el.dataset.end ? pick.turn : false }; rerender(); });
      U.on(root, '#turn', () => { pick.turn = !pick.turn; rerender(); });
      U.on(root, '[data-at]', async (el) => {
        const r = await ctx.send({ type: 'recruit', end: pick.end, turn: pick.turn, at: Number(el.dataset.at), combo: mode === 'combo' });
        if (r && r.ok) { mode = null; pick = null; }
      });
      U.on(root, '#undo', () => ctx.send({ type: 'undo' }));
      U.on(root, '#next', () => ctx.send({ type: 'next' }));
    },
  };
})();
