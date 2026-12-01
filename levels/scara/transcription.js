// Nivelul „scara” — transcrierea FIDELĂ a celor două desene (drawings/scara_a.jpeg, drawings/scara_b.jpeg;
// coordonate în pixeli din pozele originale 2048x1536).
// Nu conține nicio modificare de jucabilitate — acelea sunt în mods.js (aplicate de tools/build_level.js).
//
// Convenții:
//  - px: x crește spre dreapta, y crește în JOS (ca în poză).
//  - Conversia în blocuri de joc (y crește în SUS, podeaua = 0) se face cu toBlocks().
//  - Scara: 1 pătrățel al caietului = 1 bloc pe verticală. Pasul grilei, măsurat lângă desen:
//      foaia 1 (cub): 47.5 px; foaia 2 (navă): 45.5 px (poza e făcută puțin mai de departe).
//    Verificare: pe foaia 1 treptele urcă exact câte un pătrățel (2, 3, 4, 5 blocuri), rândul de blocuri
//    stă la 3–4, platforma de sus la 9 și acoperișul la 11; pe foaia 2 tavanul e la 26 de pătrățele de podea.
//  - pxPerBlockX = pxPerBlockY / 1.5: întindere orizontală UNIFORMĂ de 1.5× pe ambele foi (ca la nivelul „candelabrul”).
//    La 1:1 treptele sunt la 2 blocuri una de alta și urcă câte 1: un salt urcă 1 bloc abia după ~4 blocuri,
//    deci treptele nu se pot lua una câte una (fereastra ~0–50 ms); la fel golurile de 1 pătrățel dintre
//    șirurile de țepi. Cu 1.5× treptele și golurile devin comode. Prețul: un șir de țepi desenat pe 3
//    pătrățele devine 4 țepi la conversie (round(lățime)) — corectat în mods.js (cât a desenat Tudor).
//    În secțiunea navă întinderea doar face culoarul în formă de X mai lin.
//  - images[].src = calea pozei față de rădăcina proiectului.
//  - images[].mode = modul de joc al foii ('cube' | 'ship'). Pe o foaie 'ship', obiectele desenate lângă
//    tavan (la mai puțin de 0.8 blocuri de el) se lipesc de tavanul navei (shipBounds.ceiling din mods.js = 26).
//  - Finalul nivelului = marginea din dreapta a obiectului {kind:'portal', mode:'finish'} (linia hașurată
//    din capătul culoarului de pe foaia 2).
(function (root) {
  const PY1 = 47.5, PY2 = 45.5, STRETCH = 1.5;
  const images = [
    // foaia 1 începe la x = 5: primul obstacol (blocurile de pe podea, px 157) ajunge la x = 10 → 10 blocuri de elan
    { id: 'img1', src: 'drawings/scara_a.jpeg', mode: 'cube', widthPx: 2048, heightPx: 1536, floorPy: 1310, xOffset: 5, pxPerBlockX: PY1 / STRETCH, pxPerBlockY: PY1 },
    // foaia 2 continuă imediat după foaia 1 (5 + 2048 / 31.67 = 69.7 → 70), ca la nivelul „candelabrul”
    { id: 'img2', src: 'drawings/scara_b.jpeg', mode: 'ship', widthPx: 2048, heightPx: 1536, floorPy: 1445, xOffset: 70, pxPerBlockX: PY2 / STRETCH, pxPerBlockY: PY2 },
  ];

  // kind:
  //  block   {x1,x2,y1,y2}                      dreptunghi solid
  //  slab    {x1,x2,y}                          platformă subțire (linie) cu fața de sus la y
  //  spikes  {x1,x2,basePy,tipPy,count,dir}     grup de țepi desenați (count = câți a desenat copilul)
  //  orb     {cx,cy}                            inel/orb galben de săritură (cerculeț hașurat)
  //  pad     {x1,x2}                            pad galben de săritură (liniuța groasă de pe podea)
  //  portal  {x1,x2,y1,y2,mode}                 golul prin care intri (trecere în alt mod)
  //  line    {points:[[x,y],...]}               linie decorativă (tavan / dealuri)

  // Scările în 45° din foaia 2: fiecare treaptă = un bloc gros de un pătrățel + țepul desenat pe ea.
  //   t = [x1, x2, treaptaPy, varfPy]; sus = true → scară care atârnă din tavan (blocul e DEASUPRA liniei
  //   treptei, țepul atârnă sub ea); sus = false → scară care urcă din podea (blocul e SUB linie, țepul pe ea).
  function scara(prefix, nume, trepte, sus) {
    const out = [];
    trepte.forEach(([x1, x2, py, tip], i) => {
      const n = i + 1;
      out.push(sus
        ? { id: `${prefix}${n}`, img: 'img2', kind: 'block', x1, x2, y1: py - PY2, y2: py, note: `${nume} — treapta ${n}` }
        : { id: `${prefix}${n}`, img: 'img2', kind: 'block', x1, x2, y1: py, y2: Math.min(1445, py + PY2), note: `${nume} — treapta ${n}` });
      if (tip != null) {
        out.push({ id: `${prefix}${n}s`, img: 'img2', kind: 'spikes', dir: sus ? 'down' : 'up', x1, x2, basePy: py, tipPy: tip, count: 1,
          note: `${nume} — țepul ${sus ? 'de sub' : 'de pe'} treapta ${n}` });
      }
    });
    return out;
  }

  const objects = [
    // ───────────── IMAGINEA 1 — secțiunea CUB ─────────────
    { id: 'i1_blocks', img: 'img1', kind: 'block', x1: 157, x2: 397, y1: 1260, y2: 1310, note: 'Rândul de 5 blocuri de pe podea' },
    { id: 'i1_s1', img: 'img1', kind: 'spikes', dir: 'up', x1: 159, x2: 200, basePy: 1260, tipPy: 1208, count: 1, note: 'Țepul de pe primul bloc' },
    { id: 'i1_slab1', img: 'img1', kind: 'slab', x1: 443, x2: 490, y: 1217, note: 'Scara — treapta 1 (liniuță, la 2 pătrățele)' },
    { id: 'i1_slab2', img: 'img1', kind: 'slab', x1: 535, x2: 592, y: 1167, note: 'Scara — treapta 2 (la 3 pătrățele)' },
    { id: 'i1_slab3', img: 'img1', kind: 'slab', x1: 633, x2: 679, y: 1119, note: 'Scara — treapta 3 (la 4 pătrățele)' },
    { id: 'i1_slab4', img: 'img1', kind: 'slab', x1: 727, x2: 767, y: 1070, note: 'Scara — treapta 4 (la 5 pătrățele)' },
    { id: 'i1_row', img: 'img1', kind: 'block', x1: 775, x2: 1117, y1: 1115, y2: 1170, note: 'Rândul de 7 blocuri din aer (la 3–4 pătrățele)' },
    { id: 'i1_s2', img: 'img1', kind: 'spikes', dir: 'up', x1: 827, x2: 860, basePy: 1115, tipPy: 1070, count: 1, note: 'Țepul de pe blocul 2 al rândului din aer' },
    { id: 'i1_tri', img: 'img1', kind: 'spikes', dir: 'up', x1: 827, x2: 863, basePy: 1023, tipPy: 983, count: 1,
      note: 'Triunghiul mic, închis, care plutește chiar deasupra țepului de pe blocul 2 (ambiguu: țep în aer sau doar semn?)' },
    { id: 'i1_s3', img: 'img1', kind: 'spikes', dir: 'up', x1: 920, x2: 1053, basePy: 1115, tipPy: 1068, count: 3, note: 'Cei 3 țepi de pe blocurile 4–6 ale rândului din aer' },
    { id: 'i1_orb1', img: 'img1', kind: 'orb', cx: 1182, cy: 1048, note: 'Orb 1 (cerculeț plin, jos)' },
    { id: 'i1_orb2', img: 'img1', kind: 'orb', cx: 1283, cy: 958, note: 'Orb 2 (cerculeț plin, sus)' },
    { id: 'i1_plat', img: 'img1', kind: 'slab', x1: 1354, x2: 1954, y: 881, note: 'Platforma de sus (linie, la 9 pătrățele), până la poartă' },
    { id: 'i1_p1', img: 'img1', kind: 'spikes', dir: 'up', x1: 1400, x2: 1486, basePy: 881, tipPy: 831, count: 2, note: 'Platforma de sus — primii 2 țepi' },
    { id: 'i1_p2', img: 'img1', kind: 'spikes', dir: 'up', x1: 1528, x2: 1666, basePy: 881, tipPy: 830, count: 3, note: 'Platforma de sus — 3 țepi' },
    { id: 'i1_roof', img: 'img1', kind: 'block', x1: 1680, x2: 1983, y1: 764, y2: 787, note: 'Acoperișul de deasupra platformei (linie la 11 pătrățele), lipit de poartă' },
    { id: 'i1_p3', img: 'img1', kind: 'spikes', dir: 'up', x1: 1723, x2: 1870, basePy: 881, tipPy: 833, count: 4,
      note: 'Platforma de sus — 4 țepi sub acoperiș, desenați mult mai slab decât ceilalți (par șterși; acolo e șters și un cerculeț)' },
    { id: 'i1_portal', img: 'img1', kind: 'portal', mode: 'ship', x1: 1955, x2: 1983, y1: 787, y2: 881,
      note: 'Poarta hașurată dintre platformă și acoperiș = portal spre NAVĂ (aici începe secțiunea din imaginea 2)' },

    // ───────────── IMAGINEA 2 — secțiunea NAVĂ ─────────────
    { id: 'i2_ceiling', img: 'img2', kind: 'line', note: 'Tavanul (linia groasă de sus) — zona de zbor a navei are 26 de pătrățele',
      points: [[40, 258], [400, 264], [1000, 263], [1300, 261], [1600, 265], [1750, 267], [1970, 263]] },
    // stânga sus: țepi în tavan și doi stâlpi atârnați în formă de „h”
    { id: 'i2_c1', img: 'img2', kind: 'spikes', dir: 'down', x1: 97, x2: 194, basePy: 263, tipPy: 320, count: 2, note: 'Țepi în tavan (primii)' },
    { id: 'i2_h1a', img: 'img2', kind: 'block', x1: 191, x2: 247, y1: 263, y2: 504, note: 'Stâlpul atârnat 1 — piciorul lung' },
    { id: 'i2_h1as', img: 'img2', kind: 'spikes', dir: 'down', x1: 200, x2: 250, basePy: 504, tipPy: 538, count: 1, note: 'Stâlpul atârnat 1 — vârful piciorului lung' },
    { id: 'i2_h1arm', img: 'img2', kind: 'block', x1: 247, x2: 282, y1: 426, y2: 473, note: 'Stâlpul atârnat 1 — brațul' },
    { id: 'i2_h1b', img: 'img2', kind: 'block', x1: 282, x2: 332, y1: 426, y2: 514, note: 'Stâlpul atârnat 1 — piciorul scurt' },
    { id: 'i2_h1bs', img: 'img2', kind: 'spikes', dir: 'down', x1: 282, x2: 332, basePy: 514, tipPy: 570, count: 1, note: 'Stâlpul atârnat 1 — vârful piciorului scurt' },
    { id: 'i2_c2', img: 'img2', kind: 'spikes', dir: 'down', x1: 247, x2: 441, basePy: 263, tipPy: 310, count: 6, note: 'Țepi în tavan (între stâlpi)' },
    { id: 'i2_h2a', img: 'img2', kind: 'block', x1: 460, x2: 510, y1: 263, y2: 667, note: 'Stâlpul atârnat 2 — piciorul lung' },
    { id: 'i2_h2as', img: 'img2', kind: 'spikes', dir: 'down', x1: 460, x2: 505, basePy: 667, tipPy: 714, count: 1, note: 'Stâlpul atârnat 2 — vârful piciorului lung' },
    { id: 'i2_h2arm', img: 'img2', kind: 'block', x1: 510, x2: 551, y1: 557, y2: 604, note: 'Stâlpul atârnat 2 — brațul' },
    { id: 'i2_h2b', img: 'img2', kind: 'block', x1: 551, x2: 601, y1: 557, y2: 698, note: 'Stâlpul atârnat 2 — piciorul scurt' },
    { id: 'i2_h2bs', img: 'img2', kind: 'spikes', dir: 'down', x1: 551, x2: 601, basePy: 698, tipPy: 748, count: 1, note: 'Stâlpul atârnat 2 — vârful piciorului scurt' },
    { id: 'i2_c3', img: 'img2', kind: 'spikes', dir: 'down', x1: 516, x2: 597, basePy: 263, tipPy: 318, count: 2, note: 'Țepi în tavan (lângă stâlpul 2)' },
    // stânga jos: țepi pe podea și stâlpul din podea
    { id: 'i2_f1', img: 'img2', kind: 'spikes', dir: 'up', x1: 107, x2: 510, basePy: 1445, tipPy: 1406, count: 10, note: 'Țepi pe podea (unul din ei e desenat mai înalt)' },
    { id: 'i2_pL', img: 'img2', kind: 'block', x1: 416, x2: 466, y1: 1159, y2: 1244, note: 'Stâlpul din podea — căsuța din stânga (ridicată)' },
    { id: 'i2_pLs', img: 'img2', kind: 'spikes', dir: 'up', x1: 419, x2: 460, basePy: 1159, tipPy: 1112, count: 1, note: 'Stâlpul din podea — vârful căsuței din stânga' },
    { id: 'i2_pArm', img: 'img2', kind: 'block', x1: 466, x2: 510, y1: 1200, y2: 1244, note: 'Stâlpul din podea — brațul' },
    { id: 'i2_pR', img: 'img2', kind: 'block', x1: 510, x2: 563, y1: 1200, y2: 1445, note: 'Stâlpul din podea — piciorul înalt' },
    { id: 'i2_pRs', img: 'img2', kind: 'spikes', dir: 'up', x1: 516, x2: 554, basePy: 1200, tipPy: 1150, count: 1, note: 'Stâlpul din podea — vârful piciorului înalt' },

    // marele „X”: V-ul din tavan (coboară, fund drept, urcă) și Λ-ul din podea (urcă, vârf drept, coboară)
    ...scara('i2_vL', 'V-ul din tavan, brațul stâng', [
      [600, 643, 290, 363], [643, 690, 337, 403], [690, 733, 380, 430], [733, 780, 427, 473], [780, 827, 470, 523],
      [827, 873, 517, 567], [873, 917, 560, 613], [917, 963, 607, 653], [963, 1013, 653, 707], [1013, 1057, 697, 737],
      [1057, 1100, 743, 773],
    ], true),
    { id: 'i2_vBot', img: 'img2', kind: 'block', x1: 1100, x2: 1417, y1: 742, y2: 787, note: 'V-ul din tavan — fundul drept (peretele de sus al culoarului din mijloc)' },
    { id: 'i2_vBotS', img: 'img2', kind: 'spikes', dir: 'down', x1: 1100, x2: 1410, basePy: 787, tipPy: 808, count: 13, note: 'V-ul — țepii mărunți de sub fundul drept' },
    ...scara('i2_vR', 'V-ul din tavan, brațul drept', [
      [1417, 1460, 743, 777], [1460, 1507, 693, 737], [1507, 1550, 647, 690], [1550, 1597, 610, 663],
      [1597, 1648, 560, 613], [1648, 1690, 560, null], [1690, 1728, 516, 564], [1728, 1770, 480, 526],
      [1770, 1812, 428, 476], [1812, 1860, 388, 434], [1860, 1906, 340, 372],
    ], true),
    { id: 'i2_vEnd', img: 'img2', kind: 'block', x1: 1906, x2: 1967, y1: 263, y2: 288, note: 'Capătul scării V-ului, lipit de tavan (liniuța de sub tavan)' },

    ...scara('i2_aL', 'Λ-ul din podea, brațul stâng', [
      [603, 643, 1433, 1380], [643, 690, 1390, 1337], [690, 733, 1343, 1293], [733, 780, 1290, 1240], [780, 827, 1247, 1190],
      [827, 873, 1203, 1157], [873, 917, 1153, 1100], [917, 963, 1113, 1060], [963, 1007, 1067, 977], [1007, 1053, 1020, 957],
      [1053, 1100, 970, 913],
    ], false),
    { id: 'i2_aTop', img: 'img2', kind: 'block', x1: 1100, x2: 1417, y1: 923, y2: 968, note: 'Λ-ul din podea — vârful drept (peretele de jos al culoarului din mijloc)' },
    { id: 'i2_aTopS', img: 'img2', kind: 'spikes', dir: 'up', x1: 1100, x2: 1385, basePy: 923, tipPy: 903, count: 14, note: 'Λ-ul — țepii mărunți de pe vârful drept' },
    ...scara('i2_aR', 'Λ-ul din podea, brațul drept', [
      [1417, 1460, 970, 937], [1460, 1507, 1013, 967], [1507, 1553, 1060, 1013], [1553, 1600, 1103, 1067], [1600, 1643, 1157, 1103],
      [1643, 1690, 1197, 1163], [1690, 1733, 1247, 1190], [1733, 1783, 1290, 1240], [1783, 1827, 1340, 1283], [1827, 1877, 1383, 1340],
      [1877, 1923, 1420, 1373],
    ], false),

    // dreapta: culoarul continuă între două linii cu țepi mărunți, până la linia hașurată de final
    { id: 'i2_tUp', img: 'img2', kind: 'block', x1: 1553, x2: 1970, y1: 763, y2: 786, note: 'Culoarul din dreapta — linia de sus' },
    { id: 'i2_tUpS', img: 'img2', kind: 'spikes', dir: 'down', x1: 1557, x2: 1960, basePy: 786, tipPy: 806, count: 16, note: 'Culoarul din dreapta — țepii mărunți de sub linia de sus (cei din stânga desenați slab)' },
    { id: 'i2_tLo', img: 'img2', kind: 'block', x1: 1557, x2: 1970, y1: 920, y2: 943, note: 'Culoarul din dreapta — linia de jos' },
    { id: 'i2_tLoS1', img: 'img2', kind: 'spikes', dir: 'up', x1: 1557, x2: 1812, basePy: 920, tipPy: 903, count: 10, note: 'Culoarul din dreapta — țepii mărunți de pe linia de jos' },
    { id: 'i2_tLoS2', img: 'img2', kind: 'spikes', dir: 'up', x1: 1812, x2: 1880, basePy: 920, tipPy: 886, count: 2, note: 'Culoarul din dreapta — doi țepi mai mari pe linia de jos' },
    { id: 'i2_tLoS3', img: 'img2', kind: 'spikes', dir: 'up', x1: 1880, x2: 1960, basePy: 920, tipPy: 905, count: 3, note: 'Culoarul din dreapta — ultimii țepi mărunți de pe linia de jos' },
    { id: 'i2_finish', img: 'img2', kind: 'portal', mode: 'finish', x1: 1962, x2: 1972, y1: 786, y2: 920,
      note: 'Linia hașurată ștearsă din capătul culoarului = FINALUL nivelului' },
  ];

  function image(id) { return images.find((i) => i.id === id); }
  // px (din poză) -> coordonate de joc în blocuri
  function toBlocks(imgId, px, py) {
    const im = image(imgId);
    return { x: im.xOffset + px / im.pxPerBlockX, y: (im.floorPy - py) / im.pxPerBlockY };
  }

  const T = { slug: 'scara', images, objects, image, toBlocks };
  root.TRANSCRIPTIONS = root.TRANSCRIPTIONS || {};
  root.TRANSCRIPTIONS['scara'] = T;
  if (typeof module !== 'undefined' && module.exports) module.exports = T;
})(typeof window !== 'undefined' ? window : globalThis);
