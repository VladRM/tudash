// node tools/check.js — verifică toate nivelurile, fără să scrie nimic (ieșire cu cod 1 dacă e vreo problemă).
// Rulat și în CI (.github/workflows/check.yml). Pentru fiecare folder din levels/:
//   a) level.js e la zi: îl reconstruim în memorie (makeLevel din tools/build_level.js) și îl comparăm cu cel de pe disc;
//   b) solution.js există (nivelurile publicate) și levelHash = amprenta nivelului + fizicii de acum (tools/levels.js);
//   c) soluția chiar termină nivelul: apăsările (holds) trec prin engine/physics.js step(), exact ca în demo-ul jocului;
//   d) pozele din transcription.js (images[].src) există;
//   e) levels/index.js și blocul de niveluri din index.html sunt exact ce ar scrie registrul (tools/levels.js);
//   f) fiecare intrare din MODS are explicația (`mod` sau `remove`), iar theme.js (dacă există) se încarcă.
// Ciornele (order: null): doar ce se aplică (fără soluție / demo); o ciornă care nu se poate construi încă nu e o problemă.
'use strict';
const fs = require('fs');
const path = require('path');
const L = require('./levels.js');
const { makeLevel } = require('./build_level.js');
const P = require(path.join(L.ROOT, 'engine', 'physics.js'));

function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return Number.isNaN(a) && Number.isNaN(b);
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a).filter((k) => a[k] !== undefined), kb = Object.keys(b).filter((k) => b[k] !== undefined);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && deepEqual(a[k], b[k]));
}
// prima diferență, pentru mesaj (cale de tip objects[12].x)
function firstDiff(a, b, p = '') {
  if (deepEqual(a, b)) return null;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return p || '(rădăcină)';
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const d = firstDiff(a[k], b[k], Array.isArray(a) ? `${p}[${k}]` : p ? `${p}.${k}` : k);
    if (d) return d;
  }
  return p || '(rădăcină)';
}

// demo-ul: butonul e ținut la pasul i dacă i ∈ [start, end) pentru un interval din holds (ca inputFor din game/main.js)
function replay(LEVEL, holds) {
  const sim = P.create(LEVEL);
  let s = P.initialState(LEVEL), h = 0;
  const maxStep = (holds.length ? holds[holds.length - 1][1] : 0) + 240 * 120;
  while (!s.dead && !s.won && s.step < maxStep) {
    const i = s.step;
    while (h < holds.length && holds[h][1] <= i) h++;
    s = P.step(sim, s, h < holds.length && holds[h][0] <= i);
  }
  return s;
}

