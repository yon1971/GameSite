const socket = io();
const $ = (id) => document.getElementById(id);
let room = null;
let joinInfo = null;
let last = null;
// ?watch=CODE: a read-only copy of a room's board, for players in another place.
const WATCH = (new URLSearchParams(location.search).get('watch') || '').toUpperCase().trim();
if (WATCH) document.body.classList.add('watch-mode');

function emit(ev, data) {
  return new Promise((res) => socket.emit(ev, data, (r) => { if (r && !r.ok) U.err(r); res(r); }));
}

async function connect() {
  await loadGames();
  if (WATCH) {
    const r = await new Promise((res) => socket.emit('room:watch', { code: WATCH }, res));
    if (r && r.ok) joinInfo = r;
    else watchError();
    return;
  }
  let saved = null;
  try { saved = sessionStorage.getItem('boardRoom'); } catch (e) {}
  if (saved) {
    const r = await new Promise((res) => socket.emit('host:watch', { code: saved }, res));
    if (r && r.ok) { joinInfo = r; socket.emit('room:lang', { lang: T.lang() }); return; }
  }
  const r = await new Promise((res) => socket.emit('host:create', { origin: location.origin, lang: T.lang() }, res));
  joinInfo = r;
  try { sessionStorage.setItem('boardRoom', r.code); } catch (e) {}
}

socket.on('connect', connect);
socket.on('board:state', (s) => { last = s; render(s); });
// The big screen's language is the room's language.
document.addEventListener('langchange', () => {
  if (!WATCH) socket.emit('room:lang', { lang: T.lang() });
  if (last) render(last);
});

function watchError() {
  $('stage').innerHTML = `<div class="panel col center"><h1 class="logo">${T('Game <span>Night</span>')}</h1><p>${T('No room with that code')}</p><p class="muted">${T('That room has closed. Ask the host for the new code.')}</p><a href="/"><button class="secondary">${T('Back to the start page')}</button></a></div>`;
}

// Link for watching the board from another place, e.g. "game-night.example.com/w/KQZT"
function watchLink(code) {
  return `${location.host}/w/${code}`;
}

