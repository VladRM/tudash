# Din desen în nivel — ghid pas cu pas

Ghid pentru transformarea unui nivel desenat de Tudor pe hârtie într-un nivel jucabil în Tudash.
E scris în primul rând pentru Claude (sesiunile viitoare), dar se poate urma și de mână.
Rezumatul fluxului:

```
poze → (1) interpretare → (2) transcriere fidelă în pixeli → (3) verificare prin suprapunere
     → (4) conversie în blocuri + modificări minime → (5) solver: se poate termina? → (6) mock-up
     → (7) test în joc → (8) commit
```

Regula de bază: **întâi fidel, apoi jucabil**. Transcrierea redă exact ce a desenat Tudor; toate
modificările de jucabilitate se fac separat, una câte una, fiecare cu motivul ei scris în română
(ca să i le putem arăta și explica).

---

## 0. Structura pe niveluri și lista „Nivel nou”

Un nivel = un folder `levels/<slug>/`; nimic altceva nu se editează de mână ca să-l adaugi. Slug-ul e un nume
stabil, care **nu** spune locul în meniu (ex. `monstrul`, `scara`, `candelabrul`); locul îl dă `order` din `mods.js`.

```
drawings/<slug>_a.jpeg, <slug>_b.jpeg, …   pozele desenelor (stau mereu aici, nu în folderul nivelului)
levels/<slug>/transcription.js    window.TRANSCRIPTIONS['<slug>'] — transcrierea fidelă (images[].src, images[].mode)
levels/<slug>/mods.js             doar Node: order, title?, MODS, NOTES, solverZones, extraX, speed/startX/shipBounds
levels/<slug>/theme.js            (opțional) culori și muzică → window.TUDASH_THEMES['<slug>']; fără el: tema implicită
levels/<slug>/level.js            generat → window.LEVELS['<slug>']
levels/<slug>/solution.js         generat → window.SOLUTIONS['<slug>']
levels/index.js                   generat: toate nivelurile, și ciornele → window.LEVEL_INDEX
index.html                        blocul <!-- niveluri … --> e generat: scripturile nivelurilor publicate
```

- `order` (număr) = locul în meniul „Alege nivelul”; `order: null` = **ciornă** (nu apare în joc, doar în unelte).
  Numele afișat e automat, „Nivelul <loc>” (sau `title` din `mods.js`, dacă vrei un nume anume). Ca să schimbi
  ordinea nivelurilor schimbi doar `order` și rulezi `build_level.js --all`: recordurile jucătorului (`tudash.best.<slug>`)
  rămân valabile, iar soluțiile nu trebuie refăcute (amprenta `levelHash` nu include numele).
- `levels/index.js` și blocul din `index.html` se rescriu singure la finalul lui `build_level.js` și `solve.js`.
- Regulile legate de foi sunt date, nu cod: `images[].mode` (`'cube'` | `'ship'`; pe o foaie `ship`,
  obiectele de la mai puțin de 0.8 blocuri de tavan se lipesc de `shipBounds.ceiling`) și obiectul
  `{kind:'portal', mode:'finish'}` (finalul = marginea lui din dreapta).
- Redenumirea unui nivel: `git mv` folderul și pozele, apoi adaugă perechea veche → nouă în `SLUG_RENAMES` din
  `game/main.js` (mută recordurile salvate și face ca linkurile vechi `?level=` să meargă).
- Referință pentru format: `levels/candelabrul/transcription.js` și `levels/candelabrul/mods.js`.

**Nivel nou:**

1. `node tools/new_level.js <slug> <poza1> [poza2 …]` — copiază pozele în `drawings/<slug>_a.jpeg`, … și face
   ciorna: `transcription.js` (foi necalibrate, fără obiecte), `mods.js` (`order: null`) și `theme.js` (culori
   alese din slug, muzica implicită).
2. Transcrierea, în **trasor**: `tools/tracer.html?level=<slug>` (merge și din `file://`). Calibrezi fiecare foaie
   (podeaua, mărimea pătrățelului, modul), desenezi obiectele peste poză și vezi pe loc cum devin blocuri de joc;
   apoi „Exportă transcription.js” și pui fișierul în `levels/<slug>/`. Detalii: secțiunea 2. Se poate scrie și
   de mână, după secțiunile 1–3 de mai jos.
