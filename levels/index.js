// Lista nivelurilor din joc (doar cele construite: au level.js + solution.js generate).
// Ordinea în meniu = câmpul `order` (nu slug-ul). Pentru un nivel nou: vezi docs/desen-in-nivel.md, secțiunea 0.
//   slug      numele folderului din levels/ (și cheia din window.LEVELS / window.SOLUTIONS)
//   name      numele afișat jucătorului (la fel ca `name` din levels/<slug>/mods.js)
//   order     poziția în meniul „Alege nivelul"
//   drawings  pozele desenelor, față de rădăcina proiectului
(function (root) {
  const LEVEL_INDEX = [
    { slug: 'nivel-1', name: 'Nivelul 1', order: 1, drawings: ['drawings/nivel_1_a.jpeg', 'drawings/nivel_1_b.jpeg'] },
    { slug: 'nivel-2', name: 'Nivelul 2', order: 2, drawings: ['drawings/nivel_2_a.jpeg', 'drawings/nivel_2_b.jpeg'] },
    { slug: 'nivel-3', name: 'Nivelul 3', order: 3, drawings: ['drawings/nivel_3_a.jpeg', 'drawings/nivel_3_b.jpeg'] },
  ];
  root.LEVEL_INDEX = LEVEL_INDEX;
  if (typeof module !== 'undefined' && module.exports) module.exports = LEVEL_INDEX;
})(typeof window !== 'undefined' ? window : globalThis);
