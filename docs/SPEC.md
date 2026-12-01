# Specificație comună — nivel, fizică, soluție

Toate fișierele sunt JS simplu, încărcabil atât în browser cu `<script src>` (pagina se deschide direct ca `file://`, fără server, deci FĂRĂ `fetch`/module ES) cât și în Node cu `require`. Tiparul de export:

```js
(function (root) { const X = {...}; root.LEVELS = root.LEVELS || {}; root.LEVELS['<slug>'] = X; if (typeof module !== 'undefined' && module.exports) module.exports = X; })(typeof window !== 'undefined' ? window : globalThis);
```

Datele pe niveluri stau în hărți globale (`window.TRANSCRIPTIONS`, `window.LEVELS`, `window.SOLUTIONS`, cheia = slug-ul nivelului), iar `window.LEVEL_INDEX` e lista tuturor nivelurilor (generată; și ciornele, cu `draft: true`). Temele: `window.TUDASH_THEMES['<slug>']`.

## Structura proiectului

```
drawings/<slug>_<a|b|…>.<ext>     pozele desenelor (nu se modifică; stau mereu aici, nu în folderele nivelurilor)
levels/index.js                   GENERAT (tools/levels.js) — window.LEVEL_INDEX = [{ slug, name, order, drawings, draft }],
                                  toate folderele din levels/, și ciornele (draft: true, order: null); publicate întâi, după
                                  `order`, apoi ciornele (exportabil și în Node)
levels/<slug>/transcription.js    window.TRANSCRIPTIONS['<slug>'] — transcrierea fidelă în pixeli din poze (+ toBlocks)
levels/<slug>/mods.js             DOAR Node (CommonJS): modificările de jucabilitate + opțiunile nivelului (și `order`)
levels/<slug>/theme.js            (opțional) window.TUDASH_THEMES['<slug>'] — culorile și muzica nivelului (doar joc); chei de culoare
                                  opționale pentru șarpe și lanț: snakeBody, snakeScale, snakeBelly, snakeOutline, snakeEye,
                                  snakeMouth, snakeFang, chain (documentate în game/themes.js)
levels/<slug>/level.js            window.LEVELS['<slug>'] — nivelul jucabil, în blocuri (generat, cu modificările marcate)
levels/<slug>/solution.js         window.SOLUTIONS['<slug>'] — generat de tools/solve.js (dovada că se poate termina)
engine/physics.js                 window.GDPhysics — fizica deterministă (folosită de joc ȘI de solver)
tools/levels.js                   ajutoare Node comune (căi, listarea nivelurilor, registrul generat, levelHash)
tools/build_level.js              node tools/build_level.js <slug> | --all -> generează levels/<slug>/level.js (+ registrul)
tools/solve.js                    node tools/solve.js <slug> | --all -> scrie levels/<slug>/solution.js + raport (+ registrul)
tools/new_level.js                node tools/new_level.js <slug> <poza1> [poza2 …] -> ciornă nouă (poze, transcriere, mods, temă)
tools/check.js                    node tools/check.js -> verifică tot, nu scrie nimic (cod 1 la orice problemă; rulat în CI)
game/themes.js                    tema `default` (= nivelul „candelabrul”) + formatul temelor: culori (suprascriu V din
                                  render.js) + muzică (date pentru audio.js: bpm, acorduri, arpegiu, tobe)
mockup.html                       mock-up-ul nestilizat (?level=<slug>)
```

Un nivel = folderul lui, `levels/<slug>/`; nu se înregistrează de mână nicăieri. `index.html` încarcă `levels/index.js` și apoi blocul generat dintre `<!-- niveluri: … -->` și `<!-- /niveluri -->`: pentru fiecare nivel publicat, în ordinea din meniu, `levels/<slug>/level.js`, `solution.js` și `theme.js` (dacă există); apoi `game/themes.js` (care doar adaugă `default`, fără să șteargă temele nivelurilor). `levels/index.js` și blocul din `index.html` le scrie `writeRegistry()` din `tools/levels.js`, la finalul lui `build_level.js` și `solve.js` (doar dacă s-a schimbat ceva).

