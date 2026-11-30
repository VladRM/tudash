// Ajutoare comune pentru uneltele din Node (build_level.js, solve.js): unde stă fiecare nivel și ce
// niveluri există. Un nivel = un folder levels/<slug>/ (vezi docs/SPEC.md, „Structura proiectului").
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const LEVELS_DIR = path.join(ROOT, 'levels');

const levelDir = (slug) => path.join(LEVELS_DIR, slug);
const levelFile = (slug, name) => path.join(levelDir(slug), name);

// levels/index.js — nivelurile terminate, în ordinea din joc (după `order`)
function loadIndex() {
  const file = path.join(LEVELS_DIR, 'index.js');
  if (!fs.existsSync(file)) return [];
  return require(file).slice().sort((a, b) => a.order - b.order);
}
const indexEntry = (slug) => loadIndex().find((e) => e.slug === slug) || null;

// folderele din levels/ (inclusiv niveluri încă neadăugate în index)
function levelFolders() {
  if (!fs.existsSync(LEVELS_DIR)) return [];
  return fs.readdirSync(LEVELS_DIR).filter((n) => fs.statSync(path.join(LEVELS_DIR, n)).isDirectory()).sort();
}

const loadTranscription = (slug) => require(levelFile(slug, 'transcription.js'));
const loadMods = (slug) => require(levelFile(slug, 'mods.js'));
const loadLevel = (slug) => require(levelFile(slug, 'level.js'));

function printUsage(spec) {
  console.log(`Folosire: ${spec.usage}`);
  if (spec.what) console.log(`  ${spec.what}`);
  const idx = loadIndex();
  console.log('\nNiveluri (levels/index.js):');
  if (!idx.length) console.log('  (niciunul)');
  for (const e of idx) console.log(`  ${e.slug.padEnd(14)} ${e.name} (order ${e.order})`);
  const extra = levelFolders().filter((s) => !idx.some((e) => e.slug === s));
  if (extra.length) {
    console.log('\nFoldere din levels/ care nu sunt (încă) în levels/index.js:');
    for (const s of extra) console.log(`  ${s}`);
  }
}

// argumentele din linia de comandă -> lista de slug-uri de procesat (sau ieșire cu mesaj de folosire)
//   spec = { usage, what, needs: ['transcription.js', ...] }
function slugsFromArgs(args, spec) {
  const a = args.filter((x) => x !== '');
  if (!a.length || a.includes('-h') || a.includes('--help')) { printUsage(spec); process.exit(a.length ? 0 : 1); }
  const slugs = a.includes('--all') ? loadIndex().map((e) => e.slug) : a;
  for (const slug of slugs) {
    const missing = (spec.needs || []).filter((f) => !fs.existsSync(levelFile(slug, f)));
    if (!/^[a-z0-9][a-z0-9-]*$/.test(slug) || missing.length) {
      console.error(`Nivel necunoscut sau incomplet: „${slug}”` + (missing.length ? ` (lipsește ${missing.map((f) => `levels/${slug}/${f}`).join(', ')})` : ''));
      printUsage(spec);
      process.exit(1);
    }
  }
  return slugs;
}

module.exports = { ROOT, LEVELS_DIR, levelDir, levelFile, loadIndex, indexEntry, levelFolders, loadTranscription, loadMods, loadLevel, slugsFromArgs };
