# Tudash

Joc în stilul Geometry Dash (mecanici ale genului, grafică și sunet originale) făcut din niveluri
desenate de Tudor pe hârtie. Totul e JS simplu, fără build și fără dependențe; se deschide direct
`index.html` (merge și din `file://`, deci fără `fetch` și fără module ES — doar `<script src>`).

- **Nivel nou din desen:** urmează [docs/desen-in-nivel.md](docs/desen-in-nivel.md) pas cu pas;
  structura pe niveluri (`levels/<slug>/`) și lista „Nivel nou” sunt în secțiunea 0. Un nivel = folderul lui
  (`node tools/new_level.js <slug> <poze…>` face o ciornă, `tools/tracer.html?level=<slug>` = transcrierea peste poză); `levels/index.js` și blocul de niveluri din `index.html`
  sunt generate. Slug-ul e permanent (ex. `candelabrul`), locul în meniu e `order` din `mods.js`.
- Formate de date și regulile fizicii: [docs/SPEC.md](docs/SPEC.md).
- `engine/physics.js` e folosit de joc ȘI de solver: rămâne determinist, cu `step()` pur. După orice
  schimbare în motor sau în nivel: `node tools/build_level.js <slug> && node tools/solve.js <slug>` (sau `--all`), apoi
  `node tools/check.js`, și verifică că demo-ul (`index.html?level=<slug>&auto=1`) termină nivelul.
- `levels/<slug>/level.js` și `levels/<slug>/solution.js` sunt generate — nu le edita de mână; modificările
  de nivel se fac în tabelul `MODS` din `levels/<slug>/mods.js`, fiecare cu explicație (`mod`) în română.
- Tot textul pentru jucător/utilizator e în română.
- Server local pentru teste: Browser pane `preview_start` cu numele `geodash` (port 8765).
  Pane-ul e adesea ascuns (rAF încetinit): folosește `__game.debugAdvance(sec)` pentru a avansa jocul.
- Repo public: github.com/VladRM/tudash (pozele desenelor sunt publice).
