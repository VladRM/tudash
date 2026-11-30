// Nivelul 1 — modificările de jucabilitate și opțiunile nivelului (folosit doar de unelte, în Node).
//
// tools/build_level.js nivel-1  citește transcription.js + acest fișier și scrie level.js.
// tools/solve.js nivel-1        folosește SOLVER_ZONES pentru raportul pe zone al secțiunii navă.
//
// Fiecare modificare are `mod` (sau `remove`) = explicația în română: *ce* s-a schimbat și *de ce*.
'use strict';

// ───────────── MODIFICĂRI DE JUCABILITATE ─────────────
// cheie = id de obiect din level (ex. 'i1_s3_4') SAU id din transcriere (se aplică tuturor celulelor).
//   dx, dy      deplasare (blocuri)
//   set         câmpuri suprascrise (x, y, w, h)
//   dh          schimbarea înălțimii (blocuri)
//   remove      motivul (obiectul trece în LEVEL.removed)
//   mod         explicația (RO)
const MODS = {};
const mods = (ids, m) => ids.forEach((id) => { MODS[id] = Object.assign({}, m); });

// ── secțiunea CUB (desenul 1) ──
// primul obstacol: țepul de pe blocul de 1 se sare de pe podea doar cu o fereastră de ~75 ms
mods(['i1_blocks'], { set: { h: 0.5 }, mod: 'Rândul de 5 blocuri de pe podea coborât la jumătate de bloc: săritura de pe podea peste țepul de pe el avea o fereastră de doar ~75 ms (primul obstacol al nivelului).' });
mods(['i1_s1'], { dy: -0.5, mod: 'Țepul de pe primul bloc coborât cu 0.5, împreună cu blocurile.' });
// scara: treptele sunt la 2 pătrățele una de alta (3 blocuri după întindere) și urcă câte 1, dar un salt urcă 1 bloc
// abia după ~4 blocuri — cubul rămâne tot mai în urmă de la o treaptă la alta și nu mai ajunge pe a 4-a
mods(['i1_slab1'], { dx: -1.5, dy: -0.5, mod: 'Treapta 1 a scării mutată cu 1.5 la stânga și 0.5 mai jos: un salt urcă o treaptă abia după ~4 blocuri, iar treptele sunt la 3; cu treapta 1 mai aproape (și mai jos), cubul poate călca pe fiecare treaptă până sus.' });
mods(['i1_slab2'], { dx: -0.5, mod: 'Treapta 2 a scării mutată cu 0.5 la stânga, ca să rămână la distanța potrivită de treapta 1 mutată.' });
// rândul de blocuri din aer
mods(['i1_tri'], { remove: 'Triunghiul care plutește deasupra țepului de pe rândul din aer: ca țep ar fi exact acolo unde trece cubul când sare peste țepul de dedesubt (ar face trecerea imposibilă). L-am scos până ne spune Tudor ce înseamnă (țep în aer? semn „sari aici”?).' });
mods(['i1_s3_1'], { remove: 'Tudor a desenat 3 țepi pe rândul din aer; întins de 1.5× pe orizontală, șirul a ieșit 4 țepi la conversie. Am păstrat 3, câți a desenat el (cu 4 nu se mai poate sări), scoțându-l pe primul: rămâne loc de aterizare după țepul de pe blocul 2.' });
// platforma de sus
mods(['i1_p1_1'], { remove: 'Primii țepi de pe platforma de sus: Tudor a desenat 2, la conversie (întins 1.5×) au ieșit 3. Am scos primul, ca să rămână 2 și să ai loc să aterizezi pe platformă după orbul 2.' });
mods(['i1_p2_4'], { remove: 'Al doilea șir de pe platforma de sus: Tudor a desenat 3 țepi, la conversie au ieșit 4. Am scos ultimul, ca să rămână 3 (cu 4 nu se poate sări).' });
// a doua jumătate a secțiunii cub era prea grea (cerut de Vlad: „lasă niște marje de eroare”): trei țepi la rând,
// săriți de pe loc drept, lasă doar ~55 ms pentru apăsare, iar între cele două șiruri de pe platformă era prea puțin loc
mods(['i1_s3_2'], { remove: 'Șirul de 3 țepi de pe rândul din aer făcut din 2 (scos primul): peste 3 țepi la rând fereastra de apăsare e foarte mică; cu 2, săritura are ~250 ms marjă și rămâne mai mult loc după țepul singur.' });
mods(['i1_p2_3'], { remove: 'Al doilea șir de pe platforma de sus făcut din 3 țepi din 2 (scos ultimul), pentru o marjă de eroare mai mare la săritură (~190 ms în loc de ~90 ms).' });
mods(['i1_p2_1', 'i1_p2_2'], { dx: 1, mod: 'Al doilea șir de pe platforma de sus mutat cu 1 la dreapta: între cele două șiruri era doar 1.5 blocuri — aterizai și trebuia să sari imediat.' });
mods(['i1_p3'], { remove: 'Cei 4 țepi de sub acoperiș sunt desenați mult mai slab (par șterși, ca și cerculețul de lângă ei). Sub acoperiș cubul nu poate sări (acoperișul e la 2 blocuri deasupra platformei), deci cu ei nivelul nu s-ar putea termina.' });

