# Specificație comună — nivel, fizică, soluție

Toate fișierele sunt JS simplu, încărcabil atât în browser cu `<script src>` (pagina se deschide direct ca `file://`, fără server, deci FĂRĂ `fetch`/module ES) cât și în Node cu `require`. Tiparul de export:

```js
(function (root) { const X = {...}; root.LEVELS = root.LEVELS || {}; root.LEVELS['<slug>'] = X; if (typeof module !== 'undefined' && module.exports) module.exports = X; })(typeof window !== 'undefined' ? window : globalThis);
```

Datele pe niveluri stau în hărți globale (`window.TRANSCRIPTIONS`, `window.LEVELS`, `window.SOLUTIONS`, cheia = slug-ul nivelului), iar `window.LEVEL_INDEX` e lista nivelurilor construite.

## Structura proiectului

```
drawings/nivel_<N>_<a|b|…>.jpeg   pozele desenelor (nu se modifică; stau mereu aici, nu în folderele nivelurilor)
levels/index.js                   window.LEVEL_INDEX — [{ slug, name, order, drawings }], doar nivelurile construite;
                                  ordinea în meniu = `order`, nu slug-ul (exportabil și în Node)
levels/<slug>/transcription.js    window.TRANSCRIPTIONS['<slug>'] — transcrierea fidelă în pixeli din poze (+ toBlocks)
levels/<slug>/mods.js             DOAR Node (CommonJS): modificările de jucabilitate + opțiunile nivelului
levels/<slug>/level.js            window.LEVELS['<slug>'] — nivelul jucabil, în blocuri (generat, cu modificările marcate)
levels/<slug>/solution.js         window.SOLUTIONS['<slug>'] — generat de tools/solve.js (dovada că se poate termina)
engine/physics.js                 window.GDPhysics — fizica deterministă (folosită de joc ȘI de solver)
tools/levels.js                   ajutoare Node comune (căi, index, listarea nivelurilor)
tools/build_level.js              node tools/build_level.js <slug> | --all -> generează levels/<slug>/level.js
tools/solve.js                    node tools/solve.js <slug> | --all -> scrie levels/<slug>/solution.js + raport în consolă
mockup.html                       mock-up-ul nestilizat (?level=<slug>)
```

`index.html` încarcă `levels/index.js` și apoi, explicit, câte o pereche de `<script>` pe nivel (`levels/<slug>/level.js`, `levels/<slug>/solution.js`) — un nivel nou are nevoie de două taguri noi acolo.

Nivelul existent este **nivelul 3** (slug `nivel-3`, `order: 3`): `drawings/nivel_3_a.jpeg` = secțiunea cub, `drawings/nivel_3_b.jpeg` = secțiunea navă (`nivel_1_a/b.jpeg` sunt pozele unui viitor nivel 1, încă neconstruit).

### `levels/<slug>/transcription.js`

`window.TRANSCRIPTIONS['<slug>']` are câmpurile `slug`, `images[]`, `objects[]` și `toBlocks`. Câmpuri notabile în `images[]`:
- `src` — calea pozei față de rădăcina proiectului (ex. `'drawings/nivel_3_a.jpeg'`);
- `mode` — `'cube'` sau `'ship'`. Pe o foaie `'ship'`, obiectele desenate la mai puțin de 0.8 blocuri de tavan se lipesc de `shipBounds.ceiling`.

Finalul nivelului = marginea din dreapta a obiectului `{ kind: 'portal', mode: 'finish' }` (golul porții finale).

### `levels/<slug>/mods.js`

Modul CommonJS (doar pentru unelte) care exportă: `name`, `speed`, `startX`, `shipBounds`, `extraX` (blocuri în plus lăsate înaintea unei foi, per imagine, ex. `{ img2: 2 }`), `mods` (tabelul de modificări, construit în fișier cu ajutorul `mods([...], {...})`), `notes`, `solverZones` (zonele secțiunii navă pentru raportul solverului) și, opțional, `finishX` (suprascrie finalul dedus din transcriere).

## Coordonate

- Unitatea = 1 bloc. `x` crește spre dreapta, `y` crește în SUS, podeaua este `y = 0`.
- Pentru obiecte dreptunghiulare `(x, y)` = colțul stânga-jos, `w`, `h` = dimensiuni.
- Conversia din poză: `TRANSCRIPTIONS['<slug>'].toBlocks(imgId, px, py)` (pxPerBlockX = 29.333, pxPerBlockY = 44; la nivelul 3: img1 începe la x = 10, img2 la x = 80).

