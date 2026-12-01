// Nivelul „candelabrul” — modificările de jucabilitate și opțiunile nivelului (folosit doar de unelte, în Node).
//
// tools/build_level.js candelabrul  citește transcription.js + acest fișier și scrie level.js.
// tools/solve.js candelabrul        folosește SOLVER_ZONES pentru raportul pe zone al secțiunii navă.
//
// Fiecare modificare are `mod` (sau `remove`) = explicația în română: *ce* s-a schimbat și *de ce*.
'use strict';

// ───────────── MODIFICĂRI DE JUCABILITATE ─────────────
// cheie = id de obiect din level (ex. 'i1_s4_1') SAU id din transcriere (se aplică tuturor celulelor).
//   dx, dy      deplasare (blocuri)
//   set         câmpuri suprascrise (x, y, w, h)
//   dh          schimbarea înălțimii (blocuri)
//   remove      motivul (obiectul trece în LEVEL.removed)
//   mod         explicația (RO)
const MODS = {};
const mods = (ids, m) => ids.forEach((id) => { MODS[id] = Object.assign({}, m); });

// ── secțiunea CUB (desenul 1) ──
// pad → șirul de țepi → orb 1 → orb 2 → platforma lungă: saltul de pe pad (~6.3 blocuri lungime) nu ajungea
// la orbul 1 destul de sus pentru restul lanțului
mods(['i1_pad'], { dx: 1.5, mod: 'Pad-ul mutat cu 1.5 la dreapta, lipit de șirul de țepi: altfel saltul de pe pad nu ajungea la orbul 1.' });
mods(['i1_s2'], { dx: 1, mod: 'Șirul de țepi de după pad mutat cu 1 la dreapta, împreună cu pad-ul.' });
mods(['i1_orb1'], { set: { x: 26.5, y: 2 }, mod: 'Orbul 1 mutat cu 1.5 la stânga și 1 mai sus, ca saltul de pe pad să treacă prin el destul de sus pentru orbul 2.' });
mods(['i1_orb2'], { set: { x: 30, y: 3.5 }, mod: 'Orbul 2 mutat cu 1 la stânga și 0.5 mai sus: din poziția desenată cubul nu ajungea pe platforma lungă.' });
// orbul 3 → T 1 → T 2 → platforma din dreapta
mods(['i1_s3_6'], { remove: 'Ultimul țep de pe stâlpul T 1: după orbul 3 cubul aterizează pe capătul barei T 1 și are nevoie de un pic de loc ca să sară pe T 2.' });
mods(['i1_s4'], { remove: 'Țepii mici din stânga lui T 2 (un țep după conversie): erau exact unde aterizează cubul, iar săritura peste ei devenea imposibilă.' });
mods(['i1_s5'], { dx: 0.5, mod: 'Țepii din dreapta lui T 2 mutați cu 0.5 la dreapta, ca săritura peste ei să ajungă comod pe platforma din dreapta (fereastra era ~40 ms).' });
mods(['i1_slab2'], { set: { x: 64.5, w: 9 }, mod: 'Platforma din dreapta prelungită cu 0.5 spre stânga, pentru aterizarea de pe T 2.' });
// capătul: țepii de la capătul platformei + țepii de la baza treptei + poarta (fereastra era ~50 ms)
mods(['i1_slab3', 'i1_s8'], { dy: -0.5, mod: 'Coborât cu 0.5: săritura peste țepii de la capătul platformei și cei de la baza treptei era prea strâmtă (~50 ms).' });
mods(['i1_step'], { set: { y: 3, h: 2 }, mod: 'Treapta prelungită cu 0.5 în jos, până la platforma de jos coborâtă.' });
mods(['i1_gateBottom'], { set: { h: 3 }, mod: 'Partea de jos a porții coborâtă cu 0.5, la nivelul platformei de jos coborâte.' });
mods(['i1_portal'], { set: { y: 3, h: 2.5 }, mod: 'Golul porții (portalul spre navă) începe cu 0.5 mai jos, odată cu partea de jos a porții.' });