3. `node tools/build_level.js <slug> && node tools/solve.js <slug>`; modificările de jucabilitate în `mods.js` (pașii 4–5).
4. Publicarea: pune `order` în `mods.js`, apoi `node tools/build_level.js --all` (numele „Nivelul N” se recalculează).
5. (Opțional) Tema: culori și muzică proprii în `levels/<slug>/theme.js` (formatul e descris în `game/themes.js`).
   Temele sunt doar de joc: nu schimbă soluția.
6. `node tools/check.js` — verifică tot, fără să scrie nimic: `level.js` și soluțiile la zi, rejucarea fiecărei
   soluții până la final, desenele, explicațiile din `MODS`, registrul. Rulează și pe GitHub la fiecare push.
7. Verifică `mockup.html?level=<slug>` și `index.html?level=<slug>&auto=1` (demo-ul trebuie să termine nivelul).

Verificare după orice refactorizare a uneltelor: `node tools/check.js` (rejucarea soluțiilor), iar
`index.html?level=candelabrul&auto=1` termină nivelul la pasul 3444.

---

## 1. Interpretarea desenului

Pozele: telefon, de sus, foaia întreagă, lumină cât mai uniformă. Nivelul e de obicei în banda de jos a
foii; sus e cer gol. Foile se citesc de la stânga la dreapta, în ordinea primită (foaia 1, foaia 2, …).

Deschide fiecare poză cu Read, apoi decupează banda de jos (unealta `img_grid.py`, vezi mai jos) și
recunoaște simbolurile. Ce a însemnat fiecare simbol la nivelul 3 (primul construit):

| Ce a desenat Tudor | Ce e în joc |
|---|---|
| linia de jos a foii | podeaua (`y = 0`) |
| linie lungă sus (dreaptă sau ondulată) | tavanul; în secțiunea cub e doar decor (`deco`), în secțiunea navă e tavanul zonei de zbor (`y = 10`) |
| zig-zag / „MMMM” | șir de țepi; **numărul de vârfuri desenate nu contează**, contează lățimea (vezi pasul 4) |
| zig-zag mic, mărunt | țepi mici (`small`) |
| linie orizontală liberă, subțire | platformă subțire (`slab`, 0.5 grosime) |
| dreptunghiuri, forme „T”, „U”, scări | blocuri solide; forma desenată = conturul structurii |
| triunghi / vârf ascuțit în capătul unui stâlp | un țep la capătul stâlpului |
| cerculeț hașurat/umplut, în aer | orb galben de săritură |
| liniuță groasă, scurtă, pe podea | pad galben de săritură |
| dreptunghi înalt hașurat, cu un gol prin care trece drumul | poartă/portal: primul = intrare în modul navă; ultimul = finalul nivelului |
| zonă închisă între podea și tavan, plină de obstacole agățate și ridicate | secțiune navă |
| linie subțire, ștearsă, care șerpuiește printre obstacole | **traseul gândit de Tudor** — păstrează-l ca reper pentru modificări |
| mâzgăleală pe un bloc | doar umplutură (bloc solid) |
| linii paralele în zig-zag (un culoar), cu o gură cu dinți la un capăt | corpul unui șarpe: doi pereți diagonali (`wall`, `skin: 'snake'`) de o parte și de alta a culoarului (secțiune val); dinții = țepi; capul / coada = decor `snake` adăugat în mods.js |
| lanț din ovale (zale) care ține o platformă | decor: `line` cu `style: 'chain'` (doar desen) |

Dacă un simbol e ambiguu (ex. un tip nou de portal, un cerc de altă culoare, o săgeată) — **întreabă**
(pe Vlad sau pe Tudor) înainte să inventezi o mecanică. Ce nu există încă în motor: vezi secțiunea 9.

---

## 2. Transcrierea fidelă (`levels/<slug>/transcription.js`)

