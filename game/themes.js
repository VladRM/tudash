/* themes.js — tema implicită (`default`) + formatul temelor: culori (render.js) + muzică (audio.js).
 *
 * window.TUDASH_THEMES = { '<slug>': { colors, music }, default: { colors, music } }
 * Tema unui nivel stă în levels/<slug>/theme.js (încărcat din index.html înaintea acestui fișier; vezi blocul
 * generat de tools/levels.js) și se înregistrează singură în window.TUDASH_THEMES['<slug>'].
 * Nivel fără theme.js => `default` (= aspectul și muzica nivelului „candelabrul”, cele originale).
 * Lipsă `music` (sau music: null) => muzica implicită; lipsă `colors` => culorile implicite.
 *
 * colors — suprascrie constantele V din render.js (toate opționale; ce lipsește rămâne ca în V):
 *   hueCube, hueShip     nuanța fundalului în secțiunea cub / navă (0–360)
 *   bgSat                saturația fundalului (%)
 *   groundLine           culoarea liniei de sol / tavan
 *   blockFillTop/Bottom  umplutura blocurilor;  blockLine = culoarea conturului (altfel derivată din nuanță)
 *   orb, pad, portalA, portalB, portalWave   accente (țepii, orburile și jucătorul rămân lizibile)
 *   snakeBody, snakeScale   șarpele (pereți cu skin 'snake', decor snake: 'head' / 'tail'): corpul și solzii / petele
 *   snakeBelly              burta (fâșia de pe partea dinspre culoar + marginea ei luminoasă, limita care omoară)
 *   snakeOutline, snakeEye  conturul șarpelui; irisul ochiului
 *   snakeMouth, snakeFang   gingiile + umbra din interiorul corpului; dinții (țepii din gura capului)
 *   chain                   zalele lanțurilor (decor cu style 'chain'); altfel derivată din nuanța fundalului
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

  const DEFAULT = {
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
  };

  // nu suprascriem temele nivelurilor deja înregistrate (levels/<slug>/theme.js se încarcă înainte)
  const THEMES = Object.assign(root.TUDASH_THEMES || {}, { default: DEFAULT });
  root.TUDASH_THEMES = THEMES;
  if (typeof module !== 'undefined' && module.exports) module.exports = THEMES;
})(typeof window !== 'undefined' ? window : globalThis);
