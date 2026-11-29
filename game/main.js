/* main.js — bucla jocului, intrările, fluxul (start / joc / moarte / pauză / final), modul
 * antrenament și demo-ul automat.
 *
 * Simularea: pas fix de 240 Hz (GDPhysics.step) cu acumulator; desenarea pe requestAnimationFrame,
 * cu interpolare între starea precedentă și cea curentă. Intrarea („butonul ținut") se citește
 * la fiecare pas de simulare.
 *
 * Pentru inspecție / teste: window.__game (stare, încercări, fază etc.).
 */
(function () {
  'use strict';

  const P = window.GDPhysics, LEVEL = window.LEVEL, SOLUTION = window.SOLUTION;
  const A = window.GDAudio, V = window.GDRender.V;
  const DT = P.CONST.DT;
  const MAX_FRAME_DT = 0.1;          // goluri mari între cadre (tab inactiv etc.) se taie la 100 ms
  const DEATH_DELAY = 0.9;           // secunde până la reluarea automată
  const LS_BEST = 'nivelulDinDesen.best';

  const sim = P.create(LEVEL);
  const canvas = document.getElementById('game');
  const R = window.GDRender.create(canvas, LEVEL, sim);
  const $ = (id) => document.getElementById(id);

  // ─────────── localStorage (orice acces poate arunca: mod privat, file:// etc.) ───────────
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* ignorăm */ } }

  // ─────────── starea jocului ───────────
  const game = {
    phase: 'start',        // 'start' | 'play' | 'dead' | 'paused' | 'won'
    pausedFrom: null,      // faza din care s-a intrat în pauză
    state: P.initialState(LEVEL),
    prev: null,            // starea de la pasul precedent (pentru interpolare)
    attempt: 0,            // numărul încercării curente (1, 2, ...)
    practice: false,
    demo: false,
    checkpoints: [],       // [{ state, rot, tilt }]
    hitboxes: false,
    best: Math.max(0, Math.min(100, Number(lsGet(LS_BEST)) || 0)),   // cel mai bun % în modul normal
    acc: 0,                // acumulatorul de timp al simulării
    deadTimer: 0,
    rot: 0, prevRot: 0,    // rotația cubului (grade, vizual)
    tilt: 0, prevTilt: 0,  // înclinarea navei (radiani, vizual)
    holdIdx: 0,            // cursor în SOLUTION.holds (demo)
    stepsThisAttempt: 0,
  };
  game.prev = game.state;
  window.__game = game;    // pentru inspecție din consolă / teste automate

  // ─────────── intrări ───────────
  const HOLD_KEYS = new Set(['Space', 'ArrowUp', 'KeyW']);
  const keys = new Set();          // taste de „săritură" ținute
  const pointers = new Set();      // mouse / degete apăsate pe canvas
  let latch = false;               // o apăsare foarte scurtă (între două cadre) contează măcar un pas
  let ignoreUntilRelease = false;  // apăsarea care a pornit jocul nu sare imediat

  const rawHeld = () => keys.size > 0 || pointers.size > 0;

  // intrarea pentru pasul de simulare care pornește din starea s
  function inputFor(s) {
    if (game.demo) {
      // demo: butonul e ținut la pasul i dacă i ∈ [start, end) pentru vreun interval din SOLUTION.holds
      const holds = SOLUTION.holds, i = s.step;
      while (game.holdIdx < holds.length && holds[game.holdIdx][1] <= i) game.holdIdx++;
      return game.holdIdx < holds.length && holds[game.holdIdx][0] <= i;
    }
    if (ignoreUntilRelease) {
      if (rawHeld()) return false;
      ignoreUntilRelease = false; latch = false;
    }
    const v = rawHeld() || latch;
    latch = false;
    return v;
  }

  function anyGesture() {
    const first = !anyGesture.done;
    anyGesture.done = true;
    A.unlock();
    // dacă jocul rula deja fără sunet (ex. ?auto=1 fără gest), pornim muzica acum
    if (first && game.phase === 'play') A.startMusic();
  }

  window.addEventListener('keydown', (e) => {
    anyGesture();
    const c = e.code;
    if (HOLD_KEYS.has(c) || c === 'ArrowDown' || c === 'ArrowLeft' || c === 'ArrowRight') e.preventDefault();
    if (HOLD_KEYS.has(c)) {
      if (!e.repeat) { keys.add(c); latch = true; }
      if (game.phase === 'start' && !e.repeat) startGame(false);
      return;
    }
    if (e.repeat) return;
    switch (c) {
      case 'Escape': case 'KeyP':
        if (game.phase === 'paused') resume();
        else if (game.phase === 'play' || game.phase === 'dead') pause();
        break;
      case 'KeyA': if (game.phase === 'start') startGame(true); break;
      case 'KeyC': if (!game.demo && (game.phase === 'play' || game.phase === 'paused' || game.phase === 'dead')) togglePractice(); break;
      case 'KeyZ': placeCheckpoint(); break;
      case 'KeyX': removeCheckpoint(); break;
      case 'KeyH': game.hitboxes = !game.hitboxes; break;
      case 'KeyM': A.toggleMute(); updateMuteButton(); break;
      case 'KeyR':
        if (game.phase === 'play' || game.phase === 'dead' || game.phase === 'paused') { hideOverlays(); beginAttempt(); }
        break;
      case 'Enter':
        if (game.phase === 'start') startGame(false);
        else if (game.phase === 'won') playAgain();
        break;
    }
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); });

  canvas.addEventListener('pointerdown', (e) => {
    anyGesture();
    e.preventDefault();
    pointers.add(e.pointerId); latch = true;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignorăm */ }
  });
  const releasePointer = (e) => { pointers.delete(e.pointerId); };
  window.addEventListener('pointerup', releasePointer);
  window.addEventListener('pointercancel', releasePointer);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // fără zoom / scroll la atingere
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

  // focus pierdut => nimic nu mai e ținut; în joc normal intrăm în pauză
  function dropInput() { keys.clear(); pointers.clear(); latch = false; }
  window.addEventListener('blur', () => { dropInput(); if (game.phase === 'play' && !game.demo) pause(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { dropInput(); if (game.phase === 'play' && !game.demo) pause(); }
  });

  // ─────────── fluxul jocului ───────────
  function startGame(demo) {
    game.demo = !!demo;
    game.practice = false;
    game.checkpoints = [];
    game.attempt = 0;
    ignoreUntilRelease = true;
    hideOverlays();
    beginAttempt();
  }

  // o încercare nouă: de la început sau (în antrenament) de la ultimul punct de control
  function beginAttempt() {
    game.attempt++;
    const cp = game.practice && game.checkpoints.length ? game.checkpoints[game.checkpoints.length - 1] : null;
    game.state = cp ? Object.assign({}, cp.state) : P.initialState(LEVEL);
    game.prev = game.state;
    game.rot = game.prevRot = cp ? cp.rot : 0;
    game.tilt = game.prevTilt = cp ? cp.tilt : 0;
    game.holdIdx = 0;
    game.acc = 0;
    game.stepsThisAttempt = 0;
    game.phase = 'play';
    R.clearFx();
    R.resetCamera(game.state);
    $('pauseBtn').hidden = false;
    A.startMusic();
  }

  function die() {
    const s = game.state;
    game.phase = 'dead';
    game.deadTimer = DEATH_DELAY;
    R.explode(s.x + 0.5, s.y + (s.mode === 'ship' ? 0.3 : 0.5));
    A.stopMusic();
    A.sfx('death');
    if (!game.practice && !game.demo) saveBest(progressOf(s) * 100);
  }

  function win() {
    game.phase = 'won';
    A.stopMusic();
    A.sfx('finish');
    R.confetti();
    R.flash(0.5);
    if (!game.practice && !game.demo) saveBest(100);
    $('pauseBtn').hidden = true;
    $('winAttempts').textContent = 'Încercări: ' + game.attempt;
    $('winMode').textContent = game.demo ? 'Demo automat' : game.practice ? 'Mod antrenament' : '';
    $('winBest').textContent = game.best > 0 ? 'Cel mai bun (mod normal): ' + Math.floor(game.best) + '%' : '';
    showOverlay('win');
  }

  function playAgain() { anyGesture(); startGame(game.demo); }

  function saveBest(pct) {
    pct = Math.floor(pct);
    if (pct > game.best) { game.best = pct; lsSet(LS_BEST, String(pct)); }
  }

  function pause() {
    if (game.phase !== 'play' && game.phase !== 'dead') return;
    game.pausedFrom = game.phase;
    game.phase = 'paused';
    dropInput();
    A.pauseMusic();
    updatePauseMenu();
    showOverlay('pause');
  }
  function resume() {
    if (game.phase !== 'paused') return;
    hideOverlays();
    game.phase = game.pausedFrom || 'play';
    ignoreUntilRelease = true;      // clicul pe „Continuă" nu sare
    if (game.phase === 'play') A.resumeMusic();
  }

  function togglePractice() {
    if (game.demo) return;
    game.practice = !game.practice;
    game.checkpoints = [];
    hideOverlays();
    if (game.practice) {
      // intrăm în antrenament: continuăm de unde eram
      if (game.phase === 'paused') { game.phase = game.pausedFrom || 'play'; ignoreUntilRelease = true; if (game.phase === 'play') A.resumeMusic(); }
    } else {
      // ieșim din antrenament: încercare nouă, de la început
      beginAttempt();
    }
  }

  function placeCheckpoint() {
    if (!game.practice || game.phase !== 'play' || game.state.dead || game.state.won) return;
    game.checkpoints.push({ state: Object.assign({}, game.state), rot: game.rot, tilt: game.tilt });
    A.sfx('checkpoint');
  }
  function removeCheckpoint() {
    if (!game.practice || !game.checkpoints.length) return;
    game.checkpoints.pop();
    A.sfx('ui');
  }

  const progressOf = (s) => Math.max(0, Math.min(1, (s.x - (LEVEL.startX || 0)) / (LEVEL.finishX - (LEVEL.startX || 0))));

  // ─────────── un pas de simulare + efectele lui ───────────
  const objById = {};
  for (const o of LEVEL.objects) objById[o.id] = o;
  const ROT_STEP = V.ROT_SPEED * DT;

  function tick() {
    const s = game.state;
    const n = P.step(sim, s, inputFor(s));
    game.prev = s; game.state = n;
    game.stepsThisAttempt++;

    // rotația cubului: constantă în aer (180° pe salt), aliniere rapidă la 90° pe sol
    game.prevRot = game.rot;
    game.prevTilt = game.tilt;
    if (n.mode === 'cube') {
      if (!n.grounded) game.rot += ROT_STEP;
      else {
        const target = Math.round(game.rot / 90) * 90;
        game.rot += (target - game.rot) * Math.min(1, DT * 28);
        if (Math.abs(target - game.rot) < 0.5) game.rot = target;
      }
      game.tilt = 0;
    } else {
      const want = Math.atan2(n.vy, P.CONST.SPEED) * V.SHIP_TILT;
      game.tilt += (want - game.tilt) * Math.min(1, DT * 18);
      game.rot = 0;
    }
    if (n.mode !== s.mode) { game.prev = n; game.prevRot = game.rot; game.prevTilt = game.tilt; }

    const ev = n.ev;
    if (!ev) return;
    if (ev === 'jump') A.sfx('jump');
    else if (ev.startsWith('orb:')) {
      const o = objById[ev.slice(4)];
      if (o) { R.ring(o.x, o.y, V.ORB_COLOR, 1.5, 0.4); R.burst(o.x, o.y, 10, V.ORB_COLOR, 5, 0.4, 0.12); }
      R.flash(0.12, '255,225,74');
      A.sfx('orb');
    } else if (ev.startsWith('pad:')) {
      const o = objById[ev.slice(4)];
      if (o) { R.ring(o.x + 0.5, o.y + 0.1, V.PAD_COLOR, 1.4, 0.4); R.burst(o.x + 0.5, o.y + 0.2, 10, V.PAD_COLOR, 5, 0.4, 0.12); }
      R.flash(0.1, '255,210,58');
      A.sfx('pad');
    } else if (ev.startsWith('portal:')) {
      R.ring(n.x + 0.5, n.y + 0.3, V.PORTAL_A, 3, 0.6, 0.2);
      R.ring(n.x + 0.5, n.y + 0.3, V.PORTAL_B, 2, 0.5, 0.12);
      R.flash(0.35, '255,140,230');
      A.sfx('portal');
    } else if (ev === 'dead') die();
    else if (ev === 'won') win();
  }

  // ─────────── bucla ───────────
  let last = performance.now();
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (!(dt > 0)) dt = 0;
    if (dt > MAX_FRAME_DT) dt = MAX_FRAME_DT;
    update(dt);
    draw(dt);
    requestAnimationFrame(frame);
  }

  // avansează simularea cu dt secunde de timp real (prin acumulator)
  function update(dt) {
    if (game.phase === 'play') {
      game.acc += dt;
      while (game.acc >= DT && game.phase === 'play') { tick(); game.acc -= DT; }
      if (game.phase !== 'play') game.acc = 0;
    } else if (game.phase === 'dead') {
      game.deadTimer -= dt;
      if (game.deadTimer <= 0) beginAttempt();
    }
  }

  function draw(dt) {
    // interpolare între starea precedentă și cea curentă
    const a = game.phase === 'play' ? Math.min(1, game.acc / DT) : 1;
    const s = game.state, p0 = game.prev || s;
    const p = Object.assign({}, s, { x: p0.x + (s.x - p0.x) * a, y: p0.y + (s.y - p0.y) * a });
    R.frame(dt, {
      p, phase: game.phase === 'paused' ? game.pausedFrom : game.phase, frozen: game.phase === 'paused',
      rot: game.prevRot + (game.rot - game.prevRot) * a,
      tilt: game.prevTilt + (game.tilt - game.prevTilt) * a,
      used: s.used, attempt: game.attempt, practice: game.practice, demo: game.demo,
      checkpoints: game.practice ? game.checkpoints.map((c) => c.state) : null,
      hitboxes: game.hitboxes, progress: progressOf(s), muted: A.isMuted(),
    });
  }

  // Doar pentru teste: rulează `seconds` de joc în cadre de 1/60 s, fără requestAnimationFrame
  // (ex. când pagina e într-un tab ascuns și rAF e încetinit). Aceeași cale ca bucla normală.
  game.debugAdvance = function (seconds) {
    for (let t = 0; t < seconds - 1e-9; t += 1 / 60) update(Math.min(1 / 60, seconds - t));
    draw(0);
    return { phase: game.phase, step: game.state.step, x: game.state.x, y: game.state.y, attempt: game.attempt };
  };
  game.keys = keys;

  // ─────────── ecranele (DOM) ───────────
  const overlays = ['start', 'pause', 'win'];
  function showOverlay(name) { for (const o of overlays) $(o + 'Screen').hidden = o !== name; }
  function hideOverlays() { for (const o of overlays) $(o + 'Screen').hidden = true; }
  function updatePauseMenu() {
    $('practiceBtn').textContent = game.practice ? 'Ieși din antrenament (C)' : 'Mod antrenament (C)';
    $('practiceBtn').hidden = game.demo;
    $('pauseInfo').textContent = 'Încercarea ' + game.attempt + ' · ' + Math.floor(progressOf(game.state) * 100) + '%';
  }
  function updateMuteButton() {
    const m = A.isMuted();
    $('muteBtn').textContent = m ? 'Sunet: oprit (M)' : 'Sunet: pornit (M)';
    $('menuMuteLbl').textContent = m ? 'Sunet: oprit' : 'Sunet: pornit';
    $('menuMuteBtn').classList.toggle('off', m);
    $('menuMuteBtn').setAttribute('aria-pressed', String(m));
  }
  function updateStartScreen() {
    const b = game.best > 0 ? Math.floor(game.best) : 0;
    $('bestWrap').hidden = !b;
    $('startBest').textContent = b + '%';
    $('bestBar').style.width = Math.min(100, b) + '%';
  }
  function toMenu() {
    A.stopMusic();
    game.phase = 'start'; game.demo = false; game.practice = false; game.checkpoints = [];
    game.state = game.prev = P.initialState(LEVEL);
    game.rot = game.prevRot = 0; game.tilt = game.prevTilt = 0;
    R.clearFx(); R.resetCamera(game.state);
    $('pauseBtn').hidden = true;
    updateStartScreen();
    showOverlay('start');
  }
  // butoanele nu trebuie să rămână cu focus (Space pe un buton focusat l-ar apăsa din nou)
  function onBtn(id, fn) {
    $(id).addEventListener('click', (e) => { e.stopPropagation(); anyGesture(); A.sfx('ui'); e.currentTarget.blur(); fn(); });
    $(id).addEventListener('pointerdown', (e) => e.stopPropagation());
  }
  $('startScreen').addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    anyGesture();
    e.preventDefault();
    startGame(false);
  });
  onBtn('playBtn', () => startGame(false));
  onBtn('practiceStartBtn', () => { startGame(false); togglePractice(); });
  onBtn('demoBtn', () => startGame(true));
  onBtn('menuMuteBtn', () => { A.toggleMute(); updateMuteButton(); });
  $('origLink').addEventListener('pointerdown', (e) => e.stopPropagation());
  $('controls').addEventListener('pointerdown', (e) => e.stopPropagation());
  onBtn('resumeBtn', resume);
  onBtn('restartBtn', () => { hideOverlays(); beginAttempt(); });
  onBtn('practiceBtn', togglePractice);
  onBtn('menuBtn', toMenu);
  onBtn('muteBtn', () => { A.toggleMute(); updateMuteButton(); });
  onBtn('againBtn', playAgain);
  onBtn('winMenuBtn', toMenu);
  onBtn('pauseBtn', () => (game.phase === 'paused' ? resume() : pause()));

  // la redimensionare redesenăm imediat (nu așteptăm următorul cadru)
  window.addEventListener('resize', () => { R.resize(); draw(0); });
  window.addEventListener('orientationchange', () => setTimeout(() => { R.resize(); draw(0); }, 100));

  // ─────────── pornire ───────────
  updateMuteButton();
  updateStartScreen();
  let auto = false;
  try { auto = new URLSearchParams(window.location.search).get('auto') === '1'; } catch (e) { auto = /[?&]auto=1\b/.test(String(window.location.search)); }
  if (auto) startGame(true);
  else { R.resetCamera(game.state); showOverlay('start'); }
  draw(0);   // primul cadru imediat (fundalul apare și înainte de primul requestAnimationFrame)
  requestAnimationFrame((t) => { last = t; requestAnimationFrame(frame); });
})();