function checkLevel(e) {
  const { slug } = e;
  const ok = [], bad = [], info = [];
  const rel = (f) => `levels/${slug}/${f}`;

  // f) explicațiile din MODS (+ theme.js)
  let mods = null;
  try { mods = L.loadMods(slug); } catch (err) { bad.push(`mods.js nu se poate încărca: ${err.message}`); }
  if (mods) {
    const entries = Object.entries(mods.mods || {});
    const txt = (v) => typeof v === 'string' && v.trim() !== '';
    const missing = entries.filter(([, m]) => !(txt(m.remove) || txt(m.mod))).map(([k]) => k);
    const addNoMod = entries.filter(([, m]) => m.add && !txt(m.mod)).map(([k]) => k);
    if (missing.length) bad.push(`MODS fără explicație (\`mod\` sau \`remove\`): ${missing.join(', ')}`);
    if (addNoMod.length) bad.push(`MODS cu \`add\` dar fără \`mod\`: ${addNoMod.join(', ')}`);
    if (!missing.length && !addNoMod.length) ok.push(`${entries.length} modificări explicate`);
  }
  if (L.hasFile(slug, 'theme.js')) {
    try {
      const T = require(L.levelFile(slug, 'theme.js'));
      if (!T || typeof T !== 'object') bad.push('theme.js nu exportă o temă');
    } catch (err) { bad.push(`theme.js nu se poate încărca: ${err.message}`); }
  }

  // d) desenele
  let T = null;
  try { T = L.loadTranscription(slug); } catch (err) { bad.push(`transcription.js nu se poate încărca: ${err.message}`); }
  if (T) {
    const srcs = (T.images || []).map((im) => im.src);
    const lost = srcs.filter((s) => !s || !fs.existsSync(path.join(L.ROOT, s)));
    if (lost.length) bad.push(`lipsesc desenele: ${lost.join(', ')}`);
    else ok.push(`${srcs.length} desene`);
    if (T.slug !== slug) bad.push(`transcription.js are slug: ${JSON.stringify(T.slug)} (folderul e ${slug})`);
  }

  // a) level.js la zi
  let LEVEL = null;
  const problem = L.buildProblem(slug);
  if (problem) {
    if (e.draft) info.push(`încă nu se poate construi: ${problem}`);
    else bad.push(`nu se poate construi: ${problem}`);
  } else {
    let want = null;
    try { want = makeLevel(slug); } catch (err) {
      if (e.draft) info.push(`încă nu se poate construi: ${err.message}`); else bad.push(`build eșuează: ${err.message}`);
    }
    if (want) {
      if (!L.hasFile(slug, 'level.js')) {
        if (e.draft) info.push('level.js încă negenerat'); else bad.push(`lipsește ${rel('level.js')} (node tools/build_level.js ${slug})`);
      } else {
        try { LEVEL = L.loadLevel(slug); } catch (err) { bad.push(`level.js nu se poate încărca: ${err.message}`); }
        if (LEVEL) {
          const d = firstDiff(want, LEVEL);
          if (d) bad.push(`level.js nu e la zi (diferă la ${d}): node tools/build_level.js ${slug}`);
          else ok.push('level.js la zi');
        }
      }
    }
  }

  // b) + c) soluția (doar nivelurile publicate)
  if (!e.draft && LEVEL) {
    if (!L.hasFile(slug, 'solution.js')) bad.push(`lipsește ${rel('solution.js')} (node tools/solve.js ${slug})`);
    else {
      let S = null;
      try { S = L.loadSolution(slug); } catch (err) { bad.push(`solution.js nu se poate încărca: ${err.message}`); }
      if (S) {
        const hash = L.levelHash(LEVEL);
        if (S.levelHash !== hash) bad.push(`solution.js nu e la zi (levelHash ${S.levelHash}, acum ${hash}): node tools/solve.js ${slug}`);
        else ok.push('soluție la zi');
        if (S.fps !== P.CONST.FPS) bad.push(`solution.js e pentru ${S.fps} Hz, fizica are ${P.CONST.FPS} Hz`);
        const end = replay(LEVEL, S.holds || []);
        if (end.won && end.x >= LEVEL.finishX) ok.push(`demo terminat în ${end.step} pași (${(end.step / P.CONST.FPS).toFixed(2)} s)`);
        else bad.push(`demo-ul NU termină nivelul: ${end.dead ? 'moare' : 'se oprește'} la x = ${end.x.toFixed(2)} (pasul ${end.step}, finishX = ${LEVEL.finishX})`);
      }
    }
  }
  return { ok, bad, info };
}

function main() {
  const reg = L.registry();
  let problems = 0;
  console.log('Verificarea nivelurilor (nu scrie nimic):\n');
  if (!reg.length) { console.log('✘ niciun nivel în levels/'); problems++; }

  // ordinea: două niveluri publicate cu același `order` => ordine ambiguă
  const byOrder = {};
  for (const e of reg) if (!e.draft) (byOrder[e.order] = byOrder[e.order] || []).push(e.slug);

  for (const e of reg) {
    const r = checkLevel(e);
    const dup = !e.draft && byOrder[e.order].length > 1;
    if (dup) r.bad.push(`același order (${e.order}) ca ${byOrder[e.order].filter((s) => s !== e.slug).join(', ')}`);
    const title = e.draft ? `${e.slug} (ciornă)` : `${e.slug} („${e.name}”, order ${e.order})`;
    console.log(`${r.bad.length ? '✘' : '✔'} ${title}: ${r.ok.join(' · ') || '—'}`);
    for (const m of r.info) console.log(`    · ${m}`);
    for (const m of r.bad) console.log(`    ✘ ${m}`);
    problems += r.bad.length;
  }

  // e) registrul
  let files = [];
  try { files = L.registryFiles(); } catch (err) { console.log(`\n✘ registrul: ${err.message}`); problems++; }
  const stale = files.filter((f) => f.want !== f.have).map((f) => f.rel);
  if (files.length) {
    if (stale.length) { console.log(`\n✘ registrul nu e la zi: ${stale.join(', ')} (rulează node tools/build_level.js --all)`); problems += stale.length; }
    else console.log('\n✔ registrul la zi: levels/index.js, index.html');
  }

  console.log(problems ? `\n${problems} ${problems === 1 ? 'problemă' : 'probleme'}.` : '\nTotul e în regulă.');
  process.exit(problems ? 1 : 0);
}

if (require.main === module) main();
module.exports = { replay };
