/* themes.js — tema fiecărui nivel: culori (render.js) + muzică (audio.js).
 *
 * window.TUDASH_THEMES = { '<slug>': { colors, music }, default: { colors, music } }
 * Slug necunoscut (nivel fără temă) => `default` (= aspectul și muzica nivelului 3, cele originale).
 *
 * colors — suprascrie constantele V din render.js (toate opționale; ce lipsește rămâne ca în V):
 *   hueCube, hueShip     nuanța fundalului în secțiunea cub / navă (0–360)
 *   bgSat                saturația fundalului (%)
 *   groundLine           culoarea liniei de sol / tavan
 *   blockFillTop/Bottom  umplutura blocurilor;  blockLine = culoarea conturului (altfel derivată din nuanță)
 *   orb, pad, portalA, portalB, portalWave   accente (țepii, orburile și jucătorul rămân lizibile)
 *
 * music — datele muzicale pentru audio.js (bucla are bass.length măsuri, fiecare de 16 pași de 16-mi):
 *   bpm        tempo
 *   bass       rădăcina basului pe măsură (Hz);  bassMul = 16 multiplicatori pe pas (0 = pauză)
 *   bassWave, bassLp   forma de undă și filtrul basului
 *   arp        acordul arpegiului pe măsură (note în Hz);  arpPat = 16 indici în acord;  arpRest = pașii fără notă
 *   arpWave, arpDelay (în pași de 16-mi), arpFb
 *   lead       (opțional) melodie: pe măsură 16 valori (Hz sau 0);  leadWave, leadVol
 *   drums      { kick, hat, clap } = liste de pași (0–15) pe măsură
 */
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

  const THEMES = {
    // ── Nivelul 1: major, luminos, mai lent — verde-turcoaz de zi, apus roz pe navă ──
    'nivel-1': {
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
    },

    // ── Nivelul 2: re minor, galop, mai tare — castel violet cu navă verde-fantomă ──
    'nivel-2': {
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
    },

    // ── Nivelul 3 (originalul): indigo / magenta, la minor, 130 BPM ──
    'nivel-3': null, // = default (mai jos)

    default: {
      colors: { hueCube: 226, hueShip: 300 },
      music: {
        bpm: 130,
        // La minor: Am – F – C – G
        bass: [55.00, 43.65, 65.41, 49.00],
        bassMul: [1, 0, 1, 0, 1, 0, 2, 0, 1, 0, 1.5, 0, 1, 0, 2, 0],
        bassWave: 'sawtooth', bassLp: 600,
        arp: [
          [220.00, 261.63, 329.63, 440.00],
          [174.61, 220.00, 261.63, 349.23],
          [261.63, 329.63, 392.00, 523.25],
          [196.00, 246.94, 293.66, 392.00],
        ],
        arpPat: [0, 2, 1, 3, 2, 1, 3, 2, 0, 2, 1, 3, 1, 2, 3, 1],
        arpRest: [5, 13],
        arpWave: 'square', arpDelay: 3, arpFb: 0.35,
        drums: { kick: [0, 4, 8, 12], hat: [2, 6, 10, 14], clap: [4, 12] },
      },
    },
  };
  THEMES['nivel-3'] = THEMES.default;

  root.TUDASH_THEMES = THEMES;
  if (typeof module !== 'undefined' && module.exports) module.exports = THEMES;
})(typeof window !== 'undefined' ? window : globalThis);
