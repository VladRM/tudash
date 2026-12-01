// Nivelul „sarpele” — modificările de jucabilitate și opțiunile nivelului (folosit doar de unelte, în Node).
//
// tools/build_level.js sarpele  citește transcription.js + acest fișier și scrie level.js.
// tools/solve.js sarpele        folosește SOLVER_ZONES pentru raportul pe zone al secțiunii navă.
//
// Fiecare modificare are `mod` (sau `remove`) = explicația în română: *ce* s-a schimbat și *de ce*.
'use strict';

// ───────────── MODIFICĂRI DE JUCABILITATE ─────────────
// cheie = id de obiect din level (ex. 'i1_s4_1') SAU id din transcriere (se aplică tuturor celulelor).
//   dx, dy      deplasare (blocuri)
//   set         câmpuri suprascrise (x, y, w, h)
//   dh          schimbarea înălțimii (blocuri)
//   remove      motivul (obiectul trece în LEVEL.removed)
//   add         obiect NEdesenat (ex. un portal spre val): { type, x, y, … }, cheia = id-ul lui; `mod` obligatoriu
//   mod         explicația (RO)
// Exemplu: mods(['i1_orb1'], { dx: 0.5, mod: 'Orbul mutat cu 0.5 la dreapta: din locul desenat apăsarea avea doar ~50 ms.' });
const MODS = {};
const mods = (ids, m) => ids.forEach((id) => { MODS[id] = Object.assign({}, m); });

//   set.points  la pereți / decor: punctele noi (coordonate de joc); dx / dy le mută pe toate
// ── ajutoare pentru obiectele adăugate (nedesenate) ──
const SKY = 25;   // lanțurile urcă până la marginea de sus a foii a (~25 de pătrățele deasupra podelei)
const CEIL = 26;  // tavanul zonei de zbor a navei (shipBounds.ceiling, mai jos)
const add = (id, obj, mod) => { MODS[id] = { add: obj, mod }; };
// un șir de n țepi lipiți, de la x0 (id-uri <prefix>_1 … <prefix>_n)
function addSpikes(prefix, x0, n, y, dir, mod, extra) {
  for (let i = 0; i < n; i++) add(`${prefix}_${i + 1}`, Object.assign({ type: 'spike', x: x0 + i, y, dir }, extra || {}), mod);
}
const cells = (prefix, n) => Array.from({ length: n }, (_, i) => `${prefix}_${i + 1}`);
// un lanț (decor, desenat cu zale) de la „cer” până la obiectul atârnat, în (x, yJos)
const CHAIN = 'Lanț NOU (decor, ca lanțurile lui Tudor): obiectul nou atârnă de el; nu se poate atinge.';
const addChain = (id, x, yJos) => add(id, { type: 'deco', style: 'chain', fill: 'none', points: [[x, SKY], [x, yJos]] }, CHAIN);
// stâlp atârnat de tavan (de la tavan până la yJos), cu vârfurile sub el — ca stâlpii lui Tudor
function addPillar(id, x, w, yJos, mod) {
  add(id, { type: 'block', x, y: yJos, w, h: CEIL - yJos }, mod);
  addSpikes(id + 's', x, w, yJos - 1, 'down', mod);
}
// turn din podea (până la ySus), cu căciula ascuțită deasupra — ca turnurile lui Tudor
function addTower(id, x, w, ySus, mod) {
  add(id, { type: 'block', x, y: 0, w, h: ySus }, mod);
  addSpikes(id + 's', x, w, ySus, 'up', mod);
}

