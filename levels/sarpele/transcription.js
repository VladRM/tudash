// Nivelul „sarpele” — transcrierea FIDELĂ a celor două desene (drawings/sarpele_a.jpeg, drawings/sarpele_b.jpeg;
// coordonate în pixeli din pozele 2016x1512).
// Nu conține nicio modificare de jucabilitate — acelea sunt în mods.js (aplicate de tools/build_level.js).
//
// Foaia a (secțiunea CUB) a fost desenată „pe lat”: în poza originală (foaie verticală, 1512x2016) podeaua e linia
// groasă de lângă marginea din stânga, „sus” în joc e spre dreapta, iar nivelul începe în partea de SUS a foii.
// drawings/sarpele_a.jpeg e poza rotită cu 90° în sens invers acelor de ceasornic (sips -r 270), ca podeaua să fie
// jos și începutul în stânga; toate coordonatele de mai jos sunt pe poza rotită.
// Foaia b are două secțiuni: AVION (navă, jumătatea din stânga) și ZIGZAG (val, jumătatea din dreapta: șarpele).
//
// Convenții:
//  - px: x crește spre dreapta, y crește în JOS (ca în poză).
//  - Conversia în blocuri de joc (y crește în SUS, podeaua = 0) se face cu toBlocks().
//  - Scara: 1 pătrățel al caietului = 1 bloc pe verticală. Pasul grilei, măsurat pe fiecare poză lângă desen:
//      foaia a: ~45.6 px (pe poza rotită; grila e puțin în perspectivă: ~45 px în stânga, ~46.5 px în dreapta);
//      foaia b: ~43.8 px în jumătatea AVION (de la tavanul desenat, y ≈ 291, până la marginea de jos a foii, y ≈ 1430,
//      sunt exact 26 de pătrățele); în dreapta (ZIGZAG) grila e ceva mai mare (~46 px), pentru că poza e în perspectivă.
//  - Pe orizontală: întindere STRETCH = 1.5 (ca la nivelurile „candelabrul” și „scara”), vezi mai jos.
//  - images[].mode = modul de joc al foii. Pe foaia 'ship', obiectele desenate lângă tavan (la mai puțin de 0.8 blocuri
//    de el) se lipesc de tavanul navei (shipBounds.ceiling = 26, din mods.js).
//  - Finalul nivelului = marginea din dreapta a obiectului {kind:'portal', mode:'finish'} (capătul șarpelui, unde iese
//    de pe foaie).
//
// STRETCH — întinderea pe orizontală: 1.5. Tudor a desenat treptele atârnate la ~1 pătrățel una de alta (un salt are
// ~4.6 blocuri lungime), iar liniile șarpelui sunt mai abrupte de 45° (valul urcă / coboară exact la 45°); întinse de
// 1.5×, pantele șarpelui devin ~41° și se pot urma.
(function (root) {
  const STRETCH = 1.5;
  const PXA = 45.6, PXB = 43.8;
  const XA = 2;                                        // primul bloc desenat (x ≈ 252 px) ajunge la x ≈ 10.5: 10 blocuri de elan
  const XB = Math.round(XA + 2016 / (PXA / STRETCH));   // foaia b începe imediat după foaia a (+ extraX.img2 din mods.js)
  const images = [
    { id: 'img1', src: 'drawings/sarpele_a.jpeg', mode: 'cube', widthPx: 2016, heightPx: 1512, floorPy: 1325, xOffset: XA, pxPerBlockX: PXA / STRETCH, pxPerBlockY: PXA },
    { id: 'img2', src: 'drawings/sarpele_b.jpeg', mode: 'ship', widthPx: 2016, heightPx: 1512, floorPy: 1430, xOffset: XB, pxPerBlockX: PXB / STRETCH, pxPerBlockY: PXB },
  ];

  // kind:
  //  block   {x1,x2,y1,y2}                      dreptunghi solid
  //  slab    {x1,x2,y}                          platformă subțire (linie) cu fața de sus la y
  //  spikes  {x1,x2,basePy,tipPy,count,dir}     grup de țepi desenați (count = câți a desenat copilul)
  //          {y1,y2,basePx,tipPx,count,dir}     țepi laterali (dir 'left' | 'right')
  //  orb     {cx,cy}                            inel/orb galben de săritură (cerculeț hașurat / plin)
  //  pad     {x1,x2}                            pad galben de săritură (liniuța groasă de pe podea)
  //  portal  {x1,x2,y1,y2,mode}                 golul prin care intri (trecere în alt mod; mode 'finish' = finalul)
  //  line    {points:[[x,y],...], fill?, style?} linie decorativă; style 'chain' = lanț (zale), doar decor
  //  wall    {points:[[x,y],...], skin?}        perete solid poligonal (închis, muchii oblice); skin 'snake' = corp de șarpe
  const objects = [
    // ───────────── IMAGINEA 1 — secțiunea CUB (foaia rotită: podeaua jos, începutul în stânga) ─────────────
    { id: 'i1_start', img: 'img1', kind: 'block', x1: 252, x2: 300, y1: 1277, y2: 1322, note: 'Blocul de la început, pe podea (1 pătrățel)' },
    { id: 'i1_startSpike', img: 'img1', kind: 'spikes', dir: 'up', x1: 252, x2: 300, basePy: 1277, tipPy: 1220, count: 1, note: 'Țepul de pe blocul de la început (desenat ca un „A” pus pe bloc)' },
    { id: 'i1_row', img: 'img1', kind: 'block', x1: 393, x2: 670, y1: 1278, y2: 1322, note: 'Rândul de 6 pătrățele de pe podea (blocuri, 1 bloc înălțime)' },
    // scara de blocuri atârnate în lanțuri (ultima za a fiecărui lanț e închisă, cu fundul drept = blocul)
    { id: 'i1_step1', img: 'img1', kind: 'block', x1: 708, x2: 746, y1: 1188, y2: 1234, note: 'Treapta 1: blocul atârnat în lanț (ultima za, cu fundul drept), la 2 pătrățele de podea' },
    { id: 'i1_step2', img: 'img1', kind: 'block', x1: 800, x2: 842, y1: 1114, y2: 1186, note: 'Treapta 2: blocul atârnat în lanț (za în formă de arc, cu fundul drept), la 3 pătrățele' },
    { id: 'i1_step3', img: 'img1', kind: 'block', x1: 852, x2: 890, y1: 1070, y2: 1140, note: 'Treapta 3: blocul atârnat în lanț (za în formă de cârlig, cu fundul drept), la 4 pătrățele' },
    { id: 'i1_orb', img: 'img1', kind: 'orb', cx: 956, cy: 1074, note: 'Punctul negru din aer, după treapta 3 = orb galben de săritură (confirmat de Vlad)' },
    // placa lungă atârnată (la 8 pătrățele), cu blocul de sub începutul ei și țepii de pe ea
    { id: 'i1_slabA', img: 'img1', kind: 'slab', x1: 1077, x2: 1205, y: 962, note: 'Placa lungă atârnată — începutul (linie, la 8 pătrățele)' },
    { id: 'i1_drop', img: 'img1', kind: 'block', x1: 1205, x2: 1295, y1: 962, y2: 1045, note: 'Blocul de 2 pătrățele care atârnă sub placă (de la 6 la 8)' },
    { id: 'i1_dropSpikes', img: 'img1', kind: 'spikes', dir: 'down', x1: 1215, x2: 1290, basePy: 1045, tipPy: 1068, count: 4, note: 'Țepii mărunți („mmm”) de pe fundul blocului atârnat — Tudor i-a desenat înăuntrul conturului, cu vârful în sus; aici: țepi mărunți sub bloc, cu vârful în jos' },
    { id: 'i1_slabB', img: 'img1', kind: 'slab', x1: 1295, x2: 1790, y: 966, note: 'Placa lungă atârnată — restul (linie, la 8 pătrățele)' },
    { id: 'i1_sp1', img: 'img1', kind: 'spikes', dir: 'up', x1: 1305, x2: 1442, basePy: 966, tipPy: 912, count: 3, note: 'Primul grup de 3 țepi de pe placă' },
    { id: 'i1_sp2', img: 'img1', kind: 'spikes', dir: 'up', x1: 1590, x2: 1740, basePy: 962, tipPy: 915, count: 3, note: 'Al doilea grup de 3 țepi de pe placă' },
    { id: 'i1_end', img: 'img1', kind: 'block', x1: 1875, x2: 1950, y1: 872, y2: 972, note: 'Blocul atârnat de la capăt (de la ~7.5 la 10 pătrățele)' },
    { id: 'i1_endSpike', img: 'img1', kind: 'spikes', dir: 'up', x1: 1873, x2: 1918, basePy: 872, tipPy: 820, count: 1, note: 'Țepul de pe blocul de la capăt' },
    // lanțurile (zalele ovale) — doar DECOR: fiecare pornește de la marginea de sus a foii („cerul”) până la obiectul atârnat
    { id: 'i1_chain1', img: 'img1', kind: 'line', style: 'chain', fill: 'none', note: 'Lanțul treptei 1 — decor', points: [[760,190],[725,1188]] },
    { id: 'i1_chain2', img: 'img1', kind: 'line', style: 'chain', fill: 'none', note: 'Lanțul treptei 2 — decor', points: [[870,195],[822,1114]] },
    { id: 'i1_chain3', img: 'img1', kind: 'line', style: 'chain', fill: 'none', note: 'Lanțul treptei 3 — decor', points: [[940,195],[878,1070]] },
    { id: 'i1_chain4', img: 'img1', kind: 'line', style: 'chain', fill: 'none', note: 'Lanțul 1 al plăcii lungi (la începutul ei) — decor', points: [[1123,195],[1100,962]] },
    { id: 'i1_chain5', img: 'img1', kind: 'line', style: 'chain', fill: 'none', note: 'Lanțul 2 al plăcii lungi (deasupra blocului atârnat) — decor', points: [[1223,195],[1200,962]] },
    { id: 'i1_chainBar', img: 'img1', kind: 'line', fill: 'none', note: 'Bara scurtă dintre lanțurile 1 și 2 ale plăcii — decor', points: [[1092,738],[1197,736]] },
    { id: 'i1_chain6', img: 'img1', kind: 'line', style: 'chain', fill: 'none', note: 'Lanțul 3 al plăcii lungi (la mijloc) — decor', points: [[1480,215],[1470,966]] },
    { id: 'i1_chain7', img: 'img1', kind: 'line', style: 'chain', fill: 'none', note: 'Lanțul 4 al plăcii lungi (la capăt) — decor', points: [[1757,195],[1752,962]] },
    { id: 'i1_chain8', img: 'img1', kind: 'line', style: 'chain', fill: 'none', note: 'Lanțul blocului de la capăt (ultima za în formă de „P”) — decor', points: [[1850,195],[1850,918]] },
    // nedesenate aici: cuvântul „LANȚ!” și „VVV”-ul șters de la mijloc (urme de gumă)

    // ───────────── IMAGINEA 2 — AVION (navă, stânga) și ZIGZAG (val, dreapta) ─────────────
    { id: 'i2_ceiling', img: 'img2', kind: 'line', note: 'Tavanul (linia lungă trasă cu rigla, sus)', points: [[85,291],[950,283],[1880,232]] },
    // stâlpii atârnați din stânga, cu vârfuri, și cele două „cârlige”
    { id: 'i2_p1', img: 'img2', kind: 'block', x1: 115, x2: 168, y1: 291, y2: 536, note: 'Stâlpul atârnat 1' },
    { id: 'i2_p1tip', img: 'img2', kind: 'spikes', dir: 'down', x1: 115, x2: 168, basePy: 536, tipPy: 583, count: 1, note: 'Vârful stâlpului atârnat 1' },
    { id: 'i2_h1arm', img: 'img2', kind: 'block', x1: 168, x2: 257, y1: 449, y2: 491, note: 'Cârligul 1 — bara orizontală (lipită de stâlpul 1)' },
    { id: 'i2_h1drop', img: 'img2', kind: 'block', x1: 209, x2: 257, y1: 491, y2: 527, note: 'Cârligul 1 — partea care coboară' },
    { id: 'i2_h1tip', img: 'img2', kind: 'spikes', dir: 'down', x1: 209, x2: 257, basePy: 527, tipPy: 574, count: 1, note: 'Vârful cârligului 1' },
    { id: 'i2_p2', img: 'img2', kind: 'block', x1: 304, x2: 348, y1: 291, y2: 533, note: 'Stâlpul atârnat 2' },
    { id: 'i2_p2tip', img: 'img2', kind: 'spikes', dir: 'down', x1: 304, x2: 348, basePy: 533, tipPy: 597, count: 1, note: 'Vârful stâlpului atârnat 2' },
    { id: 'i2_h2arm', img: 'img2', kind: 'block', x1: 348, x2: 429, y1: 449, y2: 491, note: 'Cârligul 2 — bara orizontală (lipită de stâlpul 2)' },
    { id: 'i2_h2drop', img: 'img2', kind: 'block', x1: 384, x2: 429, y1: 491, y2: 527, note: 'Cârligul 2 — partea care coboară' },
    { id: 'i2_h2tip', img: 'img2', kind: 'spikes', dir: 'down', x1: 384, x2: 429, basePy: 527, tipPy: 577, count: 1, note: 'Vârful cârligului 2' },
    // șirul de țepi din aer și stâlpul dublu atârnat
    { id: 'i2_bar', img: 'img2', kind: 'slab', x1: 425, x2: 700, y: 607, note: 'Linia din aer de care atârnă șirul de țepi' },
    { id: 'i2_barSpikes', img: 'img2', kind: 'spikes', dir: 'down', x1: 425, x2: 700, basePy: 607, tipPy: 647, count: 6, note: 'Șirul de țepi cu vârful în jos (sub linia din aer)' },
    { id: 'i2_tL', img: 'img2', kind: 'block', x1: 722, x2: 768, y1: 291, y2: 600, note: 'Stâlpul dublu atârnat — coloana din stânga (mai lungă)' },
    { id: 'i2_tLtip', img: 'img2', kind: 'spikes', dir: 'down', x1: 722, x2: 768, basePy: 600, tipPy: 634, count: 1, note: 'Vârful coloanei din stânga' },
    { id: 'i2_tR', img: 'img2', kind: 'block', x1: 768, x2: 808, y1: 291, y2: 559, note: 'Stâlpul dublu atârnat — coloana din dreapta' },
    { id: 'i2_tRtip', img: 'img2', kind: 'spikes', dir: 'down', x1: 768, x2: 808, basePy: 559, tipPy: 600, count: 1, note: 'Vârful coloanei din dreapta' },
    { id: 'i2_tBar', img: 'img2', kind: 'line', fill: 'none', note: 'Liniuța de pe coloana din dreapta — decor', points: [[768,477],[808,477]] },
    // platforma hașurată din aer
    { id: 'i2_plat', img: 'img2', kind: 'block', x1: 435, x2: 705, y1: 858, y2: 885, note: 'Platforma hașurată din aer' },
    { id: 'i2_platSpikes', img: 'img2', kind: 'spikes', dir: 'up', x1: 435, x2: 705, basePy: 858, tipPy: 835, count: 5, note: 'Cocoașele ascuțite de pe platforma hașurată = țepi mărunți' },
    // turnurile din podea
    { id: 'i2_tw1', img: 'img2', kind: 'block', x1: 105, x2: 205, y1: 968, y2: 1430, note: 'Turnul înalt din stânga (din podea)' },
    { id: 'i2_tw1tip', img: 'img2', kind: 'spikes', dir: 'up', x1: 105, x2: 205, basePy: 968, tipPy: 880, count: 1, note: 'Vârful rotunjit-ascuțit al turnului înalt' },
    { id: 'i2_u', img: 'img2', kind: 'block', x1: 205, x2: 287, y1: 1054, y2: 1141, note: 'Fundul „U”-ului care leagă turnul înalt de turnul 2' },
    { id: 'i2_tw2', img: 'img2', kind: 'block', x1: 287, x2: 383, y1: 964, y2: 1141, note: 'Turnul 2 (ținut de „U”, nu ajunge la podea)' },
    { id: 'i2_tw2tip', img: 'img2', kind: 'spikes', dir: 'up', x1: 287, x2: 383, basePy: 964, tipPy: 891, count: 1, note: 'Vârful rotunjit-ascuțit al turnului 2' },
    { id: 'i2_mL', img: 'img2', kind: 'block', x1: 505, x2: 560, y1: 995, y2: 1430, note: 'Turnul cu două căciuli — coloana din stânga (cu „tulpina” până în podea)' },
    { id: 'i2_mLtip', img: 'img2', kind: 'spikes', dir: 'up', x1: 505, x2: 560, basePy: 995, tipPy: 955, count: 1, note: 'Căciula ascuțită din stânga' },
    { id: 'i2_mBar', img: 'img2', kind: 'block', x1: 560, x2: 597, y1: 1091, y2: 1136, note: 'Turnul cu două căciuli — puntea de jos dintre coloane' },
    { id: 'i2_mR', img: 'img2', kind: 'block', x1: 597, x2: 642, y1: 995, y2: 1136, note: 'Turnul cu două căciuli — coloana din dreapta' },
    { id: 'i2_mRtip', img: 'img2', kind: 'spikes', dir: 'up', x1: 597, x2: 642, basePy: 995, tipPy: 953, count: 1, note: 'Căciula ascuțită din dreapta' },
    // țepii de pe podea
    { id: 'i2_f1', img: 'img2', kind: 'spikes', dir: 'up', x1: 205, x2: 651, basePy: 1430, tipPy: 1375, count: 12, note: 'Șirul de țepi de pe podea (de la turnul înalt până la „deal”)' },
    { id: 'i2_hill', img: 'img2', kind: 'spikes', dir: 'up', x1: 651, x2: 775, basePy: 1430, tipPy: 1332, count: 1, note: '„Dealul” = un dinte de fierăstrău lat (urcă încet, coboară drept), ca țepii de după el' },
    { id: 'i2_f2', img: 'img2', kind: 'spikes', dir: 'up', x1: 775, x2: 893, basePy: 1430, tipPy: 1345, count: 4, note: 'Țepii în formă de dinte de fierăstrău de după „deal”' },
    // poarta spre val (banda hașurată de la tavan la podea)
    { id: 'i2_wavePortal', img: 'img2', kind: 'portal', mode: 'wave', x1: 893, x2: 946, y1: 291, y2: 1430, note: 'Banda hașurată de la tavan la podea = portal spre VAL (începe ZIGZAG-ul)' },
    // ZIGZAG: șarpele (două linii în zig-zag = corpul, cu gura deschisă în stânga)
    // Corpul șarpelui: Tudor a desenat două linii (falca + spatele de sus, falca + burta de jos); fiecare devine un
    // perete (poligon) = linia desenată + o bandă de 66 px (1.5 pătrățele) spre exterior — grosimea corpului nu e
    // desenată, linia lui Tudor e marginea dinspre culoar (pe unde zboară valul).
    { id: 'snake_top', img: 'img2', kind: 'wall', skin: 'snake', note: 'Șarpe — linia de sus (falca de sus + spatele), ca perete; banda de 66 px deasupra liniei e grosimea corpului',
      points: [[1027,730],[1152,728],[1202,725],[1227,728],[1246,741],[1290,800],[1340,881],[1377,925],[1424,975],[1450,942],[1512,866],[1569,806],[1606,772],[1637,753],[1669,737],[1684,736],[1700,759],[1800,900],[1887,987],[1925,1034],[1950,992],[1950,926],[1925,968],[1887,921],[1800,834],[1700,693],[1684,670],[1669,671],[1637,687],[1606,706],[1569,740],[1512,800],[1450,876],[1424,909],[1377,859],[1340,815],[1290,734],[1246,675],[1227,662],[1202,659],[1152,662],[1027,664]] },
    { id: 'snake_bot', img: 'img2', kind: 'wall', skin: 'snake', note: 'Șarpe — linia de jos (falca de jos + burta), ca perete; banda de 66 px sub linie e grosimea corpului',
      points: [[1034,903],[1177,903],[1190,916],[1209,906],[1234,925],[1302,997],[1365,1044],[1434,1085],[1450,1055],[1500,989],[1562,940],[1606,894],[1628,856],[1650,881],[1700,931],[1762,987],[1825,1037],[1856,1050],[1900,1072],[1900,1138],[1856,1116],[1825,1103],[1762,1053],[1700,997],[1650,947],[1628,922],[1606,960],[1562,1006],[1500,1055],[1450,1121],[1434,1151],[1365,1110],[1302,1063],[1234,991],[1209,972],[1190,982],[1177,969],[1034,969]] },
    { id: 'snake_teethTop', img: 'img2', kind: 'spikes', dir: 'down', x1: 1037, x2: 1150, basePy: 730, tipPy: 770, count: 4, note: 'Șarpe — dinții de sus (țepi cu vârful în jos, pe falca de sus)' },
    { id: 'snake_teethBot', img: 'img2', kind: 'spikes', dir: 'up', x1: 1034, x2: 1184, basePy: 903, tipPy: 857, count: 5, note: 'Șarpe — dinții de jos (țepi cu vârful în sus, pe falca de jos)' },
    { id: 'i2_finish', img: 'img2', kind: 'portal', mode: 'finish', x1: 1925, x2: 1958, y1: 992, y2: 1072, note: 'Capătul din dreapta al șarpelui, unde corpul iese de pe foaie = FINALUL nivelului' },
    // nedesenate aici: cuvintele „AVION”, „ZIGZAG”, „ȘARPE” și săgeata etichetei (triunghiul de sub „ȘARPE” e vârful săgeții)
  ];

  function image(id) { return images.find((i) => i.id === id); }
  // px (din poză) -> coordonate de joc în blocuri
  function toBlocks(imgId, px, py) {
    const im = image(imgId);
    return { x: im.xOffset + px / im.pxPerBlockX, y: (im.floorPy - py) / im.pxPerBlockY };
  }

  const T = { slug: 'sarpele', images, objects, image, toBlocks };
  root.TRANSCRIPTIONS = root.TRANSCRIPTIONS || {};
  root.TRANSCRIPTIONS['sarpele'] = T;
  if (typeof module !== 'undefined' && module.exports) module.exports = T;
})(typeof window !== 'undefined' ? window : globalThis);