function render({ room: rm, view }) {
  room = rm;
  if (WATCH) I18N.follow(rm.lang);
  const game = GAME_BY_ID[rm.gameId];
  const inGame = !!view;

  $('boardWrap').classList.toggle('in-game', inGame);

  // join box
  const jb = $('joinbox');
  jb.className = 'panel joinbox' + (inGame ? ' compact' : '');
  if (joinInfo) {
    const host = location.host;
    jb.innerHTML = `<div class="muted">${T('Join at {host} with code', { host: `<b dir="ltr">${U.esc(host)}</b>` })}</div><div class="code" dir="ltr">${rm.code}</div><img src="${joinInfo.qr}" alt="${T('QR code to join')}"/><div class="muted" style="font-size:.85em;margin-top:4px">${T('Scan with your phone camera')}</div>${!inGame && !WATCH ? `<div class="watch-hint">${T('Playing from another place? Open {link} on a laptop or TV to see this board.', { link: `<b dir="ltr">${U.esc(watchLink(rm.code))}</b>` })}</div>` : ''}`;
  }

  // players
  $('players').innerHTML = rm.players.length
    ? `<ul class="plist">${rm.players
        .map((p, i) => `<li class="pc${i} ${p.connected ? '' : 'off'} ${view && view.turn === i && !view.over ? 'turn' : ''}"><span class="dot"></span><span class="grow">${U.bdi(p.name)}${i === 0 ? ' 👑' : ''}</span>${p.connected ? '' : `<span class="muted">${T('offline')}</span>`}${!inGame && !WATCH ? `<button class="ghost small" data-kick="${i}" title="${T('Remove')}">✕</button>` : ''}</li>`)
        .join('')}</ul>`
    : `<p class="muted">${T('Waiting for players to join…')}</p>`;
  U.on($('players'), '[data-kick]', (b) => emit('room:kick', { seat: Number(b.dataset.kick) }));

  // controls
  const c = $('controls');
  if (WATCH) {
    c.innerHTML = `<p class="watch-badge">📺 ${T('Watching the board')}</p>${game ? `<h3>${game.icon} ${U.gameName(game)}</h3>` : ''}<p class="muted">${T('This screen only shows the board. Play from your phone with the room code.')}</p>${game ? `<div class="col"><button class="secondary" id="rulesBtn">${T('Rules')}</button></div>` : ''}`;
  } else if (!inGame) {
    c.innerHTML = game
      ? `<h3>${game.icon} ${U.gameName(game)}</h3><p class="muted">${U.range(game)} · ${T('{n} joined', { n: rm.players.length })}</p><div class="col"><button id="startBtn" ${rm.players.length < game.min || rm.players.length > game.max ? 'disabled' : ''}>${T('Start game')}</button><button class="secondary" id="rulesBtn">${T('Rules')}</button></div>`
      : `<p class="muted">${T('Pick a game to play. The first player to join (👑) can also choose from their phone.')}</p>`;
  } else {
    c.innerHTML = `<h3>${game.icon} ${U.gameName(game)}</h3><div class="col">${view.over ? `<button id="startBtn">${T('Play again')}</button><button class="secondary" id="lobbyBtn">${T('Choose another game')}</button>` : `<button class="secondary" id="rulesBtn">${T('Rules')}</button><button class="ghost" id="lobbyBtn">${T('End game')}</button>`}</div>`;
  }
  c.insertAdjacentHTML('beforeend', `<div class="lang-row"><span class="muted">${T('Language')}</span>${U.langBtn()}</div>`);
  const sb = $('startBtn'); if (sb) sb.onclick = () => emit('room:start');
  const rb = $('rulesBtn'); if (rb) rb.onclick = () => U.rules(game);
  const lb = $('lobbyBtn'); if (lb) lb.onclick = () => { if (view.over || confirmEnd()) emit('room:lobby'); };

  $('logbox').classList.toggle('hidden', !inGame);
  if (inGame) $('log').innerHTML = U.log(view);

  // stage
  const stage = $('stage');
  if (!inGame && WATCH) {
    stage.innerHTML = `<div><h1 class="logo">${T('Game <span>Night</span>')}</h1><p class="muted">${game ? T('The host picked {game}. Waiting for the game to start…', { game: `<b>${U.gameName(game)}</b>` }) : T('Waiting for the host to pick a game…')}</p></div>${game ? `<div class="panel"><h2>${T('How to play {game}', { game: U.esc(T(game.name)) })}</h2>${U.rulesHTML(game, false)}</div>` : ''}`;
  } else if (!inGame) {
    stage.innerHTML = `<div><h1 class="logo">${T('Game <span>Night</span>')}</h1><p class="muted">${T('Room {code}. Choose a game:', { code: `<b dir="ltr">${rm.code}</b>` })}</p></div><div class="game-grid" id="picker">${GAME_LIST.map((g) => `<div class="game-tile ${g.id === rm.gameId ? 'selected' : ''}" data-id="${g.id}"><div class="ic">${g.icon}</div><h3>${U.gameName(g)}</h3><p>${U.range(g)}</p><p style="margin-top:6px">${U.esc(T(g.blurb))}</p></div>`).join('')}</div>${game && game.options.length ? `<div class="panel"><h2>${T('Settings')}</h2><div style="max-width:420px">${U.optionsHTML(game, rm.options)}</div></div>` : ''}${game ? `<div class="panel"><h2>${T('How to play {game}', { game: U.esc(T(game.name)) })}</h2>${U.rulesHTML(game, false)}</div>` : ''}`;
    U.on(stage, '.game-tile', (t) => emit('room:select', { gameId: t.dataset.id }));
    U.bindOptions(stage, emit);
  } else {
    const ui = GameUI[rm.gameId];
    ui.board(stage, view);
  }
}

let endArmed = 0;
function confirmEnd() {
  // two taps within 3 seconds ends the game (avoids browser confirm dialogs on TVs)
  if (Date.now() - endArmed < 3000) return true;
  endArmed = Date.now();
  U.toast(T('Tap "End game" again to stop this game'), true);
  return false;
}