Slug-ul e numele permanent al nivelului (folder, poze, recordul `tudash.best.<slug>`); locul în meniu e `order` din `mods.js`, iar numele afișat e automat: `Nivelul <locul>` (locul = poziția de la 1 printre nivelurile publicate, după `order`), sau `title` din `mods.js`, dacă e dat. Dacă totuși se redenumește un folder, `SLUG_RENAMES` din `game/main.js` mută recordurile și linkurile vechi.

Nivelurile existente: `monstrul` (`order: 1`), `scara` (`order: 2`) și `candelabrul` (`order: 3`, primul construit): `drawings/candelabrul_a.jpeg` = secțiunea cub, `drawings/candelabrul_b.jpeg` = secțiunea navă.

### `levels/<slug>/transcription.js`

`window.TRANSCRIPTIONS['<slug>']` are câmpurile `slug`, `images[]`, `objects[]` și `toBlocks`. Câmpuri notabile în `images[]`:
- `src` — calea pozei față de rădăcina proiectului (ex. `'drawings/candelabrul_a.jpeg'`);
- `mode` — `'cube'` sau `'ship'` (o secțiune de val se face cu portaluri adăugate în mods.js, pe o foaie `'ship'`). Pe o foaie `'ship'`, obiectele desenate la mai puțin de 0.8 blocuri de tavan se lipesc de `shipBounds.ceiling`.

Finalul nivelului = marginea din dreapta a obiectului `{ kind: 'portal', mode: 'finish' }` (golul porții finale).

Țepii laterali se transcriu ca `{ kind: 'spikes', dir: 'left' | 'right', y1, y2, basePx, tipPx, count }`: șirul e vertical (`y1..y2` în pixeli), baza stă pe peretele de la `basePx`, vârfurile la `tipPx`. La conversie devin `round(înălțime)` celule de 1 bloc (`small` dacă vârfurile ies < 0.6 blocuri), lipite de fața laterală a blocului de lângă bază și nu mai multe decât încap pe ea.

Pereții (poligoane) se transcriu ca `{ kind: 'wall', points: [[px, py], ...], skin?: 'snake', note }` — poligon închis în pixeli din poză; fiecare punct trece prin `toBlocks` + `extraX`, rotunjit la 0.01 (fără aliniere la 0.5, ca diagonalele să rămână diagonale) → obiect `wall`. Liniile păstrează stilul: `{ kind: 'line', points, fill?, style?: 'chain', note }` → `deco` cu același `style`. În `tools/tracer.html`: unealta „Perete” (tasta W) desenează poligonul punct cu punct, ca „Linie”, dar închis și umplut (select „Aspect”: normal / șarpe); liniile au select „Stil”: normal / lanț.

### `levels/<slug>/mods.js`

Modul CommonJS (doar pentru unelte) care exportă: `order` (locul în meniu; `null` = ciornă, nu apare în joc), opțional `title` (numele afișat, altfel `Nivelul <loc>`), `speed`, `startX`, `shipBounds`, `extraX` (blocuri în plus lăsate înaintea unei foi, per imagine, ex. `{ img2: 2 }`; fiecare primește automat nota „… ca jucătorul să aibă loc să se stabilizeze”, care se poate înlocui cu `extraXNotes: { img2: 'text' }` sau scoate cu `{ img2: false }` / `extraXNotes: false` — ex. la „sarpele”, unde extraX doar mută foaia b), `mods` (tabelul de modificări, construit în fișier cu ajutorul `mods([...], {...})`; o intrare cu `add: { type, x, y, … }` adaugă un obiect NEdesenat, cu cheia drept id, `src: null` și `mod` obligatoriu — ex. portalurile spre val de la nivelul 2; la `wall` și `deco`: `dx` / `dy` mută toate punctele, `set: { points: [...] }` le înlocuiește (coordonate de joc), `orig.points` păstrează geometria fidelă, iar `add: { type: 'wall', points, skin? }` adaugă un perete nedesenat; capul / coada șarpelui se adaugă tot cu `add`), `notes`, `solverZones` (zonele secțiunii navă pentru raportul solverului) și, opțional, `finishX` (suprascrie finalul dedus din transcriere).

