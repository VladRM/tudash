/* main.js — bucla jocului, intrările, fluxul (start / joc / moarte / pauză / final), modul
 * antrenament și demo-ul automat.
 *
 * Simularea: pas fix de 240 Hz (GDPhysics.step) cu acumulator; desenarea pe requestAnimationFrame,
 * cu interpolare între starea precedentă și cea curentă. Intrarea („butonul ținut") se citește
 * la fiecare pas de simulare.
 *
 * Nivelurile: toate cele din window.LEVELS (încărcate cu <script src> în blocul generat din index.html), în
 * ordinea din window.LEVEL_INDEX (levels/index.js, generat; câmpul `order`; ciornele, draft: true, nu apar).
 * Nivelul se alege pe ecranul de start („Alege nivelul") sau cu ?level=<slug>; ultimul ales e ținut minte
 * (localStorage 'tudash.level'). Slug-urile vechi trec prin SLUG_RENAMES.
 *
 * Pentru inspecție / teste: window.__game (stare, încercări, fază, slug, selectLevel etc.).
 */
(function () {
  'use strict';

  const P = window.GDPhysics;
  const A = window.GDAudio, V = window.GDRender.V;
  const DT = P.CONST.DT;
  const MAX_FRAME_DT = 0.1;          // goluri mari între cadre (tab inactiv etc.) se taie la 100 ms
  const DEATH_DELAY = 0.9;           // secunde până la reluarea automată
  const LS_LEVEL = 'tudash.level';               // ultimul nivel ales
  const lsBestKey = (slug) => 'tudash.best.' + slug;   // recordul (%) pe nivel, în modul normal

  const canvas = document.getElementById('game');
  const $ = (id) => document.getElementById(id);

  // ─────────── localStorage (orice acces poate arunca: mod privat, file:// etc.) ───────────
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* ignorăm */ } }
  // ─────────── slug-uri redenumite (ex. linkuri vechi ?level=nivel-1, recorduri salvate sub numele vechi) ───────────
  // Un slug nu se mai schimbă când se schimbă ordinea nivelurilor (ordinea = `order` din mods.js). Dacă totuși
  // redenumești un folder din levels/, adaugă aici o intrare nouă 'vechi': 'nou' (la final): recordurile, ultimul
  // nivel ales și linkurile vechi se mută singure, o singură dată pentru fiecare intrare.
  const SLUG_RENAMES = { 'nivel-1': 'monstrul', 'nivel-2': 'scara', 'nivel-3': 'candelabrul' };
  const LS_RENAMED = 'tudash.renamed';           // intrările din SLUG_RENAMES deja aplicate (slug-uri vechi, cu virgulă)
  function renamedSlug(slug) {                   // urmează lanțul de redenumiri (a -> b -> c)
    for (let i = 0; i < 10 && slug && Object.prototype.hasOwnProperty.call(SLUG_RENAMES, slug); i++) slug = SLUG_RENAMES[slug];
    return slug;
  }
  try {
    const lsDel = (k) => { try { window.localStorage.removeItem(k); } catch (e) { /* ignorăm */ } };
    const applied = (lsGet(LS_RENAMED) || '').split(',').filter(Boolean);
    if (!applied.length) {
      // migrările de dinainte de redenumire (pentru un browser care nu le-a rulat încă), în ordinea lor:
      // a) înainte era un singur nivel, cu recordul în 'nivelulDinDesen.best' (nivelul cu slug-ul 'nivel-3')
      if (lsGet(lsBestKey('nivel-3')) == null && lsGet('nivelulDinDesen.best') != null) lsSet(lsBestKey('nivel-3'), lsGet('nivelulDinDesen.best'));
      // b) nivelurile 1 și 2 și-au schimbat locurile (cel cu monstrul a devenit Nivelul 1), deci recordurile și
      //    ultimul nivel ales s-au mutat odată cu conținutul lor
      if (lsGet('tudash.swap12') == null) {
        const b1 = lsGet(lsBestKey('nivel-1')), b2 = lsGet(lsBestKey('nivel-2'));
        const put = (k, v) => { if (v == null) lsDel(k); else lsSet(k, v); };
        put(lsBestKey('nivel-1'), b2);
        put(lsBestKey('nivel-2'), b1);
        const last = lsGet(LS_LEVEL);
        if (last === 'nivel-1') lsSet(LS_LEVEL, 'nivel-2');
        else if (last === 'nivel-2') lsSet(LS_LEVEL, 'nivel-1');
        lsSet('tudash.swap12', '1');
      }
    }
    // redenumirile încă neaplicate: recordul trece la slug-ul nou (doar dacă acolo nu e deja unul), la fel ultimul nivel ales
    for (const from of Object.keys(SLUG_RENAMES)) {
      if (applied.includes(from)) continue;
      const to = SLUG_RENAMES[from], old = lsGet(lsBestKey(from));
      if (old != null) {
        if (lsGet(lsBestKey(to)) == null) lsSet(lsBestKey(to), old);
        lsDel(lsBestKey(from));
      }
      if (lsGet(LS_LEVEL) === from) lsSet(LS_LEVEL, to);
      applied.push(from);
      lsSet(LS_RENAMED, applied.join(','));
    }
  } catch (e) { /* ignorăm */ }
  const readBest = (slug) => Math.max(0, Math.min(100, Number(lsGet(lsBestKey(slug))) || 0));

  // ─────────── nivelurile ───────────
  // lista din levels/index.js (sortată după `order`), fără ciorne și doar cu nivelurile chiar încărcate (level.js
  // din blocul generat din index.html); nivelurile încărcate dar lipsă din index vin la final
  const LEVELS = window.LEVELS || {}, SOLUTIONS = window.SOLUTIONS || {};
  const INDEX = window.LEVEL_INDEX || [];
  const levelList = INDEX.filter((e) => !e.draft && e.order != null && LEVELS[e.slug]).slice().sort((a, b) => a.order - b.order)
    .map((e) => ({ slug: e.slug, name: e.name || LEVELS[e.slug].name || e.slug, order: e.order }));
  for (const slug of Object.keys(LEVELS)) {
    if (!levelList.some((e) => e.slug === slug) && !INDEX.some((e) => e.slug === slug && e.draft)) levelList.push({ slug, name: LEVELS[slug].name || slug, order: Infinity });
  }
  if (!levelList.length) throw new Error('Niciun nivel încărcat (window.LEVELS e gol) — vezi index.html.');

  // nivelul curent (se schimbă doar din meniu, cu selectLevel)
  let LEVEL, SOLUTION, sim, R, objById;

  // ─────────── starea jocului ───────────
  const game = {
    phase: 'start',        // 'start' | 'play' | 'dead' | 'paused' | 'won'
    pausedFrom: null,      // faza din care s-a intrat în pauză
    slug: null,            // nivelul curent (cheia din window.LEVELS)
    levelName: '',
    levels: levelList,     // [{ slug, name, order }] în ordinea din meniu
    state: null,
    prev: null,            // starea de la pasul precedent (pentru interpolare)
    attempt: 0,            // numărul încercării curente (1, 2, ...)
    practice: false,
    demo: false,
    checkpoints: [],       // [{ state, rot, tilt }]
    hitboxes: false,
    best: 0,               // cel mai bun % pe nivelul curent, în modul normal
    acc: 0,                // acumulatorul de timp al simulării
    deadTimer: 0,
    rot: 0, prevRot: 0,    // rotația cubului (grade, vizual)
    tilt: 0, prevTilt: 0,  // înclinarea navei (radiani, vizual)
    holdIdx: 0,            // cursor în SOLUTION.holds (demo)
    stepsThisAttempt: 0,
  };
  window.__game = game;    // pentru inspecție din consolă / teste automate

  // încarcă nivelul `slug`: simulator, randare, stare, record; puncte de control și încercări de la zero
  function setLevel(slug) {
    LEVEL = LEVELS[slug];
    SOLUTION = SOLUTIONS[slug] || null;
    sim = P.create(LEVEL);
    R = window.GDRender.create(canvas, LEVEL, sim);
    // muzica nivelului (culorile le ia renderer-ul din aceeași temă: levels/<slug>/theme.js sau `default` din game/themes.js)
    { const T = window.TUDASH_THEMES || {}; A.setTheme(((T[slug] || T.default || {}).music) || null); }
    objById = {};
    for (const o of LEVEL.objects) objById[o.id] = o;
    game.slug = slug;
    game.levelName = (levelList.find((e) => e.slug === slug) || {}).name || LEVEL.name || slug;
    game.best = readBest(slug);
    game.practice = false; game.demo = false; game.checkpoints = []; game.attempt = 0;
    game.state = game.prev = P.initialState(LEVEL);
    game.rot = game.prevRot = 0; game.tilt = game.prevTilt = 0;
    game.acc = 0; game.holdIdx = 0; game.stepsThisAttempt = 0;
    R.resetCamera(game.state);
  }
  // alegerea din meniu (doar pe ecranul de start); remember = ține minte alegerea
  function selectLevel(slug, remember) {
    if (!LEVELS[slug] || game.phase !== 'start') return false;
    if (slug !== game.slug) setLevel(slug);
    if (remember) lsSet(LS_LEVEL, slug);
    updateStartScreen();
    draw(0);
    return true;
  }
  game.selectLevel = (slug) => selectLevel(slug, true);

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
      if (!SOLUTION) return false;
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
        else if (game.phase === 'won' && c === 'Escape') toMenu();
        break;
      case 'ArrowLeft': case 'ArrowRight':
        // pe ecranul de start: nivelul anterior / următor
        if (game.phase === 'start') {
          const i = levelList.findIndex((e) => e.slug === game.slug) + (c === 'ArrowLeft' ? -1 : 1);
          if (i >= 0 && i < levelList.length) { selectLevel(levelList[i].slug, true); A.sfx('ui'); }
        }
        break;
      case 'KeyA': if (game.phase === 'start' && SOLUTION) startGame(true); break;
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
    game.demo = !!demo && !!SOLUTION;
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
    $('winLevel').textContent = game.levelName;
    $('winAttempts').textContent = 'Încercări: ' + game.attempt;
    $('winMode').textContent = game.demo ? 'Demo automat' : game.practice ? 'Mod antrenament' : '';
    $('winBest').textContent = game.best > 0 ? 'Cel mai bun (mod normal): ' + Math.floor(game.best) + '%' : '';
    showOverlay('win');
  }

  function playAgain() { anyGesture(); startGame(game.demo); }

  function saveBest(pct) {
    pct = Math.floor(pct);
    if (pct > game.best) { game.best = pct; lsSet(lsBestKey(game.slug), String(pct)); }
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
      // valul: vârful arată exact direcția de mers (±45° sau 0 când alunecă), cu o tranziție foarte scurtă
      const wave = n.mode === 'wave';
      const want = Math.atan2(n.vy, P.CONST.SPEED) * (wave ? 1 : V.SHIP_TILT);
      game.tilt += (want - game.tilt) * Math.min(1, DT * (wave ? 60 : 18));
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
      R.ring(n.x + 0.5, n.y + 0.3, ev === 'portal:wave' ? (V.PORTAL_WAVE || V.PORTAL_A) : V.PORTAL_A, 3, 0.6, 0.2);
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
      hitboxes: game.hitboxes, progress: progressOf(s), muted: A.isMuted(), levelName: game.levelName,
    });
  }

  // Doar pentru teste: rulează `seconds` de joc în cadre de 1/60 s, fără requestAnimationFrame
  // (ex. când pagina e într-un tab ascuns și rAF e încetinit). Aceeași cale ca bucla normală: update + draw pe
  // fiecare cadru (camera și efectele se mișcă la fel ca în joc — altfel camera rămâne în urmă).
  game.debugAdvance = function (seconds) {
    for (let t = 0; t < seconds - 1e-9; t += 1 / 60) { const d = Math.min(1 / 60, seconds - t); update(d); draw(d); }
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
    $('pauseInfo').textContent = game.levelName + ' · Încercarea ' + game.attempt + ' · ' + Math.floor(progressOf(game.state) * 100) + '%';
  }
  function updateMuteButton() {
    const m = A.isMuted();
    $('muteBtn').textContent = m ? 'Sunet: oprit (M)' : 'Sunet: pornit (M)';
    $('menuMuteLbl').textContent = m ? 'Sunet: oprit' : 'Sunet: pornit';
    $('menuMuteBtn').classList.toggle('off', m);
    $('menuMuteBtn').setAttribute('aria-pressed', String(m));
  }
  // „Alege nivelul": câte un card pe nivel (nume, record, bifă dacă e terminat)
  const levelBtns = {};
  function buildLevelPicker() {
    const box = $('levelList');
    for (const e of levelList) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lvl';
      b.setAttribute('role', 'radio');
      b.innerHTML = '<span class="lvl-check" aria-hidden="true">✓</span><span class="lvl-name"></span>' +
        '<span class="bar"><i></i></span><span class="lvl-best"></span>';
      b.querySelector('.lvl-name').textContent = e.name;
      b.addEventListener('click', (ev) => { ev.stopPropagation(); anyGesture(); A.sfx('ui'); ev.currentTarget.blur(); selectLevel(e.slug, true); });
      b.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      box.appendChild(b);
      levelBtns[e.slug] = b;
    }
  }
  function updateStartScreen() {
    for (const e of levelList) {
      const b = levelBtns[e.slug];
      if (!b) continue;
      const best = e.slug === game.slug ? Math.floor(game.best) : Math.floor(readBest(e.slug));
      const sel = e.slug === game.slug;
      b.classList.toggle('sel', sel);
      b.classList.toggle('done', best >= 100);
      b.setAttribute('aria-checked', String(sel));
      b.querySelector('.bar i').style.width = Math.min(100, best) + '%';
      b.querySelector('.lvl-best').textContent = best >= 100 ? 'Terminat!' : best > 0 ? 'Record: ' + best + '%' : 'Nejucat încă';
    }
    $('demoBtn').disabled = !SOLUTION;
    $('origLink').href = 'mockup.html?level=' + encodeURIComponent(game.slug);
  }
  function toMenu() {
    A.stopMusic();
    game.phase = 'start'; game.demo = false; game.practice = false; game.checkpoints = []; game.attempt = 0;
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
  // nivelul: ?level=<slug> > ultimul ales > primul din listă
  let auto = false, urlLevel = null;
  try {
    const q = new URLSearchParams(window.location.search);
    auto = q.get('auto') === '1';
    urlLevel = renamedSlug(q.get('level'));   // linkurile cu slug-uri vechi merg mai departe
  } catch (e) { auto = /[?&]auto=1\b/.test(String(window.location.search)); }
  if (urlLevel && !LEVELS[urlLevel]) console.warn('Tudash: nivel necunoscut în ?level=: ' + urlLevel);
  const saved = renamedSlug(lsGet(LS_LEVEL));
  setLevel(LEVELS[urlLevel] ? urlLevel : LEVELS[saved] ? saved : levelList[0].slug);
  buildLevelPicker();
  updateMuteButton();
  updateStartScreen();
  if (auto && SOLUTION) startGame(true);
  else { R.resetCamera(game.state); showOverlay('start'); }
  draw(0);   // primul cadru imediat (fundalul apare și înainte de primul requestAnimationFrame)
  requestAnimationFrame((t) => { last = t; requestAnimationFrame(frame); });
})();
