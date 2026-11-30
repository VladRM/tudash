/* audio.js - modul audio procedural pentru jocul "Tudash".
 * Fara fisiere audio, fara librarii: totul din oscilatoare + zgomot (WebAudio).
 * Muzica e data-driven: datele (bpm, acorduri, arpegiu, tobe) vin din game/themes.js (campul `music`).
 * API: window.GDAudio = { unlock, startMusic, stopMusic, pauseMusic, resumeMusic,
 *                         setTheme, sfx, toggleMute, isMuted, setMuted }
 *   setTheme(music)      alege muzica (daca ruleaza deja, o reporneste curat pe cea noua)
 *   startMusic([music])  porneste bucla (optional cu alta muzica)
 */
(function () {
  'use strict';

  var MUTE_KEY = 'tudash.muted';
  var BEAT = 60 / 130;          // durata unui timp (s) — se reseteaza din muzica aleasa
  var STEP = BEAT / 4;          // 16-th note
  var LOOKAHEAD = 0.12;         // cat de departe programam (s)
  var TICK_MS = 25;

  var AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);

  // ---- stare mute (citita la incarcare) ----
  var muted = false;
  try {
    // migrare (o singură dată) de la cheia veche, de când jocul avea un singur nivel
    var old = localStorage.getItem('nivelulDinDesen.muted');
    if (localStorage.getItem(MUTE_KEY) == null && old != null) localStorage.setItem(MUTE_KEY, old);
    muted = localStorage.getItem(MUTE_KEY) === '1';
  } catch (e) { muted = false; }

  // ---- stare audio ----
  var ctx = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null;
  var arpDelay = null, arpFb = null, arpOut = null;
  var M0 = null;        // muzica aleasa cu setTheme (null = implicita din TUDASH_THEMES.default)

  // ---- stare scheduler ----
  var timer = null;
  var nextTime = 0;     // momentul urmatorului pas de 16-th
  var stepIdx = 0;      // pas absolut in loop (0..63 = 4 masuri)
  var musicGen = null;  // gain-ul curent al buclei (pentru fade-out)
  var paused = false;

  // ---- muzica curenta (normalizata din theme.music; vezi game/themes.js) ----
  var M = null;
  var loopSteps = 64;   // lungimea buclei in pasi de 16-th (masuri * 16)

  function themesDefault() {
    var T = window.TUDASH_THEMES;
    return T && T.default && T.default.music;
  }

  // completeaza valorile lipsa si pregateste cautarile (liste de pasi -> seturi)
  function normalize(m) {
    m = m || themesDefault();
    if (!m || !m.bass || !m.arp) return null;
    function set(list) { var o = {}; (list || []).forEach(function (k) { o[k] = true; }); return o; }
    var d = m.drums || {};
    return {
      bpm: m.bpm || 130,
      bass: m.bass, arp: m.arp,
      bassMul: m.bassMul || [1, 0, 1, 0, 1, 0, 2, 0, 1, 0, 1.5, 0, 1, 0, 2, 0],
      bassWave: m.bassWave || 'sawtooth', bassLp: m.bassLp || 600,
      arpPat: m.arpPat || [0, 1, 2, 3, 2, 1, 3, 2, 0, 1, 2, 3, 2, 1, 3, 2],
      arpRest: set(m.arpRest),
      arpWave: m.arpWave || 'square', arpDelay: m.arpDelay || 3, arpFb: m.arpFb != null ? m.arpFb : 0.35,
      lead: m.lead || null, leadWave: m.leadWave || 'square', leadVol: m.leadVol || 0.05,
      kick: set(d.kick || [0, 4, 8, 12]), hat: set(d.hat || [2, 6, 10, 14]), clap: set(d.clap || [4, 12])
    };
  }

  function applyMusic(m) {
    M = normalize(m);
    if (!M) return;
    BEAT = 60 / M.bpm;
    STEP = BEAT / 4;
    loopSteps = M.bass.length * 16;
    if (arpDelay) {
      arpDelay.delayTime.value = STEP * M.arpDelay;
      arpFb.gain.value = M.arpFb;
    }
  }

  function hasCtx() { return !!ctx; }

  // ---------------- initializare ----------------
  function init() {
    if (ctx || !AC) return;
    try {
      ctx = new AC();
    } catch (e) { ctx = null; return; }

    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 20;
    comp.ratio.value = 6;
    comp.attack.value = 0.005;
    comp.release.value = 0.15;

    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(comp);
    comp.connect(ctx.destination);

    musicBus = ctx.createGain();
    musicBus.gain.value = 0.6;
    musicBus.connect(master);

    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.9;
    sfxBus.connect(master);

    // un singur buffer de zgomot partajat (2 s)
    var len = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // delay cu feedback pentru arpegiu (creat o singura data)
    arpOut = ctx.createGain();
    arpOut.gain.value = 1;
    arpDelay = ctx.createDelay(1.0);
    arpDelay.delayTime.value = STEP * 3; // implicit 3 sferturi de 16-th = ritm punctat (se regleaza din muzica)
    arpFb = ctx.createGain();
    arpFb.gain.value = 0.35;
    var wet = ctx.createGain();
    wet.gain.value = 0.4;
    arpOut.connect(arpDelay);
    arpDelay.connect(arpFb);
    arpFb.connect(arpDelay);
    arpDelay.connect(wet);
    wet.connect(musicBus);
    arpOut.connect(musicBus); // semnal uscat
    applyMusic(M0);
  }

  function unlock() {
    try {
      init();
      if (ctx && ctx.state === 'suspended') {
        var p = ctx.resume();
        if (p && p.catch) p.catch(function () {});
      }
    } catch (e) { /* ignorat */ }
  }

  // ---------------- helperi de sunet ----------------
  // Conecteaza o sursa la dest si o deconecteaza la final (fara scurgeri de noduri).
  function cleanup(src, nodes) {
    src.onended = function () {
      try { src.disconnect(); } catch (e) {}
      for (var i = 0; i < nodes.length; i++) { try { nodes[i].disconnect(); } catch (e2) {} }
    };
  }

  function osc(type, freq, t, dur, vol, dest, opts) {
    opts = opts || {};
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    var nodes = [g];
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (opts.freqEnd) o.frequency.exponentialRampToValueAtTime(opts.freqEnd, t + dur);
    var attack = opts.attack || 0.004;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    var last = o;
    o.connect(g);
    if (opts.lp) {
      var f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(opts.lp, t);
      if (opts.lpEnd) f.frequency.exponentialRampToValueAtTime(opts.lpEnd, t + dur);
      f.Q.value = opts.q || 1;
      o.disconnect(); o.connect(f); f.connect(g);
      nodes.push(f);
    }
    g.connect(dest);
    cleanup(o, nodes);
    o.start(t);
    o.stop(t + dur + 0.02);
    return o;
  }

  function noise(t, dur, vol, dest, filterType, f0, f1, q) {
    var s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    var f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    f.Q.value = q || 1;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.01, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest);
    cleanup(s, [f, g]);
    // offset aleator in buffer ca sa nu sune identic de fiecare data
    s.start(t, Math.random() * 1.0, dur + 0.02);
    return s;
  }

  // ---------------- instrumente muzicale ----------------
  function kick(t, dest) {
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(1.0, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    o.connect(g); g.connect(dest);
    cleanup(o, [g]);
    o.start(t); o.stop(t + 0.3);
  }

  function hat(t, dest) {
    noise(t, 0.05, 0.28, dest, 'highpass', 7500, 0, 0.7);
  }

  function clap(t, dest) {
    // 3 mini-lovituri rapide + coada
    noise(t, 0.02, 0.5, dest, 'bandpass', 1500, 0, 1.2);
    noise(t + 0.012, 0.02, 0.45, dest, 'bandpass', 1600, 0, 1.2);
    noise(t + 0.026, 0.14, 0.55, dest, 'bandpass', 1400, 0, 1.0);
  }

  function bass(t, freq, dur, dest) {
    osc(M.bassWave, freq, t, dur, 0.38, dest, { lp: M.bassLp, lpEnd: M.bassLp * 0.3, q: 4, attack: 0.006 });
  }

  function arpNote(t, freq, dest) {
    osc(M.arpWave, freq, t, STEP * 1.6, 0.07, dest, { lp: 3500, attack: 0.003 });
    osc('triangle', freq * 2, t, STEP * 1.2, 0.04, dest, { attack: 0.003 });
  }

  // programeaza un pas de 16-th la momentul t
  function scheduleStep(idx, t) {
    var nb = M.bass.length;
    var bar = Math.floor(idx / 16) % nb;
    var s = idx % 16;
    var dest = musicGen;

    if (M.kick[s]) kick(t, dest);
    if (M.hat[s]) hat(t, dest);
    if (M.clap[s]) clap(t, dest);

    // bas: radacina masurii x multiplicatorul pasului (0 = pauza)
    var mul = M.bassMul[s];
    if (mul) bass(t, M.bass[bar] * mul, STEP * 1.8, dest);

    // arpegiu pe 16-th, cu pauze
    if (!M.arpRest[s]) {
      arpNote(t, M.arp[bar % M.arp.length][M.arpPat[s]], arpOut);
    }

    // melodie (optionala)
    if (M.lead) {
      var lf = M.lead[bar % M.lead.length][s];
      if (lf) {
        osc(M.leadWave, lf, t, STEP * 2.4, M.leadVol, arpOut, { lp: 3800, attack: 0.008 });
      }
    }
  }

  function tick() {
    if (!ctx || !musicGen || paused || !M) return;
    while (nextTime < ctx.currentTime + LOOKAHEAD) {
      scheduleStep(stepIdx, nextTime);
      nextTime += STEP;
      stepIdx = (stepIdx + 1) % loopSteps;
    }
  }

  // ---------------- control muzica ----------------
  function killLoop(fade) {
    if (timer) { clearInterval(timer); timer = null; }
    var g = musicGen;
    musicGen = null;
    if (g && ctx) {
      try {
        var now = ctx.currentTime;
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(g.gain.value, now);
        g.gain.linearRampToValueAtTime(0, now + fade);
        // deconectam dupa fade + putin extra (notele deja programate sunt reduse la tacere)
        setTimeout(function () { try { g.disconnect(); } catch (e) {} }, (fade + 0.4) * 1000);
      } catch (e) { try { g.disconnect(); } catch (e2) {} }
    }
  }

  // alege muzica; daca bucla ruleaza (sau e in pauza), o inlocuieste curat (fara bucle suprapuse)
  function setTheme(music) {
    M0 = music || null;
    var had = !!musicGen, wasPaused = paused;
    applyMusic(M0);
    if (had) {
      startMusic();
      if (wasPaused) pauseMusic();
    }
  }

  function startMusic(music) {
    if (music) { M0 = music; }
    if (!ctx) return;
    try {
      applyMusic(M0);
      if (!M) return;
      killLoop(0.02);
      paused = false;
      musicGen = ctx.createGain();
      musicGen.gain.value = 1;
      musicGen.connect(musicBus);
      stepIdx = 0;
      nextTime = ctx.currentTime + 0.06;
      tick();
      timer = setInterval(tick, TICK_MS);
    } catch (e) { /* ignorat */ }
  }

  function stopMusic() {
    if (!ctx) return;
    try { paused = false; killLoop(0.05); } catch (e) {}
  }

  function pauseMusic() {
    if (!ctx || !musicGen || paused) return;
    try {
      paused = true;
      // oprim programarea si facem fade rapid; notele deja programate se sting
      var g = musicGen, now = ctx.currentTime;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(0, now + 0.05);
    } catch (e) {}
  }

  function resumeMusic() {
    if (!ctx || !musicGen || !paused) return;
    try {
      // continuam de la inceputul masurii curente (simplu si ramane pe ritm)
      stepIdx = stepIdx - (stepIdx % 16);
      var now = ctx.currentTime;
      musicGen.gain.cancelScheduledValues(now);
      musicGen.gain.setValueAtTime(1, now);
      nextTime = now + 0.06;
      paused = false;
      tick();
    } catch (e) {}
  }

  // ---------------- efecte sonore ----------------
  function sfx(name) {
    if (!ctx) return;
    try {
      var t = ctx.currentTime + 0.005;
      var d = sfxBus;
      switch (name) {
        case 'jump':
          osc('sine', 420, t, 0.05, 0.06, d, { freqEnd: 560 });
          break;
        case 'orb':
          osc('sine', 1320, t, 0.08, 0.35, d, { attack: 0.002 });
          osc('triangle', 1980, t, 0.06, 0.2, d, { attack: 0.002 });
          break;
        case 'pad':
          osc('square', 440, t, 0.12, 0.2, d, { freqEnd: 1100, lp: 3000, attack: 0.005 });
          break;
        case 'portal':
          noise(t, 0.4, 0.7, d, 'bandpass', 300, 4000, 3);
          osc('sine', 200, t, 0.4, 0.15, d, { freqEnd: 900 });
          break;
        case 'death':
          noise(t, 0.35, 0.7, d, 'lowpass', 5000, 300, 1);
          osc('square', 330, t, 0.35, 0.3, d, { freqEnd: 60, attack: 0.002 });
          osc('sawtooth', 165, t, 0.3, 0.2, d, { freqEnd: 40, attack: 0.002 });
          break;
        case 'finish':
          // arpegiu major C: C5 E5 G5 C6 E6 G6, apoi acord final
          var notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568.0];
          for (var i = 0; i < notes.length; i++) {
            osc('square', notes[i], t + i * 0.08, 0.25, 0.14, d, { lp: 4000 });
            osc('triangle', notes[i], t + i * 0.08, 0.3, 0.14, d);
          }
          var tf = t + notes.length * 0.08;
          [523.25, 659.25, 783.99, 1046.5].forEach(function (f) {
            osc('triangle', f, tf, 0.65, 0.16, d, { attack: 0.01 });
            osc('square', f, tf, 0.6, 0.06, d, { lp: 3000, attack: 0.01 });
          });
          break;
        case 'checkpoint':
          osc('sine', 880, t, 0.18, 0.25, d);
          osc('sine', 1318.5, t + 0.1, 0.3, 0.25, d);
          break;
        case 'ui':
          osc('square', 900, t, 0.025, 0.1, d, { lp: 3000, attack: 0.001 });
          break;
        default:
          break;
      }
    } catch (e) { /* ignorat */ }
  }

  // ---------------- mute ----------------
  function applyMute() {
    if (!ctx || !master) return;
    try {
      var now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(muted ? 0 : 0.5, now + 0.03);
    } catch (e) {}
  }

  function setMuted(b) {
    muted = !!b;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) {}
    applyMute();
  }

  function toggleMute() { setMuted(!muted); return muted; }
  function isMuted() { return muted; }

  window.GDAudio = {
    unlock: unlock,
    setTheme: setTheme,
    startMusic: startMusic,
    stopMusic: stopMusic,
    pauseMusic: pauseMusic,
    resumeMusic: resumeMusic,
    sfx: sfx,
    toggleMute: toggleMute,
    isMuted: isMuted,
    setMuted: setMuted
  };
})();
