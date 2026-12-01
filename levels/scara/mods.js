// Nivelul „scara” — modificările de jucabilitate și opțiunile nivelului (folosit doar de unelte, în Node).
//
// tools/build_level.js scara  citește transcription.js + acest fișier și scrie level.js.
// tools/solve.js scara        folosește SOLVER_ZONES pentru raportul pe zone al secțiunii navă.
//
// Fiecare modificare are `mod` (sau `remove`) = explicația în română: *ce* s-a schimbat și *de ce*.
'use strict';

// ───────────── MODIFICĂRI DE JUCABILITATE ─────────────
// cheie = id de obiect din level (ex. 'i1_s3_4') SAU id din transcriere (se aplică tuturor celulelor).
//   dx, dy      deplasare (blocuri)
//   set         câmpuri suprascrise (x, y, w, h)
//   dh          schimbarea înălțimii (blocuri)
//   remove      motivul (obiectul trece în LEVEL.removed)
//   add         obiect NOU (nedesenat), cu cheia ca id: { type, x, y, ... } ca în level.js (ex. un portal)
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
// X-ul (scările în 45°: V-ul din tavan și Λ-ul din podea, cu culoarul strâmt din mijloc) se joacă în modul VAL
mods(['p_val'], { add: { type: 'portal', x: 88.5, y: 5.5, w: 1, h: 10, mode: 'wave' },
  mod: 'Portal spre VAL adăugat (Tudor nu l-a desenat): X-ul cu scări în 45° e un culoar de „val” ca în Geometry Dash (valul urcă și coboară exact în 45°). Portalul umple tot golul dintre stâlpul din podea și stâlpul atârnat, ca să nu poată fi ocolit.' });
mods(['p_nava'], { add: { type: 'portal', x: 120, y: 11, w: 1, h: 4.5, mode: 'ship' },
  mod: 'Portal înapoi spre NAVĂ adăugat (nedesenat), la ieșirea din X, chiar în fața culoarului drept din dreapta (până la final, culoarul rămâne pentru navă). Acoperă intrarea în culoar (y 11.5–15) cu 0.5 în plus sus și jos, ca să nu poată fi ocolit; golurile de deasupra și de dedesubt sunt închise cu zidurile w_sus / w_jos.' });
mods(['w_jos'], { add: { type: 'block', x: 121, y: 7.5, w: 0.5, h: 4 },
  mod: 'Zid NOU (nedesenat) la intrarea în culoarul din dreapta, între treapta Λ-ului și linia de jos a culoarului: altfel nava ieșea din portal pe sub linia de jos și zbura până la final pe lângă scara Λ-ului, ocolind culoarul cu țepi.' });
mods(['w_sus'], { add: { type: 'block', x: 121, y: 15.5, w: 0.5, h: 3 },
  mod: 'Zid NOU (nedesenat) la intrarea în culoarul din dreapta, între linia de sus a culoarului și treapta V-ului: închide golul de deasupra, ca nava să nu poată ocoli culoarul nici pe sus.' });
// prima bucată de navă (de la portalul navei, x ≈ 66.5, la portalul valului, x = 88.5): culoarul era de 18–25 de
// blocuri și nava zbura drept, la mijloc, ~2 s. Acum trece prin 3 porți de ~4–5 blocuri, la înălțimi diferite:
// poarta nouă (x 71.5, puțin sub intrare) → sub stâlpul atârnat 1 (jos) → peste căsuța stâlpului din podea (sus) → val.
// Prima poartă e puțin sub înălțimea la care intră nava (nava cade singură spre ea), ca să nu ceară apăsare imediat
// după portal (~400 ms de gândire). Mai multe urcări / coborâri nu încap: nava urcă / coboară cel mult ~0.8 blocuri
// pe bloc de drum, iar porțile sunt la ~6 blocuri una de alta.
mods(['s_p0'], { add: { type: 'block', x: 71.5, y: 0, w: 1.5, h: 5 },
  mod: 'Stâlp NOU din podea (nedesenat), în locul gol de după portalul navei, în stilul lui Tudor (stâlp cu țep în vârf). Cu stâlpul nou atârnat de deasupra face prima poartă (~4.5 blocuri, puțin sub înălțimea la care intră nava): prima bucată de navă era prea ușoară — zbor drept, culoar de 18–25 de blocuri.' });
mods(['s_p0s'], { add: { type: 'spike', x: 71.5, y: 5, dir: 'up' }, mod: 'Țepul din vârful stâlpului nou din podea (vârful la y = 6).' });
mods(['s_h0'], { add: { type: 'block', x: 71.5, y: 11.5, w: 1.5, h: 14.5 },
  mod: 'Stâlp NOU atârnat de tavan (nedesenat), deasupra stâlpului nou din podea: împreună fac prima poartă (între y = 6 și y = 10.5).' });
