# Tudash

Joc în stilul Geometry Dash (mecanici ale genului, grafică și sunet originale) făcut din niveluri
desenate de Tudor pe hârtie. Totul e JS simplu, fără build și fără dependențe; se deschide direct
`index.html` (merge și din `file://`, deci fără `fetch` și fără module ES — doar `<script src>`).

- **Nivel nou din desen:** urmează [docs/desen-in-nivel.md](docs/desen-in-nivel.md) pas cu pas.
  Uneltele sunt deocamdată pentru un singur nivel — ghidul (secțiunea 0) descrie refactorizarea necesară
  înainte de al doilea.
- Formate de date și regulile fizicii: [level/SPEC.md](level/SPEC.md).
- `engine/physics.js` e folosit de joc ȘI de solver: rămâne determinist, cu `step()` pur. După orice
  schimbare în motor sau în nivel: `node tools/build_level.js && node tools/solve.js` și verifică că
  demo-ul (`index.html?auto=1`) termină nivelul.
- `level/level.js` și `level/solution.js` sunt generate — nu le edita de mână; modificările de nivel
  se fac în tabelul `MODS` din `tools/build_level.js`, fiecare cu explicație (`mod`) în română.
- Tot textul pentru jucător/utilizator e în română.
- Server local pentru teste: Browser pane `preview_start` cu numele `geodash` (port 8765).
  Pane-ul e adesea ascuns (rAF încetinit): folosește `__game.debugAdvance(sec)` pentru a avansa jocul.
- Repo public: github.com/VladRM/tudash (pozele desenelor sunt publice).