// ══════════════ secțiunea CUB — desenul lui Tudor (foaia a) ══════════════
// primul obstacol: blocul cu țep de pe podea
mods(['i1_start'], { set: { h: 0.5 }, mod: 'Blocul de la început coborât la jumătate de bloc: săritura de pe podea peste bloc + țepul de pe el avea o fereastră de doar ~70 ms (primul obstacol al nivelului, ca la nivelul „scara”); acum ~170 ms.' });
mods(['i1_startSpike'], { dy: -0.5, mod: 'Țepul de pe blocul de la început coborât cu 0.5, împreună cu blocul.' });
// scara de blocuri atârnate
mods(['i1_step1'], { dy: -0.5, mod: 'Treapta 1 coborâtă cu 0.5 (fața de sus la 2.5): de pe rândul de blocuri (înalt de 1) o săritură urcă ~2.1 blocuri, iar treapta desenată avea fața de sus la 3 — nu se putea ateriza pe ea.' });
mods(['i1_step2'], { dh: -0.5, mod: 'Treapta 2 scurtată cu 0.5 sus (fața de sus la 4 în loc de 4.5; za desenată e puțin mai înaltă decât un pătrățel): de pe treapta 1 urcarea ar fi fost de 2 blocuri, la limita săriturii.' });
mods(['i1_step3'], { dx: 1.5, mod: 'Treapta 3 mutată cu 1.5 la dreapta: Tudor a desenat treptele 2 și 3 aproape lipite (~0.5 blocuri între ele, chiar după întinderea de 1.5×), iar o săritură care urcă o treaptă are nevoie de ~3.5 blocuri.' });
mods(['i1_orb'], { dx: 1.5, dy: 1, mod: 'Orbul mutat cu 1.5 la dreapta (rămâne după treapta 3) și ridicat cu 1: din locul desenat, saltul dat de orb ajungea doar până la ~7.6, sub placa lungă (8); acum cubul aterizează pe placă.' });
// țepii de pe placa lungă
mods(['i1_sp1_1', 'i1_sp1_4', 'i1_sp1_5', 'i1_sp2_1', 'i1_sp2_4', 'i1_sp2_5'], { remove: 'Tudor a desenat câte 3 țepi în fiecare grup de pe placa lungă; întinși de 1.5× pe orizontală, la conversie au ieșit câte 5. Am păstrat câte 2 (din mijlocul desenului): peste 3 țepi la rând, săriți de pe loc, fereastra de apăsare ar fi ~50 ms (sub ținta de 80 ms); peste 2 e ~150 ms (ca la nivelul „scara”).' });
// podeaua de sub scară și de sub placă
addSpikes('c_pit1', 25, 36, 0, 'up', 'Țepi NOI pe podea, sub treptele atârnate și sub placa lungă (Tudor n-a desenat nimic pe podea aici): fără ei, cubul putea alerga pe podea pe sub toată scara și placa, ocolind tot ce a desenat Tudor. Acum drumul de sus e singurul: cine cade de pe trepte sau de pe placă pierde.');

