// Ajutoare comune pentru uneltele din Node (build_level.js, solve.js, new_level.js, check.js): unde stă fiecare
// nivel, ce niveluri există și registrul generat al nivelurilor. Un nivel = un folder levels/<slug>/ (vezi
// docs/SPEC.md, „Structura proiectului"); nimic altceva nu se editează de mână ca să adaugi un nivel.
//
// Registrul (writeRegistry) — generat din folderele din levels/, la finalul lui build_level.js și solve.js:
//   levels/index.js   window.LEVEL_INDEX = toate nivelurile, și ciornele: { slug, name, order, drawings, draft }
//   index.html        blocul dintre <!-- niveluri: … --> și <!-- /niveluri -->: level.js + solution.js (+ theme.js)
//                     pentru fiecare nivel publicat, în ordinea din meniu
// Ordinea și numele vin din levels/<slug>/mods.js: `order` (număr = locul în meniu; null / lipsă = ciornă, nu
// apare în joc) și, opțional, `title` (numele afișat, folosit ca atare). Fără `title`, numele e „Nivelul <loc>”,
// unde locul = poziția (de la 1) printre nivelurile publicate, sortate după `order`.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const LEVELS_DIR = path.join(ROOT, 'levels');
const INDEX_JS = path.join(LEVELS_DIR, 'index.js');
const INDEX_HTML = path.join(ROOT, 'index.html');
const PHYSICS_JS = path.join(ROOT, 'engine', 'physics.js');
const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;

const levelDir = (slug) => path.join(LEVELS_DIR, slug);
const levelFile = (slug, name) => path.join(levelDir(slug), name);
const hasFile = (slug, name) => fs.existsSync(levelFile(slug, name));

// require fără cache: fișierele se pot schimba în timpul aceleiași rulări (ex. build scrie level.js, apoi registrul)
function fresh(file) {
  const f = require.resolve(file);
  delete require.cache[f];
  return require(f);
}
const loadTranscription = (slug) => fresh(levelFile(slug, 'transcription.js'));
const loadMods = (slug) => fresh(levelFile(slug, 'mods.js'));
const loadLevel = (slug) => fresh(levelFile(slug, 'level.js'));
const loadSolution = (slug) => fresh(levelFile(slug, 'solution.js'));

// folderele din levels/ (toate nivelurile, inclusiv ciornele)
function levelFolders() {
  if (!fs.existsSync(LEVELS_DIR)) return [];
  return fs.readdirSync(LEVELS_DIR).filter((n) => SLUG_RE.test(n) && fs.statSync(path.join(LEVELS_DIR, n)).isDirectory()).sort();
}

// ───────────── registrul ─────────────
// datele unui nivel pentru registru (nu aruncă: un fișier stricat => ciornă, cu `error`)
function levelMeta(slug) {
  const m = { slug, order: null, title: null, drawings: [], error: null };
  try {
    const mods = loadMods(slug);
    if (typeof mods.order === 'number' && Number.isFinite(mods.order)) m.order = mods.order;
    if (typeof mods.title === 'string' && mods.title.trim()) m.title = mods.title;
  } catch (e) { m.error = `mods.js: ${e.message}`; }
  try {
    m.drawings = (loadTranscription(slug).images || []).map((im) => im.src).filter(Boolean);
  } catch (e) { m.error = m.error || `transcription.js: ${e.message}`; }
  return m;
}

// lista completă, în ordinea din registru: nivelurile publicate (după order, apoi slug), apoi ciornele (după slug)
function registry() {
  const metas = levelFolders().map(levelMeta);
  const pub = metas.filter((m) => m.order != null).sort((a, b) => a.order - b.order || (a.slug < b.slug ? -1 : 1));
  const drafts = metas.filter((m) => m.order == null);
  return [
    ...pub.map((m, i) => ({ slug: m.slug, name: m.title || `Nivelul ${i + 1}`, order: m.order, drawings: m.drawings, draft: false, error: m.error })),
    ...drafts.map((m) => ({ slug: m.slug, name: m.title || m.slug, order: null, drawings: m.drawings, draft: true, error: m.error })),
  ];
}
const registryEntry = (slug) => registry().find((e) => e.slug === slug) || null;
const levelName = (slug) => (registryEntry(slug) || { name: slug }).name;

