// GENERAT de tools/levels.js (la finalul lui tools/build_level.js și tools/solve.js) — nu edita de mână.
// Toate nivelurile din levels/, și ciornele. Ordinea și numele vin din levels/<slug>/mods.js (`order`, `title`).
//   slug      numele folderului din levels/ (și cheia din window.LEVELS / window.SOLUTIONS / window.TUDASH_THEMES)
//   name      numele afișat jucătorului: `title` din mods.js sau „Nivelul <locul în meniu>” (ciornă: slug-ul)
//   order     poziția în meniul „Alege nivelul” (null = ciornă)
//   drawings  pozele desenelor, față de rădăcina proiectului (images[].src din transcription.js)
//   draft     true = ciornă: nu apare în joc (nici în index.html), doar în unelte (ex. tools/tracer.html)
(function (root) {
  const LEVEL_INDEX = [
    { slug: 'monstrul', name: 'Nivelul 1', order: 1, drawings: ['drawings/monstrul_a.jpeg', 'drawings/monstrul_b.jpeg'], draft: false },
    { slug: 'scara', name: 'Nivelul 2', order: 2, drawings: ['drawings/scara_a.jpeg', 'drawings/scara_b.jpeg'], draft: false },
    { slug: 'candelabrul', name: 'Nivelul 3', order: 3, drawings: ['drawings/candelabrul_a.jpeg', 'drawings/candelabrul_b.jpeg'], draft: false },
    { slug: 'sarpele', name: 'Nivelul 4', order: 4, drawings: ['drawings/sarpele_a.jpeg', 'drawings/sarpele_b.jpeg'], draft: false },
  ];
  root.LEVEL_INDEX = LEVEL_INDEX;
  if (typeof module !== 'undefined' && module.exports) module.exports = LEVEL_INDEX;
})(typeof window !== 'undefined' ? window : globalThis);
