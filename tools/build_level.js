// node tools/build_level.js  ->  scrie level/level.js din level/transcription.js + tabelul MODS de mai jos.
//
// Pașii:
//  1) conversia fidelă: fiecare obiect din transcriere -> blocuri de joc (toBlocks), cu poziții
//     aliniate la o grilă de 0.5 bloc; grupurile de țepi devin celule de 1 bloc (round(lățime));
//     țepii se lipesc de suprafața pe care stau / de care atârnă.
//  2) modificările de jucabilitate (MODS) — fiecare obiect schimbat primește `mod` (RO) și `orig`.
'use strict';
const fs = require('fs');
const path = require('path');
const T = require('../level/transcription.js');

const r05 = (v) => Math.round(v * 2) / 2;
const r2 = (v) => Math.round(v * 100) / 100;
const CEIL = 10;

// ───────────── MODIFICĂRI DE JUCABILITATE ─────────────
// cheie = id de obiect din level (ex. 'i1_s4_1') SAU id din transcriere (se aplică tuturor celulelor).
//   dx, dy      deplasare (blocuri)
//   set         câmpuri suprascrise (x, y, w, h)
//   remove      motivul (obiectul trece în LEVEL.removed)
//   mod         explicația (RO)
const BASE_MODS = {};
const mods = (ids, m) => ids.forEach((id) => { BASE_MODS[id] = Object.assign({}, m); });

// ── secțiunea CUB (desenul 1) ──
// pad → șirul de țepi → orb 1 → orb 2 → platforma lungă: saltul de pe pad (~6.3 blocuri lungime) nu ajungea
// la orbul 1 destul de sus pentru restul lanțului
mods(['i1_pad'], { dx: 1.5, mod: 'Pad-ul mutat cu 1.5 la dreapta, lipit de șirul de țepi: altfel saltul de pe pad nu ajungea la orbul 1.' });
mods(['i1_s2'], { dx: 1, mod: 'Șirul de țepi de după pad mutat cu 1 la dreapta, împreună cu pad-ul.' });
mods(['i1_orb1'], { set: { x: 26.5, y: 2 }, mod: 'Orbul 1 mutat cu 1.5 la stânga și 1 mai sus, ca saltul de pe pad să treacă prin el destul de sus pentru orbul 2.' });
mods(['i1_orb2'], { set: { x: 30, y: 3.5 }, mod: 'Orbul 2 mutat cu 1 la stânga și 0.5 mai sus: din poziția desenată cubul nu ajungea pe platforma lungă.' });
// orbul 3 → T 1 → T 2 → platforma din dreapta
mods(['i1_s3_6'], { remove: 'Ultimul țep de pe stâlpul T 1: după orbul 3 cubul aterizează pe capătul barei T 1 și are nevoie de un pic de loc ca să sară pe T 2.' });
mods(['i1_s4'], { remove: 'Țepii mici din stânga lui T 2 (un țep după conversie): erau exact unde aterizează cubul, iar săritura peste ei devenea imposibilă.' });
mods(['i1_s5'], { dx: 0.5, mod: 'Țepii din dreapta lui T 2 mutați cu 0.5 la dreapta, ca săritura peste ei să ajungă comod pe platforma din dreapta (fereastra era ~40 ms).' });
mods(['i1_slab2'], { set: { x: 64.5, w: 9 }, mod: 'Platforma din dreapta prelungită cu 0.5 spre stânga, pentru aterizarea de pe T 2.' });
// capătul: țepii de la capătul platformei + țepii de la baza treptei + poarta (fereastra era ~50 ms)
mods(['i1_slab3', 'i1_s8'], { dy: -0.5, mod: 'Coborât cu 0.5: săritura peste țepii de la capătul platformei și cei de la baza treptei era prea strâmtă (~50 ms).' });
mods(['i1_step'], { set: { y: 3, h: 2 }, mod: 'Treapta prelungită cu 0.5 în jos, până la platforma de jos coborâtă.' });
mods(['i1_gateBottom'], { set: { h: 3 }, mod: 'Partea de jos a porții coborâtă cu 0.5, la nivelul platformei de jos coborâte.' });
mods(['i1_portal'], { set: { y: 3, h: 2.5 }, mod: 'Golul porții (portalul spre navă) începe cu 0.5 mai jos, odată cu partea de jos a porții.' });