## Coordonate

- Unitatea = 1 bloc. `x` crește spre dreapta, `y` crește în SUS, podeaua este `y = 0`.
- Pentru obiecte dreptunghiulare `(x, y)` = colțul stânga-jos, `w`, `h` = dimensiuni.
- Conversia din poză: `TRANSCRIPTIONS['<slug>'].toBlocks(imgId, px, py)` (pxPerBlockX = 29.333, pxPerBlockY = 44; la nivelul „candelabrul”: img1 începe la x = 10, img2 la x = 80).

## `levels/<slug>/level.js` → `window.LEVELS['<slug>']`

```js
LEVELS['candelabrul'] = {
  slug: 'candelabrul',
  name: 'Nivelul 3',          // generat: `title` din mods.js sau „Nivelul <locul în meniu>”
  speed: 10.386,              // blocuri/secundă (viteza normală din GD)
  startX: 0,                  // jucătorul pornește cu colțul stânga-jos la (startX, 0), mod cub
  finishX: 149,               // (exemplu) trecerea de acest x (în mod oarecare, viu) = nivel terminat
  shipBounds: { floor: 0, ceiling: 10 },  // în modul navă, podeaua și tavanul sunt solide
  objects: [ /* vezi mai jos */ ],
  removed: [ { src: 'i1_s4', reason: '…' } ],   // obiecte din transcriere scoase intenționat
  notes: [ '…' ],                                // note generale (ex. „am adăugat 10 blocuri de elan la start”)
}
```

Tipuri de obiecte (toate au `id` unic; `src` = id-ul din transcription.js de unde provine, sau `null` dacă e adăugat; `mod` = text în română care explică modificarea față de desen, doar dacă există; `orig` = geometria fidelă, convertită din transcriere, doar dacă obiectul a fost mutat/redimensionat):

| type | câmpuri | coliziune |
|---|---|---|
| `block` | `x, y, w, h` | solid |
| `spike` | `x, y, dir: 'up'/'down'/'left'/'right', small?: true` — ocupă celula `x..x+1`, `y..y+1` (`small` → înălțime 0.5, lipit de bază; la `left`/`right` → lățime 0.5, `x..x+0.5`). `right` = baza pe marginea stângă a celulei, vârful spre dreapta; `left` = baza pe marginea dreaptă | mortal (hitbox mic, vezi fizica) |
| `orb` | `x, y` = CENTRUL, `color: 'yellow'` | activare |
| `pad` | `x, y, w: 1` — stă pe o suprafață la înălțimea `y`, grosime vizuală 0.25 | activare la atingere |
| `portal` | `x, y, w, h, mode: 'ship'/'cube'/'wave'` | schimbă modul la atingere |
| `wall` | `points: [[x,y],...]` — poligon simplu închis (≥ 3 puncte, ultimul nu se repetă, orice orientare; muchiile pot fi diagonale; coordonate rotunjite la 0.01, fără grila de 0.5); opțional `skin: 'snake'` (doar aspect: corp de șarpe) | mortal la ORICE suprapunere cu hitbox-ul EXTERIOR al jucătorului, în orice mod (cub / navă / val) — ca un țep mare: nu se aterizează, nu se alunecă pe el. Fără `skin`: arată ca niște blocuri (strălucire pe contur, umplere în gradient, grilă) |
| `deco` | `points: [[x,y],...]`, opțional `fill: 'up' \| 'down' \| 'none'`, opțional `style: 'chain'` | niciuna (doar desen). `up`/`down` = linie de tavan/deal cu umplere până la marginea ecranului (fără `fill`: după înălțime); `none` = doar contur, desenat peste blocuri (lanțuri, fețe, tufișuri, grile); `style: 'chain'` = zale de lanț de-a lungul liniei (ex. lanțuri care țin platforme), desenate în spatele obiectelor de joc, fără umplere |
| `deco` șarpe | `{ type:'deco', snake:'head', x, y, h, len? }` sau `{ type:'deco', snake:'tail', points:[[x,y],...], w? }` — de obicei adăugate prin `add` în MODS | niciuna. `head`: (x, y) = vârful botului / mijlocul gurii deschise (capătul ei stâng, pe unde se intră), `h` = deschiderea gurii între gingii, `len` = lungimea fălcii (implicit 4); desenează craniul cu ochi și nară deasupra gurii și falca de jos sub ea, niciodată în deschidere; țepii cu centrul celulei în `x−0.5 … x+len+0.5` și `\|cy − y\| ≤ h/2 + 0.6` se desenează ca colți de fildeș (rămân țepi obișnuiți, același hitbox). `tail`: coada de-a lungul liniei, lățime `w` (implicit 1.2) la primul punct, subțiindu-se la 0; primul punct se pune pe capătul pereților-șarpe (se desenează peste corp, fără contur la capătul lat) |

