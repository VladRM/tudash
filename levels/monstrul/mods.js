// Nivelul „monstrul” — modificările de jucabilitate și opțiunile nivelului (folosit doar de unelte, în Node).
//
// tools/build_level.js monstrul  citește transcription.js + acest fișier și scrie level.js.
// tools/solve.js monstrul        folosește SOLVER_ZONES pentru raportul pe zone al secțiunii navă.
//
// Fiecare modificare are `mod` (sau `remove`) = explicația în română: *ce* s-a schimbat și *de ce*.
'use strict';

// ───────────── MODIFICĂRI DE JUCABILITATE ─────────────
// cheie = id de obiect din level (ex. 'i1_s1_2') SAU id din transcriere (se aplică tuturor celulelor).
//   dx, dy      deplasare (blocuri)
//   set         câmpuri suprascrise (x, y, w, h)
//   dh          schimbarea înălțimii (blocuri)
//   remove      motivul (obiectul trece în LEVEL.removed)
//   mod         explicația (RO)
const MODS = {};
const mods = (ids, m) => ids.forEach((id) => { MODS[id] = Object.assign({}, m); });

// ── secțiunea CUB (desenul a) ──
// rândul de pătrățele cu țep: la 1:1, săritura de pe podea peste țep (pe al doilea pătrățel) avea o fereastră de ~50 ms
mods(['i1_bspike'], { dx: 0.5, mod: 'Țepul de pe rândul de pătrățele mutat cu 0.5 la dreapta: așa cubul are loc să aterizeze pe pătrățele înainte de țep (fereastra săriturii era ~50 ms).' });
// platforma 1: orbul de deasupra țepilor
mods(['i1_orb1'], { dx: 0.5, mod: 'Orbul de deasupra țepilor de pe platforma 1 mutat cu 0.5 la dreapta: din locul desenat apăsarea pe orb avea doar ~80 ms.' });
// platforma 2 → platforma 3: după țepii platformei 2 rămânea ~1.5 blocuri până la marginea platformei 3 (care e deasupra)
mods(['i1_orb2'], { dx: -1, mod: 'Orbul de la capătul platformei 2 mutat cu 1 la stânga, deasupra ultimului țep: altfel cubul trebuia să aterizeze după țepi și să sară imediat spre orb, cu o fereastră de ~4 ms (platforma 3 începe chiar deasupra capătului platformei 2).' });
// poarta din aer (portalul spre navă): după ultimul orb cubul abia îi atingea marginea de jos
mods(['i1_portal'], { dy: -2.2, mod: 'Portalul spre navă coborât cu 2.2 (~73% din înălțimea lui): după ultimul orb cubul abia atingea marginea de jos a porții; acum nava trece prin mijlocul ei.' });
mods(['i1_gateTop', 'i1_gateBottom', 'i1_gateBar'], { dy: -2.2, mod: 'Desenul porții coborât cu 2.2, odată cu portalul.' });