// ── secțiunea NAVĂ (desenul 2) ──
// stâlpul 2: vârful era la ~1.5 blocuri deasupra țepilor de podea (culoar 1.5 cu nava cu tot)
mods(['i2_p2b'], { set: { y: 5, h: 2.5 }, mod: 'Stâlpul 2 scurtat cu 1.5 jos: vârful lui era la ~1.5 blocuri de țepii de podea, iar nava trebuia apoi să urce brusc în tunel.' });
mods(['i2_p2tip'], { dy: 1.5, mod: 'Vârful stâlpului 2 ridicat cu 1.5 (împreună cu stâlpul).' });
// peretele de sus al tunelului + scara care urcă: tot peretele ridicat cu 1.5 (era la ~1.3 blocuri de peretele de jos)
mods(['i2_tu1', 'i2_tu2', 'i2_tu3', 'i2_tu4', 'i2_tuBand', 'i2_tu5', 'i2_tu6', 'i2_tu7', 'i2_tu8'],
  { dy: 1.5, mod: 'Peretele de sus al tunelului (cu scara lui) ridicat cu 1.5: tunelul era aproape închis (~0.7 blocuri liber pentru navă).' });
mods(['i2_tu9'], { set: { y: 9, h: 1 }, mod: 'Ultima treaptă a scării ridicată cu 1.5 ca restul peretelui (tăiată la tavan).' });
mods(['i2_tuSpikes', 'i2_tuSpikes2'], { dy: 1.5, mod: 'Țepii de sub peretele de sus ridicați cu 1.5, împreună cu peretele.' });
// stâlpii din podea de la ieșirea din tunel: vârfurile atingeau scara de deasupra
mods(['i2_P1'], { set: { h: 2.5 }, mod: 'Stâlpul 1 coborât cu 1: culoarul care urcă spre dreapta era închis.' });
mods(['i2_P1tip'], { dy: -1, mod: 'Vârful stâlpului 1 coborât cu 1 (cu stâlpul).' });
mods(['i2_P2'], { set: { h: 3 }, mod: 'Stâlpul 2 din podea coborât cu 2: vârful lui intra în scara de deasupra.' });
mods(['i2_P2tip'], { dy: -2, mod: 'Vârfurile stâlpului 2 coborâte cu 2 (cu stâlpul).' });
mods(['i2_P3'], { set: { h: 4 }, mod: 'Stâlpul 3 coborât cu 1: culoarul care urcă era prea strâmt.' });
mods(['i2_P3tip'], { dy: -1, mod: 'Vârful stâlpului 3 coborât cu 1 (cu stâlpul).' });
mods(['i2_P3arm', 'i2_P3post', 'i2_P3postTip'], { dy: -1.5, mod: 'Brațul stâlpului 3 coborât cu 1.5: vârful lui era la ~0.9 blocuri de țepii blocului din tavan.' });
// cupa: vârfurile ei erau la ~1.4 blocuri de țepii mari din tavan
mods(['i2_cupStem'], { set: { h: 4 }, mod: 'Piciorul cupei scurtat cu 1.5 (cupa coborâtă).' });
mods(['i2_cupBar', 'i2_cupL', 'i2_cupR', 'i2_cupLtip', 'i2_cupRtip'], { dy: -1.5, mod: 'Cupa coborâtă cu 1.5: între vârfurile ei și țepii din tavan nava nu încăpea (~0.9 liber), iar coborârea de după ea spre dinți era prea abruptă.' });
// structura mare atârnată: dinții erau la ~1–1.5 blocuri de țepii de podea
mods(['i2_hCol'], { set: { y: 7, h: 3 }, mod: 'Structura atârnată ridicată cu 0.5 (coloana scurtată la tavan).' });
mods(['i2_hBox'], { dy: 1, mod: 'Cutiuța din stânga structurii atârnate ridicată cu 1: coborârea abruptă de după cupă trecea razant pe sub ea.' });
mods(['i2_hT1', 'i2_hT1tip', 'i2_hBody', 'i2_hT2', 'i2_hT2tip'], { dy: 0.5, mod: 'Structura atârnată ridicată cu 0.5, ca nava să treacă pe sub dinți.' });
mods(['i2_hT3'], { set: { y: 4.5, h: 1.5 }, mod: 'Dintele 3 (cel mai lung) scurtat cu 1.5: vârful lui era la ~1 bloc de țepii de podea și mai jos decât vârful U-ului de imediat după el.' });
mods(['i2_hT3tip'], { dy: 1.5, mod: 'Vârful dintelui 3 ridicat cu 1.5 (cu dintele).' });
mods(['i2_uL', 'i2_uLtip'], { dx: 0.5, mod: 'Marginea stângă a U-ului mutată cu 0.5 la dreapta: vârful ei era chiar sub dintele 3 (culoar ~0.2).' });
// poarta finală: golul desenat are ~1.8 blocuri; cu nava (0.6) rămânea prea puțin
mods(['i2_gateBottom'], { set: { h: 4.5 }, mod: 'Partea de jos a porții finale coborâtă cu 0.5 (golul porții lărgit la 2.5).' });
mods(['i2_gateTop'], { set: { y: 7, h: 3 }, mod: 'Partea de sus a porții finale ridicată cu 0.5 (golul porții lărgit la 2.5).' });