**Șarpele (`wall` cu `skin: 'snake'`).** Desen: solzi (aliniați la lume), semne pe spate (romburi) și „burta” — automat: muchiile orientate spre alt perete-șarpe (raze din mai multe puncte ale muchiei, spre exterior, până la 7 blocuri, înainte de podea / tavan) primesc o fâșie deschisă de burtă cu plăci transversale și o linie luminoasă pe margine (limita mortală), plus o umbră caldă care se revarsă în culoar (în interiorul corpului). Un culoar de șarpe = doi pereți `skin: 'snake'` (jumătatea de sus și cea de jos a corpului, benzi de ~1–1.5 blocuri grosime pe zig-zag), dinții = țepi la gură, capul și coada = decoruri `snake`.

## Fizica (`engine/physics.js` → `window.GDPhysics`)

Pas fix: **240 Hz** (`dt = 1/240`). Complet determinist (fără `Math.random`, fără timp real). API minim:

```js
const sim = GDPhysics.create(LEVEL);        // LEVEL = window.LEVELS['<slug>']; pregătește indexul de obiecte
let s = GDPhysics.initialState(LEVEL);      // { x, y, vy, mode, grounded, dead, won, usedOrbs, ... } — obiect simplu, clonabil
s = GDPhysics.step(sim, s, inputDown);      // un pas de 1/240 s; inputDown = butonul ținut apăsat (bool)
GDPhysics.CONST                              // constantele de mai jos
```

`step` trebuie să NU modifice starea primită (întoarce una nouă) — solverul ramifică stări.

Constante de pornire (asemănătoare GD; pot fi ajustate puțin dacă e nevoie, documentat):

- viteză orizontală constantă `10.386` blocuri/s, în ambele moduri.
- **Cub**: hitbox exterior 1×1 (aterizare/rezemare), hitbox interior 0.3×0.3 centrat (moarte la blocuri solide); gravitație `86` b/s², săritură `vy = 19` (vârf ≈ 2.1 blocuri, ≈ 4.6 blocuri lungime), viteză maximă de cădere `26`. Ținut apăsat pe sol = sare din nou imediat ce aterizează (ca în GD).
  Aterizare: dacă blocul e sub cub și fundul cubului era, la pasul anterior, deasupra feței de sus minus o toleranță mică (~0.15 bloc) → se așază pe el. Altfel, dacă hitbox-ul INTERIOR atinge un bloc → moarte. Lovirea cu „capul” a unui bloc nu omoară decât dacă hitbox-ul interior îl atinge.