**Cu trasorul (recomandat):** `tools/tracer.html?level=<slug>` (sau fără `?level`, pentru lista nivelurilor,
„Nivel nou, din poze” ori un `transcription.js` de pe disc). Pe fiecare foaie: „Calibrează” (clic pe podea, apoi
pe două linii ale caietului aflate la N pătrățele; întinderea pe orizontală e un câmp separat), alege modul foii,
apoi desenează obiectele cu uneltele din bară (bloc, platformă, țepi, orb, pad, portal, linie — cu „Stil” normal / lanț —, perete — poligon închis, cu „Aspect” normal / șarpe; `?` arată
scurtăturile). Linia galbenă punctată = ce devine obiectul în joc (aceeași conversie ca `build_level.js`, din
`tools/convert.js`), iar lista „scoase” arată ce se pierde la conversie și de ce. Lucrul se salvează singur în
browser; la final „Exportă transcription.js” → pune fișierul în `levels/<slug>/`. Exportul scrie obiectele ca listă
simplă (buclele și comentariile din fișierul vechi se pierd), iar `mods.js` nu e citit (tavanul navei și `extraX`
se pun în „Setări”), deci previzualizarea arată conversia fidelă, fără modificări.

**De mână** (sau ca să verifici trasorul):

Măsoară coordonatele în pixelii pozei originale (nu în imaginea micșorată pe care o vezi):

```bash
python tools/img_grid.py drawings/candelabrul_a.jpeg /tmp/g1a.png 0 750 1150 1500 1.6     # x0 x1 y0 y1 scală
```

Fă 3 decupaje pe lățime pentru fiecare foaie (ex. `0–750`, `650–1400`, `1350–2048`) — grila arată
coordonatele originale, deci citești direct de pe ea. Pentru zonele dense mărește scala.

Pentru fiecare foaie notează:
- `floorPy` = y-ul liniei de podea (marginea de jos a foii, unde stau țepii);
- `xOffset` = unde începe foaia în nivel, în blocuri (prima foaie: 10 — lasă 10 blocuri de elan la start;
  următoarea: `xOffsetAnterior + latimePx / pxPerBlockX`);
- `pxPerBlockY` = cât e un bloc în pixeli pe verticală. Reperul cel mai bun: într-o secțiune navă,
  distanța podea–tavan = **10 blocuri** (exact zona de zbor a navei). La nivelul 3: 44 px/bloc.
  Alt reper: un țep desenat ≈ 0.7–1 bloc înălțime;
- `pxPerBlockX = pxPerBlockY / 1.5` — vezi pasul 4, „întinderea orizontală”.

Setează pe fiecare foaie `mode` (`'cube'` sau `'ship'`), iar finalul nivelului îl marchezi cu portalul
`{kind:'portal', mode:'finish'}` (marginea lui din dreapta = `finishX`).

Apoi scrie obiectele în formatul din `levels/candelabrul/transcription.js` (tipuri: `block`, `slab`, `spikes`, `orb`,
`pad`, `portal`, `line`, `wall`), fiecare cu `id` unic (`i<foaie>_<nume>`), `img` și o `note` în română care
spune ce e („Stâlpul T 1 — bara de sus”). Notele apar în mock-up și ajută mult la discuții.

Sfaturi:
- Structurile compuse (T, U, cupă, structura cu dinți) se descompun în dreptunghiuri + țepi de capăt.
- Pentru `spikes` notează `x1, x2` (lățimea șirului), `basePy` (unde stau), `tipPy` (vârfurile), `dir`
  (`up` pe podea/platformă, `down` din tavan/de sub bloc) și `count` (câte a desenat — doar informativ).
- Țepii desenați într-o parte (spre stânga / spre dreapta, ex. pe laturile monstrului de la nivelul 1):
  `{kind:'spikes', dir:'left'|'right', y1, y2, basePx, tipPx, count}` — `y1..y2` = înălțimea șirului,
  `basePx` = peretele pe care stau, `tipPx` = vârfurile.