// ══════════════ secțiunea CUB — partea NOUĂ (dublarea, cerută de Vlad) ══════════════
// Secțiunea cub era scurtă și ușoară: am lungit-o de ~2× cu motivele lui Tudor, după desenul lui (x ≈ 61 → 123):
// cădere pe sub blocul cu țep → țepi pe podea → a doua scară atârnată (mai abruptă) → orb → a doua placă atârnată
// (mai sus) cu un grup de 2 țepi și un șir de 5 țepi peste care treci doar cu orbul de deasupra → portalul spre navă.
const R = 86;     // capătul rândului nou de blocuri de pe podea (de aici urcă a doua scară, ca prima după x = 24)
add('c_f1', { type: 'spike', x: 71, y: 0, dir: 'up' }, 'Țep NOU pe podea (partea nouă): după placa lungă cubul cade pe podea, pe sub cutia atârnată — la capătul plăcii nu trebuie să sari! (cutia e o capcană, vezi i1_end) —, apoi sare peste acest țep.');
// CAPCANA de la capătul plăcii lungi (cerută de Vlad): cutia atârnată pare următoarea treaptă, dar drumul bun e căderea pe podea
const BAIT = 'CAPCANĂ (cerută de Vlad): cutia atârnată de la capătul plăcii lungi pare următoarea treaptă, iar pe ea chiar se poate ateriza — doar sărind din ultima jumătate de bloc a plăcii (fereastra ~50 ms, la limită) —, dar de pe ea nu mai ai unde să mergi: orice cădere sau săritură de pe cutie se termină în țepii plăcii atârnate de sub ea (c_trap). Drumul bun e cel de până acum: NU sari la capătul plăcii, cazi pe podea pe sub cutie și pe sub placa cu țepi.';
mods(['i1_end'], { dx: 1, mod: 'Cutia mutată cu 1 la dreapta (x 64.5–67, fața de sus la 10). ' + BAIT + ' Din locul desenat (x 63.5) săritura pe cutie ar fi fost prea ușoară (~146 ms); mutată cu 1, fereastra e ~50 ms.' });
mods(['i1_endSpike'], { remove: 'Țepul de pe cutia de la capătul plăcii lungi, scos ca pe cutie să se poată ateriza: cutia e acum momeala capcanei (vezi i1_end și c_trap).' });
const TRAP = 'Placă NOUĂ atârnată în lanțuri, plină de țepi (ca plăcile lui Tudor), puțin sub cutia-capcană și în dreapta ei (x 68–75, fața de sus la 6.5, vârfurile la 7.5): prinde ORICE drum de pe cutie — căzut de pe capătul cutiei sau sărit de oriunde de pe ea (verificat cu fizica jocului, toate combinațiile de apăsări). Pe podea, drumul bun trece pe dedesubt fără grijă: săriturile peste țepii de pe podea urcă doar până la ~3.1, iar placa începe de la 6.';
add('c_trap', { type: 'block', x: 68, y: 6, w: 7, h: 0.5, slab: true }, TRAP);
addSpikes('c_trapS', 68.5, 6, 6.5, 'up', TRAP);
addChain('c_trapc1', 68.25, 6.5); addChain('c_trapc2', 74.75, 6.5);
addSpikes('c_f2', 77, 2, 0, 'up', 'Doi țepi NOI pe podea (partea nouă), înaintea celei de-a doua scări.');
add('c_row2', { type: 'block', x: R - 3, y: 0, w: 3, h: 1 }, 'Rând NOU de 3 blocuri pe podea (ca rândul de 6 al lui Tudor), de pe care pornește a doua scară atârnată.');
const STEPS2 = 'A doua scară de blocuri atârnate în lanțuri (NOUĂ), ca a lui Tudor, dar mai abruptă: fiecare treaptă urcă 1.5 (fața de sus la 2.5 → 4 → 5.5), deci fiecare săritură trebuie nimerită.';
add('c_s4', { type: 'block', x: R + 1.5, y: 1.5, w: 1, h: 1 }, STEPS2); addChain('c_s4c', R + 2, 2.5);
add('c_s5', { type: 'block', x: R + 5, y: 3, w: 1, h: 1 }, STEPS2); addChain('c_s5c', R + 5.5, 4);
add('c_s6', { type: 'block', x: R + 8.5, y: 4.5, w: 1, h: 1 }, STEPS2); addChain('c_s6c', R + 9, 5.5);
add('c_orb2', { type: 'orb', x: R + 11.5, y: 8, color: 'yellow' }, 'Orb NOU după a doua scară (ca orbul lui Tudor de după prima): te aruncă pe a doua placă atârnată.');
add('c_slab', { type: 'block', x: R + 13.5, y: 9, w: 21, h: 0.5, slab: true }, 'A doua placă lungă atârnată în lanțuri (NOUĂ), cu 1.5 mai sus decât a lui Tudor (fața de sus la 9.5).');
addChain('c_slabc1', R + 14.5, 9.5); addChain('c_slabc2', R + 24, 9.5); addChain('c_slabc3', R + 33.5, 9.5);
addSpikes('c_g1', R + 18, 2, 9.5, 'up', 'Doi țepi NOI pe placa nouă (ca grupurile de pe placa lui Tudor).');
addSpikes('c_g2', R + 25, 5, 9.5, 'up', 'Cinci țepi NOI la rând pe placa nouă: de pe loc nu se pot sări (o săritură trece peste cel mult 3) — trebuie prins orbul de deasupra primului țep (trucul cu orbul).');
add('c_orb3', { type: 'orb', x: R + 25, y: 11.5, color: 'yellow' }, 'Orb NOU deasupra șirului de 5 țepi de pe placa nouă: apăsat la timp, te trece peste tot șirul (fereastra ~110 ms, cel mai strâmt loc din secțiunea cub).');
addSpikes('c_pit2', R, 36, 0, 'up', 'Țepi NOI pe podea sub a doua scară și sub placa nouă: ca la prima scară, drumul de sus e singurul.');
add('p_ship', { type: 'portal', x: R + 36, y: 9, w: 1, h: 5, mode: 'ship' }, 'Portalul spre NAVĂ, adăugat (Tudor nu l-a desenat: foaia cubului se termină cu blocul atârnat cu țep, iar foaia navei începe direct cu stâlpii). Stă în aer, la capătul plăcii noi (y 9–14): intri în el sărind sau căzând de pe capătul plăcii; de pe podea nu se poate ajunge la el.');