## `levels/<slug>/level.js` → `window.LEVELS['<slug>']`

```js
LEVELS['nivel-3'] = {
  slug: 'nivel-3',
  name: 'Nivelul 3',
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
| `spike` | `x, y, dir: 'up'/'down', small?: true` — ocupă celula `x..x+1`, `y..y+1` (`small` → înălțime 0.5, lipit de bază) | mortal (hitbox mic, vezi fizica) |
| `orb` | `x, y` = CENTRUL, `color: 'yellow'` | activare |
| `pad` | `x, y, w: 1` — stă pe o suprafață la înălțimea `y`, grosime vizuală 0.25 | activare la atingere |
| `portal` | `x, y, w, h, mode: 'ship'/'cube'` | schimbă modul la atingere |
| `deco` | `points: [[x,y],...]`, opțional `fill: 'up' \| 'down' \| 'none'` | niciuna (doar desen). `up`/`down` = linie de tavan/deal cu umplere până la marginea ecranului (fără `fill`: după înălțime); `none` = doar contur, desenat peste blocuri (lanțuri, fețe, tufișuri, grile) |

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
- **Țepi** (moarte dacă hitbox-ul EXTERIOR al jucătorului se suprapune cu hitbox-ul țepului): țep normal `dir:'up'` în celula `(x,y)`: dreptunghiul `x+0.4..x+0.6`, `y+0.3..y+0.7`; `dir:'down'` oglindit vertical în celulă (aceleași valori, deci tot `y+0.3..y+0.7`). Țep `small`: `x+0.4..x+0.6`, `y+0.1..y+0.35` (up) / `y+0.15..y+0.4` (down, celula `y..y+0.5` lipită de baza de sus — pentru `small` down, `y` este fundul celulei de 0.5).
- **Portal**: la suprapunerea hitbox-ului exterior cu dreptunghiul → `mode` devine cel al portalului.
- **Final**: `x` (colțul stânga al jucătorului) ≥ `LEVEL.finishX` și viu → `won = true`.

### Precizări din implementare (`engine/physics.js`) — constantele de mai sus au rămas neschimbate

- Starea: `{ step, x, y, vy, mode, grounded, holding, buffer, used, dead, won, ev }`. `x = startX + speed · step / 240` (depinde doar de timp). `used` = mască de biți cu orburile + pad-urile deja folosite (în locul lui `usedOrbs`; maxim 31 de obiecte de activare). `holding` = butonul ținut la pasul precedent (pentru frontul de apăsare), `buffer` = apăsare începută în aer, încă nefolosită de un orb. `ev` = evenimentul pasului: `null | 'jump' | 'orb:<id>' | 'pad:<id>' | 'portal:<mod>' | 'dead' | 'won'` (pentru sunete / efecte).
- **Navă**: hitbox-ul exterior 0.9×0.6 este `x+0.05..x+0.95`, `y..y+0.6` (centrat orizontal în celulă, lipit de bază); `(x, y)` rămâne colțul stânga-jos al celulei 1×1, ca la cub. Hitbox-ul interior 0.3×0.3 e centrat în cel exterior.
- Nava „alunecă” pe un bloc dacă la pasul anterior era deasupra feței de sus (minus 0.15) sau sub fața de jos (plus 0.15); altfel doar hitbox-ul interior omoară. Hitbox-ul exterior poate deci „tăia” puțin colțurile blocurilor fără să moară (ca în GD).
- Orburile și pad-urile funcționează doar în modul cub (în nivel nu există în secțiunea navă). Fiecare pad se folosește o singură dată, ca orburile.
- Ordinea într-un pas de cub: săritura (dacă era pe sol și butonul e ținut) → gravitație și mișcare → aterizare / moarte la blocuri → pad-uri → orburi → țepi → portaluri → final.
- La schimbarea modului printr-un portal: `vy = 0`, `grounded = false`, `buffer = false`.

## `levels/<slug>/solution.js` → `window.SOLUTIONS['<slug>']` (generat)

```js
SOLUTIONS['nivel-3'] = {
  generatedAt: 'ISO date', levelHash: '…',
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
- `report.shipZones` (pe zonele desenului), `report.shipGaps` (cele mai înguste perechi de obstacole), `report.shipSlopes` (vitezele verticale minime impuse de geometrie față de limitele navei, plus ce folosește traseul).

