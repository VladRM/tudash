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

## 0. Atenție: uneltele sunt acum pentru UN singur nivel

Codul de azi presupune un singur nivel cu două foi (`img1` = secțiunea cub, `img2` = secțiunea navă):

- `tools/build_level.js` scrie mereu `level/level.js`; tabelul de modificări `BASE_MODS` e în fișier;
  are reguli legate de `img2` (obiectele de lângă tavan se lipesc de `y = 10`; `finishX` = marginea din
  dreapta a porții din `img2`).
- `tools/solve.js` citește `level/level.js` și scrie `level/solution.js`.
- `index.html` încarcă direct `level/level.js` și `level/solution.js`; nu există ecran de alegere a nivelului.
- Cheile din localStorage (record, sunet) sunt `nivelulDinDesen.*`, deci recordul e unul singur.

**Înainte de al doilea nivel** trebuie făcută o mică refactorizare (o singură dată):

1. Structură pe niveluri:
   ```
   levels/<slug>/
     desen_1.jpeg, desen_2.jpeg, …   pozele
     transcription.js                window.TRANSCRIPTIONS['<slug>']
     mods.js                         modificările de jucabilitate (tabelul MODS + NOTES + opțiuni)
     level.js                        generat → window.LEVELS['<slug>']
     solution.js                     generat → window.SOLUTIONS['<slug>']
   levels/index.js                   lista nivelurilor (slug, nume, ordine, dificultate)
   ```
   Nivelul existent devine `levels/01-nivelul-din-desen/` (mutat cu `git mv`).
2. `build_level.js <slug>` și `solve.js <slug>`: citesc/scriu în folderul nivelului. Regulile legate de
   foi (care foaie e navă, unde e tavanul, unde e finalul) devin câmpuri în transcriere (`images[].mode`,
   `images[].ceilingPy`, obiect `finish`), nu cod.
3. Jocul: un ecran „Alege nivelul” (din `levels/index.js`), recorduri per nivel (`tudash.best.<slug>`),
   încărcarea tuturor `level.js`/`solution.js` cu `<script src>` (fără `fetch`, ca să meargă și din `file://`).
4. `mockup.html?level=<slug>`.

Verificare după refactorizare: `node tools/solve.js 01-nivelul-din-desen` dă aceleași `holds` ca înainte,
iar `index.html?auto=1` termină nivelul la pasul 3444.

---

## 1. Interpretarea desenului

Pozele: telefon, de sus, foaia întreagă, lumină cât mai uniformă. Nivelul e de obicei în banda de jos a
foii; sus e cer gol. Foile se citesc de la stânga la dreapta, în ordinea primită (foaia 1, foaia 2, …).

Deschide fiecare poză cu Read, apoi decupează banda de jos (unealta `img_grid.py`, vezi mai jos) și
recunoaște simbolurile. Ce a însemnat fiecare simbol la primul nivel:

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

Dacă un simbol e ambiguu (ex. un tip nou de portal, un cerc de altă culoare, o săgeată) — **întreabă**
(pe Vlad sau pe Tudor) înainte să inventezi o mecanică. Ce nu există încă în motor: vezi secțiunea 9.

---

## 2. Transcrierea fidelă (`transcription.js`)

Măsoară coordonatele în pixelii pozei originale (nu în imaginea micșorată pe care o vezi):

```bash
python tools/img_grid.py desen_1.jpeg /tmp/g1a.png 0 750 1150 1500 1.6     # x0 x1 y0 y1 scală
```

Fă 3 decupaje pe lățime pentru fiecare foaie (ex. `0–750`, `650–1400`, `1350–2048`) — grila arată
coordonatele originale, deci citești direct de pe ea. Pentru zonele dense mărește scala.

Pentru fiecare foaie notează:
- `floorPy` = y-ul liniei de podea (marginea de jos a foii, unde stau țepii);
- `xOffset` = unde începe foaia în nivel, în blocuri (prima foaie: 10 — lasă 10 blocuri de elan la start;
  următoarea: `xOffsetAnterior + latimePx / pxPerBlockX`);