mods(['s_h0s'], { add: { type: 'spike', x: 71.5, y: 10.5, dir: 'down' }, mod: 'Țepul din vârful stâlpului nou atârnat (vârful la y = 10.5).' });
mods(['i2_h1a'], { set: { y: 9, h: 17 }, mod: 'Piciorul lung al stâlpului atârnat 1 lungit cu 11.5 blocuri în jos (vârful la y = 8 în loc de 19.5): nava trebuie să coboare pe sub el, printr-o poartă de ~4.5 blocuri deasupra stâlpului mic din podea.' });
mods(['i2_h1as'], { dy: -11.5, mod: 'Vârful piciorului lung coborât cu 11.5, împreună cu piciorul.' });
mods(['i2_h1b'], { set: { y: 12.5, h: 10 }, mod: 'Piciorul scurt al stâlpului atârnat 1 lungit cu 8 blocuri în jos (vârful la y = 11.5): rămâne mai sus decât piciorul lung, ca nava să aibă loc să urce spre stâlpul din podea.' });
mods(['i2_h1bs'], { dy: -8, mod: 'Vârful piciorului scurt coborât cu 8, împreună cu piciorul.' });
mods(['i2_f1_5'], { remove: 'Țepul de podea desenat mai înalt (sub stâlpul atârnat 1) devine un stâlp mic cu țep (s_p1): cu stâlpul atârnat lungit, golul de dedesubt ar fi rămas de ~7 blocuri.' });
mods(['s_p1'], { add: { type: 'block', x: 77.5, y: 0, w: 1, h: 2.5 },
  mod: 'Stâlp mic din podea, în locul țepului desenat mai înalt de sub stâlpul atârnat 1 (vârful la y = 3.5): împreună cu piciorul lung lungit face a doua poartă, de ~4.5 blocuri.' });
mods(['s_p1s'], { add: { type: 'spike', x: 77.5, y: 2.5, dir: 'up' }, mod: 'Țepul din vârful stâlpului mic din podea.' });
mods(['i2_pL'], { set: { h: 4.5 }, mod: 'Căsuța din stânga a stâlpului din podea înălțată cu 2.5 (vârful la y = 10 în loc de 7.5): după ce a coborât sub stâlpul atârnat 1, nava trebuie să urce din nou peste ea.' });
mods(['i2_pLs'], { dy: 2.5, mod: 'Vârful căsuței din stânga ridicat cu 2.5, împreună cu ea.' });
mods(['i2_h2a'], { set: { y: 15, h: 11 }, mod: 'Piciorul lung al stâlpului atârnat 2 lungit cu 2 în jos (vârful la y = 14): între el și căsuța înălțată a stâlpului din podea rămâne a treia poartă, de ~4 blocuri.' });
mods(['i2_h2as'], { dy: -2, mod: 'Vârful piciorului lung al stâlpului atârnat 2 coborât cu 2, împreună cu piciorul.' });
// culoarul din mijlocul X-ului (val) și cel din dreapta (navă): 3 pătrățele cu țepi mărunți sus și jos
mods(['i2_vBot'], { dy: 0.5, mod: 'Fundul V-ului (peretele de sus al culoarului din mijlocul X-ului) ridicat cu 0.5: între țepii mărunți de sus și cei de jos valul avea ~1.9 blocuri liber și 8 schimbări de direcție la rând cu doar ~100 ms marjă fiecare; cu 0.5 în plus, marja e ≥ 125 ms.' });
mods(['i2_tUp'], { dy: 0.5, mod: 'Linia de sus a culoarului din dreapta ridicată cu 0.5: între țepii mărunți de sus și cei de jos nava avea doar ~1.7 blocuri liber (cu cei doi țepi mai mari, ~1.35).' });
mods(['i2_vBotS', 'i2_tUpS'], { dy: 0.5, mod: 'Țepii mărunți de sub peretele de sus al culoarului ridicați cu 0.5, împreună cu peretele.' });

