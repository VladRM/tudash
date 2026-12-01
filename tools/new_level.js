// node tools/new_level.js <slug> <poza1> [poza2 …]
//
// Pregătește un nivel nou, ca CIORNĂ (nu apare încă în joc):
//   drawings/<slug>_a.<ext>, _b, …        pozele, copiate în ordinea foilor
//   levels/<slug>/transcription.js        imaginile (dimensiunile citite din fișier), fără obiecte, necalibrate
//   levels/<slug>/mods.js                 scheletul: MODS / NOTES / solverZones goale, order: null (= ciornă)
//   levels/<slug>/theme.js                culori derivate din slug (mereu aceleași), muzica implicită
// apoi actualizează registrul (levels/index.js) și afișează pașii următori.
// Slug-ul e numele permanent al nivelului (folderul, cheia recordurilor): litere mici, cifre și cratimă, fără
// numărul nivelului (locul în meniu e `order` din mods.js și se poate schimba oricând).
'use strict';
const fs = require('fs');
const path = require('path');
const L = require('./levels.js');

const USAGE = 'Folosire: node tools/new_level.js <slug> <poza1> [poza2 …]   (ex. node tools/new_level.js vulcanul ~/Desktop/foaia1.jpeg ~/Desktop/foaia2.jpeg)';
const die = (msg) => { console.error(msg); process.exit(1); };

// ───────────── dimensiunile pozei (fără dependențe: antetul JPEG / PNG) ─────────────
// JPEG: markerul SOFn dă înălțimea și lățimea; orientarea EXIF 5–8 (poză de telefon ținut vertical) le inversează,
// pentru că browserul afișează poza rotită. PNG: chunk-ul IHDR.
function imageSize(file) {
  const b = fs.readFileSync(file);
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47 && b.toString('ascii', 12, 16) === 'IHDR') {
    return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), type: 'png' };
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2, orientation = 1, size = null;
    while (i + 4 <= b.length && !size) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m === 0xff) { i++; continue; }                                  // umplutură
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }   // markere fără lungime
      if (m === 0xd9 || m === 0xda) break;                                // sfârșit / începutul datelor
      const len = b.readUInt16BE(i + 2);
      if (m === 0xe1 && b.toString('ascii', i + 4, i + 8) === 'Exif') orientation = exifOrientation(b, i + 10) || 1;
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        size = { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
      }
      i += 2 + len;
    }
    if (!size) return null;
    if (orientation >= 5 && orientation <= 8) return { width: size.height, height: size.width, type: 'jpeg', rotated: true };
    return { width: size.width, height: size.height, type: 'jpeg' };
  }
  return null;
}
// tag-ul 0x0112 (Orientation) din IFD0; t = începutul antetului TIFF
function exifOrientation(b, t) {
  try {
    const le = b.toString('ascii', t, t + 2) === 'II';
    const u16 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o));
    const u32 = (o) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
    const ifd = t + u32(t + 4);
    const n = u16(ifd);
    for (let k = 0; k < n; k++) {
      const e = ifd + 2 + k * 12;
      if (u16(e) === 0x0112) return u16(e + 8);
    }
  } catch (e) { /* EXIF stricat: ignorăm */ }
  return null;
}

// ───────────── tema din slug (deterministă) ─────────────
function hashOf(s) {   // FNV-1a pe 32 de biți
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
function hslHex(h, s, l) {
  s /= 100; l /= 100;
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const c = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * c).toString(16).padStart(2, '0');
  };
  return '#' + f(0) + f(8) + f(4);
}
function themeOf(slug) {
  const h = hashOf(slug);
  const hueCube = h % 360;
  const hueShip = (hueCube + 120 + ((h >>> 9) % 120)) % 360;   // nava: o nuanță depărtată de cea a cubului
  const bgSat = 50 + ((h >>> 17) % 11);
  return {
    hueCube, hueShip, bgSat,
    blockFillTop: hslHex(hueCube, 60, 12), blockFillBottom: hslHex(hueCube, 65, 5),
    blockLine: hslHex(hueCube, 100, 82),
  };
}