- `pxPerBlockY` = cât e un bloc în pixeli pe verticală. Reperul cel mai bun: într-o secțiune navă,
  distanța podea–tavan = **10 blocuri** (exact zona de zbor a navei). La primul nivel: 44 px/bloc.
  Alt reper: un țep desenat ≈ 0.7–1 bloc înălțime;
- `pxPerBlockX = pxPerBlockY / 1.5` — vezi pasul 4, „întinderea orizontală”.

Apoi scrie obiectele în formatul din `level/transcription.js` (tipuri: `block`, `slab`, `spikes`, `orb`,
`pad`, `portal`, `line`), fiecare cu `id` unic (`i<foaie>_<nume>`), `img` și o `note` în română care
spune ce e („Stâlpul T 1 — bara de sus”). Notele apar în mock-up și ajută mult la discuții.

Sfaturi:
- Structurile compuse (T, U, cupă, structura cu dinți) se descompun în dreptunghiuri + țepi de capăt.
- Pentru `spikes` notează `x1, x2` (lățimea șirului), `basePy` (unde stau), `tipPy` (vârfurile), `dir`
  (`up` pe podea/platformă, `down` din tavan/de sub bloc) și `count` (câte a desenat — doar informativ).
- Nu „repara” nimic aici, chiar dacă vezi că e imposibil — notează în minte unde, pentru pasul 4.

## 3. Verificare prin suprapunere

```bash
python tools/img_overlay.py /tmp/overlay                # scrie overlay_img1.png, overlay_img2.png
```

Deschide PNG-urile cu Read și compară: fiecare contur colorat trebuie să stea peste linia desenată.
Corectează transcrierea și repetă până se potrivește. (La primul nivel a mers din prima încercare pentru
foaia 1 și cu mici ajustări pentru foaia 2, cea densă.)

## 4. Conversia în blocuri și modificările minime

`node tools/build_level.js` convertește transcrierea în blocuri și aplică tabelul de modificări:
- poziții aliniate la 0.5 bloc; un șir de țepi devine `round(lățime în blocuri)` celule de 1 bloc
  (copiii desenează țepii mai înghesuiți decât un bloc); un vârf pe un stâlp = 1 țep, cât stâlpul;
- țepii se lipesc de suprafața pe care stau / de care atârnă; obiectele din `img2` de lângă tavan se
  lipesc de `y = 10`; obiectele care ar intra unul în altul după conversie se scot (cu motiv).

**Întinderea orizontală de 1.5×.** Un salt de cub are ~2.1 blocuri înălțime și ~4.6 lungime — e foarte
„plat”. Copiii desenează obstacolele mult mai apropiate pe orizontală decât permite saltul. Întinderea
uniformă de 1.5× păstrează aspectul și rezolvă de la sine multe locuri. Pe verticală nu se întinde nimic.

**Modificările** (tabelul `MODS` / `mods([...], {...})` din `build_level.js`):
- `dx`, `dy` — deplasare; `set: {x, y, w, h}` — suprascriere; `remove: 'motiv'` — scoatere;
  `mod: 'explicație'` — obligatoriu la fiecare schimbare, în română, scurt: *ce* s-a schimbat și *de ce*.
- Cheia poate fi id-ul din transcriere (se aplică tuturor celulelor unui șir de țepi) sau id-ul unei
  celule (`i1_s3_6` = al 6-lea țep din șirul `i1_s3`).
- Fiecare obiect modificat primește automat `orig` (geometria fidelă) — mock-up-ul o arată punctat.

Politica de modificare (în ordinea preferinței):
1. mută puțin **pe verticală** un obstacol agățat/ridicat (scurtează un stâlp, ridică un dinte);
2. mută/scoate **un singur țep mic**;
3. mută puțin un orb/pad;
4. abia apoi mută structuri mari. Ține-te la ±1.5 blocuri de desen; niciodată tipuri noi de obstacole.
5. Dacă tot nu merge, poți lăsa câteva blocuri în plus între foi (`IMG2_EXTRA_X`) — foile sunt separate.

Locurile imposibile tipice (toate au apărut la primul nivel):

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

