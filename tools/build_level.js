// node tools/build_level.js <slug>   (sau --all)
//   -> scrie levels/<slug>/level.js din levels/<slug>/transcription.js + levels/<slug>/mods.js.
//
// Pașii:
//  1) conversia fidelă: fiecare obiect din transcriere -> blocuri de joc (toBlocks), cu poziții
//     aliniate la o grilă de 0.5 bloc; grupurile de țepi devin celule de 1 bloc (round(lățime));
//     țepii se lipesc de suprafața pe care stau / de care atârnă (țepii laterali, dir 'left' / 'right', de
//     peretele blocului de lângă ei); pe foile navă (images[].mode = 'ship') obiectele de lângă tavan se
//     lipesc de shipBounds.ceiling.
//  2) modificările de jucabilitate (mods.js → MODS) — fiecare obiect schimbat primește `mod` (RO) și `orig`;
//     obiectele adăugate (nedesenate, ex. portalurile spre val) vin din intrările MODS cu `add`.
//  3) finishX = marginea din dreapta a portalului {mode:'finish'} din transcriere (sau opțiunea finishX din mods.js).
//  4) numele afișat (LEVEL.name) = `title` din mods.js sau „Nivelul <locul în meniu>” (după `order`; vezi tools/levels.js).
// La final actualizează registrul nivelurilor (levels/index.js și blocul de niveluri din index.html).
//
// --all = toate folderele din levels/; ciornele care nu se pot construi încă (transcriere necalibrată / goală)
// sunt sărite cu un mesaj. Cu un slug dat explicit, un nivel care nu se poate construi e o eroare.
//
// Nimic din acest fișier nu e specific unui nivel: tot ce ține de un nivel e în levels/<slug>/.
'use strict';
const fs = require('fs');
const L = require('./levels.js');
const { build, finishXOf } = require('./convert.js');   // conversia propriu-zisă (comună cu tools/tracer.html)

// makeLevel(slug[, modsOverride]) — nivelul complet (obiect), fără să scrie nimic.
function makeLevel(slug, modsOverride) {
  const T = L.loadTranscription(slug);
  const opts = L.loadMods(slug);
  const MODS = modsOverride || opts.mods || {};
  const { objects, removed } = build(T, Object.assign({}, opts, { mods: MODS }));
  const notes = (opts.notes || []).slice();
  // nota automată pentru fiecare extraX; mods.js o poate înlocui: extraXNotes: { img2: 'text' } (sau false = fără notă),
  // ori extraXNotes: false pentru toate (ex. când extraX doar mută o foaie, iar notele generale explică de ce)
  const xn = opts.extraXNotes;
  for (const [imgId, n] of Object.entries(opts.extraX || {})) {
    if (!n || xn === false) continue;
    const custom = xn && Object.prototype.hasOwnProperty.call(xn, imgId) ? xn[imgId] : undefined;
    if (custom === false) continue;
    notes.push(typeof custom === 'string' ? custom : `Am lăsat ${n} blocuri în plus înaintea foii ${imgId} (foile sunt separate), ca jucătorul să aibă loc să se stabilizeze.`);
  }
  return {
    slug, name: L.levelName(slug), speed: opts.speed != null ? opts.speed : 10.386, startX: opts.startX || 0,
    finishX: finishXOf(T, opts), shipBounds: opts.shipBounds || { floor: 0, ceiling: 10 }, objects, removed, notes,
  };
}

// textul fișierului levels/<slug>/level.js pentru nivelul lv
function levelSource(lv) {
  const slug = lv.slug;
  const q = (v) => JSON.stringify(v);
  const lines = [];
  lines.push(`// GENERAT de tools/build_level.js din levels/${slug}/transcription.js + levels/${slug}/mods.js — nu edita de mână; modifică mods.js și rulează din nou.`);
  lines.push('// Nivelul jucabil, în blocuri (vezi docs/SPEC.md). Obiectele schimbate față de desen au `mod` (de ce) și `orig` (geometria fidelă).');
  lines.push('(function (root) {');
  lines.push('  const LEVEL = {');
  lines.push(`    slug: ${q(lv.slug)},`);
  lines.push(`    name: ${q(lv.name)},`);
  lines.push(`    speed: ${lv.speed},`);
  lines.push(`    startX: ${lv.startX},`);
  lines.push(`    finishX: ${lv.finishX},`);
  lines.push(`    shipBounds: { floor: ${lv.shipBounds.floor}, ceiling: ${lv.shipBounds.ceiling} },`);
  lines.push('    objects: [');
  for (const o of lv.objects) lines.push('      ' + q(o) + ',');
  lines.push('    ],');
  lines.push('    removed: [');
  for (const o of lv.removed) lines.push('      ' + q(o) + ',');
  lines.push('    ],');
  lines.push('    notes: [');
  for (const n of lv.notes) lines.push('      ' + q(n) + ',');
  lines.push('    ],');
  lines.push('  };');
  lines.push('  root.LEVELS = root.LEVELS || {};');
  lines.push(`  root.LEVELS[${q(slug)}] = LEVEL;`);
  lines.push("  if (typeof module !== 'undefined' && module.exports) module.exports = LEVEL;");
  lines.push("})(typeof window !== 'undefined' ? window : globalThis);");
  return lines.join('\n') + '\n';
}

function writeLevel(slug) {
  const lv = makeLevel(slug);
  fs.writeFileSync(L.levelFile(slug, 'level.js'), levelSource(lv));
  const draft = (L.registryEntry(slug) || {}).draft;
  console.log(`levels/${slug}/level.js: ${lv.objects.length} obiecte, ${lv.removed.length} scoase, ${lv.objects.filter((o) => o.mod).length} modificate, finishX = ${lv.finishX}` +
    (draft ? ' — ciornă (pune `order` în mods.js ca să apară în joc)' : ` — „${lv.name}”`));
}

function main() {
  const { slugs, all } = L.slugsFromArgs(process.argv.slice(2), {
    usage: 'node tools/build_level.js <slug> | --all',
    what: 'scrie levels/<slug>/level.js din transcription.js + mods.js',
    needs: ['transcription.js', 'mods.js'],
  });
  let ok = true;
  for (const slug of slugs) {
    const draft = (L.registryEntry(slug) || {}).draft;
    const problem = L.buildProblem(slug);
    if (problem) {
      if (all && draft) { console.log(`(sar peste ciorna ${slug}: ${problem})`); continue; }
      console.error(`levels/${slug}: nu se poate construi — ${problem}.`);
      ok = false;
      continue;
    }
    try { writeLevel(slug); } catch (e) {
      if (all && draft) { console.log(`(sar peste ciorna ${slug}: ${e.message})`); continue; }
      console.error(`levels/${slug}: EROARE — ${e.message}`);
      ok = false;
    }
  }
  L.writeRegistry();
  if (!ok) process.exit(1);
}

if (require.main === module) main();
module.exports = { build, makeLevel, levelSource };