// ───────────── fișierele ─────────────
const sq = (s) => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";

function transcriptionSource(slug, images) {
  const imgLines = images.map((im, i) => `    { id: ${sq(im.id)}, src: ${sq(im.src)}, mode: 'cube', widthPx: ${im.width}, heightPx: ${im.height}, ` +
    `floorPy: null, xOffset: ${i === 0 ? 10 : 'null'}, pxPerBlockX: null, pxPerBlockY: null },`);
  return `// Nivelul „${slug}” — transcrierea FIDELĂ a desenelor (${images.map((im) => im.src).join(', ')};
// coordonate în pixeli din pozele originale${images.length ? ' ' + [...new Set(images.map((im) => `${im.width}x${im.height}`))].join(' / ') : ''}).
// Nu conține nicio modificare de jucabilitate — acelea sunt în mods.js (aplicate de tools/build_level.js).
// Creat de tools/new_level.js: imaginile nu sunt încă calibrate și nu există încă obiecte (le adaugă trasorul,
// tools/tracer.html?level=${slug}, sau de mână, după docs/desen-in-nivel.md).
//
// Convenții:
//  - px: x crește spre dreapta, y crește în JOS (ca în poză).
//  - Conversia în blocuri de joc (y crește în SUS, podeaua = 0) se face cu toBlocks().
//  - images[].floorPy = y-ul liniei de podea în poză; pxPerBlockY = câți pixeli are un bloc pe verticală
//    (reper: într-o secțiune navă, podea–tavan = 10 blocuri; un pătrățel al caietului = 1 bloc);
//    pxPerBlockX = pxPerBlockY / întinderea pe orizontală (1 = fără întindere, 1.5 la nivelul „candelabrul”).
//  - images[].xOffset = unde începe foaia în nivel, în blocuri (prima foaie: 10 = blocuri de elan la start;
//    următoarea: xOffsetAnterior + widthPx / pxPerBlockX).
//  - images[].src = calea pozei față de rădăcina proiectului.
//  - images[].mode = modul de joc al foii ('cube' | 'ship'). Pe o foaie 'ship', obiectele desenate lângă
//    tavan (la mai puțin de 0.8 blocuri de el) se lipesc de tavanul navei (shipBounds.ceiling din mods.js).
//  - Finalul nivelului = marginea din dreapta a obiectului {kind:'portal', mode:'finish'}.
(function (root) {
  const images = [
${imgLines.join('\n')}
  ];

  // kind:
  //  block   {x1,x2,y1,y2}                      dreptunghi solid
  //  slab    {x1,x2,y}                          platformă subțire (linie) cu fața de sus la y
  //  spikes  {x1,x2,basePy,tipPy,count,dir}     grup de țepi desenați (count = câți a desenat copilul)
  //          {y1,y2,basePx,tipPx,count,dir}     țepi laterali (dir 'left' | 'right')
  //  orb     {cx,cy}                            inel/orb galben de săritură (cerculeț hașurat)
  //  pad     {x1,x2}                            pad galben de săritură (liniuța groasă de pe podea)
  //  portal  {x1,x2,y1,y2,mode}                 golul prin care intri (trecere în alt mod; mode 'finish' = finalul)
  //  line    {points:[[x,y],...], fill?}        linie decorativă (tavan / dealuri); fill 'none' = doar contur (vezi docs/SPEC.md)
  const objects = [
  ];

  function image(id) { return images.find((i) => i.id === id); }
  // px (din poză) -> coordonate de joc în blocuri
  function toBlocks(imgId, px, py) {
    const im = image(imgId);
    return { x: im.xOffset + px / im.pxPerBlockX, y: (im.floorPy - py) / im.pxPerBlockY };
  }

  const T = { slug: ${sq(slug)}, images, objects, image, toBlocks };
  root.TRANSCRIPTIONS = root.TRANSCRIPTIONS || {};
  root.TRANSCRIPTIONS[${sq(slug)}] = T;
  if (typeof module !== 'undefined' && module.exports) module.exports = T;
})(typeof window !== 'undefined' ? window : globalThis);
`;
}

