// Partea „fără ecran” a trasorului (tools/tracer.html): scrierea fișierului levels/<slug>/transcription.js
// din datele trasate, citirea unui astfel de fișier (din text) și ajutoarele comune (id-uri, toBlocks).
// UMD simplu, fără dependențe: în browser e window.TudashTracerExport (prin <script src>), în Node require().
//   serialize(doc)       -> textul complet al transcription.js   (doc = { slug, images, objects, name?, headerNote? })
//   parse(text)          -> T (exact ce ar da require() pe fișier; aruncă eroare dacă nu e o transcriere)
//   makeT(doc)           -> { slug, images, objects, image(), toBlocks() } — ce așteaptă TudashConvert.build
//   nextId(objects, sheetNo, kind, mode?) -> un id nou, unic, după convenția i<foaie>_<tip><n>
(function (root) {
'use strict';

const KIND_PREFIX = { block: 'b', slab: 'slab', spikes: 's', orb: 'orb', pad: 'pad', portal: 'portal', line: 'line', wall: 'wall' };
// ordinea câmpurilor la scriere (ca în transcrierile scrise de mână)
const KIND_FIELDS = {
  block: ['x1', 'x2', 'y1', 'y2'],
  slab: ['x1', 'x2', 'y'],
  spikesV: ['dir', 'x1', 'x2', 'basePy', 'tipPy', 'count'],
  spikesH: ['dir', 'y1', 'y2', 'basePx', 'tipPx', 'count'],
  orb: ['cx', 'cy'],
  pad: ['x1', 'x2'],
  portal: ['mode', 'x1', 'x2', 'y1', 'y2'],
  line: ['fill', 'style'],
  wall: ['skin'],
};
const MODE_NAME = { cube: 'CUB', ship: 'NAVĂ', wave: 'VAL' };
const IMAGE_FIELDS = ['id', 'src', 'mode', 'widthPx', 'heightPx', 'floorPy', 'xOffset', 'pxPerBlockX', 'pxPerBlockY'];

function fieldsOf(o) {
  if (o.kind === 'spikes') return (o.dir === 'left' || o.dir === 'right') ? KIND_FIELDS.spikesH : KIND_FIELDS.spikesV;
  return KIND_FIELDS[o.kind] || [];
}

// ───────────── scrierea valorilor JS ─────────────
function str(s) {
  return "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r/g, '\\r').replace(/\n/g, '\\n')
    .replace(/[\u2028]/g, '\\u2028').replace(/[\u2029]/g, '\\u2029') + "'";
}
// numerele se scriu cu String(): cea mai scurtă formă care se citește înapoi EXACT la aceeași valoare
function num(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v !== 'number' || !isFinite(v)) return 'null';
  return Object.is(v, -0) ? '0' : String(v);
}
const IDENT = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function key(k) { return IDENT.test(k) ? k : str(k); }
function val(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'number') return num(v);
  if (typeof v === 'string') return str(v);
  if (typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return '[' + v.map(val).join(', ') + ']';
  if (typeof v === 'object') return '{ ' + Object.keys(v).filter((k) => v[k] !== undefined).map((k) => key(k) + ': ' + val(v[k])).join(', ') + ' }';
  return 'null';
}
// pxPerBlockX scris ca „Y / întindere” când chiar asta e valoarea (ex. 44 / 1.5), ca în fișierele scrise de mână
const STRETCHES = [1.5, 1.25, 1.75, 2, 3];
function ppbX(im) {
  const x = im.pxPerBlockX, y = im.pxPerBlockY;
  if (typeof x === 'number' && typeof y === 'number' && x !== y) {
    for (const s of STRETCHES) if (y / s === x) return num(y) + ' / ' + s;
  }
  return num(x);
}

function imageLine(im) {
  const parts = [];
  for (const k of IMAGE_FIELDS) {
    if (k === 'pxPerBlockX') parts.push('pxPerBlockX: ' + ppbX(im));
    else parts.push(k + ': ' + val(im[k]));
  }
  for (const k of Object.keys(im)) if (!IMAGE_FIELDS.includes(k) && im[k] !== undefined) parts.push(key(k) + ': ' + val(im[k]));
  return '    { ' + parts.join(', ') + ' },';
}

function objectLine(o) {
  const parts = ['id: ' + str(o.id), 'img: ' + str(o.img), 'kind: ' + str(o.kind)];
  const done = new Set(['id', 'img', 'kind', 'note', 'points']);
  for (const k of fieldsOf(o)) {
    done.add(k);
    if (o[k] === undefined) continue;
    parts.push(k + ': ' + val(o[k]));
  }
  // câmpuri necunoscute (ex. adăugate de mână): păstrate, la final
  for (const k of Object.keys(o)) if (!done.has(k) && o[k] !== undefined) parts.push(key(k) + ': ' + val(o[k]));
  if (o.note !== undefined) parts.push('note: ' + str(o.note));
  let line = '    { ' + parts.join(', ');
  if (o.kind === 'line' || o.kind === 'wall' || o.points !== undefined) {
    // compact, ca în fișierele scrise de mână: [[x,y],[x,y],...]
    const pts = 'points: [' + (o.points || []).map((p) => (Array.isArray(p) ? '[' + p.map(num).join(',') + ']' : val(p))).join(',') + ']';
    // liniile lungi: punctele pe rândul următor (ca în fișierele scrise de mână)
    if (line.length + pts.length > 150) line += ',\n      ' + pts + ' },';
    else line += ', ' + pts + ' },';
  } else line += ' },';
  return line;
}

const fmt2 = (v) => (typeof v === 'number' && isFinite(v) ? String(Math.round(v * 100) / 100) : '?');

function header(doc) {
  const imgs = doc.images || [];
  const title = doc.name ? `${doc.name} („${doc.slug}”)` : `Nivelul „${doc.slug}”`;
  const srcs = imgs.map((i) => i.src).join(', ');
  const sizes = Array.from(new Set(imgs.map((i) => `${i.widthPx == null ? '?' : i.widthPx}x${i.heightPx == null ? '?' : i.heightPx}`))).join(', ');
  const L = [];
  L.push(`// ${title} — transcrierea FIDELĂ a desenelor (${srcs};`);
  L.push(`// coordonate în pixeli din pozele originale ${sizes}). Trasată cu tools/tracer.html.`);
  L.push('// Nu conține nicio modificare de jucabilitate — acelea sunt în mods.js (aplicate de tools/build_level.js).');
  L.push('//');
  L.push('// Convenții:');
  L.push('//  - px: x crește spre dreapta, y crește în JOS (ca în poză).');
  L.push('//  - Conversia în blocuri de joc (y crește în SUS, podeaua = 0) se face cu toBlocks().');
  L.push('//  - Scara, măsurată pe fiecare foaie (pxPerBlockY = un bloc pe verticală; pxPerBlockX = pxPerBlockY / întinderea pe orizontală):');
  imgs.forEach((im, i) => {
    const st = (typeof im.pxPerBlockX === 'number' && typeof im.pxPerBlockY === 'number' && im.pxPerBlockX)
      ? `, întindere ${fmt2(im.pxPerBlockY / im.pxPerBlockX)}×` : '';
    L.push(`//      foaia ${i + 1} (${(MODE_NAME[im.mode] || im.mode || '?').toLowerCase()}): pxPerBlockY = ${fmt2(im.pxPerBlockY)}, pxPerBlockX = ${fmt2(im.pxPerBlockX)}${st}; podeaua la y = ${im.floorPy == null ? '?' : im.floorPy}; începe la x = ${im.xOffset == null ? '?' : fmt2(im.xOffset)} blocuri.`);
  });
  if (doc.headerNote && String(doc.headerNote).trim()) {
    for (const l of String(doc.headerNote).trim().split(/\r?\n/)) L.push('//    ' + l);
  }
  L.push('//  - images[].src = calea pozei față de rădăcina proiectului.');
  L.push("//  - images[].mode = modul de joc al foii ('cube' | 'ship'). Pe o foaie 'ship', obiectele desenate lângă");
  L.push('//    tavan (la mai puțin de 0.8 blocuri de el) se lipesc de tavanul navei (shipBounds.ceiling din mods.js).');
  L.push("//  - Finalul nivelului = marginea din dreapta a obiectului {kind:'portal', mode:'finish'} (golul porții finale).");
  return L;
}

// serialize(doc) — textul complet al fișierului levels/<slug>/transcription.js
function serialize(doc) {
  const slug = doc.slug;
  const images = doc.images || [];
  const objects = doc.objects || [];
  const L = header(doc);
  L.push('(function (root) {');
  L.push('  const images = [');
  for (const im of images) L.push(imageLine(im));
  L.push('  ];');
  L.push('');
  L.push('  // kind:');
  L.push('  //  block   {x1,x2,y1,y2}                      dreptunghi solid');
  L.push('  //  slab    {x1,x2,y}                          platformă subțire (linie) cu fața de sus la y');
  L.push("  //  spikes  {x1,x2,basePy,tipPy,count,dir}     grup de țepi desenați (dir 'up'|'down'; count = câți a desenat copilul)");
  L.push("  //          {y1,y2,basePx,tipPx,count,dir}     țepi într-o parte (dir 'left'|'right'): y1..y2 = înălțimea șirului");
  L.push('  //  orb     {cx,cy}                            inel/orb galben de săritură (cerculeț hașurat)');
  L.push('  //  pad     {x1,x2}                            pad galben de săritură (liniuța groasă de pe podea)');
  L.push("  //  portal  {x1,x2,y1,y2,mode}                 golul prin care intri (trecere în alt mod; mode 'finish' = finalul)");
  L.push("  //  line    {points:[[x,y],...], fill?, style?} linie decorativă (tavan / dealuri); fill 'none' = doar contur (vezi docs/SPEC.md); style 'chain' = lanț din zale");
  L.push("  //  wall    {points:[[x,y],...], skin?}        perete solid poligonal (închis, muchii oblice); skin 'snake' = corp de șarpe");
  L.push('  const objects = [');
  // grupate pe foi, în ordinea foilor; în cadrul unei foi ordinea rămâne cea din listă
  const order = images.map((im) => im.id);
  const groups = order.map((id) => objects.filter((o) => o.img === id));
  const orphans = objects.filter((o) => !order.includes(o.img));
  groups.forEach((g, i) => {
    const im = images[i];
    if (i > 0) L.push('');
    L.push(`    // ───────────── IMAGINEA ${i + 1} — secțiunea ${MODE_NAME[im.mode] || String(im.mode || '?').toUpperCase()} ─────────────`);
    for (const o of g) L.push(objectLine(o));
  });
  if (orphans.length) {
    L.push('');
    L.push('    // ───────────── obiecte pe foi care nu există în images[] ─────────────');
    for (const o of orphans) L.push(objectLine(o));
  }
  L.push('  ];');
  L.push('');
  L.push('  function image(id) { return images.find((i) => i.id === id); }');
  L.push('  // px (din poză) -> coordonate de joc în blocuri');
  L.push('  function toBlocks(imgId, px, py) {');
  L.push('    const im = image(imgId);');
  L.push('    return { x: im.xOffset + px / im.pxPerBlockX, y: (im.floorPy - py) / im.pxPerBlockY };');
  L.push('  }');
  L.push('');
  L.push(`  const T = { slug: ${str(slug)}, images, objects, image, toBlocks };`);
  L.push('  root.TRANSCRIPTIONS = root.TRANSCRIPTIONS || {};');
  L.push(`  root.TRANSCRIPTIONS[${str(slug)}] = T;`);
  L.push("  if (typeof module !== 'undefined' && module.exports) module.exports = T;");
  L.push("})(typeof window !== 'undefined' ? window : globalThis);");
  return L.join('\n') + '\n';
}

// parse(text) — rulează textul unui transcription.js într-un „window” fals și întoarce transcrierea din el
function parse(text) {
  const fakeWin = {};
  const fakeModule = { exports: {} };
  // eslint-disable-next-line no-new-func
  const fn = new Function('window', 'globalThis', 'module', 'exports', String(text));
  fn(fakeWin, fakeWin, fakeModule, fakeModule.exports);
  let T = fakeModule.exports && fakeModule.exports.objects ? fakeModule.exports : null;
  if (!T && fakeWin.TRANSCRIPTIONS) {
    const keys = Object.keys(fakeWin.TRANSCRIPTIONS);
    if (keys.length) T = fakeWin.TRANSCRIPTIONS[keys[0]];
  }
  if (!T || !Array.isArray(T.images) || !Array.isArray(T.objects)) throw new Error('Fișierul nu pare o transcriere (lipsește images[] / objects[]).');
  return T;
}

// makeT(doc) — obiectul de transcriere cu image() și toBlocks(), ca în fișiere (pentru TudashConvert.build)
function makeT(doc) {
  const images = doc.images, objects = doc.objects;
  function image(id) { return images.find((i) => i.id === id); }
  function toBlocks(imgId, px, py) {
    const im = image(imgId);
    return { x: im.xOffset + px / im.pxPerBlockX, y: (im.floorPy - py) / im.pxPerBlockY };
  }
  return { slug: doc.slug, images, objects, image, toBlocks };
}

// o foaie e calibrată dacă are toate cele 4 numere de care are nevoie toBlocks
function isCalibrated(im) {
  return !!im && ['floorPy', 'xOffset', 'pxPerBlockX', 'pxPerBlockY'].every((k) => typeof im[k] === 'number' && isFinite(im[k])) &&
    im.pxPerBlockX > 0 && im.pxPerBlockY > 0;
}

// nextId(objects, sheetNo, kind, mode) — „i<foaie>_<tip><n>” (n = primul număr liber de la 1)
function nextId(objects, sheetNo, kind, mode) {
  const used = new Set(objects.map((o) => o.id));
  const pre = `i${sheetNo}_${kind === 'portal' && mode === 'finish' ? 'finish' : (KIND_PREFIX[kind] || kind)}`;
  for (let n = 1; ; n++) if (!used.has(pre + n)) return pre + n;
}

const TudashTracerExport = { serialize, parse, makeT, isCalibrated, nextId, KIND_PREFIX, MODE_NAME };
root.TudashTracerExport = TudashTracerExport;
if (typeof module !== 'undefined' && module.exports) module.exports = TudashTracerExport;
})(typeof window !== 'undefined' ? window : globalThis);
