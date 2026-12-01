// GDPhysics — fizica deterministă a jocului (stil Geometry Dash), pas fix de 240 Hz.
//
// Folosită de joc (browser, <script src>) ȘI de solver (Node, require) — de aceea nu are dependențe,
// nu folosește Math.random / timp real / API-uri Node.
//
// API:
//   const sim = GDPhysics.create(LEVEL);       // pregătește indexul spațial al obiectelor
//   let s = GDPhysics.initialState(LEVEL);     // stare = obiect simplu (clonabil cu {...s})
//   s = GDPhysics.step(sim, s, inputDown);     // un pas de 1/240 s; NU modifică starea primită
//   GDPhysics.CONST                            // constantele
//   GDPhysics.hitbox(s) / innerHitbox(s)       // dreptunghiurile jucătorului (pentru desenare / debug)
//   GDPhysics.prepWall(o) / wallHit(rect, w)   // pereții poligonali (type 'wall'): pregătire + test de suprapunere
//
// Coordonate: unitate = 1 bloc, y în SUS, podeaua y = 0. (x, y) al jucătorului = colțul stânga-jos
// al celulei lui de 1×1. Cub: hitbox exterior = celula. Navă: hitbox exterior 0.9×0.6, centrat
// orizontal în celulă și lipit de baza ei. Val: hitbox 0.4×0.4, centrat în celulă (fără hitbox interior).
//
// Câmpurile stării:
//   step      numărul de pași făcuți (x este o funcție deterministă de step)
//   x, y, vy  poziția (colțul stânga-jos) și viteza verticală (blocuri/s)
//   mode      'cube' | 'ship' | 'wave'
//   grounded  sprijinit pe ceva (podea / bloc) la sfârșitul pasului
//   holding   butonul era ținut la pasul ăsta (pentru a detecta apăsări noi)
//   buffer    apăsare începută în aer, încă nefolosită de un orb (buffer de click, ca în GD)
//   used      mască de biți: ce orburi / pad-uri au fost deja folosite
//   dead, won
//   ev        evenimentul produs în pasul ăsta: null | 'jump' | 'orb:<id>' | 'pad:<id>' |
//             'portal:<mode>' | 'dead' | 'won'   (doar informativ: pentru sunete, solver etc.)
(function (root) {
  'use strict';

  const CONST = {
    FPS: 240,
    DT: 1 / 240,
    SPEED: 10.386,          // blocuri / s, constant, în ambele moduri
    // cub
    GRAVITY: 86,            // b/s²
    JUMP_V: 19,             // vârf ≈ 2.1 blocuri, ≈ 4.6 blocuri lungime
    MAX_FALL: 26,
    LAND_TOL: 0.15,         // cât de „în” bloc poate fi fundul la pasul anterior ca să mai aterizeze
    CUBE_W: 1, CUBE_H: 1,
    INNER: 0.3,             // latura hitbox-ului interior (moarte la blocuri)
    // orb / pad galben
    ORB_V: 19,
    ORB_ZONE: 1.2,          // zona de activare (pătrat centrat pe orb)
    PAD_V: 26,              // vârf ≈ 3.9 blocuri
    PAD_H: 0.25,
    // navă
    SHIP_W: 0.9, SHIP_H: 0.6,
    SHIP_ACC: 42,           // ținut: +42 b/s², eliberat: −42 b/s²
    SHIP_VMAX_UP: 8,
    SHIP_VMAX_DOWN: 9.5,
    // val (wave): urcă / coboară în diagonală la 45° (|vy| = SPEED), fără accelerație
    WAVE_SIZE: 0.4,         // hitbox-ul 0.4×0.4, centrat în celula 1×1 (x+0.3..x+0.7, y+0.3..y+0.7)
    // pereți poligonali (type 'wall'): atingerea la mai puțin de WALL_EPS (din interior) nu contează —
    // doar suprapunerea reală omoară, ca la dreptunghiuri (unde atingerea muchie la muchie nu omoară)
    WALL_EPS: 1e-6,
  };
  const WAVE_OFF = (1 - CONST.WAVE_SIZE) / 2;   // 0.3: marginea hitbox-ului valului în celulă

  // ───────────── hitbox-uri ─────────────
  // Hitbox exterior [x0, x1, y0, y1] pentru o stare (x, y, mode).
  function hitbox(s) {
    if (s.mode === 'wave') return [s.x + WAVE_OFF, s.x + 1 - WAVE_OFF, s.y + WAVE_OFF, s.y + 1 - WAVE_OFF];
    if (s.mode === 'ship') {
      const m = (1 - CONST.SHIP_W) / 2;
      return [s.x + m, s.x + 1 - m, s.y, s.y + CONST.SHIP_H];
    }
    return [s.x, s.x + CONST.CUBE_W, s.y, s.y + CONST.CUBE_H];
  }
  // Hitbox interior (0.3×0.3, centrat în hitbox-ul exterior). Valul n-are hitbox interior: întoarce tot
  // hitbox-ul lui (orice atingere laterală a unui bloc îl omoară).
  function innerHitbox(s) {
    if (s.mode === 'wave') return hitbox(s);
    const h = CONST.INNER / 2;
    const cy = s.mode === 'ship' ? s.y + CONST.SHIP_H / 2 : s.y + CONST.CUBE_H / 2;
    const cx = s.x + 0.5;
    return [cx - h, cx + h, cy - h, cy + h];
  }
  // Hitbox-ul mortal al unui țep (vezi SPEC). Țepii laterali (dir 'left' / 'right') = hitbox-ul țepului
  // în sus rotit cu 90° în celulă (lățime 0.4 pe direcția vârfului, 0.2 pe cealaltă); `small` lateral =
  // celula 0.5 (lățime) × 1, lipită de peretele de care stă (x = marginea stângă a celulei de 0.5).
  function spikeHitbox(o) {
    if (o.dir === 'left' || o.dir === 'right') {
      if (o.small) {
        return o.dir === 'right'
          ? [o.x + 0.1, o.x + 0.35, o.y + 0.4, o.y + 0.6]
          : [o.x + 0.15, o.x + 0.4, o.y + 0.4, o.y + 0.6];
      }
      return [o.x + 0.3, o.x + 0.7, o.y + 0.4, o.y + 0.6];
    }
    if (o.small) {
      return o.dir === 'down'
        ? [o.x + 0.4, o.x + 0.6, o.y + 0.15, o.y + 0.4]
        : [o.x + 0.4, o.x + 0.6, o.y + 0.1, o.y + 0.35];
    }
    return [o.x + 0.4, o.x + 0.6, o.y + 0.3, o.y + 0.7];
  }
  // suprapunere strictă de dreptunghiuri [x0,x1,y0,y1]
  function overlap(a, b) {
    return a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2];
  }

  // ───────────── pereți poligonali (type 'wall') ─────────────
  // Un perete = poligon simplu închis (puncte [[x,y],...], orice sens, ultimul punct nu se repetă), cu muchii
  // oricât de oblice. E mortal la ORICE suprapunere cu hitbox-ul exterior al jucătorului, în toate modurile
  // (ca un țep mare): pe el nu se aterizează și nu se alunecă.
  // prepWall(o) -> { id, xs, ys, n, box: [x0, x1, y0, y1] } (coordonatele ca Float64Array, pentru viteză)
  function prepWall(o) {
    const pts = o.points || [];
    const n = pts.length;
    const xs = new Float64Array(n), ys = new Float64Array(n);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < n; i++) {
      const x = +pts[i][0], y = +pts[i][1];
      xs[i] = x; ys[i] = y;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return { id: o.id, xs, ys, n, box: [x0, x1, y0, y1] };
  }
  // punctul (px, py) e în interiorul poligonului? (regula par-impar, deterministă)
  function insidePoly(w, px, py) {
    const xs = w.xs, ys = w.ys, n = w.n;
    let inside = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const yi = ys[i], yj = ys[j];
      if ((yi > py) !== (yj > py) && px < xs[j] + (py - yj) * (xs[i] - xs[j]) / (yi - yj)) inside = !inside;
    }
    return inside;
  }
  // Suprapunere exactă dreptunghi [x0,x1,y0,y1] – poligon: (după filtrul pe dreptunghiul englobant) dreptunghiul
  // micșorat cu WALL_EPS pe fiecare latură e atins de vreo muchie (decupare Liang–Barsky), sau e cu totul în
  // interiorul poligonului. Atingerea fără suprapunere (ex. valul care merge la 45° lipit de un perete la 45°)
  // nu omoară, oricât de lung ar fi drumul.
  function wallHit(r, w) {
    const b = w.box;
    if (r[0] >= b[1] || r[1] <= b[0] || r[2] >= b[3] || r[3] <= b[2]) return false;
    const E = CONST.WALL_EPS;
    const x0 = r[0] + E, x1 = r[1] - E, y0 = r[2] + E, y1 = r[3] - E;
    const xs = w.xs, ys = w.ys, n = w.n;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ax = xs[j], ay = ys[j], bx = xs[i], by = ys[i];
      if ((ax < x0 && bx < x0) || (ax > x1 && bx > x1) || (ay < y0 && by < y0) || (ay > y1 && by > y1)) continue;
      // Liang–Barsky: partea muchiei din dreptunghi, t ∈ [t0, t1] ⊂ [0, 1] (nevidă => atinge)
      const dx = bx - ax, dy = by - ay;
      let t0 = 0, t1 = 1;
      if (dx === 0) { if (ax < x0 || ax > x1) continue; }
      else {
        let ta = (x0 - ax) / dx, tb = (x1 - ax) / dx;
        if (ta > tb) { const t = ta; ta = tb; tb = t; }
        if (ta > t0) t0 = ta; if (tb < t1) t1 = tb;
        if (t0 > t1) continue;
      }
      if (dy === 0) { if (ay < y0 || ay > y1) continue; }
      else {
        let ta = (y0 - ay) / dy, tb = (y1 - ay) / dy;
        if (ta > tb) { const t = ta; ta = tb; tb = t; }
        if (ta > t0) t0 = ta; if (tb < t1) t1 = tb;
        if (t0 > t1) continue;
      }
      return true;
    }
    // nicio muchie nu atinge dreptunghiul: e fie în întregime înăuntru, fie în afară
    return insidePoly(w, (x0 + x1) / 2, (y0 + y1) / 2);
  }

  // ───────────── pregătirea nivelului ─────────────
  // Indexul spațial: near[k] = toate obiectele care ating fâșia x ∈ [k, k+2]. Jucătorul are lățimea
  // ≤ 1, deci la x în [k, k+1) e suficient să ne uităm în near[k] (fără duplicate).
  function create(level) {
    const solids = [], spikes = [], orbs = [], pads = [], portals = [], walls = [];
    let nAct = 0;
    for (const o of level.objects) {
      if (o.type === 'block') solids.push({ id: o.id, box: [o.x, o.x + o.w, o.y, o.y + o.h] });
      else if (o.type === 'spike') spikes.push({ id: o.id, box: spikeHitbox(o) });
      else if (o.type === 'orb') {
        const h = CONST.ORB_ZONE / 2;
        orbs.push({ id: o.id, bit: 1 << nAct++, box: [o.x - h, o.x + h, o.y - h, o.y + h] });
      } else if (o.type === 'pad') {
        pads.push({ id: o.id, bit: 1 << nAct++, box: [o.x, o.x + (o.w || 1), o.y, o.y + CONST.PAD_H] });
      } else if (o.type === 'portal') {
        portals.push({ id: o.id, mode: o.mode, box: [o.x, o.x + o.w, o.y, o.y + o.h] });
      } else if (o.type === 'wall' && o.points && o.points.length >= 3) {
        walls.push(prepWall(o));
      }
    }
    if (nAct > 31) throw new Error('GDPhysics: maxim 31 orburi + pad-uri (mască pe 32 de biți)');

    const all = [].concat(solids, spikes, orbs, pads, portals, walls);
    let minX = Infinity, maxX = -Infinity;
    for (const o of all) { minX = Math.min(minX, o.box[0]); maxX = Math.max(maxX, o.box[1]); }
    if (!all.length) { minX = 0; maxX = 1; }
    const base = Math.floor(minX) - 2;
    const n = Math.ceil(maxX) - base + 3;
    const empty = { solids: [], spikes: [], orbs: [], pads: [], portals: [], walls: [] };
    const near = new Array(n);
    for (let k = 0; k < n; k++) near[k] = null;
    const add = (kind, o) => {
      const k0 = Math.max(0, Math.floor(o.box[0]) - 2 - base);
      const k1 = Math.min(n - 1, Math.floor(o.box[1]) - base);
      for (let k = k0; k <= k1; k++) {
        const x0 = k + base;
        if (o.box[1] <= x0 || o.box[0] >= x0 + 2) continue;
        if (!near[k]) near[k] = { solids: [], spikes: [], orbs: [], pads: [], portals: [], walls: [] };
        near[k][kind].push(o);
      }
    };
    solids.forEach((o) => add('solids', o));
    spikes.forEach((o) => add('spikes', o));
    orbs.forEach((o) => add('orbs', o));
    pads.forEach((o) => add('pads', o));
    portals.forEach((o) => add('portals', o));
    walls.forEach((o) => add('walls', o));

    return {
      level,
      startX: level.startX || 0,
      finishX: level.finishX,
      shipFloor: level.shipBounds ? level.shipBounds.floor : 0,
      shipCeiling: level.shipBounds ? level.shipBounds.ceiling : 10,
      solids, spikes, orbs, pads, portals, walls,
      near(x) {
        const k = Math.floor(x) - base;
        return (k >= 0 && k < n && near[k]) || empty;
      },
    };
  }

  function initialState(level) {
    return {
      step: 0, x: level.startX || 0, y: 0, vy: 0, mode: 'cube',
      grounded: true, holding: false, buffer: false, used: 0,
      dead: false, won: false, ev: null,
    };
  }

  // ───────────── un pas ─────────────
  function step(sim, s, input) {
    if (s.dead || s.won) return s;
    const n = Object.assign({}, s);
    n.ev = null;
    n.step = s.step + 1;
    n.x = sim.startX + CONST.SPEED * n.step * CONST.DT;   // x depinde doar de timp
    const press = input && !s.holding;                     // apăsare nouă în pasul ăsta
    n.holding = input;
    if (!input) n.buffer = false;

    const near = sim.near(n.x);
    if (s.mode === 'ship') shipMove(sim, near, s, n, input);
    else if (s.mode === 'wave') waveMove(sim, near, s, n, input);
    else cubeMove(sim, near, s, n, input, press);
    if (n.dead) { n.ev = 'dead'; return n; }

    // țepi: moarte dacă hitbox-ul EXTERIOR atinge hitbox-ul țepului
    const hb = hitbox(n);
    for (const o of near.spikes) {
      if (overlap(hb, o.box)) { n.dead = true; n.ev = 'dead'; return n; }
    }
    // pereți poligonali: moarte la orice suprapunere cu hitbox-ul exterior (în orice mod)
    for (const o of near.walls) {
      if (wallHit(hb, o)) { n.dead = true; n.ev = 'dead'; return n; }
    }
    // portaluri
    for (const o of near.portals) {
      if (o.mode !== n.mode && (o.mode === 'ship' || o.mode === 'cube' || o.mode === 'wave') && overlap(hb, o.box)) {
        n.mode = o.mode; n.vy = 0; n.grounded = false; n.buffer = false;
        n.ev = 'portal:' + o.mode;
        break;
      }
    }
    // final
    if (sim.finishX != null && n.x >= sim.finishX) { n.won = true; n.ev = 'won'; }
    return n;
  }

  // Cubul: săritură de pe sol, gravitație, aterizare pe blocuri, orburi și pad-uri.
  function cubeMove(sim, near, s, n, input, press) {
    // 1) săritura: butonul ținut cât stă pe sol => sare (și din nou imediat ce aterizează)
    if (s.grounded && input) { n.vy = CONST.JUMP_V; n.grounded = false; n.ev = 'jump'; }
    else if (press && !s.grounded) n.buffer = true;   // apăsare în aer: rămâne „în buffer” pentru orburi

    // 2) mișcarea verticală (Euler semi-implicit)
    n.vy = Math.max(n.vy - CONST.GRAVITY * CONST.DT, -CONST.MAX_FALL);
    n.y = s.y + n.vy * CONST.DT;

    // 3) blocuri: întâi aterizarea (cel mai înalt bloc pe care se poate așeza), apoi moartea
    n.grounded = false;
    let hb = hitbox(n);
    if (n.vy <= 0) {
      let land = -Infinity;
      for (const o of near.solids) {
        const top = o.box[3];
        if (overlap(hb, o.box) && s.y >= top - CONST.LAND_TOL && top > land) land = top;
      }
      if (n.y <= 0 && 0 > land) land = 0;            // podeaua
      if (land > -Infinity) { n.y = land; n.vy = 0; n.grounded = true; hb = hitbox(n); }
    }
    if (n.y < 0) { n.y = 0; n.vy = 0; n.grounded = true; hb = hitbox(n); }
    const ib = innerHitbox(n);
    for (const o of near.solids) {
      if (overlap(ib, o.box)) { n.dead = true; return; }
    }

    // 4) pad-uri (la atingere) și orburi (apăsare nouă în aer sau buffer)
    for (const o of near.pads) {
      if (!(n.used & o.bit) && overlap(hb, o.box)) {
        n.used |= o.bit; n.vy = CONST.PAD_V; n.grounded = false; n.ev = 'pad:' + o.id;
      }
    }
    if (n.buffer) {
      for (const o of near.orbs) {
        if (!(n.used & o.bit) && overlap(hb, o.box)) {
          n.used |= o.bit; n.vy = CONST.ORB_V; n.grounded = false; n.buffer = false;
          n.ev = 'orb:' + o.id;
          break;
        }
      }
    }
  }

  // Nava: accelerează în sus cât e ținut, în jos altfel; alunecă pe podea / tavan / fețele blocurilor.
  function shipMove(sim, near, s, n, input) {
    n.vy += (input ? CONST.SHIP_ACC : -CONST.SHIP_ACC) * CONST.DT;
    n.vy = Math.min(CONST.SHIP_VMAX_UP, Math.max(-CONST.SHIP_VMAX_DOWN, n.vy));
    n.y = s.y + n.vy * CONST.DT;
    n.grounded = false;
    const H = CONST.SHIP_H;
    if (n.y <= sim.shipFloor) { n.y = sim.shipFloor; if (n.vy < 0) n.vy = 0; n.grounded = true; }
    if (n.y + H >= sim.shipCeiling) { n.y = sim.shipCeiling - H; if (n.vy > 0) n.vy = 0; }

    // fețele blocurilor: venind de sus => alunecă pe fața de sus; venind de jos => pe fața de jos
    let hb = hitbox(n);
    for (const o of near.solids) {
      if (!overlap(hb, o.box)) continue;
      const top = o.box[3], bottom = o.box[2];
      if (s.y >= top - CONST.LAND_TOL) {
        n.y = top; if (n.vy < 0) n.vy = 0; n.grounded = true; hb = hitbox(n);
      } else if (s.y + H <= bottom + CONST.LAND_TOL) {
        n.y = bottom - H; if (n.vy > 0) n.vy = 0; hb = hitbox(n);
      }
    }
    const ib = innerHitbox(n);
    for (const o of near.solids) {
      if (overlap(ib, o.box)) { n.dead = true; return; }
    }
  }

  // Valul: ținut = urcă la 45° (vy = +SPEED), eliberat = coboară la 45° (vy = −SPEED). Podeaua / tavanul
  // navei (shipBounds) îl opresc: alunecă pe ele (vy = 0). Blocuri: alunecă pe fața de sus / de jos dacă la
  // pasul anterior hitbox-ul era deasupra / dedesubt (cu toleranța LAND_TOL, ca nava); orice altă atingere
  // a unui bloc (din lateral) = moarte. Valul n-are hitbox interior.
  function waveMove(sim, near, s, n, input) {
    n.vy = input ? CONST.SPEED : -CONST.SPEED;
    n.y = s.y + n.vy * CONST.DT;
    n.grounded = false;
    const lo = WAVE_OFF, hi = 1 - WAVE_OFF;   // marginile hitbox-ului față de y
    if (n.y + lo <= sim.shipFloor) { n.y = sim.shipFloor - lo; n.vy = 0; n.grounded = true; }
    if (n.y + hi >= sim.shipCeiling) { n.y = sim.shipCeiling - hi; n.vy = 0; }
    let hb = hitbox(n);
    for (const o of near.solids) {
      if (!overlap(hb, o.box)) continue;
      const top = o.box[3], bottom = o.box[2];
      if (s.y + lo >= top - CONST.LAND_TOL && n.vy <= 0) {
        n.y = top - lo; n.vy = 0; n.grounded = true; hb = hitbox(n);
      } else if (s.y + hi <= bottom + CONST.LAND_TOL && n.vy >= 0) {
        n.y = bottom - hi; n.vy = 0; hb = hitbox(n);
      }
    }
    for (const o of near.solids) {
      if (overlap(hb, o.box)) { n.dead = true; return; }
    }
  }

  const GDPhysics = { CONST, create, initialState, step, hitbox, innerHitbox, spikeHitbox, overlap, prepWall, wallHit, insidePoly };
  root.GDPhysics = GDPhysics;
  if (typeof module !== 'undefined' && module.exports) module.exports = GDPhysics;
})(typeof window !== 'undefined' ? window : globalThis);