function modsSource(slug) {
  return `// Nivelul „${slug}” — modificările de jucabilitate și opțiunile nivelului (folosit doar de unelte, în Node).
//
// tools/build_level.js ${slug}  citește transcription.js + acest fișier și scrie level.js.
// tools/solve.js ${slug}        folosește SOLVER_ZONES pentru raportul pe zone al secțiunii navă.
//
// Fiecare modificare are \`mod\` (sau \`remove\`) = explicația în română: *ce* s-a schimbat și *de ce*.
'use strict';

// ───────────── MODIFICĂRI DE JUCABILITATE ─────────────
// cheie = id de obiect din level (ex. 'i1_s4_1') SAU id din transcriere (se aplică tuturor celulelor).
//   dx, dy      deplasare (blocuri)
//   set         câmpuri suprascrise (x, y, w, h)
//   dh          schimbarea înălțimii (blocuri)
//   remove      motivul (obiectul trece în LEVEL.removed)
//   add         obiect NEdesenat (ex. un portal spre val): { type, x, y, … }, cheia = id-ul lui; \`mod\` obligatoriu
//   mod         explicația (RO)
// Exemplu: mods(['i1_orb1'], { dx: 0.5, mod: 'Orbul mutat cu 0.5 la dreapta: din locul desenat apăsarea avea doar ~50 ms.' });
const MODS = {};
const mods = (ids, m) => ids.forEach((id) => { MODS[id] = Object.assign({}, m); });

// ───────────── NOTE GENERALE (apar în LEVEL.notes și în mock-up) ─────────────
// ex. scara folosită (câți px are un bloc), întinderea pe orizontală, ce e doar decor, ce s-a interpretat cum
const NOTES = [
];

// ───────────── ZONELE SECȚIUNII NAVĂ (doar pentru raportul solverului) ─────────────
// [nume, [id-uri din transcriere]] — solverul raportează cel mai strâmt culoar din fiecare zonă.
const SOLVER_ZONES = [
];

module.exports = {
  order: null,                              // locul în meniul „Alege nivelul”; null = ciornă (nu apare în joc).
                                            // Când nivelul e gata: un număr (ex. 4), apoi build + solve.
                                            // Numele afișat e automat: „Nivelul <locul>” (sau \`title: '…'\`, dacă vrei altul)
  speed: 10.386,                            // blocuri/secundă
  startX: 0,
  shipBounds: { floor: 0, ceiling: 10 },    // podeaua și tavanul zonei de zbor a navei
  extraX: {},                               // blocuri în plus lăsate înaintea unei foi, ex. { img2: 2 }
  mods: MODS,
  notes: NOTES,
  solverZones: SOLVER_ZONES,
};
`;
}

function themeSource(slug) {
  const c = themeOf(slug);
  return `// Tema nivelului „${slug}” — culori (game/render.js) + muzică (game/audio.js); formatul: vezi game/themes.js.
// Doar pentru joc: nu schimbă soluția. Se încarcă din index.html (blocul generat de tools/levels.js).
// Creată de tools/new_level.js: culorile sunt derivate din slug; music: null = muzica implicită (game/themes.js).
// Le poți schimba oricum (ex. copiază un \`music\` din levels/monstrul/theme.js și modifică-l).
(function (root) {
  'use strict';

  const THEME = {
    colors: {
      hueCube: ${c.hueCube}, hueShip: ${c.hueShip}, bgSat: ${c.bgSat},
      blockFillTop: '${c.blockFillTop}', blockFillBottom: '${c.blockFillBottom}',
      blockLine: '${c.blockLine}',
    },
    music: null,
  };

  root.TUDASH_THEMES = root.TUDASH_THEMES || {};
  root.TUDASH_THEMES[${sq(slug)}] = THEME;
  if (typeof module !== 'undefined' && module.exports) module.exports = THEME;
})(typeof window !== 'undefined' ? window : globalThis);
`;
}

