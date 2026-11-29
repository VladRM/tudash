# tudash — Nivelul din desen

Un joculeț în stilul Geometry Dash, construit după un nivel desenat de mână pe două foi
([geometry_dash_1.jpeg](geometry_dash_1.jpeg) — secțiunea cu cubul, [geometry_dash_2.jpeg](geometry_dash_2.jpeg) — secțiunea cu nava).
Grafica și muzica sunt originale; mecanicile sunt cele ale genului.

## Cum joci

Deschide `index.html` în browser (merge și direct ca fișier, fără server), sau servește folderul:

```bash
python3 -m http.server 8765
```

și intră pe http://localhost:8765/index.html.

| Tastă | Acțiune |
|---|---|
| Space / ↑ / W / click / atingere | sari; în navă ții apăsat ca să urci |
| Esc / P | pauză |
| R | restart |
| C | mod antrenament (Z = punct de control, X = șterge ultimul) |
| A (pe ecranul de start) sau `?auto=1` | demo automat |
| H | arată hitbox-urile |
| M | sunet pornit/oprit |

## Cum e făcut

- `level/transcription.js` — transcrierea fidelă a desenelor (coordonate în pixeli din poze).
- `tools/build_level.js` — convertește transcrierea în blocuri și aplică modificările minime de jucabilitate
  (fiecare marcată cu motivul ei) → `level/level.js`.
- `engine/physics.js` — fizica deterministă (240 Hz), folosită și de joc, și de solver.
- `tools/solve.js` — demonstrează că nivelul se poate termina, măsoară ferestrele de timp și spațiul liber
  din secțiunea navă → `level/solution.js` (folosit și de demo-ul automat).
- `mockup.html` — vizualizare nestilizată: desenul original suprapus cu nivelul, modificările și traseul solverului.
- `game/` — jocul (buclă, randare, sunet procedural).
- `level/SPEC.md` — formatul datelor și regulile fizicii.

După orice schimbare a nivelului:

```bash
node tools/build_level.js && node tools/solve.js
```
