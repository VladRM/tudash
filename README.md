# Tudash

Un joculeț în stilul Geometry Dash, construit după niveluri desenate de mână. Fiecare nivel e desenat pe una sau mai multe foi
(ex. nivelul „candelabrul”: [drawings/candelabrul_a.jpeg](drawings/candelabrul_a.jpeg) — secțiunea cu cubul,
[drawings/candelabrul_b.jpeg](drawings/candelabrul_b.jpeg) — secțiunea cu nava).
Grafica și muzica sunt originale; mecanicile sunt cele ale genului.

## Cum joci

Deschide `index.html` în browser (merge și direct ca fișier, fără server), sau servește folderul:

```bash
python3 -m http.server 8765
```

și intră pe http://localhost:8765/index.html.

Pe ecranul de start alegi nivelul din „Alege nivelul” (carduri cu numele, recordul în % și bifă dacă l-ai terminat);
Play, Antrenament și Demo merg pe nivelul ales, iar ultima alegere se ține minte. `index.html?level=<slug>`
selectează direct un nivel (ex. `?level=candelabrul`).

| Tastă | Acțiune |
|---|---|
| Space / ↑ / W / click / atingere | sari; în navă ții apăsat ca să urci |
| ← / → (pe ecranul de start) | alege nivelul |
| Esc / P | pauză |
| R | restart |
| C | mod antrenament (Z = punct de control, X = șterge ultimul) |
| A (pe ecranul de start) sau `?level=<slug>&auto=1` | demo automat |
| H | arată hitbox-urile |
| M | sunet pornit/oprit |

## Cum e făcut

- `drawings/<slug>_<a|b|…>.jpeg` — pozele desenelor (nu se modifică).
- `levels/<slug>/` — tot ce ține de un nivel; un nivel nou = un folder nou (`node tools/new_level.js <slug> <poze…>`).
- `levels/index.js` — lista nivelurilor (slug, nume, ordine în meniu, desene, ciornă), generată de unelte.
- `levels/<slug>/transcription.js` — transcrierea fidelă a desenelor (coordonate în pixeli din poze).
- `tools/tracer.html?level=<slug>` — trasorul: calibrezi foile și desenezi obiectele peste poză, vezi pe loc
  ce devin în joc și exporți `transcription.js`.
- `levels/<slug>/mods.js` — modificările minime de jucabilitate (fiecare cu motivul ei) și opțiunile nivelului,
  inclusiv `order` (locul în meniu; `null` = ciornă, nu apare în joc).
- `levels/<slug>/theme.js` — culorile și muzica nivelului (opțional; fără el, tema implicită).
- `tools/build_level.js` — convertește transcrierea în blocuri și aplică modificările → `levels/<slug>/level.js`.
- `engine/physics.js` — fizica deterministă (240 Hz), folosită și de joc, și de solver.
- `tools/solve.js` — demonstrează că nivelul se poate termina, măsoară ferestrele de timp și spațiul liber
  din secțiunea navă → `levels/<slug>/solution.js` (folosit și de demo-ul automat).
- `mockup.html?level=<slug>` — vizualizare nestilizată: desenul original suprapus cu nivelul, modificările și
  traseul solverului.
- `tools/check.js` — verifică tot (fișiere generate la zi, demo-ul termină fiecare nivel); rulat și în CI.
- `game/` — jocul (buclă, randare, sunet procedural); `game/themes.js` = tema implicită și formatul temelor.
- `docs/SPEC.md` — formatul datelor și regulile fizicii; `docs/desen-in-nivel.md` — ghidul pentru un nivel nou.

După orice schimbare a unui nivel (fără slug, comenzile afișează nivelurile disponibile; `--all` = toate):

```bash
node tools/build_level.js candelabrul && node tools/solve.js candelabrul
node tools/check.js
```