## 5. Solverul — dovada că se poate termina

```bash
node tools/build_level.js && node tools/solve.js
```

Solverul (~6 s) încearcă toate stările accesibile cu exact fizica jocului, găsește un traseu câștigător,
și raportează:
- **ferestrele de apăsare** pentru fiecare săritură/orb (cât de devreme/târziu poți apăsa) — țintă
  **≥ 80 ms** pentru fiecare (constanta `WINDOW_TARGET`);
- **culoarul navei** pe fiecare pereche obstacol-sus / obstacol-jos — țintă **≥ 1.8 blocuri** liber
  (cu înălțimea navei scăzută; `SHIP_ROOM_TARGET`);
- **pantele** cerute de geometrie, față de limitele navei;
- scrie `level/solution.js` (traseul câștigător, folosit de mock-up și de demo-ul din joc).

Ciclu: citește raportul → cel mai strâmt loc → o modificare mică în `MODS` → rulează din nou.
Pentru reglaje pe bucăți: `UNTIL=<x> node tools/solve.js` (consideră câștigat la x),
`START='x,y,mode' node tools/solve.js` (pornește din acea stare, ex. `START='80,4,ship'` ca să analizezi
doar secțiunea navă). Atenție: ambele rescriu `level/solution.js` cu o soluție parțială — la final rulează
o dată fără ele.

Verificări de bun-simț după orice schimbare în motor (făcute la primul nivel, merită repetate):
fără nicio apăsare cubul moare la primii țepi; în navă, ținut tot timpul / niciodată = moarte;
fiecare țep omoară la atingere; replay-ul lui `SOLUTION.holds` câștigă.

## 6. Mock-up-ul

Pornește serverul (Browser pane: `preview_start` cu numele `geodash` din `.claude/launch.json`, sau
`python3 -m http.server 8765`) și deschide `http://localhost:8765/mockup.html`.
Straturi: desenul original (aliniat exact), transcrierea, nivelul jucabil (modificările cu portocaliu și
număr, varianta desenată punctat, obiectele scoase punctat cu roșu), traseul solverului cu ferestrele
de apăsare. Dedesubt: lista numerotată a modificărilor cu motivele lor.

**Arată mock-up-ul înainte de a trece la joc** — e momentul în care Vlad/Tudor pot spune „nu, asta era
altceva”.

## 7. Test în joc

- `index.html?auto=1` — demo-ul rulează soluția și trebuie să ajungă la „Nivel complet!”.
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

Există: bloc, platformă subțire, țep (normal/mic, sus/jos), orb galben, pad galben, portal navă,
final; modurile cub și navă; viteză 1×.

Nu există încă (dacă Tudor le desenează, trebuie adăugate în `engine/physics.js`, în starea
solverului din `tools/solve.js`, în `game/render.js` și în `mockup.html`, apoi actualizat
`level/SPEC.md`): orburi/pad-uri de alte culori (roz = salt mic, albastru = gravitație inversă),
portal de gravitație, portal înapoi în cub (are nevoie doar de randare + test), alte moduri (bilă, UFO,
val), portaluri de viteză, obiecte care se mișcă, monede. Motorul trebuie să rămână determinist și
`step()` pur — solverul depinde de asta.

## 10. Unelte

- `tools/img_grid.py`, `tools/img_overlay.py` — au nevoie de Pillow. Pe Mac, fără să atingi Python-ul
  sistemului: `python3 -m venv <scratchpad>/venv && <scratchpad>/venv/bin/pip install pillow`, apoi
  rulează scripturile cu `<scratchpad>/venv/bin/python`.
- `tools/build_level.js`, `tools/solve.js` — Node (fără dependențe).
- Specificația formatelor și a fizicii: `level/SPEC.md`.

Împărțirea muncii care a mers bine la primul nivel: interpretarea și transcrierea le face agentul
principal (are nevoie de tot contextul pozelor); motorul/solverul/reglajele — un subagent `opus`
cu lista locurilor problematice; mock-up-ul și ecranele — `sonnet`; verificarea finală (replay,
suprapunere, capturi) — din nou agentul principal.
