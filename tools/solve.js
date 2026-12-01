// node tools/solve.js <slug>   (sau --all)
//
// Dovedește că nivelul (levels/<slug>/level.js) se poate termina cu fizica din engine/physics.js și scrie
// levels/<slug>/solution.js (window.SOLUTIONS['<slug>'], vezi docs/SPEC.md) + un raport în consolă.
// Zonele raportului pentru secțiunea navă vin din levels/<slug>/mods.js (solverZones), dacă există.
// --all = toate nivelurile care au level.js; la final actualizează registrul nivelurilor (tools/levels.js).
//
// Reglaje pe bucăți (doar cu un singur nivel; ATENȚIE: rescriu solution.js cu o soluție parțială):
//   UNTIL=<x> node tools/solve.js <slug>         consideră câștigat la x
//   START='x,y,mode' node tools/solve.js <slug>  pornește din acea stare
//
// Metoda:
//  1) Baleiere înainte a mulțimii de stări accesibile. x depinde doar de timp, deci stările de la același
//     pas diferă doar prin (y, vy, mod, sprijin, orburi folosite, buton ținut, buffer). Deciziile de input se
//     iau o dată la 4 pași (60 Hz); stările se deduplică după (y, vy) cuantizate.
//  2) Înapoi: marcăm stările „câștigătoare” (din care se mai poate ajunge la final), pe muchiile complete.
//  3) Drumul: pornind de la start, alegem la fiecare decizie un input care duce într-o stare câștigătoare
//     (cub: preferăm să NU apăsăm; navă: costul de „confort” minim, calculat înapoi pe graful stărilor —
//     departe de obstacole, zbor lin). Drumul se re-simulează exact, pas cu pas.
//  4) Pentru fiecare apăsare din secțiunea cub: fereastra de timp (cât de devreme / târziu poate începe
//     apăsarea astfel încât să producă același eveniment și nivelul să rămână terminabil), apoi apăsarea se
//     mută în mijlocul ferestrei.
//  5) Secțiunea navă: culoarul vertical liber de-a lungul traseului, pe obstacole, și pantele necesare.
//  6) Secțiunea val: culoarul liber (ca la navă, pentru hitbox-ul 0.4×0.4) și fereastra fiecărei schimbări
//     de direcție (cât de devreme / târziu poate fi făcută astfel încât nivelul să rămână terminabil).
//  Pereții poligonali (type 'wall', muchii oblice) sunt obstacole mortale ca țepii: în culoar intră fiecare
//  muchie a lor, tăiată la fâșia hitbox-ului; „perp” = distanța reală (euclidiană) de la hitbox la obstacolul de
//  sus + la cel de jos (la un culoar oblic de 45° e deschiderea perpendiculară, mai mică decât cea verticală).
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const L = require('./levels.js');
const P = require(path.join(ROOT, 'engine', 'physics.js'));
const C = P.CONST;
const K = 4;                      // pași pe decizie (240 Hz / 4 = 60 Hz)
const MS = 1000 / C.FPS;
const SHIP_ROOM_TARGET = 1.8;     // culoar liber minim dorit (blocuri), cu tot cu înălțimea navei scăzută
const WINDOW_TARGET = 80;         // ms
// val: fiecare schimbare de direcție (apăsare / eliberare) trebuie să aibă o fereastră ≥ 80 ms (ca la cub),
// iar culoarul liber pentru hitbox-ul valului (0.4) ≥ 1.2 blocuri (deschiderea dintre țepi ≥ 1.6 = 4 × hitbox-ul)
const WAVE_WINDOW_TARGET = 80;    // ms
const WAVE_ROOM_TARGET = 1.2;     // blocuri
const WAVE_PERP_TARGET = 0.85;    // printre pereți oblici: spațiul real rămas (sus + jos) — la 45° ≈ WAVE_ROOM_TARGET / √2
const WAVE_COMFORT = 0.6;         // drumul ales: penalizăm trecerile la < 0.6 blocuri de obstacole...
const WAVE_TURN_COST = 1.5;       // ... și fiecare schimbare de direcție (un drum fără „tremurat”)
const WAVE_OFF = (1 - C.WAVE_SIZE) / 2;
const WALL_NEAR = 2;              // drumul ales: distanța (euclidiană, × √2) până la pereți contează sub atâtea blocuri

// ───────────── geometrie (pereți poligonali) ─────────────
// distanța dintre două dreptunghiuri [x0,x1,y0,y1] (0 dacă se ating / suprapun)
function rectDist(a, b) {
  const dx = Math.max(0, b[0] - a[1], a[0] - b[1]), dy = Math.max(0, b[2] - a[3], a[2] - b[3]);
  return Math.hypot(dx, dy);
}
function pointSegDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
  const t = L2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
// distanța de la dreptunghiul r la segmentul (ax,ay)-(bx,by) (0 dacă îl atinge)
function rectSegDist(r, ax, ay, bx, by) {
  if (P.wallHit(r, { xs: [ax, bx], ys: [ay, by], n: 2, box: [Math.min(ax, bx), Math.max(ax, bx), Math.min(ay, by), Math.max(ay, by)] })) return 0;
  const pr = (x, y) => Math.hypot(Math.max(0, r[0] - x, x - r[1]), Math.max(0, r[2] - y, y - r[3]));
  return Math.min(pr(ax, ay), pr(bx, by),
    pointSegDist(r[0], r[2], ax, ay, bx, by), pointSegDist(r[1], r[2], ax, ay, bx, by),
    pointSegDist(r[0], r[3], ax, ay, bx, by), pointSegDist(r[1], r[3], ax, ay, bx, by));
}
// distanța de la dreptunghiul r la peretele w (pregătit cu P.prepWall); 0 dacă se suprapun
function rectWallDist(r, w) {
  if (P.wallHit(r, w)) return 0;
  let d = Infinity;
  for (let i = 0, j = w.n - 1; i < w.n; j = i++) d = Math.min(d, rectSegDist(r, w.xs[j], w.ys[j], w.xs[i], w.ys[i]));
  return d;
}
// distanța de la dreptunghiul r la un obstacol din listă (bloc / țep = dreptunghi; perete = poligon); null = podea / tavan
function obstDist(r, o) {
  if (o.kind === 'podea' || o.kind === 'tavan') return null;
  return o.wall ? rectWallDist(r, o.wall) : rectDist(r, o.box);
}

