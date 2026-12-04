(() => {
  let dare = null; // number chosen on the phone's stepper
  const ICON = { tasty: '🥟', pepper: '🌶️' };
  const disc = (k, cls = '', attrs = '') => (k ? `<span class="dd-disc ${k} ${cls}" ${attrs}>${ICON[k]}</span>` : `<span class="dd-disc back ${cls}" ${attrs}></span>`);
  const stars = (v, i) => `<span class="dd-stars" title="${T('Successful dares')}">${'⭐'.repeat(v.points[i])}${'☆'.repeat(Math.max(0, v.wins - v.points[i]))}</span>`;

  // A plate: face-down dumplings with the eaten ones (top first) shown face up.
  function plate(v, i) {
    const n = v.plates[i];
    const rev = v.revealed[i];
    const items = [];
    for (let k = 0; k < n - rev.length; k++) items.push(disc(null));
    rev.slice().reverse().forEach((kind) => items.push(disc(kind, 'up')));
    return `<div class="dd-stack">${items.join('') || `<span class="muted">${T('empty')}</span>`}</div>`;
  }

  function badge(v, i) {
    if (v.out[i]) return '💀';
    if (v.phase === 'place') return v.plates[i] ? '✅' : '⏳';
    if (v.bidder === i && (v.phase === 'bid' || v.phase === 'eat')) return `🗣️ ${v.bid}`;
    if (v.phase === 'bid' && v.passed[i]) return '🙅';
    return '';
  }

  function plates(v, big) {
    return `<div class="dd-grid ${big ? 'big' : ''}">${v.names.map((n, i) => `<div class="dd-p pc${i} ${v.out[i] ? 'out' : ''} ${v.turn === i ? 'now' : ''} ${v.bidder === i && v.phase === 'eat' ? 'eater' : ''}">
      <span class="badge">${badge(v, i)}</span>
      <div class="dd-name"><span class="dot"></span>${U.bdi(n)}</div>
      ${plate(v, i)}
      <div class="dd-meta">${stars(v, i)} <span class="muted">${T.n(v.discCounts[i], '1 dumpling', '{n} dumplings')}</span></div>
    </div>`).join('')}</div>`;
  }

  function headline(v) {
    const nm = (i) => U.bdi(v.names[i]);
    if (v.over) return `🏆 ${T('{name} wins Dumpling Dare!', { name: { raw: `<b>${nm(v.winner)}</b>`, text: v.names[v.winner] } })}`;
    if (v.phase === 'place') return T('Everyone: put one dumpling on your plate');
    if (v.phase === 'turn') return T('{name}: add a dumpling or start the dare', { name: { raw: `<b>${nm(v.turn)}</b>`, text: v.names[v.turn] } });
    if (v.phase === 'bid') return T('{name} dares to eat {n}. {next}: raise or pass?', { name: { raw: `<b>${nm(v.bidder)}</b>`, text: v.names[v.bidder] }, n: v.bid, next: { raw: `<b>${nm(v.turn)}</b>`, text: v.names[v.turn] } });
    if (v.phase === 'eat') return T('{name} is eating: {k} of {n}', { name: { raw: `<b>${nm(v.bidder)}</b>`, text: v.names[v.bidder] }, k: v.eaten, n: v.bid });
    return resultText(v);
  }

  function resultText(v) {
    const r = v.result;
    const nm = (i) => ({ raw: `<b>${U.bdi(v.names[i])}</b>`, text: v.names[i] });
    if (!r) return '';
    if (r.success) return `😋 ${T('{name} ate {n} without a pepper!', { name: nm(r.eater), n: v.bid })}`;
    const bit = r.owner === r.eater ? T('🔥 {name} bit their own pepper!', { name: nm(r.eater) }) : T('🔥 {name} bit {owner}\'s pepper!', { name: nm(r.eater), owner: nm(r.owner) });
    return `${bit} ${r.knockedOut ? T('{name} has no dumplings left and is out.', { name: nm(r.eater) }) : T('{name} loses a dumpling.', { name: nm(r.eater) })}`;
  }

  GameUI['dumpling-dare'] = {
    board(root, v) {
      const big = v.phase === 'bid' || v.phase === 'eat'
        ? `<div class="tk-count"><b>${v.phase === 'eat' ? `${v.eaten}/${v.bid}` : v.bid}</b><span>${v.phase === 'eat' ? T('eaten') : T('the dare')}</span></div>`
        : `<div class="tk-count"><b>${v.total}</b><span>${T('on the table')}</span></div>`;
      root.innerHTML = `<div class="banner ${v.over ? 'win' : ''}">${T('Round {n}', { n: v.round })} · ${T('First to {n} successful dares wins', { n: v.wins })}</div>
        <div class="panel row" style="justify-content:space-between;flex-wrap:nowrap;gap:16px"><div class="dd-head">${headline(v)}${v.phase === 'result' && !v.over ? `<div class="muted" style="font-size:.6em;margin-top:6px">${T('Press "Next round" on any phone')}</div>` : ''}</div>${big}</div>
        <div class="panel">${plates(v, true)}</div>
        <div class="panel muted" style="font-size:.9em">🥟 ${T('tasty')} · 🌶️ ${T('fire pepper')} · ${T('Dumplings are eaten from the top of each plate.')}</div>`;
    },

    player(root, v, ctx) {
      const me = ctx.seat;
      const myTurn = v.turn === me;
      let main = '', actions = '';
      const canAdd = v.hand.length > 0;
      const handHTML = (tap) => `<div class="dd-hand">${v.hand.map((d) => disc(d.k, tap ? 'tap' : '', `data-id="${d.id}"`)).join('') || `<span class="muted">${T('No dumplings in your hand')}</span>`}</div>`;
      const min = v.phase === 'bid' ? v.bid + 1 : 1;
      if (dare === null || dare < min || dare > v.total) dare = min;
      const stepper = () => `<div class="row" style="justify-content:center"><button class="secondary" id="minus">−</button><span class="dd-num">${dare}</span><button class="secondary" id="plus">+</button></div>`;

      if (v.out[me] && !v.over) main = `<div class="status">${T('💀 You are out of dumplings. Watch the others!')}</div>`;
      else if (v.over) main = `<div class="status ${v.winner === me ? 'go' : ''}">${v.winner === me ? T('🏆 You win!') : T('{name} wins Dumpling Dare!', { name: U.bdi(v.names[v.winner]) })}</div>`;
      else if (v.phase === 'place') {
        if (!v.myPlate.length) main = `<div class="status go">${T('Tap a dumpling to put it face down on your plate')}</div>${handHTML(true)}`;
        else main = `<div class="status">${T('Waiting for everyone to put down a dumpling…')}</div>`;
      } else if (v.phase === 'turn' && myTurn) {
        main = `<div class="status go">${T('Your turn')}</div>
          ${canAdd ? `<h3>${T('Add a dumpling to your plate')}</h3>${handHTML(true)}<h3>${T('…or start the dare')}</h3>` : `<h3>${T('Your hand is empty, so start the dare')}</h3>`}
          <p class="muted">${T('How many can you eat without biting a pepper? ({total} on the table)', { total: v.total })}</p>${stepper()}`;
        actions = `<button id="dare">${T('Dare to eat {n}', { n: dare })}</button>`;
      } else if (v.phase === 'turn') main = `<div class="status">${T('{name}\'s turn', { name: U.bdi(v.names[v.turn]) })}</div>`;
      else if (v.phase === 'bid') {
        const lead = T('{name} dares to eat {n}', { name: U.bdi(v.names[v.bidder]), n: v.bid });
        if (myTurn) {
          main = `<div class="status go">${lead}</div><p class="muted">${T('Raise the dare or pass. ({total} on the table)', { total: v.total })}</p>${stepper()}`;
          actions = `<button id="dare">${T('Raise to {n}', { n: dare })}</button><button class="secondary" id="pass">${T('Pass')}</button>`;
        } else if (v.bidder === me) main = `<div class="status">${T('You dared {n}. Keep a straight face! 😐', { n: v.bid })}</div>`;
        else main = `<div class="status">${lead}</div><p class="muted">${v.passed[me] ? T('You passed this round.') : T('Waiting for {name}…', { name: U.bdi(v.names[v.turn]) })}</p>`;
      } else if (v.phase === 'eat') {
        if (v.bidder === me) {
          const opts = v.names.map((_, i) => i).filter((i) => i !== me && v.plates[i] > v.revealed[i].length);
          main = `<div class="status go">${T('Eaten {k} of {n}. Pick a plate to eat from', { k: v.eaten, n: v.bid })}</div>
            <div class="tk-pick" style="margin-top:8px">${opts.map((i) => `<button class="secondary pc${i}" data-eat="${i}"><span class="dot"></span>${U.bdi(v.names[i])} (${v.plates[i] - v.revealed[i].length})</button>`).join('')}</div>`;
        } else main = `<div class="status">${T('{name} is eating: {k} of {n}', { name: U.bdi(v.names[v.bidder]), k: v.eaten, n: v.bid })}</div>`;
      } else if (v.phase === 'result') {
        const lost = v.lost ? `<div class="status">${v.lost === 'pepper' ? T('You lost your fire pepper 🌶️. Now you can only bluff!') : T('You lost a tasty dumpling 🥟.')}</div>` : '';
        main = `<div class="panel">${resultText(v)}</div>${lost}`;
        actions = `<button id="next">${T('Next round')} <span class="flip-rtl">▶</span></button>`;
      }
      if (v.over) actions = '';

      root.innerHTML = `<div class="panel row" style="justify-content:space-between;margin-bottom:10px"><span>${T('Round {n}', { n: v.round })}</span>${stars(v, me)}</div>
        ${main}
        ${v.phase !== 'result' && !v.over ? `<div class="panel" style="margin-top:10px"><h3 style="margin-top:0">${T('All plates')}</h3>${plates(v, false)}</div>` : ''}
        <h3 style="margin-top:14px">${T('Your plate (top first, secret)')}</h3><div class="dd-hand">${v.myPlate.slice().reverse().map((k) => disc(k, 'sm')).join('') || `<span class="muted">${T('empty')}</span>`}</div>
        ${!(v.phase === 'place' && !v.myPlate.length) && !(v.phase === 'turn' && myTurn) ? `<h3 style="margin-top:14px">${T('Your hand')}</h3>${handHTML(false)}` : ''}
        ${actions ? `<div class="actions">${actions}</div>` : ''}`;
      const rerender = () => GameUI['dumpling-dare'].player(root, v, ctx);
      U.on(root, '.dd-hand .dd-disc.tap', (el) => ctx.send({ type: 'place', discId: Number(el.dataset.id) }));
      U.on(root, '#minus', () => { dare = Math.max(min, dare - 1); rerender(); });
      U.on(root, '#plus', () => { dare = Math.min(v.total, dare + 1); rerender(); });
      U.on(root, '#dare', () => ctx.send({ type: 'bid', n: dare }));
      U.on(root, '#pass', () => ctx.send({ type: 'pass' }));
      U.on(root, '[data-eat]', (b) => ctx.send({ type: 'eat', target: Number(b.dataset.eat) }));
      U.on(root, '#next', () => ctx.send({ type: 'next' }));
    },
  };
})();
