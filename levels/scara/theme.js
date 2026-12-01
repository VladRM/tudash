// Tema nivelului „scara” — culori (game/render.js) + muzică (game/audio.js); formatul: vezi game/themes.js.
// Doar pentru joc: nu schimbă soluția. Se încarcă din index.html (blocul generat de tools/levels.js).
// Major, luminos, mai lent — verde-turcoaz de zi, apus roz pe navă.
(function (root) {
  'use strict';

  // „C#4" -> Hz (A4 = 440)
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function n(name) {
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
    const s = SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (parseInt(m[3], 10) + 1) * 12;
    return 440 * Math.pow(2, (s - 69) / 12);
  }
  const R = (a) => a.map(n);
  // melodie rară { pas: notă } -> 16 valori
  function bar(map) {
    const out = new Array(16).fill(0);
    for (const k in map) out[+k] = n(map[k]);
    return out;
  }

  const THEME = {
    colors: {
      hueCube: 168, hueShip: 335, bgSat: 58,
      groundLine: 'rgba(225,255,242,0.95)',
      blockFillTop: '#0a2b2a', blockFillBottom: '#041413',
      blockLine: '#9cffe0',
      portalWave: '#ffe14a',
    },
    music: {
      bpm: 112,
      // Do major: C – G – Am – F
      bass: [65.41, 49.00, 55.00, 43.65],
      bassMul: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 2, 0],
      bassWave: 'triangle', bassLp: 900,
      arp: [R(['C4', 'E4', 'G4', 'C5']), R(['B3', 'D4', 'G4', 'B4']), R(['A3', 'C4', 'E4', 'A4']), R(['A3', 'C4', 'F4', 'A4'])],
      arpPat: [0, 1, 2, 3, 2, 1, 2, 1, 0, 1, 2, 3, 2, 3, 2, 1],
      arpRest: [7, 15],
      arpWave: 'triangle', arpDelay: 3, arpFb: 0.3,
      lead: [
        bar({ 0: 'E5', 3: 'G5', 6: 'E5', 8: 'D5', 10: 'C5', 12: 'D5' }),
        bar({ 0: 'D5', 4: 'G5', 8: 'B4', 10: 'D5', 12: 'G5' }),
        bar({ 0: 'C5', 3: 'E5', 6: 'A5', 8: 'G5', 10: 'E5', 12: 'C5' }),
        bar({ 0: 'A4', 4: 'C5', 8: 'F5', 10: 'E5', 12: 'D5', 14: 'C5' }),
      ],
      leadWave: 'square', leadVol: 0.05,
      drums: { kick: [0, 8, 10], hat: [2, 6, 10, 14], clap: [4, 12] },
    },
  };

  root.TUDASH_THEMES = root.TUDASH_THEMES || {};
  root.TUDASH_THEMES['scara'] = THEME;
  if (typeof module !== 'undefined' && module.exports) module.exports = THEME;
})(typeof window !== 'undefined' ? window : globalThis);
