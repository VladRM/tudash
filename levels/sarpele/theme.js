// Tema nivelului „sarpele” — culori (game/render.js) + muzică (game/audio.js); formatul: vezi game/themes.js.
// Doar pentru joc: nu schimbă soluția. Se încarcă din index.html (blocul generat de tools/levels.js).
// Mi frigic (dominant), 124 BPM — fermecătorul de șerpi; junglă verde cu accent auriu.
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
      // verde de junglă adânc (cub), verde-gălbui de frunziș (navă/val); accent auriu pe linii
      hueCube: 135, hueShip: 78, bgSat: 52,
      groundLine: 'rgba(255,214,110,0.95)',
      blockFillTop: '#0b2412', blockFillBottom: '#030c06',
      blockLine: '#ffc857',
      portalWave: '#ffae2b',
    },
    music: {
      bpm: 124,
      // Mi frigic dominant (E–F–G#–A–B–C–D): bordon pe E care alunecă pe F (secunda mică)
      bass: [82.41, 87.31, 82.41, 87.31],
      bassMul: [1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 0, 2, 1],
      bassWave: 'sawtooth', bassLp: 520,
      // arpegii cu secunda mărită F–G#
      arp: [R(['E4', 'G#4', 'B4', 'E5']), R(['F4', 'G#4', 'C5', 'F5']), R(['E4', 'F4', 'G#4', 'B4']), R(['D4', 'F4', 'G#4', 'B4'])],
      arpPat: [0, 1, 2, 1, 3, 2, 1, 2, 0, 1, 2, 3, 2, 1, 3, 1],
      arpRest: [3, 7, 11],
      arpWave: 'triangle', arpDelay: 3, arpFb: 0.38,
      // melodie șerpuitoare cu ornamente (E–F–G#, apoi D–C–B–A)
      lead: [
        bar({ 0: 'E5', 1: 'F5', 2: 'G#5', 4: 'F5', 5: 'E5', 6: 'F5', 8: 'B5', 10: 'G#5', 12: 'F5', 14: 'E5' }),
        bar({ 0: 'F5', 1: 'G#5', 2: 'F5', 4: 'C6', 6: 'B5', 7: 'G#5', 8: 'F5', 10: 'E5', 12: 'F5', 14: 'G#5' }),
        bar({ 0: 'G#5', 2: 'A5', 3: 'G#5', 4: 'F5', 6: 'E5', 8: 'F5', 9: 'G#5', 10: 'B5', 12: 'A5', 14: 'G#5' }),
        bar({ 0: 'B5', 2: 'C6', 3: 'B5', 4: 'G#5', 6: 'F5', 8: 'D5', 9: 'E5', 10: 'F5', 12: 'E5', 14: 'E5' }),
      ],
      leadWave: 'sawtooth', leadVol: 0.04,
      // darbuka: doum (kick) – tek (clap) – ka (hat)
      drums: { kick: [0, 3, 8, 10], hat: [2, 5, 6, 9, 11, 13, 14], clap: [4, 12] },
    },
  };

  root.TUDASH_THEMES = root.TUDASH_THEMES || {};
  root.TUDASH_THEMES['sarpele'] = THEME;
  if (typeof module !== 'undefined' && module.exports) module.exports = THEME;
})(typeof window !== 'undefined' ? window : globalThis);