// lanțurile treptelor și al cutiei de la capăt: după mutarea / coborârea treptelor, capătul lanțului rămăsese în aer
const CHAIN_FIX = 'Capătul de jos al lanțului mutat pe mijlocul feței de sus a obiectului pe care îl ține (doar decor): treapta / cutia a fost mutată, iar lanțul rămăsese în aer, lângă ea.';
mods(['i1_chain1'], { set: { points: [[27, 24.89], [26, 2.5]] }, mod: CHAIN_FIX });
mods(['i1_chain2'], { set: { points: [[30.62, 24.78], [29, 4]] }, mod: CHAIN_FIX });
mods(['i1_chain3'], { set: { points: [[34.42, 24.78], [32.25, 5.5]] }, mod: CHAIN_FIX + ' (Treapta 3 a fost mutată cu 1.5 la dreapta; lanțul se mută cu ea.)' });
mods(['i1_chain8'], { set: { points: [[65.75, 24.78], [65.75, 10]] }, mod: CHAIN_FIX + ' (Cutia de la capăt a fost mutată cu 1 la dreapta, pentru capcană; lanțul se mută cu ea.)' });

// ══════════════ secțiunea NAVĂ — partea NOUĂ (dublarea), înaintea desenului lui Tudor ══════════════
// Trei porți noi, cu turnurile, stâlpii, cârligele și platforma cu țepi ale lui Tudor (x ≈ 123 → 151). Fiecare poartă
// e închisă de la podea până la tavan (turn + stâlp), ca nava să nu le poată ocoli prin zona înaltă de 26.
const G1 = 'Poarta NOUĂ 1 (partea nouă a navei): turn din podea cu căciulă ascuțită + stâlp atârnat cu vârf, ca ale lui Tudor; golul (~2.5 blocuri liber) e jos, la y ≈ 5–8.5.';
addTower('n_t1', 127.5, 2, 4.5, G1); addPillar('n_p1', 127.5, 2, 9, G1);
const G2 = 'Poarta NOUĂ 2: turn + stâlp atârnat cu cârlig (ca cele două cârlige ale lui Tudor); golul e sus (y ≈ 10.5–14.5), așa că după poarta 1 nava trebuie să urce repede.';
addTower('n_t2', 135, 2, 9.5, G2 + ' Turnul e cu 1 mai scund decât în prima variantă (vârful la 10.5 în loc de 11.5): după poarta 1 urcarea până deasupra lui era prea strânsă (traseul trecea la 0.01 de vârf).'); addPillar('n_p2', 135, 2, 15.5, G2);
add('n_h2arm', { type: 'block', x: 137, y: 17, w: 2, h: 1 }, G2);
add('n_h2drop', { type: 'block', x: 138, y: 16, w: 1, h: 1 }, G2);
add('n_h2s', { type: 'spike', x: 138, y: 15, dir: 'down' }, G2);
const G3 = 'Poarta NOUĂ 3: platforma cu țepi mărunți (ca platforma hașurată a lui Tudor), ținută de un turn, și bara cu țepi atârnată de un stâlp (ca șirul de țepi din aer al lui Tudor); culoarul dintre ele are ~2.35 blocuri liber (cel mai strâmt loc din navă).';
addTower('n_t3', 141, 1, 7.5, G3);
add('n_plat', { type: 'block', x: 142, y: 7.5, w: 6, h: 0.5 }, G3);
addSpikes('n_platS', 142, 6, 8, 'up', G3, { small: true });
add('n_p3', { type: 'block', x: 141, y: 12.5, w: 1, h: CEIL - 12.5 }, G3);
add('n_bar', { type: 'block', x: 142, y: 12, w: 6, h: 0.5 }, G3);
addSpikes('n_barS', 142, 6, 11, 'down', G3);