// spațiu orizontal suplimentar adăugat între cele două desene (blocuri)
const IMG2_EXTRA_X = 0;

// ───────────── conversia ─────────────
function conv(imgId, px, py) {
  const b = T.toBlocks(imgId, px, py);
  if (imgId === 'img2') b.x += IMG2_EXTRA_X;
  return b;
}

function build(MODS = BASE_MODS) {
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
        if (o.img === 'img2' && c.y >= CEIL - 0.8) y1 = CEIL;   // lipit de tavanul navei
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
    if (o.kind === 'spikes') {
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
          base = bots.length ? Math.min(...bots) : (o.img === 'img2' && a.y >= CEIL - 0.8) ? CEIL : r05(a.y);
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
      out.push({ id: o.id, type: 'deco', points: o.points.map(([px, py]) => { const b = conv(o.img, px, py); return [r2(b.x), r2(b.y)]; }), src: o.id });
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
    if (m.dx) nb.x = r2(nb.x + m.dx);
    if (m.dy) nb.y = r2(nb.y + m.dy);
    if (m.set) Object.assign(nb, m.set);
    if (m.dh) nb.h = r2(nb.h + m.dh);
    nb.mod = m.mod;
    nb.orig = orig;
    objects.push(nb);
  }
  for (const k of Object.keys(MODS)) if (!used.has(k)) throw new Error('MODS: cheie nefolosită ' + k);
  // un țep care (după conversie / modificări) ar sta în interiorul unui bloc nu are sens: îl scoatem
  const solid = objects.filter((o) => o.type === 'block');
  for (let i = objects.length - 1; i >= 0; i--) {
    const ob = objects[i];
    if (ob.type !== 'spike') continue;
    const sh = ob.small ? 0.5 : 1;
    const b = solid.find((b) => b.x < ob.x + 1 && ob.x < b.x + b.w && b.y < ob.y + sh && ob.y < b.y + b.h);
    if (b) { removed.push({ src: ob.src, id: ob.id, reason: `Conversie: ar fi stat în interiorul blocului ${b.id}.` }); objects.splice(i, 1); }
  }

  // ordinea: după x, decorul la final
  objects.sort((p, q) => (p.type === 'deco') - (q.type === 'deco') || (p.x || 0) - (q.x || 0));
  return { objects, removed };
}