- **Orb galben**: zonă de activare 1.2×1.2 centrată; se activează când butonul e apăsat (front nou) cât timp hitbox-ul exterior se suprapune cu zona, SAU când butonul e ținut dintr-o apăsare care a început în aer și n-a fost încă folosită (buffer de click, ca în GD). Setează `vy = 19`. Fiecare orb o singură dată.
- **Pad galben**: la atingere (hitbox exterior suprapus cu `x..x+1`, `y..y+0.25`) setează `vy = 26` (vârf ≈ 3.9 blocuri).
- **Navă**: hitbox exterior 0.9 lățime × 0.6 înălțime; hitbox interior 0.3×0.3. Ținut = accelerație în sus `+42` b/s², eliberat = `-42` b/s²; `vy` limitat la `[-9.5, +8]`. Podeaua (`shipBounds.floor`) și tavanul (`shipBounds.ceiling`) sunt solide: nava alunecă pe ele (`vy = 0`). La fel nava alunecă pe fața de sus/jos a blocurilor; doar hitbox-ul interior în bloc = moarte. La intrarea în portal: `vy = 0`.
- **Val** (`mode: 'wave'`): aceeași viteză orizontală; ținut = urcă la 45° (`vy = +10.386`), eliberat = coboară la 45° (`vy = −10.386`), fără accelerație. Hitbox 0.4×0.4 centrat în celulă (`x+0.3..x+0.7`, `y+0.3..y+0.7`), fără hitbox interior. `shipBounds` îl mărginesc și pe el: alunecă pe podea / tavan (`vy = 0`). Blocuri: alunecă pe fața de sus (doar coborând) / de jos (doar urcând) dacă la pasul anterior hitbox-ul era deasupra / dedesubt (toleranța 0.15, ca la navă); orice altă atingere a unui bloc (din lateral) = moarte. Orburile / pad-urile nu merg în val.
- **Țepi** (moarte dacă hitbox-ul EXTERIOR al jucătorului — la val, singurul lui hitbox — se suprapune cu hitbox-ul țepului): țep normal `dir:'up'` în celula `(x,y)`: dreptunghiul `x+0.4..x+0.6`, `y+0.3..y+0.7`; `dir:'down'` oglindit vertical în celulă (aceleași valori, deci tot `y+0.3..y+0.7`). Țep `small`: `x+0.4..x+0.6`, `y+0.1..y+0.35` (up) / `y+0.15..y+0.4` (down, celula `y..y+0.5` lipită de baza de sus — pentru `small` down, `y` este fundul celulei de 0.5). Țepii laterali = hitbox-ul țepului în sus rotit cu 90° în celulă: `x+0.3..x+0.7`, `y+0.4..y+0.6` (`left` și `right`); `small` lateral: `x+0.1..x+0.35` (`right`) / `x+0.15..x+0.4` (`left`), `y+0.4..y+0.6`.
- **Portal**: la suprapunerea hitbox-ului exterior cu dreptunghiul → `mode` devine cel al portalului.
- **Final**: `x` (colțul stânga al jucătorului) ≥ `LEVEL.finishX` și viu → `won = true`.

### Precizări din implementare (`engine/physics.js`) — constantele de mai sus au rămas neschimbate