- Pereți (diagonali, corpul șarpelui): `{kind:'wall', points:[[px,py],...], skin?:'snake', note}` — poligon închis în
  pixeli, fără repetarea ultimului punct; punctele se rotunjesc la 0.01 (fără aliniere la 0.5, diagonalele rămân
  diagonale). Liniile pot avea `style:'chain'` (lanț, doar decor). În trasor: unealta „Perete” (tasta W; select
  „Aspect” normal / șarpe) și select „Stil” (normal / lanț) la linii.
- Nu „repara” nimic aici, chiar dacă vezi că e imposibil — notează în minte unde, pentru pasul 4.

## 3. Verificare prin suprapunere

```bash
python tools/img_overlay.py candelabrul /tmp/overlay        # slug (sau cale-transcriere), director, [Y_SUS]; scrie overlay_img1.png, overlay_img2.png
```

Deschide PNG-urile cu Read și compară: fiecare contur colorat trebuie să stea peste linia desenată.
Corectează transcrierea și repetă până se potrivește. (La nivelul 3 a mers din prima încercare pentru
foaia 1 și cu mici ajustări pentru foaia 2, cea densă.)

## 4. Conversia în blocuri și modificările minime

`node tools/build_level.js <slug>` convertește transcrierea în blocuri și aplică tabelul de modificări:
- poziții aliniate la 0.5 bloc; un șir de țepi devine `round(lățime în blocuri)` celule de 1 bloc
  (copiii desenează țepii mai înghesuiți decât un bloc); un vârf pe un stâlp = 1 țep, cât stâlpul;
- țepii se lipesc de suprafața pe care stau / de care atârnă; obiectele de pe foile navă (`images[].mode = 'ship'`) de lângă tavan se
  lipesc de tavan (`y = 10`); obiectele care ar intra unul în altul după conversie se scot (cu motiv).

**Întinderea orizontală de 1.5×.** Un salt de cub are ~2.1 blocuri înălțime și ~4.6 lungime — e foarte
„plat”. Copiii desenează obstacolele mult mai apropiate pe orizontală decât permite saltul. Întinderea
uniformă de 1.5× păstrează aspectul și rezolvă de la sine multe locuri. Pe verticală nu se întinde nimic.

**Modificările** (tabelul `MODS` / `mods([...], {...})` din `levels/<slug>/mods.js`):
- `dx`, `dy` — deplasare; `set: {x, y, w, h}` — suprascriere; `remove: 'motiv'` — scoatere;
  `add: {type, x, y, …}` — obiect NOU, nedesenat (cheia = id-ul lui; ex. un portal spre val, ca la nivelul 2);
  La pereți (`wall`) și decor: `dx` / `dy` mută toate punctele, `set: { points: [...] }` le înlocuiește (coordonate de
  joc), `orig.points` păstrează geometria fidelă, `add: { type: 'wall', points, skin? }` adaugă un perete nedesenat
  (la fel capul / coada șarpelui: `add: { type: 'deco', snake: 'head' | 'tail', … }`, vezi SPEC.md);
  `mod: 'explicație'` — obligatoriu la fiecare schimbare, în română, scurt: *ce* s-a schimbat și *de ce*.
- Cheia poate fi id-ul din transcriere (se aplică tuturor celulelor unui șir de țepi) sau id-ul unei
  celule (`i1_s3_6` = al 6-lea țep din șirul `i1_s3`).
- Fiecare obiect modificat primește automat `orig` (geometria fidelă) — mock-up-ul o arată punctat.

Politica de modificare (în ordinea preferinței):
1. mută puțin **pe verticală** un obstacol agățat/ridicat (scurtează un stâlp, ridică un dinte);
2. mută/scoate **un singur țep mic**;
3. mută puțin un orb/pad;
4. abia apoi mută structuri mari. Ține-te la ±1.5 blocuri de desen; niciodată tipuri noi de obstacole.
5. Dacă tot nu merge, poți lăsa câteva blocuri în plus între foi (`extraX` din `mods.js`, ex. `{ img2: 2 }`) — foile sunt separate.

Locurile imposibile tipice (toate au apărut la nivelul 3):