// ══════════════ secțiunea NAVĂ — desenul lui Tudor (foaia b, AVION) ══════════════
mods(['i2_p1', 'i2_p2'], { dh: 4.5, dy: -4.5, mod: 'Stâlpii atârnați din stânga desenului lungiți cu 4.5 în jos (vârfurile la y ≈ 15 în loc de 19.5): între ei și turnurile din podea era un culoar de 8 blocuri, prea ușor; acum ~3.5 blocuri liber.' });
mods(['i2_p1tip', 'i2_p2tip', 'i2_h1arm', 'i2_h1drop', 'i2_h1tip', 'i2_h2arm', 'i2_h2drop', 'i2_h2tip'], { dy: -4.5, mod: 'Coborât cu 4.5, împreună cu stâlpul lungit (vârful / cârligul rămân lipite de stâlp, ca în desen).' });

// ══════════════ secțiunea VAL — ȘARPELE (ZIGZAG), desenul lui Tudor (foaia b) ══════════════
// Valul zboară PRIN șarpe: intră pe gura deschisă (stânga, cu dinții), urmează corpul în zig-zag și iese pe la coadă.
// Linia de mijloc a culoarului (centrul gurii la y = 14), cu pantele trase exact la 45° (valul urcă / coboară la 45°):
// botul la x = 182, gura dreaptă până la 190, apoi coboară 6.5 (vale la 196.5), urcă 7 (vârf la 203.5), coboară 7
// (vale la 210.5) și iese drept până la capătul corpului (214). Deschiderea verticală: 4 blocuri peste tot (cât e
// gura desenată), corpul = benzi de 1.5 blocuri de o parte și de alta a culoarului.
const SNAKE_MID = [[182, 14], [190, 14], [196.5, 7.5], [203.5, 14.5], [210.5, 7.5], [214, 7.5]];
const S_HALF = 2, S_BODY = 1.5, S_END = 214;
const offs = (pts, d) => pts.map(([x, y]) => [x, y + d]);
const rev = (pts) => pts.slice().reverse();
const sTopIn = offs(SNAKE_MID, S_HALF), sTopOut = offs(SNAKE_MID, S_HALF + S_BODY);    // marginea dinspre culoar / spatele
const sBotIn = offs(SNAKE_MID, -S_HALF), sBotOut = offs(SNAKE_MID, -S_HALF - S_BODY);  // marginea dinspre culoar / burta
// Gura e mai largă decât corpul: fălcile sunt cu câte 0.5 mai departe de mijloc (deschidere 5 în loc de 4), iar marginile
// se întâlnesc cu pantele de 45° chiar pe prelungirea lor (colțul de sus la x = 189.5, cel de jos la x = 190.5).
const MOUTH = 0.5;
sTopIn.splice(0, 2, [182, 16 + MOUTH], [190 - MOUTH, 16 + MOUTH]);
sTopOut.splice(0, 2, [182, 17.5 + MOUTH], [190 - MOUTH, 17.5 + MOUTH]);
sBotIn.splice(0, 2, [182, 12 - MOUTH], [190 + MOUTH, 12 - MOUTH]);
sBotOut.splice(0, 2, [182, 10.5 - MOUTH], [190 + MOUTH, 10.5 - MOUTH]);
const MOUTH_MOD = 'Gura șarpelui lărgită (cerut după prima încercare: intrarea printre colți era prea îngustă): fălcile sunt cu câte 0.5 mai departe de mijloc, deci între vârfurile colților sunt acum 3 blocuri în loc de 2.';
mods(['snake_teethTop'], { dy: MOUTH, mod: 'Colții de sus urcați cu 0.5, odată cu falca de sus. ' + MOUTH_MOD });
mods(['snake_teethBot'], { dy: -MOUTH, mod: 'Colții de jos coborâți cu 0.5, odată cu falca de jos. ' + MOUTH_MOD });
const SNAKE_45 = 'Corpul șarpelui cu pantele îndreptate la exact 45° (valul urcă și coboară numai la 45°: ții apăsat pe tot piciorul care urcă, eliberezi pe tot cel care coboară). Tudor a desenat pantele mai lin (~30–40° după întinderea de 1.5×) și cu cele două linii puțin decalate (culoarul se strângea în văi până la ~2.5); acum corpul are aceeași deschidere de 4 blocuri ca gura desenată (gura însăși e lărgită la 5, vezi colții), iar coturile sunt aceleași ca în desen: gura dreaptă, vale (x ≈ 196.5), vârf (x ≈ 203.5), vale (x ≈ 210.5), ieșirea pe la coadă — cu aceeași lungime (x 182–214) și o amplitudine puțin mai mare (6.5–7 blocuri în loc de ~5–6). Grosimea corpului (1.5 blocuri) nu e desenată.';
mods(['snake_top'], { set: { points: sTopIn.concat(rev(sTopOut)) }, mod: 'Falca de sus + spatele. ' + SNAKE_45 });
mods(['snake_bot'], { set: { points: sBotIn.concat(rev(sBotOut)) }, mod: 'Falca de jos + burta. ' + SNAKE_45 });
add('snake_head', { type: 'deco', snake: 'head', x: 182.3, y: 14, h: 4 + 2 * MOUTH, len: 6 }, 'Capul șarpelui (doar desen): creștetul cu ochiul deasupra gurii și bărbia sub ea, în jurul fălcilor lui Tudor; dinții desenați (țepii din gură) apar ca colți. Tudor a scris „ȘARPE” cu o săgeată spre corp.');
add('snake_tail', { type: 'deco', snake: 'tail', points: [[S_END - 0.2, 4.75], [216.5, 3.4], [219, 2.6], [221.5, 2.9]], w: S_BODY }, 'Coada șarpelui (doar desen): continuă corpul după ieșire și se subțiază pe pământ; desenul se oprește la marginea foii (x ≈ 214), iar valul iese din corp pe deasupra ei.');
// Fără ocolire: zona de zbor are 26 de blocuri, șarpele doar ~4–18. Șarpele stă într-o vizuină de stâncă: stânca de
// deasupra și cea de dedesubt (pereți fără skin, ca blocurile) se lipesc de corp, de la portal până la capătul corpului,
// iar portalul spre val e o gură de tunel de 5 blocuri (y 11.5–16.5) în dreptul gurii șarpelui.
const ROCK = 'Stâncă NOUĂ (vizuina șarpelui), lipită de corpul lui, de la portalul spre val până la capătul corpului: zona de zbor are 26 de blocuri, iar fără ea valul ar putea zbura pe deasupra sau pe dedesubtul șarpelui, direct la final. Acum singurul drum e prin gura șarpelui.';
add('r_sus', { type: 'wall', points: [[178.5, 16 + MOUTH], [182, 16 + MOUTH]].concat(sTopOut, [[S_END, CEIL], [178.5, CEIL]]) }, ROCK + ' (Partea de sus: de la spatele șarpelui până la tavan.)');
add('r_jos', { type: 'wall', points: [[178.5, 12 - MOUTH], [182, 12 - MOUTH]].concat(sBotOut, [[S_END, 0], [178.5, 0]]) }, ROCK + ' (Partea de jos: de la burta șarpelui până la podea.)');
mods(['i2_wavePortal'], { set: { y: 12 - MOUTH, h: 4 + 2 * MOUTH }, mod: 'Portalul spre val (Tudor l-a desenat ca o bandă de la tavan la podea) are acum doar înălțimea gurii șarpelui (y 11.5–16.5): e intrarea în tunelul din stâncă care duce drept în gură. Nava îl nimerește ușor (culoarul de dinainte trece pe la y ≈ 13–17), iar valul pornește deja în dreptul gurii — are ~3 blocuri să se așeze între dinți.' });

