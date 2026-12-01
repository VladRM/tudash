// Nivelul „candelabrul” — transcrierea FIDELĂ a celor două desene (drawings/candelabrul_a.jpeg, drawings/candelabrul_b.jpeg;
// coordonate în pixeli din pozele originale 2048x1536).
// Nu conține nicio modificare de jucabilitate — acelea sunt în mods.js (aplicate de tools/build_level.js).
//
// Convenții:
//  - px: x crește spre dreapta, y crește în JOS (ca în poză).
//  - Conversia în blocuri de joc (y crește în SUS, podeaua = 0) se face cu toBlocks().
//  - pxPerBlockY = 44 (un țep desenat ~ 0.7–1 bloc; 10 blocuri între podea și tavan în secțiunea navă,
//    exact cât are zona de zbor a navei în jocul original).
//  - pxPerBlockX = 29.333 (= 44 / 1.5): desenele sunt "înghesuite" pe orizontală față de cât de lung e
//    un salt (~4.6 blocuri lungime, ~2.1 înălțime), așa că întindem pe orizontală de 1.5x, uniform.
//  - images[].src = calea pozei față de rădăcina proiectului.
//  - images[].mode = modul de joc al foii ('cube' | 'ship'). Pe o foaie 'ship', obiectele desenate lângă
//    tavan (la mai puțin de 0.8 blocuri de el) se lipesc de tavanul navei (shipBounds.ceiling din mods.js).
//  - Finalul nivelului = marginea din dreapta a obiectului {kind:'portal', mode:'finish'} (golul porții finale).
(function (root) {
  const images = [
    { id: 'img1', src: 'drawings/candelabrul_a.jpeg', mode: 'cube', widthPx: 2048, heightPx: 1536, floorPy: 1478, xOffset: 10, pxPerBlockX: 44 / 1.5, pxPerBlockY: 44 },
    { id: 'img2', src: 'drawings/candelabrul_b.jpeg', mode: 'ship', widthPx: 2048, heightPx: 1536, floorPy: 1445, xOffset: 80, pxPerBlockX: 44 / 1.5, pxPerBlockY: 44 },
  ];

  // kind:
  //  block   {x1,x2,y1,y2}                      dreptunghi solid
  //  slab    {x1,x2,y}                          platformă subțire (linie) cu fața de sus la y
  //  spikes  {x1,x2,basePy,tipPy,count,dir}     grup de țepi desenați (count = câți a desenat copilul)
  //  orb     {cx,cy}                            inel/orb galben de săritură (cerculeț hașurat)
  //  pad     {x1,x2}                            pad galben de săritură (liniuța groasă de pe podea)
  //  portal  {x1,x2,y1,y2,mode}                 golul prin care intri (trecere în alt mod)
  //  line    {points:[[x,y],...], fill?}        linie decorativă (tavan / dealuri); fill 'none' = doar contur (vezi docs/SPEC.md)
  const objects = [
    // ───────────── IMAGINEA 1 — secțiunea CUB ─────────────
    { id: 'i1_ceiling', img: 'img1', kind: 'line', note: 'Linia ondulată de sus (tavan/dealuri) — se continuă cu tavanul din imaginea 2',
      points: [[0,1024],[307,1019],[614,1004],[922,1055],[1126,1090],[1400,1087],[1550,1088],[1700,1059],[1780,1057],[1850,1062],[1950,1076],[1990,1090]] },
    { id: 'i1_s1', img: 'img1', kind: 'spikes', dir: 'up', x1: 150, x2: 197, basePy: 1478, tipPy: 1440, count: 2, note: 'Primii țepi (dublu)' },
    { id: 'i1_pad', img: 'img1', kind: 'pad', x1: 260, x2: 312, note: 'Liniuța groasă de pe podea = pad galben' },
    { id: 'i1_s2', img: 'img1', kind: 'spikes', dir: 'up', x1: 319, x2: 478, basePy: 1478, tipPy: 1440, count: 6, note: 'Șir de 6 țepi după pad' },
    { id: 'i1_orb1', img: 'img1', kind: 'orb', cx: 525, cy: 1431, note: 'Orb 1 (jos)' },
    { id: 'i1_orb2', img: 'img1', kind: 'orb', cx: 620, cy: 1336, note: 'Orb 2 (mijloc)' },
    { id: 'i1_slab1', img: 'img1', kind: 'slab', x1: 678, x2: 1100, y: 1253, note: 'Platforma lungă (linie)' },
    { id: 'i1_orb3', img: 'img1', kind: 'orb', cx: 1136, cy: 1220, note: 'Orb 3 (la capătul platformei)' },
    { id: 'i1_t1bar', img: 'img1', kind: 'block', x1: 1069, x2: 1280, y1: 1300, y2: 1350, note: 'Stâlpul T 1 — bara de sus' },
    { id: 'i1_t1stem', img: 'img1', kind: 'block', x1: 1144, x2: 1194, y1: 1350, y2: 1478, note: 'Stâlpul T 1 — piciorul' },
    { id: 'i1_s3', img: 'img1', kind: 'spikes', dir: 'up', x1: 1075, x2: 1255, basePy: 1300, tipPy: 1270, count: 9, note: 'Țepi pe T 1' },
    { id: 'i1_t2bar', img: 'img1', kind: 'block', x1: 1322, x2: 1572, y1: 1290, y2: 1340, note: 'Stâlpul T 2 — bara de sus' },
    { id: 'i1_t2stem', img: 'img1', kind: 'block', x1: 1380, x2: 1435, y1: 1340, y2: 1478, note: 'Stâlpul T 2 — piciorul' },
    { id: 'i1_s4', img: 'img1', kind: 'spikes', dir: 'up', x1: 1356, x2: 1394, basePy: 1295, tipPy: 1268, count: 2, note: 'Țepi pe T 2 (stânga)' },
    { id: 'i1_s5', img: 'img1', kind: 'spikes', dir: 'up', x1: 1487, x2: 1550, basePy: 1288, tipPy: 1258, count: 3, note: 'Țepi pe T 2 (dreapta)' },
    { id: 'i1_slab2', img: 'img1', kind: 'slab', x1: 1616, x2: 1869, y: 1253, note: 'Platforma din dreapta (linie)' },
    { id: 'i1_s6', img: 'img1', kind: 'spikes', dir: 'up', x1: 1675, x2: 1737, basePy: 1253, tipPy: 1222, count: 3, note: 'Țepi pe platforma din dreapta' },
    { id: 'i1_s7', img: 'img1', kind: 'spikes', dir: 'up', x1: 1812, x2: 1869, basePy: 1253, tipPy: 1213, count: 2, note: 'Țepi la capătul platformei' },
    { id: 'i1_step', img: 'img1', kind: 'block', x1: 1869, x2: 1884, y1: 1253, y2: 1316, note: 'Treapta în jos (zid scurt, îngroșat)' },
    { id: 'i1_slab3', img: 'img1', kind: 'slab', x1: 1869, x2: 1919, y: 1316, note: 'Platforma de jos dinaintea porții' },
    { id: 'i1_s8', img: 'img1', kind: 'spikes', dir: 'up', x1: 1875, x2: 1916, basePy: 1316, tipPy: 1283, count: 2, note: 'Țepi la baza treptei' },
    { id: 'i1_gateTop', img: 'img1', kind: 'block', x1: 1940, x2: 1990, y1: 1087, y2: 1240, note: 'Poarta — partea de sus (ovale hașurate)' },
    { id: 'i1_gateBottom', img: 'img1', kind: 'block', x1: 1919, x2: 1994, y1: 1316, y2: 1478, note: 'Poarta — partea de jos' },
    { id: 'i1_portal', img: 'img1', kind: 'portal', mode: 'ship', x1: 1919, x2: 1994, y1: 1240, y2: 1316, note: 'Golul porții = portal spre NAVĂ (aici începe secțiunea din imaginea 2)' },

    // ───────────── IMAGINEA 2 — secțiunea NAVĂ ─────────────
    { id: 'i2_ceiling', img: 'img2', kind: 'line', note: 'Tavanul (linia dreaptă de sus)', points: [[30,1035],[130,1037],[200,1025],[300,1008],[450,1000],[2048,995]] },
    { id: 'i2_c1', img: 'img2', kind: 'spikes', dir: 'down', x1: 30, x2: 130, basePy: 1035, tipPy: 1062, count: 5, note: 'Țepi în tavan (stânga)' },
    { id: 'i2_f1', img: 'img2', kind: 'spikes', dir: 'up', x1: 29, x2: 148, basePy: 1445, tipPy: 1410, count: 4, note: 'Țepi pe podea (stânga)' },
    { id: 'i2_p1', img: 'img2', kind: 'block', x1: 126, x2: 174, y1: 1035, y2: 1176, note: 'Stâlp atârnat 1' },
    { id: 'i2_p1tip', img: 'img2', kind: 'spikes', dir: 'down', x1: 130, x2: 170, basePy: 1176, tipPy: 1221, count: 1, note: 'Vârful stâlpului 1' },
    { id: 'i2_p2a', img: 'img2', kind: 'block', x1: 174, x2: 203, y1: 1010, y2: 1121, note: 'Stâlp atârnat 2 (în zig-zag) — sus' },
    { id: 'i2_p2b', img: 'img2', kind: 'block', x1: 194, x2: 239, y1: 1121, y2: 1299, note: 'Stâlp atârnat 2 — jos' },
    { id: 'i2_p2tip', img: 'img2', kind: 'spikes', dir: 'down', x1: 196, x2: 237, basePy: 1299, tipPy: 1357, count: 1, note: 'Vârful stâlpului 2' },
    { id: 'i2_c2', img: 'img2', kind: 'spikes', dir: 'down', x1: 203, x2: 322, basePy: 1010, tipPy: 1050, count: 5, note: 'Țepi în tavan (după stâlpul 2)' },
    { id: 'i2_f2', img: 'img2', kind: 'spikes', dir: 'up', x1: 219, x2: 429, basePy: 1445, tipPy: 1405, count: 7, note: 'Țepi pe podea (desenați slab)' },

    // tunelul: peretele de sus (scară care coboară, bandă dreaptă, scară care urcă)
    { id: 'i2_tu1', img: 'img2', kind: 'block', x1: 297, x2: 348, y1: 1108, y2: 1153, note: 'Tunel sus — treapta 1' },
    { id: 'i2_tu2', img: 'img2', kind: 'block', x1: 335, x2: 385, y1: 1134, y2: 1179, note: 'Tunel sus — treapta 2' },
    { id: 'i2_tu3', img: 'img2', kind: 'block', x1: 361, x2: 419, y1: 1160, y2: 1205, note: 'Tunel sus — treapta 3' },
    { id: 'i2_tu4', img: 'img2', kind: 'block', x1: 394, x2: 452, y1: 1175, y2: 1218, note: 'Tunel sus — treapta 4' },
    { id: 'i2_tuBand', img: 'img2', kind: 'block', x1: 452, x2: 720, y1: 1180, y2: 1218, note: 'Tunel sus — banda dreaptă' },
    { id: 'i2_tuSpikes', img: 'img2', kind: 'spikes', dir: 'down', x1: 300, x2: 720, basePy: 1218, tipPy: 1242, count: 14, note: 'Țepii de sub peretele de sus al tunelului' },
    { id: 'i2_tu5', img: 'img2', kind: 'block', x1: 685, x2: 740, y1: 1180, y2: 1218, note: 'Ieșire tunel sus — treapta 1' },
    { id: 'i2_tu6', img: 'img2', kind: 'block', x1: 720, x2: 790, y1: 1150, y2: 1195, note: 'Ieșire tunel sus — treapta 2' },
    { id: 'i2_tu7', img: 'img2', kind: 'block', x1: 760, x2: 820, y1: 1120, y2: 1165, note: 'Ieșire tunel sus — treapta 3' },
    { id: 'i2_tu8', img: 'img2', kind: 'block', x1: 800, x2: 860, y1: 1090, y2: 1135, note: 'Ieșire tunel sus — treapta 4' },
    { id: 'i2_tu9', img: 'img2', kind: 'block', x1: 840, x2: 900, y1: 1055, y2: 1105, note: 'Ieșire tunel sus — treapta 5' },
    { id: 'i2_tuSpikes2', img: 'img2', kind: 'spikes', dir: 'down', x1: 700, x2: 895, basePy: 1180, tipPy: 1200, count: 8, note: 'Țepii de sub scara care urcă (desenați ca mâzgăleală)' },
    { id: 'i2_ceilBlock', img: 'img2', kind: 'block', x1: 895, x2: 995, y1: 1000, y2: 1050, note: 'Bloc lipit de tavan' },
    { id: 'i2_ceilBlockSpikes', img: 'img2', kind: 'spikes', dir: 'down', x1: 895, x2: 995, basePy: 1050, tipPy: 1060, count: 6, note: 'Țepi mici sub blocul din tavan' },
    // tunelul: peretele de jos
    { id: 'i2_tl1', img: 'img2', kind: 'block', x1: 271, x2: 323, y1: 1347, y2: 1445, note: 'Tunel jos — treapta 1 (din podea)' },
    { id: 'i2_tl2', img: 'img2', kind: 'block', x1: 290, x2: 335, y1: 1321, y2: 1353, note: 'Tunel jos — treapta 2' },
    { id: 'i2_tlBand', img: 'img2', kind: 'block', x1: 330, x2: 700, y1: 1312, y2: 1345, note: 'Tunel jos — banda dreaptă' },
    { id: 'i2_tlSpikes', img: 'img2', kind: 'spikes', dir: 'up', x1: 330, x2: 700, basePy: 1312, tipPy: 1292, count: 15, note: 'Țepii de pe peretele de jos al tunelului' },
    // stâlpii care urcă din podea la ieșirea din tunel
    { id: 'i2_P1', img: 'img2', kind: 'block', x1: 708, x2: 753, y1: 1290, y2: 1445, note: 'Stâlp din podea 1' },
    { id: 'i2_P1tip', img: 'img2', kind: 'spikes', dir: 'up', x1: 708, x2: 753, basePy: 1290, tipPy: 1260, count: 1, note: 'Vârf stâlp 1' },
    { id: 'i2_P2', img: 'img2', kind: 'block', x1: 747, x2: 805, y1: 1235, y2: 1445, note: 'Stâlp din podea 2' },
    { id: 'i2_P2tip', img: 'img2', kind: 'spikes', dir: 'up', x1: 747, x2: 805, basePy: 1235, tipPy: 1200, count: 1, note: 'Vârf stâlp 2' },
    { id: 'i2_P3', img: 'img2', kind: 'block', x1: 824, x2: 863, y1: 1215, y2: 1445, note: 'Stâlp din podea 3 (cu braț)' },
    { id: 'i2_P3tip', img: 'img2', kind: 'spikes', dir: 'up', x1: 824, x2: 863, basePy: 1215, tipPy: 1180, count: 1, note: 'Vârf stâlp 3' },
    { id: 'i2_P3arm', img: 'img2', kind: 'block', x1: 863, x2: 944, y1: 1199, y2: 1218, note: 'Brațul stâlpului 3' },
    { id: 'i2_P3post', img: 'img2', kind: 'block', x1: 908, x2: 944, y1: 1150, y2: 1199, note: 'Brațul stâlpului 3 — capătul ridicat' },
    { id: 'i2_P3postTip', img: 'img2', kind: 'spikes', dir: 'up', x1: 908, x2: 944, basePy: 1150, tipPy: 1112, count: 1, note: 'Vârful brațului' },
    // "cupa" pe picior
    { id: 'i2_c3', img: 'img2', kind: 'spikes', dir: 'down', x1: 1000, x2: 1147, basePy: 1003, tipPy: 1044, count: 6, note: 'Țepi mari în tavan' },
    { id: 'i2_cupStem', img: 'img2', kind: 'block', x1: 1090, x2: 1147, y1: 1210, y2: 1445, note: 'Cupa — piciorul' },
    { id: 'i2_cupBar', img: 'img2', kind: 'block', x1: 1018, x2: 1198, y1: 1166, y2: 1210, note: 'Cupa — fundul' },
    { id: 'i2_cupL', img: 'img2', kind: 'block', x1: 1018, x2: 1063, y1: 1120, y2: 1166, note: 'Cupa — marginea stângă' },
    { id: 'i2_cupLtip', img: 'img2', kind: 'spikes', dir: 'up', x1: 1018, x2: 1063, basePy: 1120, tipPy: 1095, count: 1, note: 'Cupa — vârf stânga' },
    { id: 'i2_cupR', img: 'img2', kind: 'block', x1: 1160, x2: 1198, y1: 1110, y2: 1166, note: 'Cupa — marginea dreaptă' },
    { id: 'i2_cupRtip', img: 'img2', kind: 'spikes', dir: 'up', x1: 1160, x2: 1198, basePy: 1110, tipPy: 1086, count: 1, note: 'Cupa — vârf dreapta' },
    { id: 'i2_c4', img: 'img2', kind: 'spikes', dir: 'down', x1: 1180, x2: 1250, basePy: 1000, tipPy: 1020, count: 5, note: 'Țepi mici în tavan' },
    { id: 'i2_c5', img: 'img2', kind: 'spikes', dir: 'down', x1: 1250, x2: 1395, basePy: 1000, tipPy: 1060, count: 5, note: 'Țepi mari în tavan' },
    // structura mare atârnată (cu trei "dinți")
    { id: 'i2_hCol', img: 'img2', kind: 'block', x1: 1395, x2: 1450, y1: 1000, y2: 1160, note: 'Structura atârnată — coloana din tavan' },
    { id: 'i2_hBox', img: 'img2', kind: 'block', x1: 1330, x2: 1352, y1: 1150, y2: 1240, note: 'Structura — cutiuța din stânga' },
    { id: 'i2_hT1', img: 'img2', kind: 'block', x1: 1388, x2: 1446, y1: 1160, y2: 1270, note: 'Structura — dintele 1' },
    { id: 'i2_hT1tip', img: 'img2', kind: 'spikes', dir: 'down', x1: 1388, x2: 1446, basePy: 1270, tipPy: 1318, count: 1, note: 'Vârful dintelui 1' },
    { id: 'i2_hBody', img: 'img2', kind: 'block', x1: 1446, x2: 1700, y1: 1100, y2: 1205, note: 'Structura — corpul (cadrul în diagonală)' },
    { id: 'i2_hT2', img: 'img2', kind: 'block', x1: 1504, x2: 1562, y1: 1205, y2: 1290, note: 'Structura — dintele 2' },
    { id: 'i2_hT2tip', img: 'img2', kind: 'spikes', dir: 'down', x1: 1504, x2: 1562, basePy: 1290, tipPy: 1318, count: 1, note: 'Vârful dintelui 2' },
    { id: 'i2_hT3', img: 'img2', kind: 'block', x1: 1594, x2: 1665, y1: 1205, y2: 1320, note: 'Structura — dintele 3 (cel mai lung)' },
    { id: 'i2_hT3tip', img: 'img2', kind: 'spikes', dir: 'down', x1: 1594, x2: 1665, basePy: 1320, tipPy: 1363, count: 1, note: 'Vârful dintelui 3' },
    { id: 'i2_f3', img: 'img2', kind: 'spikes', dir: 'up', x1: 1330, x2: 1500, basePy: 1445, tipPy: 1366, count: 4, note: 'Țepi mari pe podea' },
    { id: 'i2_f4', img: 'img2', kind: 'spikes', dir: 'up', x1: 1500, x2: 1660, basePy: 1445, tipPy: 1405, count: 8, note: 'Țepi mici pe podea' },
    // "U"-ul mic de pe podea
    { id: 'i2_uL', img: 'img2', kind: 'block', x1: 1665, x2: 1700, y1: 1380, y2: 1445, note: 'U mic — stânga' },
    { id: 'i2_uLtip', img: 'img2', kind: 'spikes', dir: 'up', x1: 1665, x2: 1700, basePy: 1380, tipPy: 1350, count: 1, note: 'U mic — vârf stânga' },
    { id: 'i2_uBar', img: 'img2', kind: 'block', x1: 1700, x2: 1745, y1: 1395, y2: 1445, note: 'U mic — fund' },
    { id: 'i2_uR', img: 'img2', kind: 'block', x1: 1745, x2: 1782, y1: 1360, y2: 1445, note: 'U mic — dreapta' },
    { id: 'i2_uRtip', img: 'img2', kind: 'spikes', dir: 'up', x1: 1745, x2: 1782, basePy: 1360, tipPy: 1325, count: 1, note: 'U mic — vârf dreapta' },
    // "candelabrul" din tavan
    { id: 'i2_chCol', img: 'img2', kind: 'block', x1: 1769, x2: 1846, y1: 1000, y2: 1110, note: 'Candelabru — tija' },
    { id: 'i2_chBall', img: 'img2', kind: 'block', x1: 1755, x2: 1846, y1: 1110, y2: 1155, note: 'Candelabru — bila' },
    { id: 'i2_chSpikes', img: 'img2', kind: 'spikes', dir: 'down', x1: 1740, x2: 1850, basePy: 1155, tipPy: 1199, count: 4, note: 'Candelabru — țepii' },
    // poarta de final
    { id: 'i2_gateTop', img: 'img2', kind: 'block', x1: 1904, x2: 2020, y1: 1000, y2: 1150, note: 'Poarta finală — sus' },
    { id: 'i2_gateBottom', img: 'img2', kind: 'block', x1: 1888, x2: 2048, y1: 1230, y2: 1445, note: 'Poarta finală — jos' },
    { id: 'i2_finish', img: 'img2', kind: 'portal', mode: 'finish', x1: 1904, x2: 2020, y1: 1150, y2: 1230, note: 'Golul porții finale = FINALUL nivelului' },
  ];

  function image(id) { return images.find((i) => i.id === id); }
  // px (din poză) -> coordonate de joc în blocuri
  function toBlocks(imgId, px, py) {
    const im = image(imgId);
    return { x: im.xOffset + px / im.pxPerBlockX, y: (im.floorPy - py) / im.pxPerBlockY };
  }

  const T = { slug: 'candelabrul', images, objects, image, toBlocks };
  root.TRANSCRIPTIONS = root.TRANSCRIPTIONS || {};
  root.TRANSCRIPTIONS['candelabrul'] = T;
  if (typeof module !== 'undefined' && module.exports) module.exports = T;
})(typeof window !== 'undefined' ? window : globalThis);