| Situație | De ce e imposibil | Ce a mers |
|---|---|---|
| țepi imediat după un pad/salt | cubul aterizează la ~4.6 blocuri după desprindere, exact în țepi | mută pad-ul/țepii cu 1–1.5 bloc |
| lanț de orburi spre o platformă înaltă | fiecare orb dă doar ~2.1 blocuri de urcare | urcă orburile 0.5–1, apropie-le |
| țepi exact unde aterizezi după un salt lung | nu ai timp să mai sari | scoate 1–2 țepi mici |
| țepi la capătul platformei + treaptă cu țepi + poartă joasă | fereastra de apăsare ~50 ms | coboară treapta 0.5 |
| navă: vârf de stâlp la ~1 bloc de țepii de podea | nava (0.6 înaltă) nu încape | scurtează stâlpul 1–2 |
| navă: tunel cu țepi sus și jos | țepii aproape se ating | depărtează pereții (~1.5) |
| navă: culoar care urcă/coboară strâmt | ~1 bloc liber | coboară stâlpii de jos / ridică scara de sus |
| navă: coborâre abruptă de după un obstacol înalt | nava coboară cu max 9.5 b/s față de 10.4 înainte | coboară obstacolul înalt, ridică ce urmează |

Repere numerice (din `engine/physics.js`, `GDPhysics.CONST`):

| | valoare |
|---|---|
| viteză orizontală | 10.386 blocuri/s |
| salt cub / orb galben | vârf ≈ 2.1 blocuri, lungime ≈ 4.6 blocuri |
| pad galben | vârf ≈ 3.9 blocuri, lungime ≈ 6.3 blocuri |
| navă | hitbox 0.9 × 0.6; urcă max 8 b/s, coboară max 9.5 b/s |
| zona de zbor a navei | `y` între 0 și 10 |
| hitbox țep | dreptunghi mic în mijlocul celulei (`x+0.4..0.6`, `y+0.3..0.7`) — țepii iartă |
| perete (`wall`) | mortal la orice atingere, în orice mod; la 45° culoarul vertical liber al valului = deschiderea − 0.8 (recomandat în șarpe: deschidere ≥ 2.5–3, `waveMinPerpClearance` ≥ 0.85) |

## 5. Solverul — dovada că se poate termina

```bash
node tools/build_level.js <slug> && node tools/solve.js <slug>
```

Solverul (~6 s) încearcă toate stările accesibile cu exact fizica jocului, găsește un traseu câștigător,
și raportează:
- **ferestrele de apăsare** pentru fiecare săritură/orb (cât de devreme/târziu poți apăsa) — țintă
  **≥ 80 ms** pentru fiecare (constanta `WINDOW_TARGET`);
- **culoarul navei** pe fiecare pereche obstacol-sus / obstacol-jos — țintă **≥ 1.8 blocuri** liber
  (cu înălțimea navei scăzută; `SHIP_ROOM_TARGET`);
- **pantele** cerute de geometrie, față de limitele navei;
- scrie `levels/<slug>/solution.js` (traseul câștigător, folosit de mock-up și de demo-ul din joc).

Ciclu: citește raportul → cel mai strâmt loc → o modificare mică în `MODS` (din `levels/<slug>/mods.js`) → rulează din nou.
Pentru reglaje pe bucăți: `UNTIL=<x> node tools/solve.js <slug>` (consideră câștigat la x),
`START='x,y,mode' node tools/solve.js <slug>` (pornește din acea stare, ex. `START='80,4,ship'` ca să analizezi
doar secțiunea navă). Atenție: ambele rescriu `levels/<slug>/solution.js` cu o soluție parțială — la final rulează
o dată fără ele.

Verificări de bun-simț după orice schimbare în motor (făcute la nivelul 3, merită repetate):
fără nicio apăsare cubul moare la primii țepi; în navă, ținut tot timpul / niciodată = moarte;
fiecare țep omoară la atingere; replay-ul lui `SOLUTIONS['<slug>'].holds` câștigă.

## 6. Mock-up-ul