// ───────────── NOTE GENERALE (apar în LEVEL.notes și în mock-up) ─────────────
const NOTES = [
  'Conversia din pixeli: 1 pătrățel al caietului = 1 bloc pe verticală — foaia a (cub): 45.6 px, foaia b (navă + val): 43.8 px (de la tavanul desenat la marginea de jos a foii sunt 26 de pătrățele). Pe orizontală desenele sunt întinse de 1.5× (ca la nivelurile „candelabrul” și „scara”): treptele atârnate sunt desenate la ~1 pătrățel una de alta, iar liniile șarpelui sunt mai abrupte de 45° (valul merge exact la 45°).',
  'Foaia a (secțiunea cub) e desenată „pe lat”: în poza originală podeaua e linia groasă de lângă marginea din stânga, „sus” e spre dreapta, iar nivelul începe sus. Poza din drawings/sarpele_a.jpeg e rotită cu 90° în sens invers acelor de ceasornic, ca podeaua să fie jos și începutul în stânga.',
  'Am adăugat 10 blocuri de elan la început: primul bloc desenat e la x = 10.5.',
  'Lanțurile (zalele ovale care urcă spre marginea foii) sunt doar decor, cum a spus Tudor: blocurile și plăcile „atârnă” de ele, dar nu le poți atinge. La fel cuvântul „LANȚ!” și „VVV”-ul șters de la mijlocul foii a (nu sunt transcrise).',
  'Interpretări: punctul negru din aer de după treapta 3 = orb galben (confirmat); zig-zagul mărunt desenat ÎN blocul de sub începutul plăcii = țepi mărunți sub bloc, cu vârful în jos; cocoașele de pe platforma hașurată = țepi mărunți; „dealul” dintre țepii de pe podea = un dinte de fierăstrău lat (țepi); banda hașurată de la tavan la podea = portalul spre VAL.',
  'Pozițiile sunt aliniate la o grilă de 0.5 bloc; fiecare grup de țepi desenați devine round(lățime în blocuri) țepi de câte 1 bloc (de aceea unele șiruri au mai mulți țepi decât a desenat Tudor), iar un vârf pe un stâlp / turn are lățimea lui.',
  'Secțiunea navă are zona de zbor de 26 de blocuri (cât a desenat Tudor): shipBounds = { floor: 0, ceiling: 26 }; obiectele atârnate de tavanul desenat sunt lipite de y = 26.',
  'DUBLAREA (cerută de Vlad: primele două secțiuni erau prea scurte și ușoare). Cub: desenul lui Tudor (x 10–66) e primul, apoi partea nouă (x 66–123), cu motivele lui: țepi pe podea, a doua scară atârnată (mai abruptă), orb, a doua placă atârnată (mai sus) cu țepi și trucul cu orbul. Navă: întâi partea nouă — trei porți (x 123–151) —, apoi desenul lui Tudor (x 151–178), care duce direct în portalul spre val, ca pe foaie. De aceea foaia b e mutată cu 80 de blocuri spre dreapta (extraX img2 = 80): acolo stau partea nouă a cubului, portalul spre navă și cele trei porți noi.',
  'CAPCANA de la capătul plăcii lungi (cerută de Vlad): cutia atârnată (fără țepul desenat pe ea) pare următoarea treaptă și se poate ateriza pe ea, la limită (săritură din ultima jumătate de bloc a plăcii, ~50 ms), dar de pe ea orice drum se termină în placa cu țepi de dedesubt (c_trap). Drumul bun: nu sari la capătul plăcii, cazi pe podea pe sub cutie.',
  'Ca să nu existe scurtături: sub scările și plăcile atârnate podeaua e plină de țepi (altfel cubul alerga pe dedesubt), portalul spre navă e în aer, la capătul plăcii noi, iar fiecare poartă a navei e închisă de la podea la tavan (turn + stâlp).',
  'ZIGZAG (șarpele, secțiunea val): valul zboară prin șarpe — intră pe gura deschisă (cu dinții lui Tudor = țepi), urmează corpul în zig-zag (doi pereți oblici cu aspect de șarpe, snake_top / snake_bot) și iese pe la coadă; finalul e capătul șarpelui (portalul de final din desen, x = 215). Pantele corpului sunt îndreptate la 45° (cât urcă / coboară valul), cu aceleași coturi și aceeași lungime ca în desen. Șarpele stă într-o vizuină de stâncă (r_sus / r_jos) care închide zona de zbor de 26 de blocuri deasupra și dedesubtul lui, iar portalul spre val e redus la gura tunelului (y 11.5–16.5): singurul drum e prin gură. Gura șarpelui e puțin mai largă decât corpul (5 față de 4), ca intrarea printre colți să nu fie prea strâmtă.',
  'Modificările de jucabilitate sunt marcate pe fiecare obiect cu `mod` (de ce) și `orig` (geometria fidelă); obiectele adăugate au `src: null`. Verificat cu node tools/solve.js: fereastra fiecărei apăsări din cub ≥ 110 ms, culoarul liber al navei ≥ 2.35 blocuri; în șarpe culoarul vertical al valului e ≥ 2.2 (între dinți) și 3.2 în corp.',
];