// ── secțiunea NAVĂ (desenul 2) ──
// culoarul din mijlocul X-ului și cel din dreapta: 3 pătrățele cu țepi mărunți sus și jos → doar ~1.7 blocuri liber pentru navă
mods(['i2_vBot', 'i2_tUp'], { dy: 0.5, mod: 'Peretele de sus al culoarului (fundul V-ului și linia de sus din dreapta) ridicat cu 0.5: între țepii mărunți de sus și cei de jos nava avea doar ~1.7 blocuri liber (cu cei doi țepi mai mari, ~1.35).' });
mods(['i2_vBotS', 'i2_tUpS'], { dy: 0.5, mod: 'Țepii mărunți de sub peretele de sus al culoarului ridicați cu 0.5, împreună cu peretele.' });

// ───────────── NOTE GENERALE (apar în LEVEL.notes și în mock-up) ─────────────
const NOTES = [
  'Scara: 1 pătrățel al caietului = 1 bloc pe verticală (47.5 px pe foaia 1, 45.5 px pe foaia 2). Pe orizontală desenele sunt întinse de 1.5× (ca la nivelul 3): la 1:1 treptele și golurile dintre țepi erau mai scurte decât un salt (~4.6 blocuri lungime, ~2.1 înălțime).',
  'Am adăugat 10 blocuri de elan la început: jucătorul pornește de la x = 0, desenul 1 începe la x = 5 (primul bloc la x = 10), desenul 2 la x = 70.',
  'Pozițiile sunt aliniate la o grilă de 0.5 bloc. Fiecare grup de țepi desenați devine round(lățime în blocuri) țepi de câte 1 bloc; din cauza întinderii de 1.5×, unele șiruri au ieșit cu un țep în plus față de desen — acolo am păstrat câți a desenat Tudor. Țepii desenați mai mici de ~0.6 bloc (zig-zag-ul mărunt din culoare) sunt „small”.',
  'Treptele scării din desenul 1 și platforma de sus sunt platforme subțiri de 0.5, cu fața de sus pe linia desenată; acoperișul de deasupra platformei e solid (fața de jos pe linie).',
  'Secțiunea navă are zona de zbor de 26 de blocuri (tavanul desenat e la 26 de pătrățele de podea): shipBounds = { floor: 0, ceiling: 26 }. Obiectele atârnate de tavanul desenat sunt lipite de y = 26.',
  'Scările în 45° ale X-ului (V-ul din tavan și Λ-ul din podea) seamănă cu un culoar de „val” din Geometry Dash, dar motorul are doar cub și navă: le-am făcut pentru navă. Traseul nu le urmează (panta lor e mai mare decât poate urca nava) — ele doar strâng nava spre culoarul din mijloc.',
  'Poarta hașurată din desenul 1 este portalul spre navă; linia hașurată ștearsă din capătul culoarului din desenul 2 este finalul (finishX = 135).',
  'Modificările de jucabilitate (cât mai mici) sunt marcate pe fiecare obiect cu `mod` (de ce) și `orig` (geometria fidelă); obiectele scoase sunt în `removed`. Verificat cu node tools/solve.js (fereastra fiecărei apăsări din cub ≥ 80 ms, culoar liber pentru navă ≥ 1.8 blocuri).',
];

// ───────────── ZONELE SECȚIUNII NAVĂ (doar pentru raportul solverului) ─────────────
// [nume, [id-uri din transcriere]] — solverul raportează cel mai strâmt culoar din fiecare zonă.
const v = (p, n) => Array.from({ length: n }, (_, i) => [`${p}${i + 1}`, `${p}${i + 1}s`]).flat();
const SOLVER_ZONES = [
  ['Stâlpii atârnați „h” / țepii de podea', ['i2_c1', 'i2_h1a', 'i2_h1as', 'i2_h1arm', 'i2_h1b', 'i2_h1bs', 'i2_c2', 'i2_f1']],
  ['Stâlpul atârnat 2 / stâlpul din podea', ['i2_h2a', 'i2_h2as', 'i2_h2arm', 'i2_h2b', 'i2_h2bs', 'i2_c3', 'i2_pL', 'i2_pLs', 'i2_pArm', 'i2_pR', 'i2_pRs']],
  ['Pâlnia X-ului (scările din stânga)', [...v('i2_vL', 11), ...v('i2_aL', 11)]],
  ['Culoarul din mijlocul X-ului', ['i2_vBot', 'i2_vBotS', 'i2_aTop', 'i2_aTopS']],
  ['Ieșirea din X (scările din dreapta)', [...v('i2_vR', 11), ...v('i2_aR', 11)]],
  ['Culoarul din dreapta, până la final', ['i2_tUp', 'i2_tUpS', 'i2_tLo', 'i2_tLoS1', 'i2_tLoS2', 'i2_tLoS3']],
];

module.exports = {
  name: 'Nivelul 1',                        // numele afișat (la fel ca în levels/index.js)
  speed: 10.386,                            // blocuri/secundă
  startX: 0,
  shipBounds: { floor: 0, ceiling: 26 },    // podeaua și tavanul zonei de zbor a navei (tavanul desenat: 26 de pătrățele)
  extraX: {},                               // blocuri în plus lăsate înaintea unei foi (aici: niciuna)
  mods: MODS,
  notes: NOTES,
  solverZones: SOLVER_ZONES,
};