- `mode` ∈ `'cube' | 'ship' | 'wave'`. Starea: `{ step, x, y, vy, mode, grounded, holding, buffer, used, dead, won, ev }`. `x = startX + speed · step / 240` (depinde doar de timp). `used` = mască de biți cu orburile + pad-urile deja folosite (în locul lui `usedOrbs`; maxim 31 de obiecte de activare). `holding` = butonul ținut la pasul precedent (pentru frontul de apăsare), `buffer` = apăsare începută în aer, încă nefolosită de un orb. `ev` = evenimentul pasului: `null | 'jump' | 'orb:<id>' | 'pad:<id>' | 'portal:<mod>' | 'dead' | 'won'` (pentru sunete / efecte).
- **Navă**: hitbox-ul exterior 0.9×0.6 este `x+0.05..x+0.95`, `y..y+0.6` (centrat orizontal în celulă, lipit de bază); `(x, y)` rămâne colțul stânga-jos al celulei 1×1, ca la cub. Hitbox-ul interior 0.3×0.3 e centrat în cel exterior.
- Nava „alunecă” pe un bloc dacă la pasul anterior era deasupra feței de sus (minus 0.15) sau sub fața de jos (plus 0.15); altfel doar hitbox-ul interior omoară. Hitbox-ul exterior poate deci „tăia” puțin colțurile blocurilor fără să moară (ca în GD).
- Orburile și pad-urile funcționează doar în modul cub (în nivel nu există în secțiunea navă). Fiecare pad se folosește o singură dată, ca orburile.
- Ordinea într-un pas de cub: săritura (dacă era pe sol și butonul e ținut) → gravitație și mișcare → aterizare / moarte la blocuri → pad-uri → orburi → țepi → portaluri → final.
- La schimbarea modului printr-un portal: `vy = 0`, `grounded = false`, `buffer = false` (și spre / dinspre val; `y` rămâne același, deci hitbox-ul „sare” cu cel mult 0.3 blocuri — nevizibil sub efectul portalului).
- **Val**: `CONST.WAVE_SIZE = 0.4`. Ordinea pasului: `vy` din buton → mișcare → podea / tavan → fețele blocurilor (alunecare) → moarte la orice alt contact cu un bloc → țepi → portaluri → final. `GDPhysics.innerHitbox` întoarce, pentru val, tot hitbox-ul lui.
- **Pereți (`wall`)**: după mișcarea specifică modului, în ordinea: țepi → pereți → portaluri → final. Test: întâi filtru pe bounding box, apoi hitbox-ul exterior al jucătorului micșorat cu `CONST.WALL_EPS = 1e-6` pe fiecare parte e lovit dacă o muchie a poligonului îl atinge (tăiere de segment Liang–Barsky) sau dacă centrul lui e în poligon (regula par-impar). Deci atingerea fără suprapunere nu omoară — ex. valul (hitbox 0.4) care zboară la 45° lipit de un perete la 45° supraviețuiește la nesfârșit; o pătrundere de 1e-5 omoară. API: `GDPhysics.prepWall(o)`, `GDPhysics.wallHit(rect, w)`, `GDPhysics.insidePoly(w, x, y)`; `sim.walls`. Pentru un culoar la 45°: dacă deschiderea verticală dintre doi pereți e G, camera verticală liberă a valului e G − 0.8 (nu G − 0.4), iar spațiul liber perpendicular e G/√2 − 0.57.

## `levels/<slug>/solution.js` → `window.SOLUTIONS['<slug>']` (generat)

```js
SOLUTIONS['candelabrul'] = {
  generatedAt: 'ISO date', levelHash: '…',   // sha1(nivelul fără `name` + engine/physics.js), verificat de tools/check.js
  fps: 240,
  holds: [[startStep, endStep], ...],      // intervale în care butonul e ținut (pași de 240 Hz)
  trace: [[x, y, mode, holding], ...],     // eșantionat la fiecare 4 pași (60 Hz); (x,y) = colțul stânga-jos
  events: [ { step, x, y, kind: 'jump'|'orb'|'pad'|'portal'|'finish', id?: 'objId', windowMs?: number, windowFromMs?: number, windowToMs?: number } ],
  report: { completable: true, minWindowMs: 83, tightest: [ {x, kind, windowMs, note} ], notes: ['…'] },
}
```

`windowMs` = cât de larg e intervalul de timp în care apăsarea respectivă poate fi făcută (mai devreme/mai târziu) și nivelul rămâne terminabil. Pentru secțiunea navă: `report.shipMinClearance` (blocuri) = cea mai mică distanță verticală liberă de-a lungul traseului.