// ───────────── ZONELE SECȚIUNII NAVĂ (doar pentru raportul solverului) ─────────────
// [nume, [id-uri din transcriere / ale obiectelor adăugate]] — solverul raportează cel mai strâmt culoar din fiecare zonă.
const SOLVER_ZONES = [
  ['Poarta nouă 1 (jos)', ['n_t1', 'n_p1', ...cells('n_t1s', 2), ...cells('n_p1s', 2)]],
  ['Poarta nouă 2 (sus, cu cârlig)', ['n_t2', 'n_p2', 'n_h2arm', 'n_h2drop', 'n_h2s', ...cells('n_t2s', 2), ...cells('n_p2s', 2)]],
  ['Poarta nouă 3 (platforma cu țepi / bara cu țepi)', ['n_t3', 'n_p3', 'n_plat', 'n_bar', 'n_t3s_1', ...cells('n_platS', 6), ...cells('n_barS', 6)]],
  ['Stâlpii și cârligele lui Tudor / turnurile', ['i2_p1', 'i2_p1tip', 'i2_h1arm', 'i2_h1drop', 'i2_h1tip', 'i2_p2', 'i2_p2tip', 'i2_h2arm', 'i2_h2drop', 'i2_h2tip', 'i2_tw1', 'i2_tw1tip', 'i2_u', 'i2_tw2', 'i2_tw2tip']],
  ['Șirul de țepi din aer / platforma hașurată', ['i2_bar', 'i2_barSpikes', 'i2_plat', 'i2_platSpikes', 'i2_mL', 'i2_mLtip', 'i2_mBar', 'i2_mR', 'i2_mRtip']],
  ['Stâlpul dublu / țepii de pe podea, până la portalul spre val', ['i2_tL', 'i2_tLtip', 'i2_tR', 'i2_tRtip', 'i2_f1', 'i2_hill', 'i2_f2']],
  ['Șarpele (val): gura cu dinți și corpul în zig-zag', ['snake_top', 'snake_bot', 'snake_teethTop', 'snake_teethBot', 'r_sus', 'r_jos']],
];

module.exports = {
  order: 4,                                 // locul în meniul „Alege nivelul” (null = ciornă, nu apare în joc);
                                            // numele afișat e automat: „Nivelul <locul>” (sau `title`, dacă e dat)
  speed: 10.386,                            // blocuri/secundă
  startX: 0,
  shipBounds: { floor: 0, ceiling: CEIL },  // zona de zbor a navei: cât a desenat Tudor (26 de pătrățele)
  extraX: { img2: 80 },                     // foaia b mutată cu 80 de blocuri: loc pentru partea nouă a cubului și a navei
  extraXNotes: { img2: false },             // fără nota automată „… să se stabilizeze”: aici extraX doar mută foaia b (vezi DUBLAREA în NOTES)
  mods: MODS,
  notes: NOTES,
  solverZones: SOLVER_ZONES,
};