// ── secțiunea NAVĂ (desenul 2) ──
// stâlpul 2: vârful era la ~1.5 blocuri deasupra țepilor de podea (culoar 1.5 cu nava cu tot)
mods(['i2_p2b'], { set: { y: 5, h: 2.5 }, mod: 'Stâlpul 2 scurtat cu 1.5 jos: vârful lui era la ~1.5 blocuri de țepii de podea, iar nava trebuia apoi să urce brusc în tunel.' });
mods(['i2_p2tip'], { dy: 1.5, mod: 'Vârful stâlpului 2 ridicat cu 1.5 (împreună cu stâlpul).' });
// peretele de sus al tunelului + scara care urcă: tot peretele ridicat cu 1.5 (era la ~1.3 blocuri de peretele de jos)
mods(['i2_tu1', 'i2_tu2', 'i2_tu3', 'i2_tu4', 'i2_tuBand', 'i2_tu5', 'i2_tu6', 'i2_tu7', 'i2_tu8'],
  { dy: 1.5, mod: 'Peretele de sus al tunelului (cu scara lui) ridicat cu 1.5: tunelul era aproape închis (~0.7 blocuri liber pentru navă).' });
mods(['i2_tu9'], { set: { y: 9, h: 1 }, mod: 'Ultima treaptă a scării ridicată cu 1.5 ca restul peretelui (tăiată la tavan).' });
mods(['i2_tuSpikes', 'i2_tuSpikes2'], { dy: 1.5, mod: 'Țepii de sub peretele de sus ridicați cu 1.5, împreună cu peretele.' });
// stâlpii din podea de la ieșirea din tunel: vârfurile atingeau scara de deasupra
mods(['i2_P1'], { set: { h: 2.5 }, mod: 'Stâlpul 1 coborât cu 1: culoarul care urcă spre dreapta era închis.' });
mods(['i2_P1tip'], { dy: -1, mod: 'Vârful stâlpului 1 coborât cu 1 (cu stâlpul).' });
mods(['i2_P2'], { set: { h: 3 }, mod: 'Stâlpul 2 din podea coborât cu 2: vârful lui intra în scara de deasupra.' });
mods(['i2_P2tip'], { dy: -2, mod: 'Vârfurile stâlpului 2 coborâte cu 2 (cu stâlpul).' });
mods(['i2_P3'], { set: { h: 4 }, mod: 'Stâlpul 3 coborât cu 1: culoarul care urcă era prea strâmt.' });
mods(['i2_P3tip'], { dy: -1, mod: 'Vârful stâlpului 3 coborât cu 1 (cu stâlpul).' });
mods(['i2_P3arm', 'i2_P3post', 'i2_P3postTip'], { dy: -1.5, mod: 'Brațul stâlpului 3 coborât cu 1.5: vârful lui era la ~0.9 blocuri de țepii blocului din tavan.' });
// cupa: vârfurile ei erau la ~1.4 blocuri de țepii mari din tavan
mods(['i2_cupStem'], { set: { h: 4 }, mod: 'Piciorul cupei scurtat cu 1.5 (cupa coborâtă).' });
mods(['i2_cupBar', 'i2_cupL', 'i2_cupR', 'i2_cupLtip', 'i2_cupRtip'], { dy: -1.5, mod: 'Cupa coborâtă cu 1.5: între vârfurile ei și țepii din tavan nava nu încăpea (~0.9 liber), iar coborârea de după ea spre dinți era prea abruptă.' });
// structura mare atârnată: dinții erau la ~1–1.5 blocuri de țepii de podea
mods(['i2_hCol'], { set: { y: 7, h: 3 }, mod: 'Structura atârnată ridicată cu 0.5 (coloana scurtată la tavan).' });
mods(['i2_hBox'], { dy: 1, mod: 'Cutiuța din stânga structurii atârnate ridicată cu 1: coborârea abruptă de după cupă trecea razant pe sub ea.' });
mods(['i2_hT1', 'i2_hT1tip', 'i2_hBody', 'i2_hT2', 'i2_hT2tip'], { dy: 0.5, mod: 'Structura atârnată ridicată cu 0.5, ca nava să treacă pe sub dinți.' });
mods(['i2_hT3'], { set: { y: 4.5, h: 1.5 }, mod: 'Dintele 3 (cel mai lung) scurtat cu 1.5: vârful lui era la ~1 bloc de țepii de podea și mai jos decât vârful U-ului de imediat după el.' });
mods(['i2_hT3tip'], { dy: 1.5, mod: 'Vârful dintelui 3 ridicat cu 1.5 (cu dintele).' });
mods(['i2_uL', 'i2_uLtip'], { dx: 0.5, mod: 'Marginea stângă a U-ului mutată cu 0.5 la dreapta: vârful ei era chiar sub dintele 3 (culoar ~0.2).' });
// poarta finală: golul desenat are ~1.8 blocuri; cu nava (0.6) rămânea prea puțin
mods(['i2_gateBottom'], { set: { h: 4.5 }, mod: 'Partea de jos a porții finale coborâtă cu 0.5 (golul porții lărgit la 2.5).' });
mods(['i2_gateTop'], { set: { y: 7, h: 3 }, mod: 'Partea de sus a porții finale ridicată cu 0.5 (golul porții lărgit la 2.5).' });