// ───────────── NOTE GENERALE (apar în LEVEL.notes și în mock-up) ─────────────
const NOTES = [
  'Scara: 1 pătrățel al caietului = 1 bloc pe verticală (47.5 px pe foaia 1, 45.5 px pe foaia 2). Pe orizontală desenele sunt întinse de 1.5× (ca la nivelul 3): la 1:1 treptele și golurile dintre țepi erau mai scurte decât un salt (~4.6 blocuri lungime, ~2.1 înălțime).',
  'Am adăugat 10 blocuri de elan la început: jucătorul pornește de la x = 0, desenul 1 începe la x = 5 (primul bloc la x = 10), desenul 2 la x = 70.',
  'Pozițiile sunt aliniate la o grilă de 0.5 bloc. Fiecare grup de țepi desenați devine round(lățime în blocuri) țepi de câte 1 bloc; din cauza întinderii de 1.5×, unele șiruri au ieșit cu un țep în plus față de desen — acolo am păstrat câți a desenat Tudor. Țepii desenați mai mici de ~0.6 bloc (zig-zag-ul mărunt din culoare) sunt „small”.',
  'Treptele scării din desenul 1 și platforma de sus sunt platforme subțiri de 0.5, cu fața de sus pe linia desenată; acoperișul de deasupra platformei e solid (fața de jos pe linie).',
  'Secțiunea navă are zona de zbor de 26 de blocuri (tavanul desenat e la 26 de pătrățele de podea): shipBounds = { floor: 0, ceiling: 26 }. Obiectele atârnate de tavanul desenat sunt lipite de y = 26.',
  'Scările în 45° ale X-ului (V-ul din tavan și Λ-ul din podea, cu culoarul strâmt din mijloc) sunt un culoar de „val” ca în Geometry Dash: am adăugat un portal spre val înainte de X (x = 88.5) și unul înapoi spre navă la ieșirea din el (x = 120), chiar în fața culoarului drept din dreapta; două ziduri mici (w_sus, w_jos) închid golurile dintre culoar și scări, ca nava să nu poată zbura pe lângă culoar până la final. Valul urcă (ținut) și coboară (eliberat) exact în 45°, deci poate urma scările (panta lor e mai mică, ~34°); prin culoarul din mijloc trece în zig-zag.',
  'Prima bucată de navă (de la portalul navei la portalul valului) era prea ușoară: culoar de 18–25 de blocuri, zbor drept ~2 s. Am lungit în jos stâlpii atârnați ai lui Tudor, am înălțat căsuța stâlpului din podea și am adăugat 3 stâlpi nedesenați (cu țep în vârf, ca ai lui): acum nava trece prin 3 porți de ~4.5 blocuri — puțin sub intrare, jos sub stâlpul atârnat 1, apoi sus peste stâlpul din podea.',
  'Poarta hașurată din desenul 1 este portalul spre navă; linia hașurată ștearsă din capătul culoarului din desenul 2 este finalul (finishX = 135).',
  'Modificările de jucabilitate (cât mai mici) sunt marcate pe fiecare obiect cu `mod` (de ce) și `orig` (geometria fidelă); obiectele scoase sunt în `removed`. Verificat cu node tools/solve.js (fereastra fiecărei apăsări din cub și a fiecărei schimbări de direcție a valului ≥ 80 ms, culoar liber pentru navă ≥ 1.8 blocuri, pentru val ≥ 1.2).',
];

// ───────────── ZONELE SECȚIUNII NAVĂ (doar pentru raportul solverului) ─────────────
// [nume, [id-uri din transcriere]] — solverul raportează cel mai strâmt culoar din fiecare zonă.
const v = (p, n) => Array.from({ length: n }, (_, i) => [`${p}${i + 1}`, `${p}${i + 1}s`]).flat();
const SOLVER_ZONES = [
  ['Poarta nouă de după portalul navei', ['s_p0', 's_p0s', 's_h0', 's_h0s']],
  ['Stâlpii atârnați „h” / țepii de podea', ['s_p1', 's_p1s', 'i2_c1', 'i2_h1a', 'i2_h1as', 'i2_h1arm', 'i2_h1b', 'i2_h1bs', 'i2_c2', 'i2_f1']],
  ['Stâlpul atârnat 2 / stâlpul din podea', ['i2_h2a', 'i2_h2as', 'i2_h2arm', 'i2_h2b', 'i2_h2bs', 'i2_c3', 'i2_pL', 'i2_pLs', 'i2_pArm', 'i2_pR', 'i2_pRs']],
  ['Pâlnia X-ului (scările din stânga)', [...v('i2_vL', 11), ...v('i2_aL', 11)]],
  ['Culoarul din mijlocul X-ului', ['i2_vBot', 'i2_vBotS', 'i2_aTop', 'i2_aTopS']],
  ['Ieșirea din X (scările din dreapta)', [...v('i2_vR', 11), ...v('i2_aR', 11), 'w_jos', 'w_sus']],
  ['Culoarul din dreapta, până la final', ['i2_tUp', 'i2_tUpS', 'i2_tLo', 'i2_tLoS1', 'i2_tLoS2', 'i2_tLoS3']],
];

module.exports = {
  order: 2,                                 // locul în meniul „Alege nivelul” (null = ciornă, nu apare în joc);
                                            // numele afișat e automat: „Nivelul <locul>” (sau `title`, dacă e dat)
  speed: 10.386,                            // blocuri/secundă
  startX: 0,
  shipBounds: { floor: 0, ceiling: 26 },    // podeaua și tavanul zonei de zbor a navei (tavanul desenat: 26 de pătrățele)
  extraX: {},                               // blocuri în plus lăsate înaintea unei foi (aici: niciuna)
  mods: MODS,
  notes: NOTES,
  solverZones: SOLVER_ZONES,
};