Pornește serverul (Browser pane: `preview_start` cu numele `geodash` din `.claude/launch.json`, sau
`python3 -m http.server 8765`) și deschide `http://localhost:8765/mockup.html?level=<slug>` (are și un comutator între niveluri).
Straturi: desenul original (aliniat exact), transcrierea, nivelul jucabil (modificările cu portocaliu și
număr, varianta desenată punctat, obiectele scoase punctat cu roșu), traseul solverului cu ferestrele
de apăsare. Dedesubt: lista numerotată a modificărilor cu motivele lor.

**Arată mock-up-ul înainte de a trece la joc** — e momentul în care Vlad/Tudor pot spune „nu, asta era
altceva”.

## 7. Test în joc

- `index.html?level=<slug>&auto=1` — demo-ul rulează soluția și trebuie să ajungă la „Nivel complet!”.
- În Browser pane, panoul e adesea ascuns și `requestAnimationFrame` merge încet: folosește
  `__game.debugAdvance(secunde)` și verifică `__game.phase === 'won'`, `__game.state`.
  `debugAdvance` nu mișcă camera (desenează cu dt = 0), iar capturile de ecran pot prinde animațiile
  de intrare la jumătate — mai fă una după o pauză.
- Playwright nu deschide `file://`; folosește serverul de la pasul 6.
- Joacă tu câteva secțiuni (mod antrenament: `C`, puncte de control `Z`/`X`, hitbox-uri `H`).
- Ecrane de verificat: 1280×720 și telefon orizontal 812×375 (`resize_window`), apoi `preset: desktop`.

## 8. Commit

Un commit per nivel nou (pozele + transcrierea + modificările + fișierele generate). Repo-ul
`VladRM/tudash` e public: pozele desenelor devin publice.

---

## 9. Ce știe motorul și ce nu

Există: bloc, platformă subțire, țep (normal/mic, sus/jos/lateral), orb galben, pad galben, portal navă / val,
final, perete poligonal cu muchii diagonale (`wall`, mortal; aspect de șarpe cu `skin: 'snake'` + cap / coadă ca
decor), decor (linii, lanțuri); modurile cub, navă și val; viteză 1×.

Nu există încă (dacă Tudor le desenează, trebuie adăugate în `engine/physics.js`, în starea
solverului din `tools/solve.js`, în `game/render.js` și în `mockup.html`, apoi actualizat
`docs/SPEC.md`): orburi/pad-uri de alte culori (roz = salt mic, albastru = gravitație inversă),
portal de gravitație, portal înapoi în cub (are nevoie doar de randare + test), alte moduri (bilă, UFO),
portaluri de viteză, obiecte care se mișcă, monede. Motorul trebuie să rămână determinist și
`step()` pur — solverul depinde de asta.

## 10. Unelte

- `tools/img_grid.py`, `tools/img_overlay.py` — au nevoie de Pillow. Pe Mac, fără să atingi Python-ul
  sistemului: `python3 -m venv <scratchpad>/venv && <scratchpad>/venv/bin/pip install pillow`, apoi
  rulează scripturile cu `<scratchpad>/venv/bin/python`.
- `tools/build_level.js`, `tools/solve.js` — Node (fără dependențe).
- `tools/levels.js` — ajutoare Node comune (căi, registrul generat: `levels/index.js` + blocul din `index.html`, `levelHash`).
- `tools/new_level.js` — ciorna unui nivel nou din poze; `tools/check.js` — verificarea completă (și în GitHub Actions).
- `tools/tracer.html` (+ `tracer.js`, `tracer_export.js`, `tracer.css`) — trasorul din secțiunea 2;
  `tools/convert.js` — conversia pixeli → blocuri, comună cu `build_level.js`.
- Specificația formatelor și a fizicii: [SPEC.md](SPEC.md).

Împărțirea muncii care a mers bine la nivelul 3: interpretarea și transcrierea le face agentul
principal (are nevoie de tot contextul pozelor); motorul/solverul/reglajele — un subagent `opus`
cu lista locurilor problematice; mock-up-ul și ecranele — `sonnet`; verificarea finală (replay,
suprapunere, capturi) — din nou agentul principal.