// ───────────── main ─────────────
function main() {
  const args = process.argv.slice(2).filter((x) => x !== '');
  if (!args.length || args.includes('-h') || args.includes('--help')) { console.log(USAGE); process.exit(args.length ? 0 : 1); }
  const [slug, ...photos] = args;
  if (!L.SLUG_RE.test(slug)) die(`Slug invalid: „${slug}” — doar litere mici, cifre și cratimă, începând cu o literă sau cifră (ex. vulcanul, castelul-2).\n${USAGE}`);
  if (fs.existsSync(L.levelDir(slug))) die(`Există deja levels/${slug}/ — alege alt slug.`);
  if (!photos.length) die(`Lipsesc pozele.\n${USAGE}`);
  if (photos.length > 26) die('Prea multe poze (maxim 26: a … z).');

  // totul se verifică înainte să scriem ceva
  const images = photos.map((p, i) => {
    const file = path.resolve(p);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) die(`Nu găsesc poza: ${p}`);
    const size = imageSize(file);
    if (!size) die(`Nu pot citi dimensiunile pozei ${p}: merg doar JPEG și PNG.`);
    let ext = path.extname(file).toLowerCase();
    if (!ext) ext = size.type === 'png' ? '.png' : '.jpeg';
    const letter = String.fromCharCode(97 + i);
    const src = `drawings/${slug}_${letter}${ext}`;
    if (fs.existsSync(path.join(L.ROOT, src))) die(`Există deja ${src} — alege alt slug sau mută poza veche.`);
    return { id: `img${i + 1}`, file, src, width: size.width, height: size.height, rotated: !!size.rotated };
  });

  fs.mkdirSync(path.join(L.ROOT, 'drawings'), { recursive: true });
  for (const im of images) fs.copyFileSync(im.file, path.join(L.ROOT, im.src));
  fs.mkdirSync(L.levelDir(slug));
  fs.writeFileSync(L.levelFile(slug, 'transcription.js'), transcriptionSource(slug, images));
  fs.writeFileSync(L.levelFile(slug, 'mods.js'), modsSource(slug));
  fs.writeFileSync(L.levelFile(slug, 'theme.js'), themeSource(slug));

  console.log(`Nivelul nou „${slug}” e creat, ca ciornă (nu apare încă în joc):`);
  for (const im of images) console.log(`  ${im.src}  (${im.width}×${im.height}${im.rotated ? ', rotită după EXIF' : ''})`);
  console.log(`  levels/${slug}/transcription.js, levels/${slug}/mods.js, levels/${slug}/theme.js`);
  L.writeRegistry();
  console.log(`
Pașii următori:
  1. Trasează desenul în tools/tracer.html?level=${slug}: calibrează fiecare foaie (podeaua, mărimea unui bloc,
     unde începe foaia), apoi desenează obiectele și portalul de final (mode 'finish').
  2. node tools/build_level.js ${slug} && node tools/solve.js ${slug}
     și verifică mockup.html?level=${slug} (modificările de jucabilitate: în levels/${slug}/mods.js, fiecare cu \`mod\`).
  3. Ca să apară în joc: pune \`order\` în levels/${slug}/mods.js (locul în meniu, ex. order: ${L.registry().filter((e) => !e.draft).length + 1}),
     apoi rulează din nou build + solve (actualizează levels/index.js și index.html).
  4. node tools/check.js, apoi index.html?level=${slug}&auto=1 (demo-ul trebuie să termine nivelul).`);
}

if (require.main === module) main();
module.exports = { imageSize, themeOf };