// ───────────── NOTE GENERALE (apar în LEVEL.notes și în mock-up) ─────────────
const NOTES = [
  'Conversia din pixeli: 44 px = 1 bloc pe verticală; pe orizontală desenele sunt întinse de 1.5× (29.33 px = 1 bloc), pentru că săriturile din desen sunt „înghesuite” față de cât de lung e un salt real (~4.6 blocuri).',
  'Am adăugat 10 blocuri de elan la început: jucătorul pornește de la x = 0, desenul 1 începe la x = 10, desenul 2 la x = 80.',
  'Pozițiile sunt aliniate la o grilă de 0.5 bloc. Fiecare grup de țepi desenați devine round(lățime în blocuri) țepi de câte 1 bloc (țepii copilului sunt mai înguști decât un bloc); țepii desenați mai mici de ~0.6 bloc sunt „small”.',
  'Platformele desenate ca linie („slab”) sunt blocuri subțiri de 0.5, cu fața de sus pe linie.',
  'În secțiunea navă tavanul este solid la y = 10 (shipBounds); obiectele atârnate de tavanul desenat (care e la 9.3–10.1) sunt lipite de y = 10.',
  'Golul porții din desenul 1 este portalul spre navă; golul porții finale din desenul 2 este finalul (finishX = 149, marginea lui din dreapta).',
  'Liniile de tavan / dealuri sunt doar decor.',
  'Modificările de jucabilitate (cât mai mici) sunt marcate pe fiecare obiect cu `mod` (de ce) și `orig` (geometria fidelă); obiectele scoase sunt în `removed`. Verificat cu node tools/solve.js (fereastra fiecărei apăsări din cub ≥ 80 ms, culoar liber pentru navă ≥ 1.8 blocuri).',
];

// ───────────── ZONELE SECȚIUNII NAVĂ (doar pentru raportul solverului) ─────────────
// [nume, [id-uri din transcriere]] — solverul raportează cel mai strâmt culoar din fiecare zonă.
const SOLVER_ZONES = [
  ['Stâlpul 1 (vârf) / țepii de podea', ['i2_p1tip', 'i2_p1', 'i2_f1', 'i2_c1']],
  ['Stâlpul 2 (vârf) / țepii de podea', ['i2_p2tip', 'i2_p2b', 'i2_f2', 'i2_c2']],
  ['Tunelul', ['i2_tuSpikes', 'i2_tlSpikes', 'i2_tu1', 'i2_tu2', 'i2_tu3', 'i2_tu4', 'i2_tuBand', 'i2_tlBand', 'i2_tl1', 'i2_tl2']],
  ['Culoarul care urcă (scara de sus / stâlpii P1-P3)', ['i2_tuSpikes2', 'i2_tu5', 'i2_tu6', 'i2_tu7', 'i2_tu8', 'i2_tu9', 'i2_P1tip', 'i2_P2tip', 'i2_P3tip', 'i2_P3postTip', 'i2_P1', 'i2_P2', 'i2_P3', 'i2_P3arm', 'i2_P3post', 'i2_ceilBlockSpikes', 'i2_ceilBlock']],
  ['Cupa / țepii din tavan', ['i2_cupLtip', 'i2_cupRtip', 'i2_cupL', 'i2_cupR', 'i2_c3', 'i2_c4']],
  ['Cei trei dinți / țepii de podea', ['i2_hT1tip', 'i2_hT2tip', 'i2_hT3tip', 'i2_hT1', 'i2_hT2', 'i2_hT3', 'i2_f3', 'i2_f4', 'i2_hBox', 'i2_c5']],
  ['U-ul mic / candelabrul', ['i2_uLtip', 'i2_uRtip', 'i2_uL', 'i2_uR', 'i2_uBar', 'i2_chSpikes', 'i2_chBall']],
  ['Poarta finală', ['i2_gateTop', 'i2_gateBottom']],
];

module.exports = {
  order: 3,                                 // locul în meniul „Alege nivelul” (null = ciornă, nu apare în joc);
                                            // numele afișat e automat: „Nivelul <locul>” (sau `title`, dacă e dat)
  speed: 10.386,                            // blocuri/secundă
  startX: 0,
  shipBounds: { floor: 0, ceiling: 10 },    // podeaua și tavanul zonei de zbor a navei
  extraX: {},                               // blocuri în plus lăsate înaintea unei foi, ex. { img2: 2 } (aici: niciuna)
  mods: MODS,
  notes: NOTES,
  solverZones: SOLVER_ZONES,
};