const NOTES = [
  'Conversia din pixeli: 44 px = 1 bloc pe verticală; pe orizontală desenele sunt întinse de 1.5× (29.33 px = 1 bloc), pentru că săriturile din desen sunt „înghesuite” față de cât de lung e un salt real (~4.6 blocuri).',
  'Am adăugat 10 blocuri de elan la început: jucătorul pornește de la x = 0, desenul 1 începe la x = 10, desenul 2 la x = 80.',
  'Pozițiile sunt aliniate la o grilă de 0.5 bloc. Fiecare grup de țepi desenați devine round(lățime în blocuri) țepi de câte 1 bloc (țepii copilului sunt mai înguști decât un bloc); țepii desenați mai mici de ~0.6 bloc sunt „small”.',
  'Platformele desenate ca linie („slab”) sunt blocuri subțiri de 0.5, cu fața de sus pe linie.',
  'În secțiunea navă tavanul este solid la y = 10 (shipBounds); obiectele atârnate de tavanul desenat (care e la 9.3–10.1) sunt lipite de y = 10.',
  'Golul porții din desenul 1 este portalul spre navă; golul porții finale din desenul 2 este finalul (finishX = 149, marginea lui din dreapta).',
  'Liniile de tavan / dealuri sunt doar decor.',
  'Modificările de jucabilitate (cât mai mici) sunt marcate pe fiecare obiect cu `mod` (de ce) și `orig` (geometria fidelă); obiectele scoase sunt în `removed`. Verificat cu node tools/solve.js (fereastra fiecărei apăsări din cub ≥ 80 ms, culoar liber pentru navă ≥ 1.8 blocuri).',
];

function makeLevel(MODS = BASE_MODS) {
  const { objects, removed } = build(MODS);
  const finishX = Math.round(T.toBlocks('img2', 2020, 0).x + IMG2_EXTRA_X);
  const notes = NOTES.slice();
  if (IMG2_EXTRA_X) notes.push(`Am lăsat ${IMG2_EXTRA_X} blocuri în plus între cele două desene (erau foi separate), ca nava să aibă loc să se stabilizeze.`);
  return { name: 'Nivelul din desen', speed: 10.386, startX: 0, finishX, shipBounds: { floor: 0, ceiling: 10 }, objects, removed, notes };
}

function main() {
  const { objects, removed, notes, finishX } = makeLevel();
  const lines = [];
  lines.push('// GENERAT de tools/build_level.js din level/transcription.js — nu edita de mână; modifică MODS acolo și rulează din nou.');
  lines.push('// Nivelul jucabil, în blocuri (vezi level/SPEC.md). Obiectele schimbate față de desen au `mod` (de ce) și `orig` (geometria fidelă).');
  lines.push('(function (root) {');
  lines.push('  const LEVEL = {');
  lines.push(`    name: 'Nivelul din desen',`);
  lines.push('    speed: 10.386,');
  lines.push('    startX: 0,');
  lines.push(`    finishX: ${finishX},`);
  lines.push('    shipBounds: { floor: 0, ceiling: 10 },');
  lines.push('    objects: [');
  for (const o of objects) lines.push('      ' + JSON.stringify(o) + ',');
  lines.push('    ],');
  lines.push('    removed: [');
  for (const o of removed) lines.push('      ' + JSON.stringify(o) + ',');
  lines.push('    ],');
  lines.push('    notes: [');
  for (const n of notes) lines.push('      ' + JSON.stringify(n) + ',');
  lines.push('    ],');
  lines.push('  };');
  lines.push('  root.LEVEL = LEVEL;');
  lines.push("  if (typeof module !== 'undefined' && module.exports) module.exports = LEVEL;");
  lines.push("})(typeof window !== 'undefined' ? window : globalThis);");
  fs.writeFileSync(path.join(__dirname, '..', 'level', 'level.js'), lines.join('\n') + '\n');
  console.log(`level/level.js: ${objects.length} obiecte, ${removed.length} scoase, ${objects.filter((o) => o.mod).length} modificate`);
}

if (require.main === module) main();
module.exports = { build, makeLevel, BASE_MODS };