// analyze(LEVEL, opts) — toată analiza. opts (pentru reglaje pe bucăți):
//   until: x   consideră câștigat când x ≥ valoarea dată
//   start: 'x,y,mode'   pornește din starea dată (în aer, vy = 0)
//   center: false       nu mai mută apăsările în mijlocul ferestrelor
//   zones: [[nume, [id-uri din transcriere]], ...]   zonele raportului pentru secțiunea navă
function analyze(LEVEL, opts = {}) {
  const sim = P.create(LEVEL);
  if (opts.until != null) sim.finishX = opts.until;
  function init() {
    const s = P.initialState(LEVEL);
    if (!opts.start) return s;
    const [x, y, mode] = opts.start.split(',');
    s.step = Math.round((Number(x) - sim.startX) / (C.SPEED * C.DT) / 4) * 4;
    s.x = sim.startX + C.SPEED * s.step * C.DT;
    s.y = Number(y); s.mode = mode || 'cube'; s.grounded = false;
    return s;
  }
  const t0 = Date.now();

  // ───────────── utilitare ─────────────
  const nAct = sim.orbs.length + sim.pads.length;
  // orburile și pad-urile merg doar în modul cub: dacă nivelul nu are portal navă → cub, în modul navă masca
  // `used` nu mai contează și o scoatem din cheie (altfel combinațiile de orburi opționale înmulțesc stările navei)
  const shipForgetsUsed = !LEVEL.objects.some((o) => o.type === 'portal' && o.mode === 'cube');
  function key(s) {
    if (s.mode === 'wave') {
      // val: vy e dat de buton, iar `grounded` nu influențează pasul următor => cheia = (y, buton ținut, orburi);
      // câmpul de viteză are o valoare pe care nava (|qv| ≤ ~60) și cubul (|qv| ≤ 520) n-o ating niciodată
      let k = Math.round(s.y * 200) * 4096 + (1500 + 2048);
      k = k * 16 + (8 | (s.holding ? 2 : 0));
      return k * Math.pow(2, nAct) + (shipForgetsUsed ? 0 : s.used);
    }
    const ship = s.mode === 'ship';
    const qy = ship ? Math.round(s.y * 25) : Math.round(s.y * 200);
    const qv = ship ? Math.round(s.vy / 0.175) : Math.round(s.vy * 20);   // navă: vy se schimbă exact cu 0.175 pe pas
    let k = qy * 4096 + (qv + 2048);
    k = k * 16 + ((ship ? 8 : 0) | (s.grounded ? 4 : 0) | (s.holding ? 2 : 0) | (s.buffer ? 1 : 0));
    return k * Math.pow(2, nAct) + (ship && shipForgetsUsed ? 0 : s.used);
  }
  function adv(s, inp, n = K) {
    for (let i = 0; i < n && !s.dead && !s.won; i++) s = P.step(sim, s, inp);
    return s;
  }

  // ───────────── 1) baleierea înainte ─────────────
  const layers = [];
  {
    const s0 = init();
    let cur = { nodes: [s0], map: new Map([[key(s0), 0]]), ch: null, win: null };
    layers.push(cur);
    let maxStates = 0, sumStates = 0;
    for (;;) {
      const next = { nodes: [], map: new Map(), ch: null, win: null };
      const ch = new Int32Array(cur.nodes.length * 2);
      let anyAlive = false;
      for (let i = 0; i < cur.nodes.length; i++) {
        for (let b = 0; b < 2; b++) {
          const s2 = adv(cur.nodes[i], b === 1);
          let c;
          if (s2.dead) c = -1;
          else if (s2.won) c = -2;
          else {
            const k = key(s2);
            c = next.map.get(k);
            if (c === undefined) { c = next.nodes.length; next.nodes.push(s2); next.map.set(k, c); }
            anyAlive = true;
          }
          ch[i * 2 + b] = c;
        }
      }
      cur.ch = ch;
      maxStates = Math.max(maxStates, next.nodes.length);
      sumStates += next.nodes.length;
      if (!anyAlive) break;
      layers.push(next);
      cur = next;
    }
    var SWEEP = { layers: layers.length, maxStates, sumStates, ms: Date.now() - t0 };
  }

  // ───────────── 2) stările câștigătoare ─────────────
  for (let L = layers.length - 1; L >= 0; L--) {
    const ly = layers[L], nx = layers[L + 1];
    ly.win = new Uint8Array(ly.nodes.length);
    for (let i = 0; i < ly.nodes.length; i++) {
      for (let b = 0; b < 2; b++) {
        const c = ly.ch[i * 2 + b];
        if (c === -2 || (c >= 0 && nx && nx.win[c])) { ly.win[i] = 1; break; }
      }
    }
  }
  const completable = layers[0].win[0] === 1;

  function furthest() {
    // unde se oprește orice încercare (pentru diagnostic)
    let L = layers.length - 1;
    while (L > 0 && layers[L].nodes.length === 0) L--;
    const ly = layers[L];
    const ys = ly.nodes.map((s) => s.y);
    return { x: ly.nodes[0].x, mode: ly.nodes[0].mode, n: ly.nodes.length, yMin: Math.min(...ys), yMax: Math.max(...ys) };
  }
  if (!completable) return { completable: false, furthest: furthest() };

  const obstacles = [];
  for (const o of LEVEL.objects) {
    if (o.type === 'block') obstacles.push({ id: o.id, src: o.src || o.id, kind: 'bloc', box: [o.x, o.x + o.w, o.y, o.y + o.h] });
    if (o.type === 'spike') obstacles.push({ id: o.id, src: o.src || o.id, kind: 'țep', box: P.spikeHitbox(o) });
  }
  // pereții: fiecare muchie e un obstacol separat în culoar (tăiată la fâșia hitbox-ului), cu poligonul întreg
  // alături (pentru distanțele reale)
  const walls = [];
  for (const o of LEVEL.objects) {
    if (o.type !== 'wall' || !o.points || o.points.length < 3) continue;
    const w = P.prepWall(o);
    walls.push(w);
    for (let i = 0, j = w.n - 1; i < w.n; j = i++) {
      const ax = w.xs[j], ay = w.ys[j], bx = w.xs[i], by = w.ys[i];
      obstacles.push({ id: o.id, src: o.src || o.id, kind: 'perete', wall: w, seg: [ax, ay, bx, by],
        box: [Math.min(ax, bx), Math.max(ax, bx), Math.min(ay, by), Math.max(ay, by)] });
    }
  }
  // partea muchiei seg = [ax,ay,bx,by] din fâșia x ∈ [fx0, fx1], ca dreptunghi [x0,x1,y0,y1] (sau null)
  function segInStrip(seg, fx0, fx1) {
    const [ax, ay, bx, by] = seg;
    const x0 = Math.max(fx0, Math.min(ax, bx)), x1 = Math.min(fx1, Math.max(ax, bx));
    if (x0 > x1) return null;
    if (ax === bx) return [x0, x1, Math.min(ay, by), Math.max(ay, by)];
    const yAt = (x) => ay + (by - ay) * (x - ax) / (bx - ax);
    const ya = yAt(x0), yb = yAt(x1);
    return [x0, x1, Math.min(ya, yb), Math.max(ya, yb)];
  }
  // culoarul în care se află nava (fundul ei poate sta între lo și hi); room = hi − lo
  // mode 'wave': același lucru pentru hitbox-ul valului (0.4×0.4, centrat în celulă); lo / hi sunt tot
  // valori ale lui y (colțul celulei), deci room = deschiderea dintre obstacole − 0.4
  function corridor(x, y, widen = 0, mode = 'ship') {
    const wave = mode === 'wave';
    const m = wave ? WAVE_OFF : (1 - C.SHIP_W) / 2, fx0 = x + m - widen, fx1 = x + 1 - m + widen;
    const y0 = wave ? WAVE_OFF : 0, H = wave ? C.WAVE_SIZE : C.SHIP_H;   // hitbox-ul: y + y0 … y + y0 + H
    let lo = LEVEL.shipBounds.floor - y0, hi = LEVEL.shipBounds.ceiling - H - y0;
    let loO = { id: 'podea', src: 'podea', kind: 'podea' }, hiO = { id: 'tavan', src: 'tavan', kind: 'tavan' };
    const by = y + y0;
    for (const o of obstacles) {
      let b = o.box;
      if (b[1] <= fx0 || b[0] >= fx1) continue;
      if (o.seg && !(b = segInStrip(o.seg, fx0, fx1))) continue;
      const mid = (b[2] + b[3]) / 2;
      if (b[3] <= by + 1e-6 || (b[2] < by + 1e-6 && mid < by + H / 2)) { if (b[3] - y0 > lo) { lo = b[3] - y0; loO = o; } }
      else if (b[2] - H - y0 < hi) { hi = b[2] - H - y0; hiO = o; }
    }
    return { lo, hi, room: hi - lo, loO, hiO };
  }
  // „perp”: distanța reală de la hitbox-ul din (x, y) la obstacolul de jos + la cel de sus (podeaua / tavanul:
  // distanța verticală); la obstacole drepte = room, la pereți oblici = deschiderea perpendiculară
  function perpOf(x, y, c, mode) {
    const s = { x, y, mode };
    const hb = P.hitbox(s);
    const dLo = obstDist(hb, c.loO), dHi = obstDist(hb, c.hiO);
    const y0 = mode === 'wave' ? WAVE_OFF : 0, H = mode === 'wave' ? C.WAVE_SIZE : C.SHIP_H;
    return (dLo == null ? y + y0 - LEVEL.shipBounds.floor : dLo) + (dHi == null ? LEVEL.shipBounds.ceiling - (y + y0 + H) : dHi);
  }
  // cea mai mică distanță reală de la hitbox la un perete (Infinity dacă nu e niciunul la < WALL_NEAR)
  function wallDistOf(s) {
    if (!walls.length) return Infinity;
    const hb = P.hitbox(s);
    let d = Infinity;
    for (const w of walls) {
      const b = w.box;
      if (b[0] > hb[1] + WALL_NEAR || b[1] < hb[0] - WALL_NEAR || b[2] > hb[3] + WALL_NEAR || b[3] < hb[2] - WALL_NEAR) continue;
      d = Math.min(d, rectWallDist(hb, w));
    }
    return d;
  }

  const layerOf = (s) => (s.step - layers[0].nodes[0].step) / K;
  // ───────────── 2b) costul de confort (doar pentru alegerea unui drum frumos, nu pentru dovadă) ─────────────
  // Navă: penalizăm apropierea (< 1.2 blocuri) de țepi / blocuri și vitezele verticale mari. Cub: 0.
  function nodeCost(s) {
    if (s.mode === 'wave') {
      const c = corridor(s.x, s.y, 0.18, 'wave');
      // distanța verticală din culoar; lângă pereți oblici și cea reală (× √2: la 45° dă aceeași valoare)
      const d = Math.min(c.hi - s.y, s.y - c.lo, wallDistOf(s) * Math.SQRT2);
      const p = Math.max(0, WAVE_COMFORT - d);
      return p * p * 4 + (d < 0 ? 20 : 0);
    }
    if (s.mode !== 'ship') return 0;
    const c = corridor(s.x, s.y, 0.18);   // lărgit cu drumul făcut până la următoarea decizie
    const d = Math.min(c.hi - s.y, s.y - c.lo, wallDistOf(s) * Math.SQRT2);
    const p = Math.max(0, 1.2 - d);
    return p * p + 0.002 * s.vy * s.vy + (d < 0 ? 20 : 0);   // d < 0: hitbox-ul exterior „taie” colțul unui bloc (permis, dar urât)
  }
  // costul unei decizii: val = schimbarea direcției (butonul diferit de cel ținut până acum); altfel 0
  const edgeCost = (s, b) => (s.mode === 'wave' && b !== s.holding ? WAVE_TURN_COST : 0);
  for (let L = layers.length - 1; L >= 0; L--) {
    const ly = layers[L], nx = layers[L + 1];
    ly.cost = new Float64Array(ly.nodes.length).fill(Infinity);
    for (let i = 0; i < ly.nodes.length; i++) {
      if (!ly.win[i]) continue;
      let best = Infinity;
      for (let b = 0; b < 2; b++) {
        const c = ly.ch[i * 2 + b];
        const e = edgeCost(ly.nodes[i], b === 1);
        if (c === -2) best = Math.min(best, e);
        else if (c >= 0 && nx && nx.win[c]) best = Math.min(best, nx.cost[c] + e);
      }
      ly.cost[i] = nodeCost(ly.nodes[i]) + best;
    }
  }
  function costOf(s) {
    const ly = layers[layerOf(s)];
    if (!ly) return 1e9;
    const idx = ly.map.get(key(s));
    if (idx !== undefined) return ly.cost[idx];
    // vecinii din grilă (y ± 1–2 celule): starea exactă poate cădea lângă reprezentantul ei
    const dy = s.mode === 'ship' ? 0.04 : 0.005;
    let best = 1e9;
    for (const k of [1, -1, 2, -2]) {
      const j = ly.map.get(key(Object.assign({}, s, { y: s.y + k * dy })));
      if (j !== undefined) best = Math.min(best, ly.cost[j]);
    }
    return best;
  }

  // Este starea s (la granița de decizie, pasul = 4·L) câștigătoare? Întâi căutare directă după cheie;
  // dacă nu există, o mini-baleiere înainte până întâlnește o stare câștigătoare cunoscută.
  function isWinning(s) {
    if (s.won) return true;
    if (s.dead) return false;
    let L = (s.step - layers[0].nodes[0].step) / K;
    const ly = layers[L];
    if (!ly) return false;
    const idx = ly.map.get(key(s));
    if (idx !== undefined) return ly.win[idx] === 1;
    let set = new Map([[key(s), s]]);
    for (let it = 0; it < 400 && set.size; it++) {
      const nxt = new Map();
      for (const st of set.values()) {
        for (const b of [false, true]) {
          const s2 = adv(st, b);
          if (s2.won) return true;
          if (s2.dead) continue;
          const k = key(s2);
          const g = layers[L + 1] && layers[L + 1].map.get(k);
          if (g !== undefined && layers[L + 1].win[g]) return true;
          if (!nxt.has(k)) nxt.set(k, s2);
        }
      }
      set = nxt; L++;
    }
    return false;
  }

  // ───────────── 3) drumul ─────────────
  // walk(s) pornește din starea s (la o graniță de decizie) și întoarce lista de inputuri pe decizie.
  function walk(s) {
    const inputs = [];
    const stack = [];   // backtracking (rar necesar: doar din cauza cuantizării)
    for (;;) {
      if (s.won) return inputs;
      let opts = [false, true].map((b) => ({ b, s2: adv(s, b) })).filter((o) => !o.s2.dead && isWinning(o.s2));
      if (opts.length === 2 && !opts[0].s2.won && !opts[1].s2.won) {
        // dintre două variante câștigătoare o alegem pe cea cu costul de „confort” mai mic (navă: departe de
        // obstacole, zbor lin); la egalitate (cub) — fără apăsare
        const c0 = costOf(opts[0].s2) + edgeCost(s, opts[0].b), c1 = costOf(opts[1].s2) + edgeCost(s, opts[1].b);
        if (c1 < c0 - 1e-9) opts = [opts[1], opts[0]];
      }
      if (!opts.length) {
        // înapoi un pas și încearcă cealaltă variantă
        for (;;) {
          const top = stack.pop();
          if (!top) throw new Error('walk: blocaj la x = ' + s.x.toFixed(2));
          inputs.pop();
          if (top.rest.length) { const o = top.rest.shift(); stack.push(top); inputs.push(o.b); s = o.s2; break; }
          s = top.s;
        }
        continue;
      }
      stack.push({ s, rest: opts.slice(1) });
      inputs.push(opts[0].b);
      s = opts[0].s2;
    }
  }

  // re-simulare exactă pas cu pas; întoarce toate stările (states[t] = după t pași)
  function replay(stepInputs) {
    let s = init();
    const states = [];
    for (let i = 0; i < s.step; i++) states.push(null);
    states.push(s);
    for (let t = s.step; t < stepInputs.length && !s.dead && !s.won; t++) { s = P.step(sim, s, stepInputs[t]); states.push(s); }
    return states;
  }
  const perStep = (dec) => { const a = []; for (const b of dec) for (let i = 0; i < K; i++) a.push(b); return a; };
  function holdsOf(inp) {
    const h = [];
    for (let t = 0; t < inp.length; t++) {
      if (inp[t] && (t === 0 || !inp[t - 1])) h.push([t, t]);
      if (inp[t]) h[h.length - 1][1] = t + 1;
    }
    return h;   // [start, end) în pași
  }

  let inp = new Array(init().step).fill(false).concat(perStep(walk(init())));
  let states = replay(inp);
  if (!states[states.length - 1].won) throw new Error('re-simularea drumului nu câștigă');

  // ───────────── 4) ferestrele apăsărilor din modul cub ─────────────
  // evenimentul produs de apăsarea care începe la pasul a (până la eliberarea de la e)
  function eventOf(sts, a, e) {
    for (let t = a + 1; t <= e && t < sts.length; t++) {
      const ev = sts[t].ev;
      if (ev === 'jump' || (ev && ev.startsWith('orb:'))) return ev;
    }
    return null;
  }
  // Apăsarea k mutată cu d pași: d < 0 => începe mai devreme, se eliberează la fel; d > 0 => totul mai târziu.
  // Validă dacă produce același eveniment și starea de după (la următoarea graniță de decizie) e câștigătoare.
  const TAP = 20;   // o apăsare scurtă de om: ~83 ms
  function tryShift(inpArr, sts, hold, prevEnd, nextStart, d, wantEv) {
    const [a, b0] = hold;
    // săritură de pe sol: o apăsare scurtă (TAP) mutată în întregime; orb: apăsarea poate începe mai devreme
    // (ținută până la orb, ca în GD), eliberarea rămâne la fel
    const isJump = wantEv === 'jump';
    const b = isJump ? Math.max(b0, a + TAP) : b0;
    const na = a + d, nb = d < 0 && !isJump ? b : b + d;
    if (na <= prevEnd) return false;
    let s = sts[Math.min(a, na)];
    const local = [s];
    const t0 = s.step;
    let t = t0;
    const end = Math.ceil(nb / K) * K;
    for (; t < end; t++) {
      s = P.step(sim, s, t >= na && t < nb);
      local.push(s);
      if (s.dead) return false;
      if (s.won) return true;
    }
    // evenimentul: trebuie să fie același (săritură sau același orb). O săritură de pe sol făcută cât cubul
    // atinge orbul cerut contează ca același lucru (același impuls; în GD clicul pe orb de pe sol sare).
    let ev = null, evState = null;
    for (let i = na - t0 + 1; i < local.length; i++) {
      const e = local[i].ev;
      if (e === 'jump' || (e && e.startsWith('orb:'))) { ev = e; evState = local[i]; break; }
    }
    if (ev !== wantEv && !sameImpulse(ev, wantEv, evState)) return false;
    return isWinning(s);
  }
  function sameImpulse(ev, want, st) {
    if (!ev || !want) return false;
    const orbId = ev.startsWith('orb:') ? ev.slice(4) : want.startsWith('orb:') ? want.slice(4) : null;
    if (!orbId || (ev !== 'jump' && want !== 'jump')) return false;
    const o = sim.orbs.find((q) => q.id === orbId);
    return !!o && P.overlap(P.hitbox(st), o.box);
  }
  function computeWindows(inpArr, sts) {
    const holds = holdsOf(inpArr);
    const res = [];
    for (let k = 0; k < holds.length; k++) {
      const [a, b] = holds[k];
      if (sts[a].mode !== 'cube') continue;
      const ev = eventOf(sts, a, b);
      if (!ev) continue;   // apăsare fără eveniment de cub (ex. ținută până intră în portalul navei)
      const prevEnd = k ? holds[k - 1][1] : -1;
      const nextStart = k + 1 < holds.length ? holds[k + 1][0] : Infinity;
      let lo = 0, hi = 0;
      const CAP = 120;   // ±0.5 s
      while (lo > -CAP && tryShift(inpArr, sts, holds[k], prevEnd, nextStart, lo - 1, ev)) lo--;
      while (hi < CAP && tryShift(inpArr, sts, holds[k], prevEnd, nextStart, hi + 1, ev)) hi++;
      res.push({ k, a, b, ev, lo, hi, capped: lo <= -CAP || hi >= CAP });
    }
    return res;
  }

  // mută fiecare apăsare din cub în mijlocul ferestrei ei, apoi refă drumul de după ea
  let windows = computeWindows(inp, states);
  for (let pass = 0; opts.center !== false && pass < windows.length; pass++) {
    const w = windows.find((w) => Math.abs(Math.round((w.lo + w.hi) / 2)) > 1 && !w.done);
    if (!w) break;
    const d = Math.round((w.lo + w.hi) / 2);
    const na = w.a + d, nb = d < 0 ? w.b : w.b + d;
    const end = Math.ceil(nb / K) * K;
    const ni = inp.slice(0, Math.min(w.a, na));
    for (let t = ni.length; t < end; t++) ni.push(t >= na && t < nb);
    let s = replay(ni);
    s = s[s.length - 1];
    if (!isWinning(s)) { w.done = true; continue; }
    const rest = perStep(walk(s));
    const cand = ni.concat(rest);
    const st = replay(cand);
    if (!st[st.length - 1].won) { w.done = true; continue; }
    inp = cand; states = st;
    const doneKs = new Set(windows.filter((x) => x.done).map((x) => x.k));
    windows = computeWindows(inp, states);
    for (const x of windows) if (x.k <= w.k || doneKs.has(x.k)) x.done = true;
  }
  windows = computeWindows(inp, states);

  // ───────────── 5) secțiunea navă: culoarul liber de-a lungul traseului ─────────────
  const shipSamples = [];
  for (const s of states) if (s && s.mode === 'ship' && !s.won) shipSamples.push({ s, c: corridor(s.x, s.y) });

  // pe segmente continue cu aceeași pereche de obstacole (sus / jos)
  function pairsOf(samples, mode) {
    const list = [];
    let prevStep = -2;
    for (const { s, c } of samples) {
      const hazard = c.loO.kind === 'țep' || c.hiO.kind === 'țep' || c.loO.kind === 'perete' || c.hiO.kind === 'perete';
      const walled = c.loO.kind === 'perete' || c.hiO.kind === 'perete';
      let p = list[list.length - 1];
      if (!p || p.above !== c.hiO.src || p.below !== c.loO.src || s.step !== prevStep + 1) {
        p = { mode, above: c.hiO.src, below: c.loO.src, minRoom: Infinity, x: 0, hazard, walled, minPerp: Infinity, minDistUp: Infinity, minDistDown: Infinity, x0: s.x, x1: s.x };
        list.push(p);
      }
      prevStep = s.step;
      if (c.room < p.minRoom) { p.minRoom = c.room; p.x = s.x; p.lo = c.lo; p.hi = c.hi; }
      if (walled) p.minPerp = Math.min(p.minPerp, perpOf(s.x, s.y, c, mode));
      p.minDistUp = Math.min(p.minDistUp, c.hi - s.y);
      p.minDistDown = Math.min(p.minDistDown, s.y - c.lo);
      p.x1 = s.x;
    }
    return list;
  }
  const pairList = pairsOf(shipSamples, 'ship');
  const hazardPairs = pairList.filter((p) => p.hazard);
  const shipMinClearance = Math.min(...hazardPairs.map((p) => p.minRoom));
  const shipMinClearanceAll = Math.min(...pairList.map((p) => p.minRoom));
  const shipMinDist = Math.min(...shipSamples.map(({ s, c }) => Math.min(c.hi - s.y, s.y - c.lo)));

  // ───────────── 6) secțiunea val ─────────────
  const waveSamples = [];
  for (const s of states) if (s && s.mode === 'wave' && !s.won) waveSamples.push({ s, c: corridor(s.x, s.y, 0, 'wave') });
  const wavePairs = pairsOf(waveSamples, 'wave');
  const waveHazardPairs = wavePairs.filter((p) => p.hazard);
  const minOr = (a, d) => (a.length ? Math.min(...a) : d);
  const waveMinClearance = minOr(waveHazardPairs.map((p) => p.minRoom), null);
  const waveMinClearanceAll = minOr(wavePairs.map((p) => p.minRoom), null);
  const waveMinDist = minOr(waveSamples.map(({ s, c }) => Math.min(c.hi - s.y, s.y - c.lo)), null);
  // pereți oblici: deschiderea reală (perpendiculară) pe perechile în care o margine e un perete
  const waveWallPairs = wavePairs.filter((p) => p.walled);
  const waveMinPerpClearance = minOr(waveWallPairs.map((p) => p.minPerp), null);
  const waveMinWallClearance = minOr(waveWallPairs.map((p) => p.minRoom), null);
  // fereastra fiecărei schimbări de direcție a valului: schimbarea de la pasul t mutată cu d pași (celelalte
  // rămân pe loc) e validă dacă valul nu moare până la următoarea graniță de decizie și de acolo nivelul se
  // mai poate termina (schimbările următoare se pot adapta — la fel ca ferestrele apăsărilor din cub)
  const base0 = layers[0].nodes[0].step;
  function waveShiftOk(t, d, prev, next) {
    const nt = t + d;
    if (nt <= prev || nt >= next) return false;
    const a = Math.min(t, nt), b = Math.max(t, nt);
    const end = base0 + Math.ceil((b + 1 - base0) / K) * K;
    let s = states[a];
    for (let u = a; u < end; u++) {
      const inU = u >= nt && u < t ? inp[t] : u >= t && u < nt ? inp[t - 1] : !!inp[u];
      s = P.step(sim, s, inU);
      if (s.dead) return false;
      if (s.won) return true;
    }
    return isWinning(s);
  }
  const toggles = [];
  for (let t = base0 + 1; t < inp.length; t++) if (inp[t] !== inp[t - 1]) toggles.push(t);
  const waveTurns = [];
  toggles.forEach((t, i) => {
    if (!states[t] || states[t].mode !== 'wave') return;
    const prev = i ? toggles[i - 1] : base0, next = i + 1 < toggles.length ? toggles[i + 1] : Infinity;
    const CAP = 120;
    let lo = 0, hi = 0;
    while (lo > -CAP && waveShiftOk(t, lo - 1, prev, next)) lo--;
    while (hi < CAP && waveShiftOk(t, hi + 1, prev, next)) hi++;
    waveTurns.push({ t, x: states[t].x, y: states[t].y, up: inp[t], lo, hi, windowMs: Math.round((hi - lo + 1) * MS),
      gapMs: i ? Math.round((t - toggles[i - 1]) * MS) : null, capped: lo <= -CAP || hi >= CAP });
  });
  const waveMinWindowMs = minOr(waveTurns.map((w) => w.windowMs), null);
  // cel mai scurt timp între două schimbări de direcție consecutive (din val)
  const waveMinTurnGapMs = minOr(waveTurns.filter((w, i) => i && w.gapMs != null).map((w) => w.gapMs), null);

  // zonele cerute în desen (pentru raport) — perechile din navă și din val
  const ZONES = opts.zones || [];
  const allPairs = pairList.concat(wavePairs);
  const zoneReport = ZONES.map(([name, srcs]) => {
    const ps = allPairs.filter((p) => srcs.includes(p.above) || srcs.includes(p.below));
    if (!ps.length) return { name, minRoom: null };
    const m = ps.reduce((a, b) => (b.minRoom < a.minRoom ? b : a));
    const perp = ps.filter((p) => p.walled).map((p) => p.minPerp);
    return { name, mode: m.mode, minRoom: m.minRoom, x: m.x, above: m.above, below: m.below, minDist: Math.min(...ps.map((p) => Math.min(p.minDistUp, p.minDistDown))),
      minPerp: perp.length ? Math.min(...perp) : null };
  });

  // pantele necesare: dacă cea mai joasă poziție permisă la x2 e peste cea mai înaltă de la x1, nava trebuie
  // să urce cu cel puțin (lo2 − hi1)/Δt; la fel pentru coborâre.
  let needUp = { v: 0 }, needDown = { v: 0 };
  for (let i = 0; i < shipSamples.length; i++) {
    for (let j = i + K; j < shipSamples.length && j - i <= 240; j += 1) {
      const a = shipSamples[i], b = shipSamples[j];
      const dt = (b.s.step - a.s.step) / C.FPS;
      const up = (b.c.lo - a.c.hi) / dt, down = (a.c.lo - b.c.hi) / dt;
      if (up > needUp.v) needUp = { v: up, x0: a.s.x, x1: b.s.x };
      if (down > needDown.v) needDown = { v: down, x0: a.s.x, x1: b.s.x };
    }
  }
  const vyUsedUp = Math.max(...shipSamples.map(({ s }) => s.vy));
  const vyUsedDown = -Math.min(...shipSamples.map(({ s }) => s.vy));
  return { completable: true, LEVEL, sim, SWEEP, t0, inp, states, windows, eventOf, holdsOf, shipSamples, pairList, hazardPairs,
    shipMinClearance, shipMinClearanceAll, shipMinDist, zoneReport, needUp, needDown, vyUsedUp, vyUsedDown,
    waveSamples, wavePairs, waveHazardPairs, waveMinClearance, waveMinClearanceAll, waveMinDist, waveTurns, waveMinWindowMs, waveMinTurnGapMs,
    waveWallPairs, waveMinPerpClearance, waveMinWallClearance };
}