Precizări (generat de `tools/solve.js`):
- `holds`: `[start, end)` — butonul e ținut la pașii `start … end-1`.
- `events[].windowMs` există pentru apăsările din modul cub (săritură / orb); `windowFromMs` (≤ 0) și `windowToMs` (≥ 0) sunt relative la `pressStep` (pasul la care începe apăsarea în soluție). Săritură = o apăsare scurtă de ~83 ms mutată în întregime; orb = apăsarea poate începe oricât de devreme (ținută până la orb), cu aceeași eliberare; o săritură de pe sol făcută cât cubul atinge orbul contează ca același impuls.
- `report.shipMinClearance` = cel mai mic culoar liber pentru FUNDUL navei (distanța dintre hitbox-urile de sus și de jos minus 0.6, înălțimea navei), din dreptul traseului, acolo unde cel puțin o margine e un țep; `shipMinClearanceAll` include și culoarele dintre blocuri (pe care nava poate aluneca); `shipMinDistanceFromTrace` = cât de aproape trece traseul de un obstacol.
- Secțiunea **val** (câmpuri doar dacă nivelul are val): `report.waveTurns` = câte schimbări de direcție are traseul; `waveMinWindowMs` = cea mai mică fereastră a unei schimbări de direcție (cât de devreme … târziu poate fi făcută, celelalte rămânând pe loc, astfel încât nivelul să rămână terminabil — ca la apăsările din cub; țintă ≥ 80 ms); `waveTightest` (cele mai strâmte 5); `waveMinTurnGapMs` = cel mai scurt timp dintre două schimbări consecutive; `waveMinClearance` = cel mai mic culoar liber pentru hitbox-ul valului (deschiderea minus 0.4) acolo unde o margine e țep (țintă ≥ 1.2); `waveMinClearanceAll`, `waveMinDistanceFromTrace`, `waveGaps`. Drumul ales în val penalizează trecerile la < 0.6 blocuri de obstacole și fiecare schimbare de direcție (fără „tremurat”). Lângă pereți (< 2 blocuri, `WALL_NEAR`) distanța de confort e min(distanța verticală, distanța euclidiană × √2) (egale la 45°).
- **Pereți** = pericole: în culoar (`waveMinClearance`, `shipMinClearance`, perechi, zone) fiecare muchie de perete e un obstacol, tăiat la banda x a hitbox-ului; o pereche cu perete pe o parte contează ca pericol (ca țepii). Câmpuri noi în raport (doar dacă traseul valului trece printre pereți): `waveMinWallClearance` (camera verticală liberă acolo unde o parte e perete; țintă ≥ 1.2, ca `WAVE_ROOM_TARGET`) și `waveMinPerpClearance` = cel mai mic spațiu liber real (euclidian): distanța de la hitbox-ul valului la obstacolul de deasupra + la cel de dedesubt (la obstacole plate = camera verticală; la pereți de 45° ≈ deschiderea perpendiculară − 0.57; țintă ≥ 0.85 = `WAVE_PERP_TARGET`); plus `waveGaps[].perpClearance` și `shipZones[].minPerpClearance` pentru perechile / zonele cu pereți.
- Măsurat pe un nivel de test (culoar de șarpe în zig-zag la 45°, deschidere verticală 4, picioare de 3.3 blocuri, dinți în gură): cameră verticală 3.2, liber perpendicular 2.26, ferestre de întoarcere 146–154 ms în colțuri, culoar minim 2.9 la dinți. Recomandat pentru o secțiune val în șarpe: deschidere verticală ≥ 2.5–3 (cameră ≥ 1.7), `waveMinPerpClearance` ≥ 0.85, `waveMinWindowMs` ≥ 80, picioare ≥ ~2 blocuri ca întoarcerile să nu fie prea apropiate (`waveMinTurnGapMs`).
- `report.shipZones` (pe zonele desenului; fiecare zonă are `mode`: `'ship'` sau `'wave'`, după perechea cea mai strâmtă), `report.shipGaps` (cele mai înguste perechi de obstacole), `report.shipSlopes` (vitezele verticale minime impuse de geometrie față de limitele navei, plus ce folosește traseul).