const sq = (s) => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";

function renderIndexJs(reg) {
  const lines = [
    '// GENERAT de tools/levels.js (la finalul lui tools/build_level.js și tools/solve.js) — nu edita de mână.',
    '// Toate nivelurile din levels/, și ciornele. Ordinea și numele vin din levels/<slug>/mods.js (`order`, `title`).',
    '//   slug      numele folderului din levels/ (și cheia din window.LEVELS / window.SOLUTIONS / window.TUDASH_THEMES)',
    '//   name      numele afișat jucătorului: `title` din mods.js sau „Nivelul <locul în meniu>” (ciornă: slug-ul)',
    '//   order     poziția în meniul „Alege nivelul” (null = ciornă)',
    '//   drawings  pozele desenelor, față de rădăcina proiectului (images[].src din transcription.js)',
    '//   draft     true = ciornă: nu apare în joc (nici în index.html), doar în unelte (ex. tools/tracer.html)',
    '(function (root) {',
    '  const LEVEL_INDEX = [',
  ];
  for (const e of reg) {
    lines.push(`    { slug: ${sq(e.slug)}, name: ${sq(e.name)}, order: ${e.order == null ? 'null' : e.order}, ` +
      `drawings: [${e.drawings.map(sq).join(', ')}], draft: ${e.draft} },`);
  }
  lines.push(
    '  ];',
    '  root.LEVEL_INDEX = LEVEL_INDEX;',
    "  if (typeof module !== 'undefined' && module.exports) module.exports = LEVEL_INDEX;",
    "})(typeof window !== 'undefined' ? window : globalThis);",
  );
  return lines.join('\n') + '\n';
}

const HTML_BEGIN = '<!-- niveluri: generat de tools/levels.js — nu edita de mână -->';
const HTML_END = '<!-- /niveluri -->';
function renderHtmlBlock(reg) {
  const lines = [HTML_BEGIN];
  for (const e of reg) {
    if (e.draft) continue;
    lines.push(`<script src="levels/${e.slug}/level.js"></script>`);
    lines.push(`<script src="levels/${e.slug}/solution.js"></script>`);
    if (hasFile(e.slug, 'theme.js')) lines.push(`<script src="levels/${e.slug}/theme.js"></script>`);
  }
  lines.push(HTML_END);
  return lines.join('\n');
}
// index.html cu blocul înlocuit (aruncă dacă lipsesc marcajele)
function htmlWithBlock(html, block) {
  const a = html.indexOf(HTML_BEGIN), b = html.indexOf(HTML_END);
  if (a < 0 || b < a) throw new Error(`index.html: lipsesc marcajele „${HTML_BEGIN}” … „${HTML_END}”`);
  return html.slice(0, a) + block + html.slice(b + HTML_END.length);
}

// conținutul așteptat al fișierelor registrului: [{ file, rel, want, have }]
function registryFiles() {
  const reg = registry();
  const html = fs.readFileSync(INDEX_HTML, 'utf8');
  return [
    { file: INDEX_JS, rel: 'levels/index.js', want: renderIndexJs(reg), have: fs.existsSync(INDEX_JS) ? fs.readFileSync(INDEX_JS, 'utf8') : null },
    { file: INDEX_HTML, rel: 'index.html', want: htmlWithBlock(html, renderHtmlBlock(reg)), have: html },
  ];
}

// scrie levels/index.js și blocul din index.html, doar dacă s-au schimbat; întoarce fișierele rescrise
function writeRegistry() {
  const changed = [];
  for (const f of registryFiles()) {
    if (f.want === f.have) continue;
    fs.writeFileSync(f.file, f.want);
    changed.push(f.rel);
  }
  if (changed.length) console.log(`Registrul nivelurilor actualizat: ${changed.join(', ')}`);
  return changed;
}

