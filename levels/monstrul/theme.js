// Tema nivelului „monstrul” — culori (game/render.js) + muzică (game/audio.js); formatul: vezi game/themes.js.
// Doar pentru joc: nu schimbă soluția. Se încarcă din index.html (blocul generat de tools/levels.js).
// Re minor, galop, mai tare — castel violet cu navă verde-fantomă.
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
      hueCube: 275, hueShip: 160, bgSat: 55,
      groundLine: 'rgba(255,228,205,0.95)',
      blockFillTop: '#1c0e30', blockFillBottom: '#0a0516',
      blockLine: '#d6a8ff',
      portalWave: '#3dffb0',
    },
    music: {
      bpm: 120,
      // Re minor: Dm – Bb – Gm – A
      bass: [73.42, 58.27, 49.00, 55.00],
      bassMul: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 2, 1],
      bassWave: 'sawtooth', bassLp: 700,
      arp: [R(['D4', 'F4', 'A4', 'D5']), R(['Bb3', 'D4', 'F4', 'Bb4']), R(['G3', 'Bb3', 'D4', 'G4']), R(['A3', 'C#4', 'E4', 'A4'])],
      arpPat: [0, 1, 2, 1, 3, 2, 1, 2, 0, 1, 2, 3, 2, 1, 3, 2],
      arpRest: [4, 12],
      arpWave: 'sawtooth', arpDelay: 2, arpFb: 0.4,
      lead: [
        bar({ 0: 'A4', 3: 'D5', 6: 'F5', 8: 'E5', 10: 'D5', 14: 'A4' }),
        bar({ 0: 'D5', 3: 'F5', 6: 'Bb5', 8: 'A5', 10: 'F5', 14: 'D5' }),
        bar({ 0: 'G4', 3: 'Bb4', 6: 'D5', 8: 'G5', 10: 'F5', 12: 'D5' }),
        bar({ 0: 'C#5', 2: 'E5', 4: 'A5', 8: 'G5', 10: 'E5', 12: 'C#5', 14: 'A4' }),
      ],
      leadWave: 'sawtooth', leadVol: 0.045,
      drums: { kick: [0, 3, 8, 11], hat: [0, 2, 4, 6, 8, 10, 12, 14], clap: [4, 12] },
    },
  };

  root.TUDASH_THEMES = root.TUDASH_THEMES || {};
  root.TUDASH_THEMES['monstrul'] = THEME;
  if (typeof module !== 'undefined' && module.exports) module.exports = THEME;
})(typeof window !== 'undefined' ? window : globalThis);
