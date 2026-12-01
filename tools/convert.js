// Conversia transcriere (pixeli din poză) -> obiecte de joc (blocuri). Folosită de tools/build_level.js (Node)
// și de tools/tracer.html (în browser, prin <script src>): de aceea e un fișier simplu, fără require.
//   TudashConvert.build(T, opts)     -> { objects, removed }   (T = transcrierea, opts = exporturile din mods.js)
//   TudashConvert.finishXOf(T, opts) -> finishX
// Detaliile pașilor: comentariul de la începutul lui tools/build_level.js.
(function (root) {
'use strict';
const r05 = (v) => Math.round(v * 2) / 2;
const r2 = (v) => Math.round(v * 100) / 100;

// ───────────── conversia ─────────────
// build(T, opts) — T = transcrierea, opts = exporturile din mods.js ({ mods, shipBounds, extraX, ... }).
function build(T, opts) {
  const MODS = opts.mods || {};
  const extraX = opts.extraX || {};
  const CEIL = (opts.shipBounds || { ceiling: 10 }).ceiling;
  const conv = (imgId, px, py) => {
    const b = T.toBlocks(imgId, px, py);
    b.x += extraX[imgId] || 0;
    return b;
  };
  const isShipSheet = (imgId) => (T.image(imgId) || {}).mode === 'ship';

  const blocks = [];   // blocurile convertite (pentru lipirea țepilor)
  const out = [];
  const removed = [];

  // 1) blocuri, platforme, portaluri
  for (const o of T.objects) {
    if (o.kind === 'block' || o.kind === 'portal' || o.kind === 'slab') {
      let x0, x1, y0, y1;
      if (o.kind === 'slab') {
        const a = conv(o.img, o.x1, o.y), c = conv(o.img, o.x2, o.y);
        x0 = r05(a.x); x1 = r05(c.x); y1 = r05(a.y); y0 = y1 - 0.5;
      } else {
        const a = conv(o.img, o.x1, o.y2), c = conv(o.img, o.x2, o.y1);
        x0 = r05(a.x); x1 = r05(c.x); y0 = r05(a.y); y1 = r05(c.y);
        if (isShipSheet(o.img) && c.y >= CEIL - 0.8) y1 = CEIL;   // lipit de tavanul navei
        if (x1 - x0 < 0.5) { const m = (a.x + c.x) / 2; x0 = r05(m - 0.25); x1 = x0 + 0.5; }
        if (y1 - y0 < 0.5) { const m = (a.y + c.y) / 2; y0 = r05(m - 0.25); y1 = y0 + 0.5; }
      }
      if (o.kind === 'portal' && o.mode === 'finish') {
        removed.push({ src: o.id, reason: 'Golul porții finale nu e un obiect: finalul nivelului este finishX = marginea lui din dreapta.' });
        continue;
      }
      const ob = o.kind === 'portal'
        ? { id: o.id, type: 'portal', x: x0, y: y0, w: x1 - x0, h: y1 - y0, mode: o.mode, src: o.id }
        : { id: o.id, type: 'block', x: x0, y: y0, w: x1 - x0, h: y1 - y0, src: o.id };
      if (o.kind === 'slab') ob.slab = true;
      out.push(ob);
      if (ob.type === 'block') blocks.push(ob);
    }
  }
  // 2) țepi, orburi, pad-uri, decor
  for (const o of T.objects) {
    if (o.kind === 'spikes' && (o.dir === 'left' || o.dir === 'right')) {
      // țepi laterali: șirul e vertical (y1..y2 în px), baza pe peretele de la basePx, vârfurile la tipPx
      const a = conv(o.img, o.basePx, Math.max(o.y1, o.y2)), c = conv(o.img, o.tipPx, Math.min(o.y1, o.y2));
      const span = c.y - a.y, cy = (a.y + c.y) / 2;
      const small = Math.abs(c.x - a.x) < 0.6;
      const sw = small ? 0.5 : 1;
      // peretele: fața stângă (țepi spre stânga) / dreaptă (spre dreapta) a unui bloc de lângă bază
      const wall = blocks.find((b) => Math.abs((o.dir === 'left' ? b.x : b.x + b.w) - a.x) < 0.6 && b.y < cy && cy < b.y + b.h);
      let n = Math.max(1, Math.round(span));
      let y0 = r05(cy - n / 2);
      let base = r05(a.x);
      if (wall) {
        base = o.dir === 'left' ? wall.x : wall.x + wall.w;
        n = Math.max(1, Math.min(n, Math.floor(wall.h)));   // nu mai lung decât peretele
        y0 = Math.min(wall.y + wall.h - n, Math.max(wall.y, r05(cy - n / 2)));
      }
      for (let i = 0; i < n; i++) {
        const ob = { id: n === 1 ? o.id : `${o.id}_${i + 1}`, type: 'spike', x: o.dir === 'left' ? base - sw : base, y: y0 + i, dir: o.dir, src: o.id };
        if (small) ob.small = true;
        out.push(ob);
      }
    } else if (o.kind === 'spikes') {
      const a = conv(o.img, o.x1, o.basePy), c = conv(o.img, o.x2, o.tipPy);
      const span = c.x - a.x, cx = (a.x + c.x) / 2;
      const small = Math.abs(c.y - a.y) < 0.6;
      const inside = (b, x) => b.x < x && x < b.x + b.w;
      let n = Math.max(1, Math.round(span));
      // un singur vârf desenat pe un stâlp: nu mai lat decât stâlpul
      if (o.count === 1) {
        const sup = blocks.find((b) => inside(b, cx) && Math.abs((o.dir === 'up' ? b.y + b.h : b.y) - a.y) < 0.45);
        if (sup) n = Math.max(1, Math.min(n, Math.floor(sup.w)));
      }
      const x0 = r05(cx - n / 2);
      for (let i = 0; i < n; i++) {
        const xc = x0 + i + 0.5;
        // fiecare țep se lipește de suprafața de sub / de deasupra lui (ex. țepii de sub scări)
        let base;
        if (o.dir === 'up') {
          const tops = blocks.filter((b) => b.x < xc + 0.5 && xc - 0.5 < b.x + b.w && Math.abs(b.y + b.h - a.y) <= 1.6 && b.y <= a.y + 0.2).map((b) => b.y + b.h);
          base = tops.length ? Math.max(...tops) : a.y < 0.45 ? 0 : r05(a.y);
        } else {
          const bots = blocks.filter((b) => b.x < xc + 0.5 && xc - 0.5 < b.x + b.w && Math.abs(b.y - a.y) <= 1.6 && b.y + b.h >= a.y - 0.2).map((b) => b.y);
          base = bots.length ? Math.min(...bots) : (isShipSheet(o.img) && a.y >= CEIL - 0.8) ? CEIL : r05(a.y);
        }
        const ob = { id: n === 1 ? o.id : `${o.id}_${i + 1}`, type: 'spike', x: x0 + i,
          y: o.dir === 'up' ? base : base - (small ? 0.5 : 1), dir: o.dir, src: o.id };
        if (small) ob.small = true;
        const dup = out.find((q) => q.type === 'spike' && q.x === ob.x && q.y === ob.y && q.dir === ob.dir);
        if (dup) { removed.push({ src: o.id, id: ob.id, reason: `Conversie: ar fi căzut exact peste ${dup.id}.` }); continue; }
        out.push(ob);
      }
    } else if (o.kind === 'orb') {
      const a = conv(o.img, o.cx, o.cy);
      out.push({ id: o.id, type: 'orb', x: r05(a.x), y: r05(a.y), color: 'yellow', src: o.id });
    } else if (o.kind === 'pad') {
      const a = conv(o.img, o.x1, 0), c = conv(o.img, o.x2, 0);
      out.push({ id: o.id, type: 'pad', x: r05((a.x + c.x) / 2 - 0.5), y: 0, w: 1, src: o.id });
    } else if (o.kind === 'line') {
      const d = { id: o.id, type: 'deco', points: o.points.map(([px, py]) => { const b = conv(o.img, px, py); return [r2(b.x), r2(b.y)]; }), src: o.id };
      if (o.fill) d.fill = o.fill;   // 'up' | 'down' | 'none' (vezi docs/SPEC.md)
      if (o.style) d.style = o.style;   // 'chain' = lanț din zale (doar desen, vezi docs/SPEC.md)
      out.push(d);
    } else if (o.kind === 'wall') {
      // perete poligonal (închis): punctele se convertesc ca la decor, fără alinierea la 0.5 — muchiile oblice rămân oblice
      const w = { id: o.id, type: 'wall', points: o.points.map(([px, py]) => { const b = conv(o.img, px, py); return [r2(b.x), r2(b.y)]; }), src: o.id };
      if (o.skin) w.skin = o.skin;   // 'snake' = corp de șarpe (doar aspectul; vezi docs/SPEC.md)
      out.push(w);
    }
  }

  // 3) modificările
  const used = new Set();
  const objects = [];
  for (const ob of out) {
    const m = MODS[ob.id] || MODS[ob.src];
    if (!m) { objects.push(ob); continue; }
    used.add(MODS[ob.id] ? ob.id : ob.src);
    if (m.remove) { removed.push({ src: ob.src, id: ob.id, reason: m.remove }); continue; }
    const orig = {};
    for (const k of ['x', 'y', 'w', 'h']) if (k in ob) orig[k] = ob[k];
    const nb = Object.assign({}, ob);
    if (ob.points) {
      // decorul și pereții n-au x/y: dx/dy mută toate punctele (set: { points } le înlocuiește)
      orig.points = ob.points;
      nb.points = ob.points.map(([x, y]) => [r2(x + (m.dx || 0)), r2(y + (m.dy || 0))]);
    } else {
      if (m.dx) nb.x = r2(nb.x + m.dx);
      if (m.dy) nb.y = r2(nb.y + m.dy);
    }
    if (m.set) Object.assign(nb, m.set);
    if (m.dh) nb.h = r2(nb.h + m.dh);
    nb.mod = m.mod;
    nb.orig = orig;
    objects.push(nb);
  }
  // obiectele adăugate (nu sunt în desen): intrările MODS cu `add` = obiectul de joc (fără id), cheia = id-ul lui
  for (const [k, m] of Object.entries(MODS)) {
    if (!m.add) continue;
    if (out.some((o) => o.id === k)) throw new Error('MODS: obiectul adăugat ' + k + ' are id-ul unui obiect din desen');
    if (!m.mod) throw new Error('MODS: obiectul adăugat ' + k + ' n-are `mod` (explicația)');
    objects.push(Object.assign({ id: k }, m.add, { src: null, mod: m.mod }));
    used.add(k);
  }
  for (const k of Object.keys(MODS)) if (!used.has(k)) throw new Error('MODS: cheie nefolosită ' + k);
  // un țep care (după conversie / modificări) ar sta în interiorul unui bloc nu are sens: îl scoatem
  const solid = objects.filter((o) => o.type === 'block');
  for (let i = objects.length - 1; i >= 0; i--) {
    const ob = objects[i];
    if (ob.type !== 'spike') continue;
    const side = ob.dir === 'left' || ob.dir === 'right';
    const sw = side && ob.small ? 0.5 : 1, sh = !side && ob.small ? 0.5 : 1;
    const b = solid.find((b) => b.x < ob.x + sw && ob.x < b.x + b.w && b.y < ob.y + sh && ob.y < b.y + b.h);
    if (b) { removed.push({ src: ob.src, id: ob.id, reason: `Conversie: ar fi stat în interiorul blocului ${b.id}.` }); objects.splice(i, 1); }
  }

  // ordinea: după x (pereții: după cel mai din stânga punct), decorul la final
  const sortX = (o) => (o.type === 'wall' && o.points ? Math.min(...o.points.map((p) => p[0])) : o.x || 0);
  objects.sort((p, q) => (p.type === 'deco') - (q.type === 'deco') || sortX(p) - sortX(q));
  return { objects, removed };
}

function finishXOf(T, opts) {
  if (opts.finishX != null) return opts.finishX;
  const f = T.objects.filter((o) => o.kind === 'portal' && o.mode === 'finish');
  if (f.length !== 1) throw new Error(`transcrierea trebuie să aibă exact un obiect {kind:'portal', mode:'finish'} (are ${f.length}) sau mods.js să dea finishX`);
  return Math.round(T.toBlocks(f[0].img, f[0].x2, 0).x + ((opts.extraX || {})[f[0].img] || 0));
}

const TudashConvert = { build, finishXOf, r05, r2 };
root.TudashConvert = TudashConvert;
if (typeof module !== 'undefined' && module.exports) module.exports = TudashConvert;
})(typeof window !== 'undefined' ? window : globalThis);