function main() {
  const { slugs, all } = L.slugsFromArgs(process.argv.slice(2), {
    usage: 'node tools/solve.js <slug> | --all      (opțional: UNTIL=<x>, START=\'x,y,mode\')',
    what: 'citește levels/<slug>/level.js, scrie levels/<slug>/solution.js (--all: toate nivelurile care au level.js)',
    needs: ['level.js'],
  });
  if ((process.env.UNTIL || process.env.START) && slugs.length > 1) {
    console.error('UNTIL / START merg doar cu un singur nivel.');
    process.exit(1);
  }
  let ok = true;
  for (const slug of slugs) {
    if (slugs.length > 1) console.log(`\n════════ ${slug} ════════`);
    const done = solveLevel(slug);
    // o ciornă încă neterminabilă nu e o eroare la --all (se lucrează la ea)
    if (!done && all && (L.registryEntry(slug) || {}).draft) { console.log(`(ciorna ${slug} nu se poate încă termina — mai târziu)`); continue; }
    ok = done && ok;
  }
  L.writeRegistry();
  if (!ok) process.exit(1);
}

function solveLevel(slug) {
const LEVEL = L.loadLevel(slug);
const solPath = L.levelFile(slug, 'solution.js');
const solRel = `levels/${slug}/solution.js`;
let zones = [];
try { zones = L.loadMods(slug).solverZones || []; } catch (e) { /* fără mods.js: fără zone */ }
const partial = !!(process.env.UNTIL || process.env.START);
if (partial) console.warn(`ATENȚIE: UNTIL/START dau o soluție PARȚIALĂ, care rescrie ${solRel}. La final rulează din nou fără ele.`);
const A = analyze(LEVEL, { until: process.env.UNTIL ? Number(process.env.UNTIL) : undefined, start: process.env.START, zones });
if (!A.completable) {
  const f = A.furthest;
  console.log('NIVELUL NU SE POATE TERMINA. Cel mai departe: x = %s (%s), %d stări, y între %s și %s',
    f.x.toFixed(2), f.mode, f.n, f.yMin.toFixed(2), f.yMax.toFixed(2));
  return false;
}
const { SWEEP, t0, inp, states, windows, eventOf, holdsOf, pairList, hazardPairs, shipMinClearance, shipMinClearanceAll,
  shipMinDist, zoneReport, needUp, needDown, vyUsedUp, vyUsedDown,
  waveSamples, wavePairs, waveHazardPairs, waveMinClearance, waveMinClearanceAll, waveMinDist, waveTurns, waveMinWindowMs, waveMinTurnGapMs,
  waveWallPairs, waveMinPerpClearance, waveMinWallClearance } = A;
// ───────────── SOLUTION ─────────────
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
const holds = holdsOf(inp);
const events = [];
for (let t = 1; t < states.length; t++) {
  const s = states[t];
  if (!s || !s.ev || s.ev === 'dead') continue;
  const [kind, id] = s.ev === 'won' ? ['finish'] : s.ev.split(':');
  const e = { step: t, x: r3(s.x), y: r3(s.y), kind };
  if (kind === 'orb' || kind === 'pad') e.id = id;
  if (kind === 'portal') e.id = (LEVEL.objects.find((o) => o.type === 'portal' && o.mode === id) || {}).id;
  if (kind === 'jump' || kind === 'orb') {
    // apăsarea care a produs evenimentul
    const w = windows.find((w) => w.a < t && t <= Math.max(w.b, w.a + 1) + 400 && eventOf(states, w.a, w.b) === s.ev && !w.used);
    if (w) {
      w.used = true;
      e.pressStep = w.a;
      e.windowMs = Math.round((w.hi - w.lo + 1) * MS);
      e.windowFromMs = Math.round(w.lo * MS);
      e.windowToMs = Math.round(w.hi * MS);
      if (w.capped) e.windowCapped = true;
    }
  }
  events.push(e);
}
const pressEvents = events.filter((e) => e.windowMs != null);
const minWindowMs = Math.min(...pressEvents.map((e) => e.windowMs));
const tightest = pressEvents.slice().sort((a, b) => a.windowMs - b.windowMs).slice(0, 5).map((e) => ({
  x: r2(e.x), kind: e.kind, id: e.id, windowMs: e.windowMs,
  note: `${e.kind === 'jump' ? 'săritură' : 'orb ' + e.id} la x ≈ ${e.x.toFixed(1)}: ${e.windowFromMs} … +${e.windowToMs} ms față de apăsarea din soluție`,
}));

const SOLUTION = {
  generatedAt: new Date().toISOString(),
  levelHash: L.levelHash(LEVEL),   // amprenta nivelului + fizicii (verificată de tools/check.js)
  fps: C.FPS,
  holds,
  trace: states.filter((s, t) => s && t % K === 0 || t === states.length - 1).map((s) => [r3(s.x), r3(s.y), s.mode, s.holding ? 1 : 0]),
  events,
  report: {
    completable: true,
    minWindowMs,
    tightest,
    shipMinClearance: r2(shipMinClearance),
    shipMinClearanceAll: r2(shipMinClearanceAll),
    shipMinDistanceFromTrace: r2(shipMinDist),
    shipZones: zoneReport.map((z) => ({ name: z.name, mode: z.mode, minClearance: z.minRoom == null ? null : r2(z.minRoom), x: z.x == null ? null : r2(z.x), above: z.above, below: z.below, minDistanceFromTrace: z.minDist == null ? null : r2(z.minDist),
      ...(z.minPerp != null ? { minPerpClearance: r2(z.minPerp) } : {}) })),
    shipGaps: hazardPairs.slice().sort((a, b) => a.minRoom - b.minRoom).slice(0, 10).map((p) => ({ x: r2(p.x), above: p.above, below: p.below, clearance: r2(p.minRoom) })),
    shipSlopes: {
      requiredClimb: r2(needUp.v), climbLimit: C.SHIP_VMAX_UP, climbAt: [r2(needUp.x0 || 0), r2(needUp.x1 || 0)],
      requiredDive: r2(needDown.v), diveLimit: C.SHIP_VMAX_DOWN, diveAt: [r2(needDown.x0 || 0), r2(needDown.x1 || 0)],
      usedClimb: r2(vyUsedUp), usedDive: r2(vyUsedDown),
    },
    ...(waveSamples.length ? {
      waveTurns: waveTurns.length,
      waveMinWindowMs,
      waveMinTurnGapMs,
      waveTightest: waveTurns.slice().sort((a, b) => a.windowMs - b.windowMs).slice(0, 5).map((w) => ({
        x: r2(w.x), y: r2(w.y), dir: w.up ? 'sus' : 'jos', windowMs: w.windowMs, windowFromMs: Math.round(w.lo * MS), windowToMs: Math.round(w.hi * MS) })),
      waveMinClearance: waveMinClearance == null ? null : r2(waveMinClearance),
      waveMinClearanceAll: r2(waveMinClearanceAll),
      waveMinDistanceFromTrace: r2(waveMinDist),
      waveGaps: waveHazardPairs.slice().sort((a, b) => a.minRoom - b.minRoom).slice(0, 10).map((p) => ({ x: r2(p.x), above: p.above, below: p.below, clearance: r2(p.minRoom),
        ...(p.walled ? { perpClearance: r2(p.minPerp) } : {}) })),
      ...(waveWallPairs.length ? { waveMinWallClearance: r2(waveMinWallClearance), waveMinPerpClearance: r2(waveMinPerpClearance) } : {}),
    } : {}),
    notes: [
      'Soluția e găsită prin baleierea tuturor stărilor accesibile (decizii la 60 Hz) și re-simulată exact la 240 Hz.',
      'windowMs = cât de larg e intervalul în care poate ÎNCEPE apăsarea (la 240 Hz) astfel încât să producă același eveniment și nivelul să rămână terminabil. Săritură: o apăsare scurtă de ~83 ms mutată în întregime. Orb: apăsarea poate începe oricât de devreme (ținută până la orb, ca în GD), cu aceeași eliberare.',
      'shipMinClearance = cel mai mic culoar vertical liber (în blocuri) din dreptul traseului, între hitbox-urile țepilor / blocurilor, minus înălțimea navei (0.6); se iau în calcul locurile în care cel puțin o margine e un țep.',
      'shipSlopes.requiredClimb/Dive = viteza verticală minimă impusă de geometrie (b/s), comparată cu limitele navei.',
      ...(waveSamples.length ? [
        'Val: waveMinWindowMs = cea mai mică fereastră a unei schimbări de direcție (cât de devreme … târziu poate fi făcută, celelalte rămânând pe loc, astfel încât nivelul să rămână terminabil); waveMinTurnGapMs = cel mai scurt timp dintre două schimbări consecutive din traseu.',
        'Val: waveMinClearance = cel mai mic culoar vertical liber din dreptul traseului (deschiderea dintre hitbox-uri minus 0.4, latura hitbox-ului valului), acolo unde cel puțin o margine e un țep sau un perete.',
      ] : []),
      ...(waveWallPairs.length ? [
        'Val printre pereți oblici: waveMinWallClearance = culoarul vertical liber minim acolo unde o margine e un perete (la un culoar la 45° = deschiderea verticală − 0.8); waveMinPerpClearance = cel mai mic spațiu real (euclidian) rămas între hitbox-ul valului și obstacolele de sus + de jos (la 45° ≈ deschiderea perpendiculară − 0.57).',
      ] : []),
    ],
  },
};
const out = `// GENERAT de tools/solve.js din levels/${slug}/level.js — nu edita de mână.\n` +
  '(function (root) {\n  const SOLUTION = ' + JSON.stringify(SOLUTION) + ';\n' +
  `  root.SOLUTIONS = root.SOLUTIONS || {};\n  root.SOLUTIONS[${JSON.stringify(slug)}] = SOLUTION;\n` +
  "  if (typeof module !== 'undefined' && module.exports) module.exports = SOLUTION;\n" +
  "})(typeof window !== 'undefined' ? window : globalThis);\n";
fs.writeFileSync(solPath, out);

// ───────────── raportul ─────────────
const pad = (s, n) => String(s).padEnd(n);
console.log(`Nivel: ${LEVEL.name} — TERMINABIL ✔  (baleiere: ${SWEEP.layers} decizii, max ${SWEEP.maxStates} stări/decizie, ${SWEEP.sumStates} stări total, ${((Date.now() - t0) / 1000).toFixed(1)} s)`);
console.log(`Soluție: ${holds.length} apăsări, ${states.length - 1} pași (${((states.length - 1) / C.FPS).toFixed(2)} s)`);
console.log('\nApăsări în modul cub (fereastra = cât de devreme … târziu poate începe apăsarea):');
for (const e of pressEvents) {
  const ok = e.windowMs >= WINDOW_TARGET ? '  ' : '⚠ ';
  console.log(`${ok}${pad(e.kind === 'jump' ? 'săritură' : 'orb ' + e.id, 16)} x=${pad(e.x.toFixed(2), 7)} fereastră ${pad(e.windowMs + ' ms', 8)} (${e.windowFromMs} … +${e.windowToMs} ms)${e.windowCapped ? ' (plafonat la ±500 ms)' : ''}`);
}
console.log(`Fereastra minimă: ${minWindowMs} ms (țintă ≥ ${WINDOW_TARGET} ms)`);
console.log('\nSecțiunea navă — culoarul liber (fundul navei poate sta într-un interval de atâtea blocuri) pe zone:');
for (const z of zoneReport) {
  if (z.minRoom == null) { console.log(`   ${pad(z.name, 52)} —`); continue; }
  const ok = z.minRoom >= (z.mode === 'wave' ? WAVE_ROOM_TARGET : SHIP_ROOM_TARGET) - 0.05 ? '  ' : '⚠ ';
  console.log(`${ok} ${pad(z.name, 52)} ${z.mode === 'wave' ? '(val) ' : ''}culoar ${z.minRoom.toFixed(2)} la x=${z.x.toFixed(1)} (${z.above} / ${z.below}), traseul trece la ≥ ${z.minDist.toFixed(2)} de margini${z.minPerp != null ? `; printre pereți, spațiul real ≥ ${z.minPerp.toFixed(2)}` : ''}`);
}
console.log('\nToate perechile de obstacole (sus / jos) din dreptul traseului navei:');
for (const p of pairList) {
  const ok = !p.hazard || p.minRoom >= SHIP_ROOM_TARGET - 0.05 ? '  ' : '⚠ ';
  console.log(`${ok} x ${pad(p.x0.toFixed(1) + '–' + p.x1.toFixed(1), 12)} ${pad(p.above + ' / ' + p.below, 40)} culoar min ${p.minRoom.toFixed(2)}, traseul la ≥ ${Math.min(p.minDistUp, p.minDistDown).toFixed(2)}${p.hazard ? '' : ' (doar blocuri/podea/tavan: se poate aluneca)'}`);
}
if (waveSamples.length) {
  console.log('\nSecțiunea val — schimbările de direcție (fereastra = cât de devreme … târziu poate fi făcută schimbarea):');
  for (const w of waveTurns) {
    const ok = w.windowMs >= WAVE_WINDOW_TARGET ? '  ' : '⚠ ';
    console.log(`${ok}${pad(w.up ? '↗ sus' : '↘ jos', 7)} x=${pad(w.x.toFixed(2), 7)} y=${pad(w.y.toFixed(2), 6)} fereastră ${pad(w.windowMs + ' ms', 8)} (${Math.round(w.lo * MS)} … +${Math.round(w.hi * MS)} ms)${w.gapMs != null ? `, la ${w.gapMs} ms după precedenta` : ''}${w.capped ? ' (plafonat)' : ''}`);
  }
  console.log('Perechile de obstacole (sus / jos) din dreptul traseului valului:');
  for (const p of wavePairs) {
    const ok = !p.hazard || p.minRoom >= WAVE_ROOM_TARGET - 0.05 ? '  ' : '⚠ ';
    console.log(`${ok} x ${pad(p.x0.toFixed(1) + '–' + p.x1.toFixed(1), 12)} ${pad(p.above + ' / ' + p.below, 40)} culoar min ${p.minRoom.toFixed(2)}${p.walled ? ` (real ${p.minPerp.toFixed(2)})` : ''}, traseul la ≥ ${Math.min(p.minDistUp, p.minDistDown).toFixed(2)}${p.hazard ? '' : ' (doar blocuri/podea/tavan)'}`);
  }
  if (waveWallPairs.length) console.log(`Val printre pereți: culoar vertical min ${waveMinWallClearance.toFixed(2)} (țintă ≥ ${WAVE_ROOM_TARGET}), spațiu real (perpendicular) min ${waveMinPerpClearance.toFixed(2)} (țintă ≥ ${WAVE_PERP_TARGET})`);
  console.log(`Val: ${waveTurns.length} schimbări de direcție, fereastra minimă ${waveMinWindowMs} ms (țintă ≥ ${WAVE_WINDOW_TARGET} ms), cel mai scurt timp între două schimbări ${waveMinTurnGapMs} ms; culoar min (cu țepi) ${waveMinClearance == null ? '—' : waveMinClearance.toFixed(2)} blocuri (țintă ≥ ${WAVE_ROOM_TARGET}), cu tot cu blocurile ${waveMinClearanceAll.toFixed(2)}; traseul trece la min ${waveMinDist.toFixed(2)} de un obstacol`);
}
console.log(`\nshipMinClearance (cu țepi): ${shipMinClearance.toFixed(2)} blocuri (țintă ≥ ${SHIP_ROOM_TARGET}); cu tot cu culoarele dintre blocuri: ${shipMinClearanceAll.toFixed(2)}; traseul trece la min ${shipMinDist.toFixed(2)} de un obstacol`);
console.log(`Pante impuse de geometrie: urcare ${needUp.v.toFixed(2)} b/s (limită ${C.SHIP_VMAX_UP}, x ${(needUp.x0 || 0).toFixed(1)}→${(needUp.x1 || 0).toFixed(1)}), coborâre ${needDown.v.toFixed(2)} b/s (limită ${C.SHIP_VMAX_DOWN}, x ${(needDown.x0 || 0).toFixed(1)}→${(needDown.x1 || 0).toFixed(1)}); traseul folosește max +${vyUsedUp.toFixed(2)} / −${vyUsedDown.toFixed(2)}`);
console.log(`\nScris: ${solRel} (${(out.length / 1024).toFixed(0)} KB)${partial ? ' — PARȚIAL (UNTIL/START)' : ''}`);
return true;
}

if (require.main === module) main();
module.exports = { analyze };