// ───────────── NOTE GENERALE (apar în LEVEL.notes și în mock-up) ─────────────
const NOTES = [
  'Conversia din pixeli: 1 pătrățel al foii = 1 bloc. Foaia a (cub): 47.8 px = 1 bloc; foaia b (navă): 46.8 px = 1 bloc (pasul grilei măsurat pe fiecare poză).',
  'Pe orizontală NU am întins desenul (1:1): orburile din scara de platforme sunt desenate exact la distanța la care se leagă între ele; cu o întindere de 1.25× sau 1.5× lanțurile de orburi nu mai ajung (nivelul nu se mai poate termina), iar cu 1:1 au fost de ajuns 3 mutări mici.',
  'Am adăugat 10 blocuri de elan la început: jucătorul pornește de la x = 0, desenul a începe la x = 10, desenul b la x = 52 (imediat după poarta spre navă).',
  'Pozițiile sunt aliniate la o grilă de 0.5 bloc. Fiecare grup de țepi desenați devine round(lățime în blocuri) țepi de câte 1 bloc; un țep în joc are mereu 1 bloc înălțime (țepul mare „A” și ghearele sunt desenate mai înalte).',
  'Platformele desenate ca linie („slab”) sunt blocuri subțiri de 0.5, cu fața de sus pe linie.',
  'Tufișurile (cel mâzgălit de pe podea, cel de pe platforma 3 și copacul în „Y” de pe platforma 4) sunt decor: se poate trece prin ele.',
  'În secțiunea navă zona de zbor e înaltă (podeaua y = 0, tavanul y = 26, cât a desenat Tudor); obiectele atârnate de tavanul desenat sunt lipite de y = 26.',
  'Monstrul are țepi și în lateral (spre stânga și spre dreapta): sunt țepi laterali adevărați (omoară), câte 6 pe fiecare parte (peretele monstrului are 6.5 blocuri înălțime; Tudor a desenat 7 vârfuri mai mărunte).',
  'Lanțurile monstrului, fața lui (ochi, dinți, sprâncene) și grila castelului sunt doar decor.',
  'Poarta din aer de pe desenul a este portalul spre navă; interiorul porții finale din desenul b este finalul (finishX = peretele ei din spate).',
  'Modificările de jucabilitate (cât mai mici) sunt marcate pe fiecare obiect cu `mod` (de ce) și `orig` (geometria fidelă). Verificat cu node tools/solve.js (fereastra fiecărei apăsări din cub ≥ 80 ms, culoar liber pentru navă ≥ 1.8 blocuri).',
];

// ───────────── ZONELE SECȚIUNII NAVĂ (doar pentru raportul solverului) ─────────────
const SOLVER_ZONES = [
  ['Intrarea: stâlpul atârnat / turnul 1', ['i2_p1', 'i2_p1tip', 'i2_t1', 'i2_t1tip', 'i2_t1b', 'i2_t1btip', 'i2_t1bar', 'i2_brArm', 'i2_brDrop', 'i2_brTip', 'i2_c1', 'i2_f1', 'i2_f2', 'i2_t2', 'i2_t2tip']],
  ['Monstrul / castelul (pe dedesubt)', ['i2_mLeft', 'i2_mRight', 'i2_mBottom', 'i2_mBody', 'i2_castleSpikes', 'i2_castleRoof', 'i2_castle']],
  ['Monstrul / țepii din tavan (pe deasupra)', ['i2_mTop', 'i2_c2']],
  ['Ghearele / turnurile 3 și A', ['i2_hClawL', 'i2_hClawR', 'i2_hCol', 'i2_hBox', 'i2_t3', 'i2_t3tip', 'i2_aCol', 'i2_aColTip', 'i2_aBar', 'i2_aTur', 'i2_aTurTip', 'i2_f4', 'i2_f5']],
  ['Scara de turele', ['i2_bCol', 'i2_bColTip', 'i2_bBar', 'i2_bTur', 'i2_bTurTip', 'i2_cBar', 'i2_cTur', 'i2_cTurTip', 'i2_dBar', 'i2_dTur', 'i2_dTurTip', 'i2_c3', 'i2_f6', 'i2_f7']],
  ['Poarta finală', ['i2_gateTop', 'i2_gateBottom']],
];

module.exports = {
  order: 1,                                 // locul în meniul „Alege nivelul” (null = ciornă, nu apare în joc);
                                            // numele afișat e automat: „Nivelul <locul>” (sau `title`, dacă e dat)
  speed: 10.386,                            // blocuri/secundă
  startX: 0,
  shipBounds: { floor: 0, ceiling: 26 },    // zona de zbor a navei: cât a desenat Tudor (26 de pătrățele)
  extraX: {},                               // blocuri în plus lăsate înaintea unei foi (aici: niciuna)
  mods: MODS,
  notes: NOTES,
  solverZones: SOLVER_ZONES,
};
