// Nivelul 2 — transcrierea FIDELĂ a celor două desene (drawings/nivel_2_a.jpeg, drawings/nivel_2_b.jpeg;
// coordonate în pixeli din pozele originale 2016x1512).
// Nu conține nicio modificare de jucabilitate — acelea sunt în mods.js (aplicate de tools/build_level.js).
//
// Convenții:
//  - px: x crește spre dreapta, y crește în JOS (ca în poză).
//  - Conversia în blocuri de joc (y crește în SUS, podeaua = 0) se face cu toBlocks().
//  - Scara: 1 pătrățel al foii = 1 bloc. Pasul grilei, măsurat pe fiecare poză lângă desen:
//      foaia a (cub):  ~47.8 px (liniile grilei de la y = 1045 până la podeaua de la y = 1332 = 6 pătrățele);
//      foaia b (navă): ~46.8 px (26 de pătrățele între linia de grilă de sub tavan și podea).
//    Foaia a e puțin curbată jos, la mijloc (podeaua desenată coboară până la y ≈ 1359 în dreptul lui x = 1400),
//    dar acolo nu e nimic lipit de podea, iar platformele stau pe linii de grilă care se nimeresc la
//    rotunjirea de 0.5 bloc (verificat pe suprapunere).
//  - Pe orizontală: întindere uniformă STRETCH (aceeași pe ambele foi), vezi mai jos.
//  - images[].mode = modul de joc al foii ('cube' | 'ship'). Pe foaia 'ship', obiectele desenate lângă
//    tavan (la mai puțin de 0.8 blocuri de el) se lipesc de tavanul navei (shipBounds.ceiling = 26, din mods.js).
//  - Finalul nivelului = marginea din dreapta a obiectului {kind:'portal', mode:'finish'} (interiorul porții finale).
//
// STRETCH — întinderea pe orizontală: aici 1 (fără întindere, spre deosebire de nivelul 3, care are 1.5).
// Tudor a desenat orburile din scara de platforme (foaia a) exact la distanța la care un orb te duce la următorul:
// la 1:1 nivelul se termină din prima, cu doar 3 locuri strâmte (rezolvate în mods.js cu mutări de 0.5–1 bloc).
// Am încercat și 1.25× și 1.5×: acolo lanțurile de orburi spre poartă nu mai ajung și nivelul nu se mai poate
// termina. Secțiunea navă are și ea loc destul la 1:1 (culoar ≥ 2.5 blocuri, pante line).
(function (root) {
  const STRETCH = 1;
  const PXA = 47.8, PXB = 46.8;
  const XA = 10;                                     // 10 blocuri de elan la început
  const XB = Math.round(XA + 2016 / (PXA / STRETCH)); // foaia b începe imediat după foaia a (după portal)
  const images = [
    { id: 'img1', src: 'drawings/nivel_2_a.jpeg', mode: 'cube', widthPx: 2016, heightPx: 1512, floorPy: 1332, xOffset: XA, pxPerBlockX: PXA / STRETCH, pxPerBlockY: PXA },
    { id: 'img2', src: 'drawings/nivel_2_b.jpeg', mode: 'ship', widthPx: 2016, heightPx: 1512, floorPy: 1455, xOffset: XB, pxPerBlockX: PXB / STRETCH, pxPerBlockY: PXB },
  ];

  // un cerc desenat (ca linie decorativă), aproximat cu un poligon
  const circle = (cx, cy, r) => Array.from({ length: 13 }, (_, i) => [Math.round(cx + r * Math.cos(i * Math.PI / 6)), Math.round(cy + r * Math.sin(i * Math.PI / 6))]);
  // un zig-zag (țepi desenați într-o parte, pe care motorul nu-i are) ca linie decorativă
  const zigzagV = (xBase, xTip, y1, y2, n) => {
    const pts = [];
    for (let i = 0; i <= 2 * n; i++) pts.push([i % 2 ? xTip : xBase, Math.round(y1 + (y2 - y1) * i / (2 * n))]);
    return pts;
  };

  // kind:
  //  block   {x1,x2,y1,y2}                      dreptunghi solid
  //  slab    {x1,x2,y}                          platformă subțire (linie) cu fața de sus la y
  //  spikes  {x1,x2,basePy,tipPy,count,dir}     grup de țepi desenați (count = câți a desenat copilul)
  //  orb     {cx,cy}                            orb galben de săritură (cerculeț hașurat / plin)
  //  pad     {x1,x2}                            pad galben de săritură (liniuța groasă de pe podea)
  //  portal  {x1,x2,y1,y2,mode}                 golul prin care intri (trecere în alt mod)
  //  line    {points:[[x,y],...]}               linie decorativă
  const objects = [
    // ───────────── IMAGINEA 1 — secțiunea CUB (o scară de platforme care urcă spre dreapta) ─────────────
    { id: 'i1_orb0', img: 'img1', kind: 'orb', cx: 226, cy: 1264, note: 'Cerculețul plin de lângă tufiș, aproape de podea = orb (îl atingi direct de pe podea)' },
    { id: 'i1_bush1', img: 'img1', kind: 'line', fill: 'none', note: 'Tufișul mâzgălit de pe podea — DECOR (are bucle rotunde ca tufișurile de pe platforme, nu „A”-uri ca țepii lui Tudor)',
      points: [[216,1318],[230,1296],[250,1290],[262,1268],[276,1296],[290,1262],[304,1290],[318,1266],[334,1282],[352,1300],[336,1318],[300,1322],[260,1320],[216,1318]] },
    { id: 'i1_blocks', img: 'img1', kind: 'block', x1: 402, x2: 598, y1: 1285, y2: 1332, note: 'Rândul de 4 pătrățele de pe podea (blocuri, 1 bloc înălțime)' },
    { id: 'i1_bspike', img: 'img1', kind: 'spikes', dir: 'up', x1: 452, x2: 496, basePy: 1285, tipPy: 1232, count: 1, note: 'Țepul de pe al doilea pătrățel' },
    { id: 'i1_slab1', img: 'img1', kind: 'slab', x1: 631, x2: 969, y: 1239, note: 'Platforma 1 (linie, la 2 pătrățele deasupra podelei)' },
    { id: 'i1_s1', img: 'img1', kind: 'spikes', dir: 'up', x1: 678, x2: 922, basePy: 1239, tipPy: 1186, count: 5, note: 'Cei 5 țepi de pe platforma 1' },
    { id: 'i1_orb1', img: 'img1', kind: 'orb', cx: 806, cy: 1161, note: 'Orbul de deasupra țepului din mijloc (platforma 1)' },
    { id: 'i1_slab2', img: 'img1', kind: 'slab', x1: 1025, x2: 1316, y: 1199, note: 'Platforma 2 (la 3 pătrățele)' },
    { id: 'i1_s2', img: 'img1', kind: 'spikes', dir: 'up', x1: 1062, x2: 1203, basePy: 1199, tipPy: 1142, count: 3, note: 'Cei 3 țepi de pe platforma 2' },
    { id: 'i1_orb2', img: 'img1', kind: 'orb', cx: 1231, cy: 1128, note: 'Orbul de după țepii platformei 2 (urcă pe platforma 3)' },
    { id: 'i1_slab3', img: 'img1', kind: 'slab', x1: 1304, x2: 1671, y: 1100, note: 'Platforma 3 (la 5 pătrățele)' },
    { id: 'i1_bush2', img: 'img1', kind: 'line', fill: 'none', note: 'Tufișul de pe platforma 3 (bucle rotunde) — DECOR',
      points: [[1346,1098],[1344,1060],[1360,1044],[1372,1058],[1380,1046],[1396,1042],[1408,1056],[1404,1074],[1418,1086],[1414,1104],[1404,1112]] },
    { id: 'i1_s3', img: 'img1', kind: 'spikes', dir: 'up', x1: 1508, x2: 1560, basePy: 1100, tipPy: 1014, count: 1, note: 'Țepul mare „A” de pe platforma 3 (desenat ~1.8 pătrățele; în joc un țep are 1 bloc)' },
    { id: 'i1_s3bar', img: 'img1', kind: 'line', fill: 'none', note: 'Bara din mijlocul lui „A” — decor', points: [[1514,1056],[1556,1056]] },
    { id: 'i1_orb3', img: 'img1', kind: 'orb', cx: 1674, cy: 1024, note: 'Orbul de la capătul platformei 3 (urcă pe platforma 4)' },
    { id: 'i1_slab4', img: 'img1', kind: 'slab', x1: 1692, x2: 1909, y: 1048, note: 'Platforma 4 (la 6 pătrățele)' },
    { id: 'i1_tree', img: 'img1', kind: 'line', fill: 'none', note: 'Copacul / tufișul în formă de „Y” de pe platforma 4 — DECOR',
      points: [[1748,1046],[1750,950],[1764,975],[1778,955],[1790,940],[1800,962],[1814,950],[1832,965],[1840,990],[1842,1046]] },
    { id: 'i1_orb4', img: 'img1', kind: 'orb', cx: 1762, cy: 924, note: 'Cerculețul din vârful copacului = orb (primul din lanțul spre poartă)' },
    { id: 'i1_orb5', img: 'img1', kind: 'orb', cx: 1858, cy: 826, note: 'Orbul de sub poartă (al doilea din lanțul spre poartă)' },
    { id: 'i1_gateTop', img: 'img1', kind: 'line', fill: 'none', note: 'Poarta — capacul de sus (linie)', points: [[1905,607],[1985,605]] },
    { id: 'i1_gateBottom', img: 'img1', kind: 'line', fill: 'none', note: 'Poarta — capacul de jos (linie)', points: [[1910,752],[1985,750]] },
    { id: 'i1_gateBar', img: 'img1', kind: 'line', fill: 'none', note: 'Poarta — bara hașurată din dreapta', points: [[1975,612],[1978,745]] },
    { id: 'i1_portal', img: 'img1', kind: 'portal', mode: 'ship', x1: 1910, x2: 1985, y1: 607, y2: 752, note: 'Poarta hașurată din aer = portal spre NAVĂ (aici începe secțiunea din imaginea 2)' },

    // ───────────── IMAGINEA 2 — secțiunea NAVĂ (bandă înaltă de 26 de pătrățele) ─────────────
    { id: 'i2_ceiling', img: 'img2', kind: 'line', note: 'Tavanul (linia dreaptă de sus)', points: [[0,243],[1000,247],[2016,251]] },
    { id: 'i2_c1', img: 'img2', kind: 'spikes', dir: 'down', x1: 10, x2: 250, basePy: 248, tipPy: 293, count: 6, note: 'Țepi în tavan (stânga)' },
    { id: 'i2_p1', img: 'img2', kind: 'block', x1: 255, x2: 312, y1: 248, y2: 567, note: 'Stâlpul atârnat din stânga' },
    { id: 'i2_p1tip', img: 'img2', kind: 'spikes', dir: 'down', x1: 255, x2: 312, basePy: 567, tipPy: 617, count: 1, note: 'Vârful stâlpului atârnat' },
    { id: 'i2_brArm', img: 'img2', kind: 'block', x1: 312, x2: 409, y1: 473, y2: 520, note: 'Brațul în formă de „Γ” dintre stâlp și monstru — bara orizontală' },
    { id: 'i2_brDrop', img: 'img2', kind: 'block', x1: 363, x2: 409, y1: 520, y2: 610, note: 'Brațul „Γ” — partea care coboară' },
    { id: 'i2_brTip', img: 'img2', kind: 'spikes', dir: 'down', x1: 363, x2: 409, basePy: 610, tipPy: 660, count: 1, note: 'Vârful brațului „Γ”' },
    { id: 'i2_c2', img: 'img2', kind: 'spikes', dir: 'down', x1: 322, x2: 940, basePy: 248, tipPy: 300, count: 13, note: 'Țepi în tavan, deasupra monstrului (desenați ondulat)' },
    // monstrul: rama pătrată cu țepi de jur împrejur, atârnată de tavan cu lanțuri
    { id: 'i2_mBody', img: 'img2', kind: 'block', x1: 466, x2: 837, y1: 466, y2: 788, note: 'MONSTRUL — rama pătrată (bloc solid; fața e desenată pe el)' },
    { id: 'i2_mTop', img: 'img2', kind: 'spikes', dir: 'up', x1: 466, x2: 837, basePy: 466, tipPy: 409, count: 11, note: 'Monstrul — țepii de deasupra' },
    { id: 'i2_mBottom', img: 'img2', kind: 'spikes', dir: 'down', x1: 466, x2: 837, basePy: 788, tipPy: 838, count: 11, note: 'Monstrul — țepii de dedesubt' },
    { id: 'i2_mLeft', img: 'img2', kind: 'line', fill: 'none', note: 'Monstrul — țepii din stânga (îndreptați spre stânga): motorul nu are țepi orizontali, rămân desen; peretele monstrului omoară oricum',
      points: zigzagV(466, 412, 470, 785, 7) },
    { id: 'i2_mRight', img: 'img2', kind: 'line', fill: 'none', note: 'Monstrul — țepii din dreapta (îndreptați spre dreapta): desen (motorul nu are țepi orizontali)',
      points: zigzagV(837, 887, 470, 785, 7) },
    { id: 'i2_mEyeL', img: 'img2', kind: 'line', fill: 'none', note: 'Monstrul — ochiul stâng (decor)', points: [[509,559],[598,559],[598,649],[509,649],[509,559]] },
    { id: 'i2_mEyeR', img: 'img2', kind: 'line', fill: 'none', note: 'Monstrul — ochiul drept (decor)', points: [[698,570],[784,570],[784,649],[698,649],[698,570]] },
    { id: 'i2_mTeeth', img: 'img2', kind: 'line', fill: 'none', note: 'Monstrul — dinții (decor)',
      points: [[509,695],[791,695],[791,745],[509,745],[509,695],[555,695],[555,745],[600,745],[600,695],[650,695],[650,745],[693,745],[693,695],[745,695],[745,745]] },
    { id: 'i2_mBrows', img: 'img2', kind: 'line', fill: 'none', note: 'Monstrul — sprâncenele mâzgălite (decor)', points: [[606,500],[616,480],[626,500],[636,480],[646,500],[660,525],[672,545],[700,490],[720,500]] },
    { id: 'i2_chainL', img: 'img2', kind: 'line', fill: 'none', note: 'Lanțul din stânga (cercuri) de care atârnă monstrul — decor',
      points: [[448,250]].concat(circle(448, 300, 22), circle(448, 345, 22), circle(448, 390, 22), [[448,466]]) },
    { id: 'i2_chainR', img: 'img2', kind: 'line', fill: 'none', note: 'Lanțul din dreapta (cercuri) — decor',
      points: [[851,250]].concat(circle(851, 300, 22), circle(851, 345, 22), circle(851, 390, 22), [[851,466]]) },
    // turnurile din stânga și castelul
    { id: 'i2_f1', img: 'img2', kind: 'spikes', dir: 'up', x1: 40, x2: 230, basePy: 1455, tipPy: 1395, count: 4, note: 'Țepi pe podea (stânga)' },
    { id: 'i2_t1', img: 'img2', kind: 'block', x1: 230, x2: 276, y1: 1122, y2: 1455, note: 'Turnul 1 (din podea)' },
    { id: 'i2_t1tip', img: 'img2', kind: 'spikes', dir: 'up', x1: 230, x2: 276, basePy: 1122, tipPy: 1068, count: 1, note: 'Vârful ascuțit al turnului 1' },
    { id: 'i2_t1bar', img: 'img2', kind: 'block', x1: 276, x2: 322, y1: 1122, y2: 1165, note: 'Turnul 1 — puntea spre turela din dreapta' },
    { id: 'i2_t1b', img: 'img2', kind: 'block', x1: 322, x2: 368, y1: 1072, y2: 1165, note: 'Turnul 1 — turela din dreapta (nu ajunge la podea)' },
    { id: 'i2_t1btip', img: 'img2', kind: 'spikes', dir: 'up', x1: 322, x2: 368, basePy: 1072, tipPy: 1017, count: 1, note: 'Vârful turelei turnului 1' },
    { id: 'i2_f2', img: 'img2', kind: 'spikes', dir: 'up', x1: 276, x2: 412, basePy: 1455, tipPy: 1392, count: 4, note: 'Țepi pe podea (între turnul 1 și turnul 2)' },
    { id: 'i2_t2', img: 'img2', kind: 'block', x1: 415, x2: 468, y1: 1068, y2: 1455, note: 'Turnul 2 (lipit de castel)' },
    { id: 'i2_t2tip', img: 'img2', kind: 'spikes', dir: 'up', x1: 415, x2: 468, basePy: 1068, tipPy: 1011, count: 1, note: 'Vârful ascuțit al turnului 2' },
    { id: 'i2_castle', img: 'img2', kind: 'block', x1: 468, x2: 834, y1: 1022, y2: 1455, note: 'CASTELUL hașurat (grila desenată pe el e decor)' },
    { id: 'i2_castleRoof', img: 'img2', kind: 'block', x1: 468, x2: 849, y1: 976, y2: 1022, note: 'Castelul — acoperișul desenat în perspectivă (paralelogramul de sus)' },
    { id: 'i2_castleSpikes', img: 'img2', kind: 'spikes', dir: 'up', x1: 468, x2: 849, basePy: 976, tipPy: 938, count: 8, note: 'Castelul — țepii de pe acoperiș (desenați pe două rânduri, în perspectivă; aici un singur rând, pe muchia de sus)' },
    { id: 'i2_castleGrid', img: 'img2', kind: 'line', fill: 'none', note: 'Castelul — liniile grilei (decor)',
      points: [[468,1065],[834,1065],[834,1111],[468,1111],[468,1165],[834,1165],[834,1207],[468,1207],[468,1257],[834,1257],[834,1303],[468,1303],[468,1345],[834,1345],[834,1392],[468,1392]] },
    { id: 'i2_castleGridV', img: 'img2', kind: 'line', fill: 'none', note: 'Castelul — liniile verticale ale grilei (decor)',
      points: [[511,1022],[511,1455],[557,1455],[557,1022],[599,1022],[599,1455],[641,1455],[641,1022],[695,1022],[695,1455],[745,1455],[745,1022],[791,1022],[791,1455]] },
    { id: 'i2_f3', img: 'img2', kind: 'spikes', dir: 'up', x1: 834, x2: 880, basePy: 1455, tipPy: 1390, count: 1, note: 'Țep pe podea (după castel)' },
    { id: 'i2_t3', img: 'img2', kind: 'block', x1: 880, x2: 926, y1: 1068, y2: 1455, note: 'Turnul 3 (după castel)' },
    { id: 'i2_t3tip', img: 'img2', kind: 'spikes', dir: 'up', x1: 880, x2: 926, basePy: 1068, tipPy: 1015, count: 1, note: 'Vârful ascuțit al turnului 3' },
    { id: 'i2_f4', img: 'img2', kind: 'spikes', dir: 'up', x1: 926, x2: 973, basePy: 1455, tipPy: 1403, count: 1, note: 'Țep pe podea (după turnul 3)' },
    // structura atârnată cu gheare
    { id: 'i2_hCol', img: 'img2', kind: 'block', x1: 971, x2: 1062, y1: 248, y2: 834, note: 'Structura cu gheare — coloana lungă din tavan' },
    { id: 'i2_hBox', img: 'img2', kind: 'block', x1: 1062, x2: 1242, y1: 655, y2: 834, note: 'Structura cu gheare — partea din dreapta (dreptunghiul cu hașuri, al doilea „picior”)' },
    { id: 'i2_hClawL', img: 'img2', kind: 'spikes', dir: 'down', x1: 950, x2: 1075, basePy: 834, tipPy: 955, count: 3, note: 'Ghearele din stânga (desenate ~2.5 pătrățele; în joc un țep are 1 bloc)' },
    { id: 'i2_hClawR', img: 'img2', kind: 'spikes', dir: 'down', x1: 1142, x2: 1258, basePy: 834, tipPy: 945, count: 3, note: 'Ghearele din dreapta (desenate ~2.4 pătrățele; în joc un țep are 1 bloc)' },
    { id: 'i2_c3', img: 'img2', kind: 'spikes', dir: 'down', x1: 1062, x2: 1700, basePy: 248, tipPy: 320, count: 15, note: 'Țepi în tavan (dreapta, desenați ondulat, unii mai lungi)' },
    // turnurile în trepte care urcă spre poarta finală
    { id: 'i2_f5', img: 'img2', kind: 'spikes', dir: 'up', x1: 1032, x2: 1198, basePy: 1455, tipPy: 1410, count: 5, note: 'Țepi pe podea (sub structura cu gheare)' },
    { id: 'i2_aCol', img: 'img2', kind: 'block', x1: 973, x2: 1028, y1: 1117, y2: 1455, note: 'Turnul A (din podea)' },
    { id: 'i2_aColTip', img: 'img2', kind: 'spikes', dir: 'up', x1: 973, x2: 1028, basePy: 1117, tipPy: 1073, count: 1, note: 'Vârful turnului A' },
    { id: 'i2_aBar', img: 'img2', kind: 'block', x1: 1028, x2: 1115, y1: 1167, y2: 1212, note: 'Turnul A — puntea spre turelă' },
    { id: 'i2_aTur', img: 'img2', kind: 'block', x1: 1115, x2: 1165, y1: 1133, y2: 1212, note: 'Turnul A — turela din dreapta' },
    { id: 'i2_aTurTip', img: 'img2', kind: 'spikes', dir: 'up', x1: 1115, x2: 1165, basePy: 1133, tipPy: 1079, count: 1, note: 'Vârful turelei A' },
    { id: 'i2_bCol', img: 'img2', kind: 'block', x1: 1207, x2: 1257, y1: 1175, y2: 1455, note: 'Turnul B (din podea; de aici pornește scara de turele)' },
    { id: 'i2_bColTip', img: 'img2', kind: 'spikes', dir: 'up', x1: 1207, x2: 1257, basePy: 1175, tipPy: 1110, count: 1, note: 'Vârful turnului B' },
    { id: 'i2_bBar', img: 'img2', kind: 'block', x1: 1257, x2: 1340, y1: 1208, y2: 1254, note: 'Scara — puntea 1' },
    { id: 'i2_bTur', img: 'img2', kind: 'block', x1: 1340, x2: 1390, y1: 1087, y2: 1254, note: 'Scara — turela 1' },
    { id: 'i2_bTurTip', img: 'img2', kind: 'spikes', dir: 'up', x1: 1340, x2: 1390, basePy: 1087, tipPy: 1021, count: 1, note: 'Vârful turelei 1' },
    { id: 'i2_cBar', img: 'img2', kind: 'block', x1: 1390, x2: 1507, y1: 1108, y2: 1158, note: 'Scara — puntea 2' },
    { id: 'i2_cTur', img: 'img2', kind: 'block', x1: 1507, x2: 1582, y1: 979, y2: 1158, note: 'Scara — turela 2' },
    { id: 'i2_cTurTip', img: 'img2', kind: 'spikes', dir: 'up', x1: 1507, x2: 1582, basePy: 979, tipPy: 925, count: 1, note: 'Vârful turelei 2' },
    { id: 'i2_dBar', img: 'img2', kind: 'block', x1: 1582, x2: 1661, y1: 1021, y2: 1062, note: 'Scara — puntea 3' },
    { id: 'i2_dTur', img: 'img2', kind: 'block', x1: 1661, x2: 1723, y1: 875, y2: 1062, note: 'Scara — turela 3 (cea mai înaltă)' },
    { id: 'i2_dTurTip', img: 'img2', kind: 'spikes', dir: 'up', x1: 1661, x2: 1723, basePy: 875, tipPy: 833, count: 1, note: 'Vârful turelei 3' },
    { id: 'i2_f6', img: 'img2', kind: 'spikes', dir: 'up', x1: 1265, x2: 1394, basePy: 1455, tipPy: 1410, count: 4, note: 'Țepi pe podea (sub scară)' },
    { id: 'i2_f7', img: 'img2', kind: 'spikes', dir: 'up', x1: 1394, x2: 1760, basePy: 1455, tipPy: 1395, count: 10, note: 'Țepi pe podea (dreapta, unii mai înalți)' },
    // poarta finală: dreptunghi deschis în stânga
    { id: 'i2_gateTop', img: 'img2', kind: 'block', x1: 1750, x2: 1983, y1: 670, y2: 692, note: 'Poarta finală — latura de sus (linie)' },
    { id: 'i2_gateBottom', img: 'img2', kind: 'slab', x1: 1750, x2: 1983, y: 830, note: 'Poarta finală — latura de jos (linie)' },
    { id: 'i2_gateBack', img: 'img2', kind: 'line', fill: 'none', note: 'Poarta finală — peretele din spate (dreapta): când nava ajunge la el, nivelul e terminat', points: [[1983,692],[1990,830]] },
    { id: 'i2_finish', img: 'img2', kind: 'portal', mode: 'finish', x1: 1750, x2: 1983, y1: 692, y2: 830, note: 'Interiorul porții finale = FINALUL nivelului (finishX = peretele din spate)' },
  ];

  function image(id) { return images.find((i) => i.id === id); }
  // px (din poză) -> coordonate de joc în blocuri
  function toBlocks(imgId, px, py) {
    const im = image(imgId);
    return { x: im.xOffset + px / im.pxPerBlockX, y: (im.floorPy - py) / im.pxPerBlockY };
  }

  const T = { slug: 'nivel-2', images, objects, image, toBlocks };
  root.TRANSCRIPTIONS = root.TRANSCRIPTIONS || {};
  root.TRANSCRIPTIONS['nivel-2'] = T;
  if (typeof module !== 'undefined' && module.exports) module.exports = T;
})(typeof window !== 'undefined' ? window : globalThis);