// ───────────── amprenta nivelului (solution.levelHash) ─────────────
// sha1(nivelul fără `name` + sursa fizicii): soluția e „la zi” cât timp nici nivelul, nici fizica nu s-au schimbat.
// Numele e scos pentru că depinde de locul în meniu: reordonarea nivelurilor nu cere o soluție nouă.
function levelHash(LEVEL) {
  const lv = Object.assign({}, LEVEL);
  delete lv.name;
  return crypto.createHash('sha1').update(JSON.stringify(lv)).update(fs.readFileSync(PHYSICS_JS, 'utf8')).digest('hex').slice(0, 12);
}

// ───────────── se poate construi? ─────────────
// motivul pentru care levels/<slug>/level.js nu se poate (încă) genera, sau null
function buildProblem(slug) {
  const missing = ['transcription.js', 'mods.js'].filter((f) => !hasFile(slug, f));
  if (missing.length) return `lipsește ${missing.map((f) => `levels/${slug}/${f}`).join(', ')}`;
  let T;
  try { T = loadTranscription(slug); } catch (e) { return `transcription.js nu se poate citi: ${e.message}`; }
  const KEYS = ['floorPy', 'xOffset', 'pxPerBlockX', 'pxPerBlockY'];
  const unc = (T.images || []).map((im) => [im.id, KEYS.filter((k) => typeof im[k] !== 'number' || !Number.isFinite(im[k]))]).filter(([, ks]) => ks.length);
  if (!(T.images || []).length) return 'transcrierea nu are nicio imagine';
  if (unc.length) return 'transcrierea nu e încă calibrată (' + unc.map(([id, ks]) => `${id}: ${ks.join(', ')}`).join('; ') + ')';
  if (!(T.objects || []).length) return 'transcrierea nu are încă niciun obiect';
  return null;
}

// ───────────── linia de comandă ─────────────
function printUsage(spec) {
  console.log(`Folosire: ${spec.usage}`);
  if (spec.what) console.log(`  ${spec.what}`);
  const reg = registry();
  console.log('\nNiveluri (levels/<slug>/):');
  if (!reg.length) console.log('  (niciunul)');
  for (const e of reg) console.log(`  ${e.slug.padEnd(14)} ${e.draft ? 'ciornă' : `${e.name} (order ${e.order})`}`);
}

// argumentele din linia de comandă -> { slugs, all } (sau ieșire cu mesaj de folosire)
//   spec = { usage, what, needs: ['transcription.js', ...] }
//   --all = toate folderele din levels/ care au fișierele din `needs` (filtrarea mai departe o face fiecare unealtă)
function slugsFromArgs(args, spec) {
  const a = args.filter((x) => x !== '');
  if (!a.length || a.includes('-h') || a.includes('--help')) { printUsage(spec); process.exit(a.length ? 0 : 1); }
  if (a.includes('--all')) {
    const slugs = [];
    for (const slug of levelFolders()) {
      const missing = (spec.needs || []).filter((f) => !hasFile(slug, f));
      if (missing.length) console.log(`(sar peste ${slug}: lipsește ${missing.map((f) => `levels/${slug}/${f}`).join(', ')})`);
      else slugs.push(slug);
    }
    return { slugs, all: true };
  }
  for (const slug of a) {
    const missing = (spec.needs || []).filter((f) => !hasFile(slug, f));
    if (!SLUG_RE.test(slug) || !fs.existsSync(levelDir(slug)) || missing.length) {
      console.error(`Nivel necunoscut sau incomplet: „${slug}”` + (missing.length && fs.existsSync(levelDir(slug)) ? ` (lipsește ${missing.map((f) => `levels/${slug}/${f}`).join(', ')})` : ''));
      printUsage(spec);
      process.exit(1);
    }
  }
  return { slugs: a, all: false };
}

module.exports = {
  ROOT, LEVELS_DIR, SLUG_RE, levelDir, levelFile, hasFile, levelFolders,
  loadTranscription, loadMods, loadLevel, loadSolution,
  registry, registryEntry, levelName, renderIndexJs, renderHtmlBlock, htmlWithBlock, registryFiles, writeRegistry,
  levelHash, buildProblem, slugsFromArgs,
};
