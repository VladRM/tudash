// tools/tracer.js — trasorul de niveluri (vezi tools/tracer.html).
// Pui obiectele transcrierii direct pe poza desenului (în pixelii pozei), vezi pe loc cum le convertește
// TudashConvert.build() în blocuri de joc și exporți levels/<slug>/transcription.js (TudashTracerExport).
// JS simplu, fără dependențe; merge și din file://. Tot textul pentru utilizator e în română.
(function () {
'use strict';
const X = window.TudashTracerExport;
const C = window.TudashConvert;
const $ = (id) => document.getElementById(id);
const clone = (v) => JSON.parse(JSON.stringify(v));
const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;
const r2 = (v) => Math.round(v * 100) / 100;
const fmt = (v, d) => (typeof v === 'number' && isFinite(v) ? String(Math.round(v * Math.pow(10, d == null ? 2 : d)) / Math.pow(10, d == null ? 2 : d)) : '—');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const isNum = (v) => typeof v === 'number' && isFinite(v);

const KIND_NAME = { block: 'bloc', slab: 'platformă', spikes: 'țepi', orb: 'orb', pad: 'pad', portal: 'poartă', line: 'linie', wall: 'perete' };
const SHEET_MODES = [['cube', 'cub'], ['ship', 'navă'], ['wave', 'val']];
const PORTAL_MODES = [['ship', 'navă'], ['cube', 'cub'], ['wave', 'val'], ['finish', 'FINAL']];
const DIRS = [['auto', 'Auto'], ['up', '↑'], ['down', '↓'], ['left', '←'], ['right', '→']];
const FILLS = [['', 'implicit'], ['none', 'contur'], ['up', 'umple ↑'], ['down', 'umple ↓']];
const STYLES = [['', 'normal'], ['chain', 'lanț']];          // aspectul unei linii (style)
const SKINS = [['', 'normal'], ['snake', 'șarpe']];          // aspectul unui perete (skin)
const FILL_LONG = { '': 'implicit (după înălțime)', none: 'doar contur', up: 'umple în sus', down: 'umple în jos' };
const COL = { block: '#4d8dff', slab: '#35e07a', spikes: '#ff4a5a', orb: '#ff9d1f', pad: '#ff4fd8', portal: '#b06bff', line: '#2fe0e0', wall: '#c4cbe0' };
const PREV = '#f6ff4a';           // previzualizarea (obiectele de joc convertite, desenate înapoi peste poză)
const ORB_R = 18;                 // raza cu care desenăm un orb transcris (px din poză), ca img_overlay.py

const ICON = {
  select: '<path d="M6 3l13 8-6 1.6L10 19z" fill="currentColor"/>',
  block: '<rect x="4" y="6" width="16" height="12" rx="1.5" fill="currentColor" opacity=".35"/><rect x="4" y="6" width="16" height="12" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/>',
  slab: '<path d="M3 13h18" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M5 18h2M11 18h2M17 18h2" stroke="currentColor" stroke-width="1.5" opacity=".5"/>',
  spikes: '<path d="M2 20h20M3 20l3-11 3 11 3-11 3 11 3-11 3 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  orb: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.5" fill="currentColor"/>',
  pad: '<path d="M4 19h16" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M12 15V5M8 9l4-4 4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  portal: '<rect x="7" y="3" width="10" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M10 8v8M14 8v8" stroke="currentColor" stroke-width="1.5" opacity=".6"/>',
  line: '<path d="M3 17l5-8 5 5 8-9" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="3" cy="17" r="2" fill="currentColor"/><circle cx="8" cy="9" r="2" fill="currentColor"/><circle cx="13" cy="14" r="2" fill="currentColor"/><circle cx="21" cy="5" r="2" fill="currentColor"/>',
  wall: '<path d="M4 18l2-11 8-3 6 7-3 9z" fill="currentColor" opacity=".35"/><path d="M4 18l2-11 8-3 6 7-3 9z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  hand: '<path d="M12 2v20M2 12h20M12 2l-3 3M12 2l3 3M12 22l-3-3M12 22l3-3M2 12l3-3M2 12l3 3M22 12l-3-3M22 12l-3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  del: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  dup: '<rect x="8" y="8" width="12" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 15V5a1 1 0 0 1 1-1h9" fill="none" stroke="currentColor" stroke-width="2"/>',
};
const TOOLS = [
  { id: 'select', key: 'v', num: '1', label: 'Alege', hint: 'Atinge un obiect ca să-l alegi. Trage de el ca să-l muți, sau de pătrățelele albe ca să-i schimbi mărimea. Pe loc gol: muți poza.' },
  { id: 'block', key: 'b', num: '2', label: 'Bloc', hint: 'Trage un dreptunghi peste bloc, de la un colț la celălalt.' },
  { id: 'slab', key: 'p', num: '3', label: 'Platformă', hint: 'Trage de-a lungul liniei subțiri (platforma), de la un capăt la celălalt.' },
  { id: 'spikes', key: 't', num: '4', label: 'Țepi', hint: 'Trage de la BAZA țepilor spre VÂRFURI (pe podea: de jos în sus), peste tot șirul.' },
  { id: 'orb', key: 'o', num: '5', label: 'Orb', hint: 'Atinge mijlocul cerculețului hașurat.' },
  { id: 'pad', key: 'd', num: '6', label: 'Pad', hint: 'Trage peste liniuța groasă de pe podea.' },
  { id: 'portal', key: 'g', num: '7', label: 'Poartă', hint: 'Trage un dreptunghi peste golul porții. Alege mai sus ce face: navă, cub, val sau FINAL.' },
  { id: 'line', key: 'l', num: '8', label: 'Linie', hint: 'Atinge punct cu punct de-a lungul liniei. Dublu-clic, Enter sau „Gata linia” ca s-o termini; Backspace șterge ultimul punct.' },
  { id: 'wall', key: 'w', num: '', label: 'Perete', hint: 'Atinge colț cu colț de-a lungul conturului peretelui (poligon solid, muchiile pot fi oblice). Dublu-clic, Enter sau „Gata peretele” ca să-l închizi; Backspace șterge ultimul punct. Minim 3 puncte.' },
  { id: 'hand', key: 'h', num: '9', label: 'Mută', hint: 'Trage ca să muți poza. Rotița sau două degete = zoom.' },
];

// ───────────── stocare (localStorage poate arunca pe file://) ─────────────
const store = {
  get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { window.localStorage.setItem(k, v); return true; } catch (e) { return false; } },
  del(k) { try { window.localStorage.removeItem(k); } catch (e) { /* nimic */ } },
  keys() { try { return Object.keys(window.localStorage); } catch (e) { return []; } },
};
const DRAFT_PREFIX = 'tudash.tracer.draft.';
const SETTINGS_PREFIX = 'tudash.tracer.settings.';
function loadJSON(k) { try { const s = store.get(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } }

// ───────────── starea ─────────────
let doc = null;               // { slug, name, headerNote, images: [...], objects: [...] }
let fromFile = false;         // încărcat dintr-un transcription.js (nu pornit de la zero)
let fileCore = null;          // datele din fișier, pentru comparația cu ciorna salvată
let settings = { ceiling: 10, extraX: {}, photoAlpha: 1, grid: true, trans: true, preview: true };
const photos = {};            // imgId -> { url, el, ok, err }
const views = {};             // imgId -> { s, tx, ty, fitted }
let cur = 0;                  // foaia curentă (index în doc.images)
let selId = null;
let tool = 'select';
const toolOpts = { spikeDir: 'auto', portalMode: 'ship', lineFill: '', lineStyle: '', wallSkin: '' };
let calib = null;             // { step: 'floor' | 'grid', a?, guided }
let calN = 5;                 // câte pătrățele între cele două linii la calibrare
let calStretch = null;        // întinderea pe orizontală folosită la calibrare (null = din foaie / 1)
let lineDraft = null;         // { kind: 'line' | 'wall', points: [[x,y],...], hover: [x,y], lastT, lastP }
let drag = null;
let spaceDown = false;
let hoverPx = null;
let built = { objects: [], removed: [], finishX: null };
const msgs = { errors: [], warns: [], info: [] };
let undoStack = [], redoStack = [], lastUndoTag = null, lastUndoT = 0;
let dirty = false;
let draftPending = null;      // ciorna salvată, care diferă de fișier, până alege utilizatorul
let saveTimer = null;
let drawQueued = false;
const sheetOpen = {};          // imgId -> panoul foii deschis / strâns (alegerea utilizatorului)

const cv = $('cv'), ctx = cv.getContext('2d');
const strip = $('strip'), sctx = strip.getContext('2d');
let DPR = Math.min(window.devicePixelRatio || 1, 3);
let cw = 0, ch = 0, sw = 0, sh = 0;

const curImg = () => (doc ? doc.images[cur] : null);
const objById = (id) => (doc ? doc.objects.find((o) => o.id === id) : null);
const selObj = () => (selId ? objById(selId) : null);
const sheetNoOf = (imgId) => doc.images.findIndex((i) => i.id === imgId) + 1;
const isCal = (im) => X.isCalibrated(im);
const isH = (o) => o.kind === 'spikes' && (o.dir === 'left' || o.dir === 'right');
const floorOf = (im) => (isNum(im.floorPy) ? im.floorPy : (im.heightPx || 0));
const indexList = () => (window.LEVEL_INDEX || []).slice().sort((a, b) =>
  (!!a.draft - !!b.draft) || ((a.order == null ? 1e9 : a.order) - (b.order == null ? 1e9 : b.order)) || String(a.slug).localeCompare(b.slug));
const indexEntry = (slug) => (window.LEVEL_INDEX || []).find((e) => e.slug === slug) || null;

// ═════════════════════ pornire ═════════════════════
function start() {
  buildTools();
  const slug = window.__tracerSlug;
  if (!X || !C) { showPicker('Lipsesc tools/convert.js sau tools/tracer_export.js.'); return; }
  if (!slug) { showPicker(); return; }
  const T = (window.TRANSCRIPTIONS || {})[slug];
  const entry = indexEntry(slug);
  if (T) {
    openDoc({ slug: T.slug || slug, name: entry ? entry.name : '', headerNote: '', images: clone(T.images), objects: clone(T.objects) }, true);
    return;
  }
  const saved = loadJSON(DRAFT_PREFIX + slug);
  if (saved && saved.doc) { openDoc(saved.doc, false); return; }
  if (entry && entry.drawings && entry.drawings.length) {
    openDoc(scaffold(slug, entry.drawings), false);
    toast('Nu există încă levels/' + slug + '/transcription.js — am pornit de la pozele din lista de niveluri.');
    return;
  }
  showPicker('Nu găsesc levels/' + slug + '/transcription.js (nici în lista de niveluri, nici o ciornă salvată).');
}

function scaffold(slug, srcs) {
  return {
    slug, name: '', headerNote: '', objects: [],
    images: srcs.map((src, i) => ({ id: 'img' + (i + 1), src, mode: 'cube', widthPx: null, heightPx: null, floorPy: null,
      xOffset: i === 0 ? 10 : null, pxPerBlockX: null, pxPerBlockY: null })),
  };
}

function showPicker(err) {
  $('picker').hidden = false; $('app').hidden = true; $('docInfo').hidden = true; $('topBtns').hidden = true; $('backLink').hidden = true;
  $('status').hidden = true;
  $('pickErr').textContent = err || (window.__tracerIndexErr ? 'Nu pot încărca levels/index.js.' : '');
  const list = indexList();
  $('levelList').innerHTML = list.length ? list.map((e) => {
    const img = (e.drawings || [])[0];
    return `<a class="lvl" href="?level=${encodeURIComponent(e.slug)}">` +
      (img ? `<img src="../${esc(img)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : '') +
      `<span class="nm">${esc(e.name || e.slug)} ${e.draft ? '<span class="badge">ciornă</span>' : ''}</span>` +
      `<span class="sl">${esc(e.slug)} · ${(e.drawings || []).length} ${(e.drawings || []).length === 1 ? 'foaie' : 'foi'}</span></a>`;
  }).join('') : '<p class="help">Lista de niveluri e goală.</p>';
  const drafts = store.keys().filter((k) => k.indexOf(DRAFT_PREFIX) === 0).map((k) => ({ k, d: loadJSON(k) })).filter((x) => x.d && x.d.doc);
  $('draftsCard').hidden = !drafts.length;
  $('draftList').innerHTML = drafts.map(({ k, d }) => {
    const s = d.doc.slug;
    return `<li><a href="?level=${encodeURIComponent(s)}">${esc(s)}</a> — ${d.doc.objects.length} obiecte, salvată ${esc(new Date(d.savedAt || 0).toLocaleString('ro-RO'))} ` +
      `<button class="small danger" data-del="${esc(k)}">Șterge ciorna</button></li>`;
  }).join('');
  $('draftList').onclick = (e) => {
    const k = e.target.getAttribute && e.target.getAttribute('data-del');
    if (k && confirm('Ștergi ciorna salvată „' + k.slice(DRAFT_PREFIX.length) + '”? Nu se mai poate recupera.')) { store.del(k); showPicker(); }
  };
  $('newStart').onclick = () => {
    const slug = $('newSlug').value.trim();
    const files = Array.from($('newFiles').files || []);
    if (!SLUG_RE.test(slug)) { alert('Slug-ul poate avea doar litere mici, cifre și „-” (ex. vulcanul).'); return; }
    if (!files.length) { alert('Alege cel puțin o poză.'); return; }
    if ((window.TRANSCRIPTIONS || {})[slug] || indexEntry(slug)) {
      if (!confirm('Există deja un nivel „' + slug + '”. Pornești totuși unul nou cu acest slug? (fișierul vechi nu se atinge până nu-l înlocuiești tu)')) return;
    }
    const d = scaffold(slug, files.map((f, i) => `drawings/${slug}_${String.fromCharCode(97 + i)}${/\.png$/i.test(f.name) ? '.png' : '.jpeg'}`));
    d.images.forEach((im, i) => { photos[im.id] = { url: URL.createObjectURL(files[i]), fileName: files[i].name }; });
    openDoc(d, false);
  };
  $('openFile').onchange = () => {
    const f = $('openFile').files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const T = X.parse(String(rd.result));
        const entry = indexEntry(T.slug);
        openDoc({ slug: T.slug, name: entry ? entry.name : '', headerNote: '', images: clone(T.images), objects: clone(T.objects) }, true);
      } catch (e) { alert('Nu pot citi fișierul: ' + e.message); }
    };
    rd.readAsText(f);
  };
}

function openDoc(d, isFile) {
  doc = { slug: d.slug, name: d.name || '', headerNote: d.headerNote || '', images: d.images, objects: d.objects };
  fromFile = isFile;
  fileCore = isFile ? coreStr(doc) : null;
  const s = loadJSON(SETTINGS_PREFIX + doc.slug);
  const lv = (window.LEVELS || {})[doc.slug];
  settings = Object.assign({ ceiling: lv && lv.shipBounds ? lv.shipBounds.ceiling : 10, extraX: {}, photoAlpha: 1, grid: true, trans: true, preview: true }, s || {});
  cur = 0; selId = null; undoStack = []; redoStack = []; dirty = false;
  $('picker').hidden = true; $('app').hidden = false; $('docInfo').hidden = false; $('topBtns').hidden = false; $('backLink').hidden = false;
  $('status').hidden = false;
  document.title = 'Tudash — trasor: ' + doc.slug;
  // ciorna salvată în browser, dacă diferă de ce am deschis
  const saved = loadJSON(DRAFT_PREFIX + doc.slug);
  draftPending = saved && saved.doc && coreStr(saved.doc) !== coreStr(doc) ? saved : null;
  doc.images.forEach(loadPhoto);
  renderTop();
  renderViewOpts();
  setTool('select');
  changed(true);
  resize();
}

// datele care contează la comparația fișier / ciornă (fără mărimea pozei, completată automat)
function coreStr(d) {
  return JSON.stringify({ slug: d.slug, images: d.images.map((im) => { const c = Object.assign({}, im); delete c.widthPx; delete c.heightPx; return c; }), objects: d.objects });
}

// ═════════════════════ pozele ═════════════════════
function loadPhoto(im) {
  const p = photos[im.id] || (photos[im.id] = {});
  const url = p.url || ('../' + im.src);
  if (p.el && p.el.dataset.url === url) return;
  const el = new Image();
  el.dataset.url = url;
  p.el = el; p.ok = false; p.err = false;
  el.onload = () => {
    p.ok = true;
    if (!isNum(im.widthPx) || !isNum(im.heightPx)) { im.widthPx = el.naturalWidth; im.heightPx = el.naturalHeight; }
    else if (im.widthPx !== el.naturalWidth || im.heightPx !== el.naturalHeight) {
      p.sizeWarn = `Poza foii ${sheetNoOf(im.id)} are ${el.naturalWidth}×${el.naturalHeight} px, dar în fișier scrie ${im.widthPx}×${im.heightPx}.`;
    }
    const v = views[im.id];
    if (!v || !v.fitted) fitView(im);
    changed(true);
  };
  el.onerror = () => { p.err = true; changed(true); };
  el.src = url;
}
function photoSize(im) {
  const p = photos[im.id];
  if (p && p.ok) return { w: p.el.naturalWidth, h: p.el.naturalHeight };
  return { w: im.widthPx || 2048, h: im.heightPx || 1536 };
}

// ═════════════════════ vederea (zoom / pan) ═════════════════════
function view() {
  const im = curImg();
  if (!views[im.id]) { views[im.id] = { s: 0.4, tx: 0, ty: 0, fitted: false }; fitView(im); }
  return views[im.id];
}
function fitView(im) {
  im = im || curImg();
  const v = views[im.id] || (views[im.id] = { s: 0.4, tx: 0, ty: 0 });
  if (!cw || !ch) return;
  const { w, h } = photoSize(im);
  v.s = Math.min(cw / w, ch / h) * 0.98;
  v.tx = (cw - w * v.s) / 2; v.ty = (ch - h * v.s) / 2;
  v.fitted = !!(photos[im.id] && photos[im.id].ok);
  requestDraw();
}
function zoomAt(sx, sy, f) {
  const v = view();
  const { w, h } = photoSize(curImg());
  const minS = Math.min(cw / w, ch / h) * 0.3, maxS = 24;
  const s = Math.max(minS, Math.min(maxS, v.s * f));
  v.tx = sx - (sx - v.tx) * (s / v.s); v.ty = sy - (sy - v.ty) * (s / v.s); v.s = s;
  requestDraw();
}
const toPx = (p) => { const v = view(); return { x: (p.x - v.tx) / v.s, y: (p.y - v.ty) / v.s }; };
const toScr = (x, y) => { const v = view(); return { x: x * v.s + v.tx, y: y * v.s + v.ty }; };
const rnd = (q) => ({ x: Math.round(q.x), y: Math.round(q.y) });

function resize() {
  if ($('app').hidden) return;
  DPR = Math.min(window.devicePixelRatio || 1, 3);
  const r = $('canvasWrap').getBoundingClientRect();
  const first = !cw;
  cw = Math.max(1, Math.round(r.width)); ch = Math.max(1, Math.round(r.height));
  cv.width = Math.round(cw * DPR); cv.height = Math.round(ch * DPR);
  const rs = strip.getBoundingClientRect();
  sw = Math.max(1, Math.round(rs.width)); sh = Math.max(1, Math.round(rs.height));
  strip.width = Math.round(sw * DPR); strip.height = Math.round(sh * DPR);
  if (doc) for (const im of doc.images) { const v = views[im.id]; if (!v || !v.fitted || first) fitView(im); }
  requestDraw();
}

// ═════════════════════ conversia (previzualizarea) ═════════════════════
const REQ = {
  block: ['x1', 'x2', 'y1', 'y2'], portal: ['x1', 'x2', 'y1', 'y2'], slab: ['x1', 'x2', 'y'], orb: ['cx', 'cy'], pad: ['x1', 'x2'],
  spikesV: ['x1', 'x2', 'basePy', 'tipPy'], spikesH: ['y1', 'y2', 'basePx', 'tipPx'],
};
function objValid(o) {
  if (o.kind === 'line' || o.kind === 'wall') return Array.isArray(o.points) && o.points.length >= (o.kind === 'wall' ? 3 : 2) && o.points.every((p) => Array.isArray(p) && isNum(p[0]) && isNum(p[1]));
  const req = o.kind === 'spikes' ? (isH(o) ? REQ.spikesH : REQ.spikesV) : REQ[o.kind];
  return !!req && req.every((k) => isNum(o[k]));
}
function rebuild() {
  msgs.errors = []; msgs.warns = []; msgs.info = [];
  built = { objects: [], removed: [], finishX: null };
  if (!doc) return;
  const calIds = new Set(doc.images.filter(isCal).map((im) => im.id));
  const unc = doc.images.map((im, i) => (isCal(im) ? 0 : i + 1)).filter(Boolean);
  if (unc.length) msgs.warns.push(`${unc.length > 1 ? 'Foile ' + unc.join(', ') + ' nu sunt calibrate' : 'Foaia ' + unc[0] + ' nu e calibrată'}: obiectele ${unc.length > 1 ? 'lor' : 'ei'} nu apar în previzualizare.`);
  for (const im of doc.images) { const p = photos[im.id]; if (p && p.sizeWarn) msgs.warns.push(p.sizeWarn); if (p && p.err) msgs.warns.push(`Nu pot încărca poza foii ${sheetNoOf(im.id)} (${im.src}).`); }
  const ids = new Map();
  for (const o of doc.objects) ids.set(o.id, (ids.get(o.id) || 0) + 1);
  const dups = [...ids].filter(([, n]) => n > 1).map(([id]) => id);
  if (dups.length) msgs.errors.push('Id-uri repetate: ' + dups.join(', '));
  const bad = doc.objects.filter((o) => !objValid(o));
  if (bad.length) msgs.warns.push('Obiecte cu câmpuri lipsă (sărite): ' + bad.map((o) => o.id).join(', '));
  const objs = doc.objects.filter((o) => calIds.has(o.img) && objValid(o));
  const finishes = doc.objects.filter((o) => o.kind === 'portal' && o.mode === 'finish');
  if (!finishes.length) msgs.warns.push('Lipsește poarta de FINAL (unealta Poartă, modul FINAL).');
  else if (finishes.length > 1) msgs.errors.push(`Sunt ${finishes.length} porți de FINAL; trebuie exact una.`);
  const T = X.makeT({ slug: doc.slug, images: doc.images, objects: objs });
  const opts = { shipBounds: { floor: 0, ceiling: settings.ceiling }, extraX: settings.extraX || {} };
  try {
    const r = C.build(T, opts);
    built.objects = r.objects; built.removed = r.removed;
  } catch (e) { msgs.errors.push('Conversia a eșuat: ' + e.message); }
  if (finishes.length === 1 && calIds.has(finishes[0].img)) {
    try { built.finishX = C.finishXOf(T, opts); } catch (e) { msgs.errors.push(e.message); }
  }
}

// ═════════════════════ desenarea pe poză ═════════════════════
function requestDraw() {
  if (drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(() => { drawQueued = false; draw(); drawStrip(); });
}
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
}

function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#070818';
  ctx.fillRect(0, 0, cw, ch);
  if (!doc || !curImg()) return;
  const im = curImg(), v = view(), p = photos[im.id];
  const { w, h } = photoSize(im);
  ctx.save();
  ctx.translate(v.tx, v.ty); ctx.scale(v.s, v.s);
  // poza (pixeli clari la zoom mare)
  ctx.imageSmoothingEnabled = v.s * DPR < 1.6;
  ctx.imageSmoothingQuality = 'high';
  if (p && p.ok) {
    ctx.globalAlpha = settings.photoAlpha;
    ctx.drawImage(p.el, 0, 0);
    ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = '#14173f'; ctx.fillRect(0, 0, w, h);
  }
  ctx.strokeStyle = 'rgba(160,240,255,0.35)'; ctx.lineWidth = 1 / v.s; ctx.strokeRect(0, 0, w, h);
  const labels = [];
  if (settings.grid) drawGrid(im, v, w, h, labels);
  if (settings.trans) for (const o of doc.objects) if (o.img === im.id && o.id !== selId) drawObj(o, im, v, false);
  if (settings.preview && isCal(im)) drawPreview(im, v);
  const so = selObj();
  if (so && so.img === im.id) { drawObj(so, im, v, true); drawHandles(so, im, v); }
  drawDraft(im, v);
  ctx.restore();
  // etichetele grilei (în pixeli de ecran)
  ctx.font = '11px Trebuchet MS, sans-serif';
  for (const l of labels) {
    ctx.fillStyle = 'rgba(7,8,24,0.7)';
    const tw = ctx.measureText(l.t).width;
    ctx.fillRect(l.x - 2, l.y - 11, tw + 4, 14);
    ctx.fillStyle = l.c || 'rgba(160,240,255,0.9)';
    ctx.fillText(l.t, l.x, l.y);
  }
}

function drawGrid(im, v, w, h, labels) {
  const fy = im.floorPy;
  if (isNum(fy)) {
    ctx.strokeStyle = 'rgba(61,255,122,0.85)'; ctx.lineWidth = 2 / v.s; ctx.setLineDash([10 / v.s, 6 / v.s]);
    ctx.beginPath(); ctx.moveTo(0, fy); ctx.lineTo(w, fy); ctx.stroke(); ctx.setLineDash([]);
    const s = toScr(0, fy);
    labels.push({ t: 'podea', x: Math.max(4, s.x + 4), y: s.y - 4, c: '#3dff7a' });
  }
  if (!isCal(im)) return;
  const ppx = im.pxPerBlockX, ppy = im.pxPerBlockY, xo = im.xOffset;
  const vx0 = Math.max(0, -v.tx / v.s), vx1 = Math.min(w, (cw - v.tx) / v.s);
  const vy0 = Math.max(0, -v.ty / v.s), vy1 = Math.min(h, (ch - v.ty) / v.s);
  const stepX = ppx * v.s >= 7 ? 1 : ppx * v.s * 5 >= 7 ? 5 : 0;
  const stepY = ppy * v.s >= 7 ? 1 : ppy * v.s * 5 >= 7 ? 5 : 0;
  ctx.lineWidth = 1 / v.s;
  if (stepX) {
    for (let k = Math.ceil(xo + vx0 / ppx); k <= Math.floor(xo + vx1 / ppx); k++) {
      if (k % stepX) continue;
      const x = (k - xo) * ppx;
      ctx.strokeStyle = k % 5 === 0 ? 'rgba(0,190,235,0.7)' : 'rgba(0,190,235,0.32)';
      ctx.beginPath(); ctx.moveTo(x, vy0); ctx.lineTo(x, vy1); ctx.stroke();
      if (k % 5 === 0) { const s = toScr(x, 0); labels.push({ t: 'x ' + k, x: s.x + 3, y: Math.max(14, Math.min(ch - 4, toScr(0, isNum(im.floorPy) ? im.floorPy : h).y + 14)) }); }
    }
  }
  if (stepY) {
    for (let j = Math.ceil((im.floorPy - vy1) / ppy); j <= Math.floor((im.floorPy - vy0) / ppy); j++) {
      if (j % stepY || j === 0) continue;
      const y = im.floorPy - j * ppy;
      ctx.strokeStyle = j % 5 === 0 ? 'rgba(0,190,235,0.7)' : 'rgba(0,190,235,0.32)';
      ctx.beginPath(); ctx.moveTo(vx0, y); ctx.lineTo(vx1, y); ctx.stroke();
      if (j % 5 === 0) { const s = toScr(0, y); labels.push({ t: 'y ' + j, x: Math.max(4, s.x + 4), y: s.y - 3 }); }
    }
  }
  // tavanul navei (shipBounds.ceiling)
  if (im.mode === 'ship' || im.mode === 'wave') {
    const y = im.floorPy - settings.ceiling * ppy;
    ctx.strokeStyle = 'rgba(255,79,216,0.8)'; ctx.lineWidth = 2 / v.s; ctx.setLineDash([10 / v.s, 6 / v.s]);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); ctx.setLineDash([]);
    const s = toScr(0, y);
    labels.push({ t: 'tavanul navei (y ' + settings.ceiling + ')', x: Math.max(4, s.x + 4), y: s.y - 4, c: '#ff8fe6' });
  }
}

function spikeTris(o) {
  const n = Math.max(1, Math.round(o.count) || 1), tris = [];
  if (isH(o)) {
    const y1 = Math.min(o.y1, o.y2), hh = (Math.max(o.y1, o.y2) - y1) / n;
    for (let i = 0; i < n; i++) { const y = y1 + i * hh; tris.push([[o.basePx, y], [o.basePx, y + hh], [o.tipPx, y + hh / 2]]); }
  } else {
    const x1 = Math.min(o.x1, o.x2), ww = (Math.max(o.x1, o.x2) - x1) / n;
    for (let i = 0; i < n; i++) { const x = x1 + i * ww; tris.push([[x, o.basePy], [x + ww, o.basePy], [x + ww / 2, o.tipPy]]); }
  }
  return tris;
}
function poly(pts, close) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  if (close) ctx.closePath();
}

function drawObj(o, im, v, hl) {
  if (!objValid(o)) return;
  const c = COL[o.kind] || '#fff';
  ctx.strokeStyle = hl ? '#ffffff' : c;
  ctx.fillStyle = hexA(c, hl ? 0.32 : 0.16);
  ctx.lineWidth = (hl ? 3 : 2) / v.s;
  if (hl) { ctx.shadowColor = c; ctx.shadowBlur = 10; }
  switch (o.kind) {
    case 'block': case 'portal': {
      const x = Math.min(o.x1, o.x2), y = Math.min(o.y1, o.y2), ww = Math.abs(o.x2 - o.x1), hh = Math.abs(o.y2 - o.y1);
      ctx.fillRect(x, y, ww, hh); ctx.strokeRect(x, y, ww, hh);
      if (o.kind === 'portal') {
        ctx.save(); ctx.beginPath(); ctx.rect(x, y, ww, hh); ctx.clip();
        ctx.strokeStyle = hexA(c, 0.5); ctx.lineWidth = 1.5 / v.s;
        for (let d = -hh; d < ww; d += 14) { ctx.beginPath(); ctx.moveTo(x + d, y + hh); ctx.lineTo(x + d + hh, y); ctx.stroke(); }
        ctx.restore();
        const t = o.mode === 'finish' ? 'FINAL' : (PORTAL_MODES.find((m) => m[0] === o.mode) || [0, o.mode])[1];
        ctx.fillStyle = '#fff'; ctx.font = `bold ${13 / v.s}px Trebuchet MS, sans-serif`; ctx.textAlign = 'center';
        ctx.fillText(t, x + ww / 2, y + hh / 2 + 5 / v.s); ctx.textAlign = 'left';
      }
      break;
    }
    case 'slab':
      ctx.lineWidth = (hl ? 6 : 4.5) / v.s; ctx.lineCap = 'round';
      poly([[o.x1, o.y], [o.x2, o.y]]); ctx.stroke(); ctx.lineCap = 'butt';
      break;
    case 'spikes':
      for (const t of spikeTris(o)) { poly(t, true); ctx.fill(); ctx.stroke(); }
      break;
    case 'orb':
      ctx.beginPath(); ctx.arc(o.cx, o.cy, ORB_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      break;
    case 'pad': {
      const f = floorOf(im);
      ctx.fillRect(Math.min(o.x1, o.x2), f - 8, Math.abs(o.x2 - o.x1), 8); ctx.strokeRect(Math.min(o.x1, o.x2), f - 8, Math.abs(o.x2 - o.x1), 8);
      break;
    }
    case 'line':
      ctx.lineJoin = 'round';
      if (o.style === 'chain') ctx.setLineDash([2 / v.s, 6 / v.s]);
      poly(o.points); ctx.stroke(); ctx.setLineDash([]);
      if (hl) for (const p of o.points) { ctx.beginPath(); ctx.arc(p[0], p[1], 3 / v.s, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill(); }
      break;
    case 'wall':
      ctx.lineJoin = 'round';
      ctx.fillStyle = o.skin === 'snake' ? hexA('#5fd35f', hl ? 0.45 : 0.32) : hexA(c, hl ? 0.42 : 0.3);
      poly(o.points, true); ctx.fill(); ctx.stroke();
      if (hl) for (const p of o.points) { ctx.beginPath(); ctx.arc(p[0], p[1], 3 / v.s, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill(); }
      break;
  }
  ctx.shadowBlur = 0;
}

// obiectele de joc convertite, desenate înapoi peste poză (inversul lui toBlocks)
function drawPreview(im, v) {
  const e = (settings.extraX || {})[im.id] || 0;
  const gx = (x) => (x - e - im.xOffset) * im.pxPerBlockX;
  const gy = (y) => im.floorPy - y * im.pxPerBlockY;
  const srcImg = new Map(doc.objects.map((o) => [o.id, o.img]));
  ctx.strokeStyle = PREV; ctx.fillStyle = hexA(PREV, 0.12); ctx.lineWidth = 1.6 / v.s;
  ctx.setLineDash([6 / v.s, 4 / v.s]);
  for (const g of built.objects) {
    if (srcImg.get(g.src) !== im.id) continue;
    if (g.type === 'block' || g.type === 'portal') {
      const x = gx(g.x), y = gy(g.y + g.h), ww = g.w * im.pxPerBlockX, hh = g.h * im.pxPerBlockY;
      ctx.fillRect(x, y, ww, hh); ctx.strokeRect(x, y, ww, hh);
    } else if (g.type === 'spike') {
      const side = g.dir === 'left' || g.dir === 'right';
      const cwid = side && g.small ? 0.5 : 1, chei = !side && g.small ? 0.5 : 1;
      const x0 = g.x, x1 = g.x + cwid, y0 = g.y, y1 = g.y + chei;
      let pts;
      if (g.dir === 'up') pts = [[x0, y0], [x1, y0], [(x0 + x1) / 2, y1]];
      else if (g.dir === 'down') pts = [[x0, y1], [x1, y1], [(x0 + x1) / 2, y0]];
      else if (g.dir === 'left') pts = [[x1, y0], [x1, y1], [x0, (y0 + y1) / 2]];
      else pts = [[x0, y0], [x0, y1], [x1, (y0 + y1) / 2]];
      poly(pts.map(([x, y]) => [gx(x), gy(y)]), true); ctx.fill(); ctx.stroke();
    } else if (g.type === 'orb') {
      ctx.beginPath(); ctx.ellipse(gx(g.x), gy(g.y), 0.4 * im.pxPerBlockX, 0.4 * im.pxPerBlockY, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (g.type === 'pad') {
      const x = gx(g.x), y = gy(g.y + 0.25);
      ctx.fillRect(x, y, (g.w || 1) * im.pxPerBlockX, 0.25 * im.pxPerBlockY); ctx.strokeRect(x, y, (g.w || 1) * im.pxPerBlockX, 0.25 * im.pxPerBlockY);
    } else if (g.type === 'wall') {
      ctx.fillStyle = hexA(g.skin === 'snake' ? '#5fd35f' : PREV, 0.22);
      poly(g.points.map(([x, y]) => [gx(x), gy(y)]), true); ctx.fill(); ctx.stroke();
      ctx.fillStyle = hexA(PREV, 0.12);
    } else if (g.type === 'deco' && g.points) {
      if (g.style === 'chain') ctx.setLineDash([2 / v.s, 5 / v.s]);
      poly(g.points.map(([x, y]) => [gx(x), gy(y)])); ctx.stroke();
      ctx.setLineDash([6 / v.s, 4 / v.s]);
    } else if (g.type === 'deco' && g.snake === 'head') {
      // capul șarpelui: doar un oval în jurul căsuței lui (x-1.5 .. x+len, y-h/2-2 .. y+h/2+3)
      const len = g.len || 4, x0 = g.x - 1.5, x1 = g.x + len, y0 = g.y - g.h / 2 - 2, y1 = g.y + g.h / 2 + 3;
      ctx.beginPath(); ctx.ellipse(gx((x0 + x1) / 2), gy((y0 + y1) / 2), (x1 - x0) / 2 * im.pxPerBlockX, (y1 - y0) / 2 * im.pxPerBlockY, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  // finalul
  if (isNum(built.finishX)) {
    const x = gx(built.finishX);
    if (x >= -50 && x <= photoSize(im).w + 50) {
      ctx.strokeStyle = '#3dff7a'; ctx.lineWidth = 3 / v.s;
      poly([[x, 0], [x, floorOf(im)]]); ctx.stroke();
    }
  }
}

function drawHandles(o, im, v) {
  const r = 5 / v.s;
  for (const hd of handlesOf(o, im)) {
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0b0d2a'; ctx.lineWidth = 1.5 / v.s;
    ctx.fillRect(hd.x - r, hd.y - r, 2 * r, 2 * r); ctx.strokeRect(hd.x - r, hd.y - r, 2 * r, 2 * r);
  }
}

// ce se desenează în timpul unei acțiuni (dreptunghiul tras, linia în lucru, calibrarea)
function drawDraft(im, v) {
  if (drag && drag.type === 'create') {
    const o = makeObj(drag.kind, drag.a, drag.b, true);
    if (o) {
      drawObj(o, im, v, true);
      if (o.kind === 'spikes') {
        const s = toScr(drag.b.x, drag.b.y);
        drag.dirLabel = { x: s.x, y: s.y, t: (DIRS.find((d) => d[0] === o.dir) || [0, o.dir])[1] + ' ' + o.count };
      }
    }
  }
  if (lineDraft && lineDraft.points.length) {
    const pts = lineDraft.points.concat(lineDraft.hover ? [lineDraft.hover] : []);
    const dk = lineDraft.kind || 'line';
    ctx.strokeStyle = COL[dk]; ctx.lineWidth = 2.5 / v.s;
    if (dk === 'wall' && pts.length >= 3) { ctx.fillStyle = hexA(COL.wall, 0.25); poly(pts, true); ctx.fill(); ctx.stroke(); }
    else { poly(pts); ctx.stroke(); }
    for (const p of lineDraft.points) { ctx.beginPath(); ctx.arc(p[0], p[1], 4 / v.s, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); }
  }
  if (calib && hoverPx) {
    const { w } = photoSize(im);
    ctx.strokeStyle = '#ffb21e'; ctx.lineWidth = 2 / v.s;
    if (calib.step === 'floor') { poly([[0, hoverPx.y], [w, hoverPx.y]]); ctx.stroke(); }
    if (calib.step === 'grid') {
      poly([[0, hoverPx.y], [w, hoverPx.y]]); ctx.globalAlpha = 0.4; ctx.stroke(); ctx.globalAlpha = 1;
      if (calib.a) {
        poly([[0, calib.a.y], [w, calib.a.y]]); ctx.stroke();
        poly([[calib.a.x, calib.a.y], [hoverPx.x, hoverPx.y]]); ctx.setLineDash([6 / v.s, 4 / v.s]); ctx.stroke(); ctx.setLineDash([]);
        const d = Math.max(Math.abs(hoverPx.x - calib.a.x), Math.abs(hoverPx.y - calib.a.y));
        ctx.fillStyle = '#ffb21e'; ctx.font = `bold ${14 / v.s}px Trebuchet MS, sans-serif`;
        ctx.fillText(`${calN} pătrățele = ${Math.round(d)} px → ${fmt(d / calN)} px/pătrățel`, hoverPx.x + 12 / v.s, hoverPx.y - 10 / v.s);
      }
    }
  }
  if (drag && drag.type === 'create' && drag.dirLabel) {
    ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.font = 'bold 14px Trebuchet MS, sans-serif'; ctx.fillStyle = '#fff';
    ctx.fillText(drag.dirLabel.t, drag.dirLabel.x + 12, drag.dirLabel.y - 10);
    ctx.restore();
  }
}

// ═════════════════════ banda cu nivelul convertit ═════════════════════
function sheetRange(im) {
  if (!isCal(im)) return null;
  const e = (settings.extraX || {})[im.id] || 0;
  const { w } = photoSize(im);
  return { x0: im.xOffset + e, x1: im.xOffset + e + w / im.pxPerBlockX };
}
let stripMap = null;
function drawStrip() {
  sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const g = sctx.createLinearGradient(0, 0, 0, sh);
  g.addColorStop(0, '#141a5a'); g.addColorStop(1, '#2a2f86');
  sctx.fillStyle = g; sctx.fillRect(0, 0, sw, sh);
  stripMap = null;
  if (!doc) return;
  const objs = built.objects;
  let xmax = isNum(built.finishX) ? built.finishX : 0, ymax = 4;
  for (const im of doc.images) { const r = sheetRange(im); if (r) xmax = Math.max(xmax, r.x1); }
  for (const o of objs) {
    if (o.points) { for (const p of o.points) { xmax = Math.max(xmax, p[0]); ymax = Math.max(ymax, p[1]); } continue; }
    if (o.type === 'deco') { xmax = Math.max(xmax, o.x + (o.len || 4)); ymax = Math.max(ymax, o.y + (o.h || 0) / 2 + 3); continue; }
    xmax = Math.max(xmax, o.x + (o.w || 1)); ymax = Math.max(ymax, o.y + (o.h || 1));
  }
  if (doc.images.some((im) => im.mode === 'ship' || im.mode === 'wave')) ymax = Math.max(ymax, settings.ceiling);
  if (!xmax) { sctx.fillStyle = 'rgba(255,255,255,0.6)'; sctx.font = '12px Trebuchet MS'; sctx.fillText('Calibrează o foaie ca să vezi aici nivelul convertit.', 10, sh / 2 + 4); return; }
  const pad = 6, ymin = -1;
  const k = Math.min((sw - 2 * pad) / (xmax + 2), (sh - 2 * pad) / (ymax + 1 - ymin));
  const ox = pad, oy = sh - pad + ymin * k;
  const X0 = (x) => ox + x * k, Y0 = (y) => oy - y * k;
  stripMap = { k, ox, oy };
  // foile
  doc.images.forEach((im, i) => {
    const r = sheetRange(im); if (!r) return;
    sctx.fillStyle = i === cur ? 'rgba(47,224,255,0.14)' : (i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.06)');
    sctx.fillRect(X0(r.x0), 0, (r.x1 - r.x0) * k, sh);
    sctx.fillStyle = 'rgba(255,255,255,0.45)'; sctx.font = '10px Trebuchet MS';
    sctx.fillText('foaia ' + (i + 1), X0(r.x0) + 3, sh - 3);
  });
  // podeaua
  sctx.fillStyle = '#05060f'; sctx.fillRect(0, Y0(0), sw, sh - Y0(0));
  sctx.strokeStyle = 'rgba(235,245,255,0.9)'; sctx.lineWidth = 1; sctx.beginPath(); sctx.moveTo(0, Y0(0)); sctx.lineTo(sw, Y0(0)); sctx.stroke();
  for (const o of objs) {
    if (o.type === 'deco' && o.points) {
      sctx.strokeStyle = 'rgba(200,220,255,0.45)'; sctx.beginPath();
      if (o.style === 'chain') sctx.setLineDash([2, 3]);
      o.points.forEach((p, i) => (i ? sctx.lineTo(X0(p[0]), Y0(p[1])) : sctx.moveTo(X0(p[0]), Y0(p[1])))); sctx.stroke(); sctx.setLineDash([]);
    } else if (o.type === 'wall' && o.points) {
      sctx.beginPath();
      o.points.forEach((p, i) => (i ? sctx.lineTo(X0(p[0]), Y0(p[1])) : sctx.moveTo(X0(p[0]), Y0(p[1]))));
      sctx.closePath(); sctx.fillStyle = o.skin === 'snake' ? '#1d4a22' : '#0d1030'; sctx.fill(); sctx.strokeStyle = o.skin === 'snake' ? '#5fd35f' : '#2fe0ff'; sctx.stroke();
    } else if (o.type === 'deco' && o.snake === 'head') {
      const len = o.len || 4;
      sctx.strokeStyle = 'rgba(95,211,95,0.8)'; sctx.beginPath();
      sctx.ellipse(X0(o.x + (len - 1.5) / 2), Y0(o.y + 0.5), (len + 1.5) / 2 * k, (o.h / 2 + 2.5) * k, 0, 0, Math.PI * 2); sctx.stroke();
    }
  }
  for (const o of objs) {
    if (o.type === 'block') {
      sctx.fillStyle = '#0d1030'; sctx.strokeStyle = o.slab ? '#8af6ff' : '#2fe0ff';
      sctx.fillRect(X0(o.x), Y0(o.y + o.h), o.w * k, o.h * k); sctx.strokeRect(X0(o.x) + 0.5, Y0(o.y + o.h) + 0.5, o.w * k - 1, o.h * k - 1);
    } else if (o.type === 'spike') {
      const side = o.dir === 'left' || o.dir === 'right';
      const a = side && o.small ? 0.5 : 1, b = !side && o.small ? 0.5 : 1;
      const x0 = X0(o.x), x1 = X0(o.x + a), y0 = Y0(o.y), y1 = Y0(o.y + b);
      sctx.beginPath();
      if (o.dir === 'up') { sctx.moveTo(x0, y0); sctx.lineTo(x1, y0); sctx.lineTo((x0 + x1) / 2, y1); }
      else if (o.dir === 'down') { sctx.moveTo(x0, y1); sctx.lineTo(x1, y1); sctx.lineTo((x0 + x1) / 2, y0); }
      else if (o.dir === 'left') { sctx.moveTo(x1, y0); sctx.lineTo(x1, y1); sctx.lineTo(x0, (y0 + y1) / 2); }
      else { sctx.moveTo(x0, y0); sctx.lineTo(x0, y1); sctx.lineTo(x1, (y0 + y1) / 2); }
      sctx.closePath(); sctx.fillStyle = '#04050b'; sctx.fill(); sctx.strokeStyle = '#f4f7ff'; sctx.lineWidth = 0.8; sctx.stroke(); sctx.lineWidth = 1;
    } else if (o.type === 'orb') {
      sctx.fillStyle = '#ffe14a'; sctx.beginPath(); sctx.arc(X0(o.x), Y0(o.y), Math.max(1.5, 0.4 * k), 0, Math.PI * 2); sctx.fill();
    } else if (o.type === 'pad') {
      sctx.fillStyle = '#ffd23a'; sctx.fillRect(X0(o.x), Y0(o.y + 0.25) - 1, (o.w || 1) * k, Math.max(2, 0.25 * k));
    } else if (o.type === 'portal') {
      const gr = sctx.createLinearGradient(X0(o.x), 0, X0(o.x + o.w), 0);
      gr.addColorStop(0, o.mode === 'wave' ? '#8dff3a' : '#ff4fd8'); gr.addColorStop(1, '#8af6ff');
      sctx.fillStyle = gr; sctx.globalAlpha = 0.75; sctx.fillRect(X0(o.x), Y0(o.y + o.h), o.w * k, o.h * k); sctx.globalAlpha = 1;
    }
  }
  if (isNum(built.finishX)) {
    sctx.strokeStyle = '#3dff7a'; sctx.lineWidth = 2; sctx.beginPath(); sctx.moveTo(X0(built.finishX), 0); sctx.lineTo(X0(built.finishX), Y0(0)); sctx.stroke(); sctx.lineWidth = 1;
  }
  // ce se vede acum din foaia curentă
  const im = curImg();
  if (isCal(im) && cw) {
    const v = view(), e = (settings.extraX || {})[im.id] || 0;
    const bx = (px) => im.xOffset + e + px / im.pxPerBlockX, by = (py) => (im.floorPy - py) / im.pxPerBlockY;
    const x0 = bx(-v.tx / v.s), x1 = bx((cw - v.tx) / v.s), y0 = by((ch - v.ty) / v.s), y1 = by(-v.ty / v.s);
    sctx.strokeStyle = '#ffb21e'; sctx.lineWidth = 1.5;
    sctx.strokeRect(X0(x0), Y0(y1), (x1 - x0) * k, (y1 - y0) * k);
    sctx.lineWidth = 1;
  }
}

// ═════════════════════ geometrie: încadrare, mânere, atingere ═════════════════════
function bbox(o, im) {
  switch (o.kind) {
    case 'block': case 'portal': return { x1: Math.min(o.x1, o.x2), x2: Math.max(o.x1, o.x2), y1: Math.min(o.y1, o.y2), y2: Math.max(o.y1, o.y2) };
    case 'slab': return { x1: Math.min(o.x1, o.x2), x2: Math.max(o.x1, o.x2), y1: o.y - 4, y2: o.y + 4 };
    case 'spikes': return isH(o)
      ? { x1: Math.min(o.basePx, o.tipPx), x2: Math.max(o.basePx, o.tipPx), y1: Math.min(o.y1, o.y2), y2: Math.max(o.y1, o.y2) }
      : { x1: Math.min(o.x1, o.x2), x2: Math.max(o.x1, o.x2), y1: Math.min(o.basePy, o.tipPy), y2: Math.max(o.basePy, o.tipPy) };
    case 'orb': return { x1: o.cx - ORB_R, x2: o.cx + ORB_R, y1: o.cy - ORB_R, y2: o.cy + ORB_R };
    case 'pad': { const f = floorOf(im); return { x1: Math.min(o.x1, o.x2), x2: Math.max(o.x1, o.x2), y1: f - 10, y2: f + 2 }; }
    case 'line': case 'wall': {
      const xs = o.points.map((p) => p[0]), ys = o.points.map((p) => p[1]);
      return { x1: Math.min(...xs), x2: Math.max(...xs), y1: Math.min(...ys), y2: Math.max(...ys) };
    }
  }
  return null;
}
// mânerele: fx / fy = câmpurile schimbate pe x / y (null = nu se schimbă), pi = punctul unei linii
function handlesOf(o, im) {
  if (!objValid(o)) return [];
  const H = (x, y, fx, fy) => ({ x, y, fx, fy });
  switch (o.kind) {
    case 'block': case 'portal': {
      const mx = (o.x1 + o.x2) / 2, my = (o.y1 + o.y2) / 2;
      return [H(o.x1, o.y1, 'x1', 'y1'), H(o.x2, o.y1, 'x2', 'y1'), H(o.x1, o.y2, 'x1', 'y2'), H(o.x2, o.y2, 'x2', 'y2'),
        H(mx, o.y1, null, 'y1'), H(mx, o.y2, null, 'y2'), H(o.x1, my, 'x1', null), H(o.x2, my, 'x2', null)];
    }
    case 'slab': return [H(o.x1, o.y, 'x1', 'y'), H(o.x2, o.y, 'x2', 'y')];
    case 'spikes': return isH(o)
      ? [H(o.basePx, o.y1, 'basePx', 'y1'), H(o.basePx, o.y2, 'basePx', 'y2'), H(o.tipPx, (o.y1 + o.y2) / 2, 'tipPx', null)]
      : [H(o.x1, o.basePy, 'x1', 'basePy'), H(o.x2, o.basePy, 'x2', 'basePy'), H((o.x1 + o.x2) / 2, o.tipPy, null, 'tipPy')];
    case 'pad': { const f = floorOf(im); return [H(o.x1, f - 4, 'x1', null), H(o.x2, f - 4, 'x2', null)]; }
    case 'line': case 'wall': return o.points.map((p, i) => ({ x: p[0], y: p[1], pi: i }));
  }
  return [];
}
function hitHandle(o, im, sp) {
  const v = view(), tol = 12;
  let best = null, bd = 1e9;
  for (const hd of handlesOf(o, im)) {
    const s = toScr(hd.x, hd.y), d = Math.hypot(s.x - sp.x, s.y - sp.y);
    if (d < tol && d < bd) { bd = d; best = hd; }
  }
  return v ? best : null;
}
function distSeg(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / l)) : 0;
  return Math.hypot(p.x - (a[0] + t * dx), p.y - (a[1] + t * dy));
}
function inPoly(q, pts) {
  let in_ = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a[1] > q.y) !== (b[1] > q.y) && q.x < ((b[0] - a[0]) * (q.y - a[1])) / (b[1] - a[1]) + a[0]) in_ = !in_;
  }
  return in_;
}
function hitTest(q) {
  const im = curImg(), v = view(), tol = 8 / v.s;
  let best = null, ba = Infinity;
  for (const o of doc.objects) {
    if (o.img !== im.id || !objValid(o)) continue;
    let area;
    if (o.kind === 'line') {
      let d = Infinity;
      for (let i = 1; i < o.points.length; i++) d = Math.min(d, distSeg(q, o.points[i - 1], o.points[i]));
      if (d > tol) continue;
      area = 1e7;   // liniile (tavan, dealuri) sunt lungi: obiectele de lângă ele au prioritate
    } else if (o.kind === 'wall') {
      let d = Infinity;
      for (let i = 0; i < o.points.length; i++) d = Math.min(d, distSeg(q, o.points[i], o.points[(i + 1) % o.points.length]));
      if (d > tol && !inPoly(q, o.points)) continue;
      const b = bbox(o, im);
      area = (b.x2 - b.x1 + 1) * (b.y2 - b.y1 + 1);
    } else {
      const b = bbox(o, im);
      if (q.x < b.x1 - tol || q.x > b.x2 + tol || q.y < b.y1 - tol || q.y > b.y2 + tol) continue;
      area = (b.x2 - b.x1 + 1) * (b.y2 - b.y1 + 1);
    }
    if (area <= ba) { ba = area; best = o; }
  }
  return best;
}

const XF = ['x1', 'x2', 'cx', 'basePx', 'tipPx'], YF = ['y1', 'y2', 'y', 'cy', 'basePy', 'tipPy'];
function moveFrom(orig, o, dx, dy) {
  for (const k of XF) if (isNum(orig[k])) o[k] = orig[k] + dx;
  if (o.kind !== 'pad') for (const k of YF) if (isNum(orig[k])) o[k] = orig[k] + dy;
  if (orig.points) o.points = orig.points.map(([x, y]) => [x + dx, y + dy]);
}
function normalize(o) {
  const sw2 = (a, b) => { if (isNum(o[a]) && isNum(o[b]) && o[a] > o[b]) { const t = o[a]; o[a] = o[b]; o[b] = t; } };
  if (o.kind === 'block' || o.kind === 'portal') { sw2('x1', 'x2'); sw2('y1', 'y2'); }
  if (o.kind === 'slab' || o.kind === 'pad') sw2('x1', 'x2');
  if (o.kind === 'spikes') { if (isH(o)) sw2('y1', 'y2'); else sw2('x1', 'x2'); }
}

// ═════════════════════ crearea obiectelor ═════════════════════
function spikeDirFor(a, b) {
  if (toolOpts.spikeDir !== 'auto') return toolOpts.spikeDir;
  const dx = b.x - a.x, dy = b.y - a.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dy <= 0 ? 'up' : 'down';
  return dx >= 0 ? 'right' : 'left';
}
function makeObj(kind, a, b, preview) {
  const im = curImg();
  const x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x), y1 = Math.min(a.y, b.y), y2 = Math.max(a.y, b.y);
  const mode = kind === 'portal' ? toolOpts.portalMode : null;
  const o = { id: preview ? '(nou)' : X.nextId(doc.objects, cur + 1, kind, mode), img: im.id, kind };
  const min = preview ? 0 : 2;
  switch (kind) {
    case 'block': if (x2 - x1 < min || y2 - y1 < min) return null; Object.assign(o, { x1, x2, y1, y2 }); break;
    case 'portal': if (x2 - x1 < min || y2 - y1 < min) return null; Object.assign(o, { mode, x1, x2, y1, y2 }); break;
    case 'slab': if (x2 - x1 < min) return null; Object.assign(o, { x1, x2, y: Math.round((a.y + b.y) / 2) }); break;
    case 'pad': if (x2 - x1 < min) return null; Object.assign(o, { x1, x2 }); break;
    case 'orb': Object.assign(o, { cx: b.x, cy: b.y }); break;
    case 'spikes': {
      const dir = spikeDirFor(a, b);
      if (x2 - x1 < min || y2 - y1 < min) return null;
      if (dir === 'up' || dir === 'down') {
        const n = isCal(im) ? Math.round((x2 - x1) / im.pxPerBlockX) : Math.round((x2 - x1) / Math.max(1, y2 - y1));
        Object.assign(o, { dir, x1, x2, basePy: dir === 'up' ? y2 : y1, tipPy: dir === 'up' ? y1 : y2, count: Math.max(1, n) });
      } else {
        const n = isCal(im) ? Math.round((y2 - y1) / im.pxPerBlockY) : Math.round((y2 - y1) / Math.max(1, x2 - x1));
        Object.assign(o, { dir, y1, y2, basePx: dir === 'left' ? x2 : x1, tipPx: dir === 'left' ? x1 : x2, count: Math.max(1, n) });
      }
      break;
    }
    default: return null;
  }
  return o;
}
// obiectul nou se pune după ultimul obiect al aceleiași foi (lista rămâne grupată pe foi, ca în fișier)
function insertObj(o, after) {
  let i = after ? doc.objects.indexOf(after) : -1;
  if (i < 0) {
    i = -1;
    doc.objects.forEach((q, j) => { if (q.img === o.img) i = j; });
    if (i < 0) { const sn = sheetNoOf(o.img); doc.objects.forEach((q, j) => { if (sheetNoOf(q.img) < sn) i = j; }); }
  }
  doc.objects.splice(i + 1, 0, o);
}
function addObj(o, after) {
  pushUndo();
  insertObj(o, after);
  selId = o.id;
  changed();
}

// ═════════════════════ indicatorul (mouse / deget / creion) ═════════════════════
const pointers = new Map();
function evPt(e) { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

cv.addEventListener('pointerdown', (e) => {
  if (!doc) return;
  e.preventDefault();
  try { cv.setPointerCapture(e.pointerId); } catch (err) { /* nimic */ }
  const p = evPt(e);
  pointers.set(e.pointerId, p);
  if (pointers.size === 2) { abortDrag(); startPinch(); return; }
  if (pointers.size > 2) return;
  const v = view(), q = toPx(p), qr = rnd(q);
  if (e.button === 1 || e.button === 2 || spaceDown || tool === 'hand') {
    drag = { type: 'pan', sx: p.x, sy: p.y, tx0: v.tx, ty0: v.ty }; updateCursor(); return;
  }
  if (e.button !== 0) return;
  if (calib) { calibClick(qr); return; }
  if (tool === 'select') {
    const so = selObj();
    if (so && so.img === curImg().id) {
      const hd = hitHandle(so, curImg(), p);
      if (hd) { drag = { type: 'handle', hd, snap: snap(), orig: clone(so), moved: false }; return; }
    }
    const hit = hitTest(q);
    if (hit) {
      selId = hit.id; renderSide(); requestDraw();
      drag = { type: 'move', start: qr, snap: snap(), orig: clone(hit), moved: false };
    } else {
      if (selId) { selId = null; renderSide(); requestDraw(); }
      drag = { type: 'pan', sx: p.x, sy: p.y, tx0: v.tx, ty0: v.ty };
    }
    return;
  }
  if (tool === 'line' || tool === 'wall') { lineClick(qr, p, tool); return; }
  drag = { type: 'create', kind: tool, a: qr, b: qr };
  requestDraw();
});

cv.addEventListener('pointermove', (e) => {
  if (!doc) return;
  const p = evPt(e);
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
  const q = toPx(p), qr = rnd(q);
  hoverPx = qr;
  showCoords(q);
  if (drag && drag.type === 'pinch') { updatePinch(); return; }
  if (!drag) {
    if (lineDraft) { lineDraft.hover = [qr.x, qr.y]; requestDraw(); }
    if (calib) requestDraw();
    updateCursor(p, q);
    return;
  }
  const v = view();
  if (drag.type === 'pan') { v.tx = drag.tx0 + p.x - drag.sx; v.ty = drag.ty0 + p.y - drag.sy; requestDraw(); return; }
  if (drag.type === 'create') { drag.b = qr; requestDraw(); return; }
  const o = selObj();
  if (!o) { drag = null; return; }
  if (drag.type === 'move') {
    const dx = qr.x - drag.start.x, dy = qr.y - drag.start.y;
    if (!drag.moved && Math.hypot(dx, dy) * v.s < 4) return;
    if (!drag.moved) { pushUndo(drag.snap); drag.moved = true; }
    moveFrom(drag.orig, o, dx, dy);
  } else if (drag.type === 'handle') {
    if (!drag.moved) { pushUndo(drag.snap); drag.moved = true; }
    const hd = drag.hd;
    if (hd.pi != null) o.points[hd.pi] = [qr.x, qr.y];
    else { if (hd.fx) o[hd.fx] = qr.x; if (hd.fy) o[hd.fy] = qr.y; }
  }
  liveChanged();
});

function endPointer(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  if (drag && drag.type === 'pinch') { if (pointers.size < 2) drag = null; return; }
  if (!drag) return;
  const d = drag;
  drag = null;
  if (d.type === 'create') {
    if (e.type === 'pointercancel') { requestDraw(); return; }
    const o = makeObj(d.kind, d.a, d.b, false);
    if (o) addObj(o);
    else { toast(d.kind === 'orb' ? '' : 'Trage mai mult ca să desenezi (ține apăsat și trage).'); requestDraw(); }
  } else if (d.type === 'move' || d.type === 'handle') {
    const o = selObj();
    if (o && d.moved) { normalize(o); changed(); }
  }
  updateCursor();
}
cv.addEventListener('pointerup', endPointer);
cv.addEventListener('pointercancel', endPointer);
cv.addEventListener('pointerleave', () => { hoverPx = null; if (lineDraft) { lineDraft.hover = null; requestDraw(); } });
cv.addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('dblclick', (e) => { e.preventDefault(); if (lineDraft) finishLine(); });

function abortDrag() {
  if (!drag) return;
  if ((drag.type === 'move' || drag.type === 'handle') && drag.moved) {
    const o = selObj();
    if (o) { for (const k of Object.keys(o)) delete o[k]; Object.assign(o, drag.orig); }
    undoStack.pop();
    liveChanged();
  }
  drag = null;
  requestDraw();
}
function startPinch() {
  const [a, b] = [...pointers.values()];
  const v = view();
  drag = { type: 'pinch', d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), m0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, s0: v.s, tx0: v.tx, ty0: v.ty };
}
function updatePinch() {
  const pts = [...pointers.values()];
  if (pts.length < 2) return;
  const [a, b] = pts, v = view(), d = drag;
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const { w, h } = photoSize(curImg());
  const s = Math.max(Math.min(cw / w, ch / h) * 0.3, Math.min(24, d.s0 * Math.hypot(a.x - b.x, a.y - b.y) / d.d0));
  const px = (d.m0.x - d.tx0) / d.s0, py = (d.m0.y - d.ty0) / d.s0;
  v.s = s; v.tx = m.x - px * s; v.ty = m.y - py * s;
  requestDraw();
}

cv.addEventListener('wheel', (e) => {
  if (!doc) return;
  e.preventDefault();
  const p = evPt(e);
  if (e.shiftKey && !e.ctrlKey) { const v = view(); v.tx -= (e.deltaY || e.deltaX); requestDraw(); return; }
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
  const k = e.ctrlKey ? 0.01 : 0.0015;
  zoomAt(p.x, p.y, Math.exp(-e.deltaY * unit * k));
}, { passive: false });

function updateCursor(p, q) {
  let c = 'crosshair';
  if (spaceDown || tool === 'hand' || (drag && drag.type === 'pan')) c = drag && drag.type === 'pan' ? 'grabbing' : 'grab';
  else if (tool === 'select' && p && q && !calib) {
    const so = selObj();
    if (so && so.img === curImg().id && hitHandle(so, curImg(), p)) c = 'nwse-resize';
    else c = hitTest(q) ? 'move' : 'default';
  }
  cv.style.cursor = c;
}

// ───────── linia ─────────
function lineClick(qr, sp, kind) {
  const now = Date.now();
  if (lineDraft && lineDraft.lastT && now - lineDraft.lastT < 380 && Math.hypot(sp.x - lineDraft.lastS.x, sp.y - lineDraft.lastS.y) < 8) {
    finishLine(); return;   // dublu-clic / dublă atingere
  }
  if (!lineDraft) lineDraft = { kind: kind || 'line', points: [] };
  lineDraft.points.push([qr.x, qr.y]);
  lineDraft.lastT = now; lineDraft.lastS = sp;
  renderToolOpts(); requestDraw();
}
function finishLine() {
  if (!lineDraft) return;
  const pts = lineDraft.points, kind = lineDraft.kind || 'line';
  lineDraft = null;
  if (pts.length >= (kind === 'wall' ? 3 : 2)) {
    const o = { id: X.nextId(doc.objects, cur + 1, kind), img: curImg().id, kind };
    if (kind === 'wall') { if (toolOpts.wallSkin) o.skin = toolOpts.wallSkin; }
    else {
      if (toolOpts.lineFill) o.fill = toolOpts.lineFill;
      if (toolOpts.lineStyle) o.style = toolOpts.lineStyle;
    }
    o.points = pts;
    addObj(o);
  } else toast(kind === 'wall' ? 'Un perete are nevoie de cel puțin trei puncte.' : 'O linie are nevoie de cel puțin două puncte.');
  renderToolOpts(); requestDraw();
}

// ═════════════════════ calibrarea ═════════════════════
function startCalib(step, guided) {
  if (lineDraft) finishLine();
  calib = { step, a: null, guided: !!guided };
  if (calStretch == null) calStretch = stretchOf(curImg()) || stretchOf(doc.images[cur - 1]) || 1;
  renderToolOpts(); renderBanner(); requestDraw(); updateCursor();
}
function stretchOf(im) { return im && isNum(im.pxPerBlockX) && isNum(im.pxPerBlockY) && im.pxPerBlockX ? r2(im.pxPerBlockY / im.pxPerBlockX) : null; }
function endCalib() { calib = null; renderToolOpts(); renderBanner(); requestDraw(); updateCursor(); }
function calibClick(q) {
  const im = curImg();
  if (calib.step === 'floor') {
    pushUndo(); im.floorPy = q.y; changed();
    if (calib.guided && !(isNum(im.pxPerBlockY) && isNum(im.pxPerBlockX))) { startCalib('grid', true); toast('Podeaua e la y = ' + q.y + '. Acum mărimea pătrățelului.'); }
    else { endCalib(); afterCalib(); }
    return;
  }
  if (calib.step === 'grid') {
    if (!calib.a) { calib.a = q; renderToolOpts(); requestDraw(); return; }
    const d = Math.max(Math.abs(q.x - calib.a.x), Math.abs(q.y - calib.a.y));
    const n = calN > 0 ? calN : 1;
    if (d / n < 3) { toast('Punctele sunt prea apropiate — atinge două linii mai depărtate.'); calib.a = null; renderToolOpts(); return; }
    const st = calStretch > 0 ? calStretch : 1;
    pushUndo();
    im.pxPerBlockY = r2(d / n);
    im.pxPerBlockX = st === 1 ? im.pxPerBlockY : im.pxPerBlockY / st;
    changed();
    toast(`Un pătrățel = ${fmt(im.pxPerBlockY)} px (pe orizontală ${fmt(im.pxPerBlockX)} px, întindere ${st}×).`);
    endCalib(); afterCalib();
  }
}
// după calibrarea ghidată: dacă lipsește xOffset, propune-l
function afterCalib() {
  const im = curImg();
  if (isNum(im.xOffset)) return;
  const s = xOffsetSuggestions();
  const first = s[0];
  if (first) {
    pushUndo(); im.xOffset = first.v; changed();
    toast(`Foaia începe la x = ${first.v} (${first.what}). Poți schimba în panoul foii.`);
  } else toast('Mai trebuie: unde începe foaia (x, în blocuri) — în panoul foii.');
}
function xOffsetSuggestions() {
  const out = [];
  if (cur === 0) { out.push({ v: 10, what: '10 blocuri de elan la start' }); return out; }
  const prev = doc.images[cur - 1];
  if (!isCal(prev)) return out;
  const pw = photoSize(prev).w;
  out.push({ v: Math.round(prev.xOffset + pw / prev.pxPerBlockX), what: 'imediat după foaia anterioară (lățimea ei)' });
  const objs = doc.objects.filter((o) => o.img === prev.id && objValid(o) && o.kind !== 'line');
  const portals = objs.filter((o) => o.kind === 'portal');
  const ref = portals.length ? portals : objs;
  if (ref.length) {
    const right = Math.max(...ref.map((o) => bbox(o, prev).x2));
    out.push({ v: Math.ceil(prev.xOffset + right / prev.pxPerBlockX), what: portals.length ? 'după poarta foii anterioare' : 'după ultimul obiect al foii anterioare' });
  }
  return out;
}

// ═════════════════════ undo / redo, salvarea ═════════════════════
const snap = () => JSON.stringify({ images: doc.images, objects: doc.objects });
function pushUndo(s, tag) {
  const now = Date.now();
  if (tag && tag === lastUndoTag && now - lastUndoT < 1000) { lastUndoT = now; return; }
  lastUndoTag = tag || null; lastUndoT = now;
  undoStack.push(s || snap());
  if (undoStack.length > 300) undoStack.shift();
  redoStack = [];
}
function restore(s) {
  const d = JSON.parse(s);
  // mărimea pozelor rămâne cea citită din poze
  d.images.forEach((im) => { const old = doc.images.find((o) => o.id === im.id); if (old && !isNum(im.widthPx)) { im.widthPx = old.widthPx; im.heightPx = old.heightPx; } });
  doc.images = d.images; doc.objects = d.objects;
  if (selId && !objById(selId)) selId = null;
  if (cur >= doc.images.length) cur = doc.images.length - 1;
  doc.images.forEach(loadPhoto);
  changed();
}
function undo() { if (drag) return; if (lineDraft) { lineDraft.points.pop(); if (!lineDraft.points.length) lineDraft = null; renderToolOpts(); requestDraw(); return; } if (!undoStack.length) return toast('Nimic de anulat.'); redoStack.push(snap()); restore(undoStack.pop()); lastUndoTag = null; }
function redo() { if (drag) return; if (!redoStack.length) return toast('Nimic de refăcut.'); undoStack.push(snap()); restore(redoStack.pop()); lastUndoTag = null; }

let liveQueued = false;
function liveChanged() {
  // în timpul tragerii: conversia + desenul, o dată pe cadru
  if (liveQueued) return;
  liveQueued = true;
  requestAnimationFrame(() => { liveQueued = false; rebuild(); requestDraw(); renderStatus(); });
}
function changed(noDirty) {
  if (!doc) return;
  if (!noDirty) { dirty = true; scheduleSave(); }
  rebuild();
  renderTop(); renderTabs(); renderSide(); renderStatus(); renderBanner();
  requestDraw();
}
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 400);
}
function saveNow() {
  if (!doc || draftPending || !dirty) return;
  const ok = store.set(DRAFT_PREFIX + doc.slug, JSON.stringify({ v: 1, savedAt: Date.now(), doc: { slug: doc.slug, name: doc.name, headerNote: doc.headerNote, images: doc.images, objects: doc.objects } }));
  saveSettings();
  msgs.saved = ok ? 'Ciorna e salvată în browser.' : 'Nu pot salva ciorna în acest browser (exportă des!).';
  renderStatus();
}
function saveSettings() { if (doc) store.set(SETTINGS_PREFIX + doc.slug, JSON.stringify(settings)); }

// ═════════════════════ interfața: unelte ═════════════════════
function svg(name) { return `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[name]}</svg>`; }
function buildTools() {
  const el = $('tools');
  el.innerHTML = TOOLS.map((t) => `<button class="tool" data-tool="${t.id}" title="${esc(t.label)} (${t.key.toUpperCase()}${t.num ? ' sau ' + t.num : ''})">${svg(t.id)}<span>${esc(t.label)}</span><span class="k">${t.num}</span></button>`).join('') +
    '<div class="tools-sep"></div>' +
    `<button class="tool" id="dupBtn" title="Dublează obiectul ales (Ctrl/Cmd+D)">${svg('dup')}<span>Dublează</span></button>` +
    `<button class="tool danger" id="delBtn" title="Șterge obiectul ales (Delete)">${svg('del')}<span>Șterge</span></button>`;
  el.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tool) setTool(b.dataset.tool);
    else if (b.id === 'dupBtn') duplicateSel();
    else if (b.id === 'delBtn') deleteSel();
  };
}
function setTool(t) {
  if (lineDraft && t !== lineDraft.kind) finishLine();
  if (calib) calib = null;
  tool = t;
  for (const b of document.querySelectorAll('#tools [data-tool]')) b.classList.toggle('on', b.dataset.tool === t);
  renderToolOpts(); updateCursor(); requestDraw();
}
function seg(name, opts, curv) {
  return `<span class="seg">${opts.map(([v, l]) => `<button class="small ${v === curv ? 'on' : ''}" data-opt="${name}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</span>`;
}
function renderToolOpts() {
  const el = $('toolopts');
  let h = '', hint = '';
  if (calib) {
    if (calib.step === 'floor') {
      h = `<b>Calibrare${calib.guided ? ' — pasul 1 din 2' : ''}: podeaua</b>`;
      hint = 'Atinge linia podelei (marginea de jos a desenului, unde stau țepii).';
    } else {
      h = `<b>Calibrare${calib.guided ? ' — pasul 2 din 2' : ''}:</b> <label>pătrățele între linii <input type="number" id="calN" min="1" step="1" value="${calN}" style="width:56px"></label>` +
        ` <label title="1 = pătrățelele rămân pătrate (pxPerBlockX = pxPerBlockY); nivelurile cu desen înghesuit folosesc 1.5">întindere <input type="number" id="calSt" min="0.5" step="0.25" value="${calStretch || 1}" style="width:60px">×</label>`;
      hint = calib.a ? `Acum atinge linia caietului aflată la ${calN} pătrățele de prima (în sus/jos sau la dreapta).`
        : `Atinge o linie a caietului; apoi alta aflată la ${calN} pătrățele de ea (schimbă numărul sus).`;
    }
    h += ` <span class="push"></span><button class="small" id="calCancel">Anulează calibrarea</button>`;
    el.innerHTML = h;
    const n = $('calN'); if (n) n.onchange = () => { calN = Math.max(1, parseFloat(n.value) || 1); renderToolOpts(); requestDraw(); };
    const st = $('calSt'); if (st) st.onchange = () => { calStretch = Math.max(0.1, parseFloat(st.value.replace(',', '.')) || 1); };
    $('calCancel').onclick = endCalib;
    setHint(hint, true);
    return;
  }
  const t = TOOLS.find((x) => x.id === tool);
  if (!['spikes', 'portal', 'line', 'wall'].includes(tool)) h += `<span class="lbl">Unealta:</span> <b>${esc(t ? t.label : '')}</b>`;
  if (tool === 'spikes') h += `<span class="lbl">Direcție:</span>${seg('spikeDir', DIRS, toolOpts.spikeDir)}`;
  if (tool === 'portal') h += `<span class="lbl">Poarta spre:</span>${seg('portalMode', PORTAL_MODES, toolOpts.portalMode)}`;
  if (tool === 'line') {
    h += `<span class="lbl">Umplere:</span>${seg('lineFill', FILLS, toolOpts.lineFill)}`;
    h += ` <span class="lbl">Stil:</span>${seg('lineStyle', STYLES, toolOpts.lineStyle)}`;
    if (lineDraft) h += ` <button class="small primary" id="lineDone">Gata linia (${lineDraft.points.length})</button> <button class="small" id="lineCancel">Renunță</button>`;
  }
  if (tool === 'wall') {
    h += `<span class="lbl">Aspect:</span>${seg('wallSkin', SKINS, toolOpts.wallSkin)}`;
    if (lineDraft) h += ` <button class="small primary" id="lineDone">Gata peretele (${lineDraft.points.length})</button> <button class="small" id="lineCancel">Renunță</button>`;
  }
  el.innerHTML = h;
  const ld = $('lineDone'); if (ld) ld.onclick = finishLine;
  const lc = $('lineCancel'); if (lc) lc.onclick = () => { lineDraft = null; renderToolOpts(); requestDraw(); };
  setHint(t ? t.hint : '', false);
}
function setHint(t, strong) {
  const b = $('hintBox');
  b.textContent = t || '';
  b.hidden = !t;
  b.classList.toggle('strong', !!strong);
}
// comutatoarele de vedere (în bara foilor)
function renderViewOpts() {
  const h = `<label><input type="checkbox" data-set="grid" ${settings.grid ? 'checked' : ''}> grilă</label>` +
    `<label title="Obiectele trasate (transcrierea)"><input type="checkbox" data-set="trans" ${settings.trans ? 'checked' : ''}> trasat</label>` +
    `<label style="color:${PREV}" title="Obiectele de joc, după conversie (N)"><input type="checkbox" data-set="preview" ${settings.preview ? 'checked' : ''}> în joc</label>` +
    `<label title="Cât de tare se vede poza">◐ <input type="range" id="alpha" min="0.15" max="1" step="0.05" value="${settings.photoAlpha}" style="width:56px"></label>`;
  $('viewopts').innerHTML = h;
  $('alpha').oninput = (e) => { settings.photoAlpha = parseFloat(e.target.value); saveSettings(); requestDraw(); };
}
$('viewopts').addEventListener('change', (e) => {
  const k = e.target.dataset && e.target.dataset.set;
  if (!k) return;
  settings[k] = e.target.checked; saveSettings(); requestDraw();
});
$('toolopts').addEventListener('click', (e) => {
  const b = e.target.closest('[data-opt]');
  if (!b) return;
  toolOpts[b.dataset.opt] = b.dataset.v;
  // aplică și obiectului ales, dacă e de același fel (ex. schimbi direcția țepilor abia desenați)
  const o = selObj();
  if (o && b.dataset.opt === 'portalMode' && o.kind === 'portal') { pushUndo(); setPortalMode(o, b.dataset.v); changed(); }
  if (o && b.dataset.opt === 'spikeDir' && o.kind === 'spikes' && b.dataset.v !== 'auto') { pushUndo(); setSpikeDir(o, b.dataset.v); changed(); }
  if (o && b.dataset.opt === 'lineFill' && o.kind === 'line') { pushUndo(); if (b.dataset.v) o.fill = b.dataset.v; else delete o.fill; changed(); }
  if (o && b.dataset.opt === 'lineStyle' && o.kind === 'line') { pushUndo(); if (b.dataset.v) o.style = b.dataset.v; else delete o.style; changed(); }
  if (o && b.dataset.opt === 'wallSkin' && o.kind === 'wall') { pushUndo(); if (b.dataset.v) o.skin = b.dataset.v; else delete o.skin; changed(); }
  renderToolOpts();
});

function setSpikeDir(o, d) {
  const b = bbox(o, curImg());
  const nowH = d === 'left' || d === 'right';
  if (isH(o) === nowH) {
    if (!nowH && ((d === 'up') !== (o.basePy > o.tipPy))) { const t = o.basePy; o.basePy = o.tipPy; o.tipPy = t; }
    if (nowH && ((d === 'left') !== (o.basePx > o.tipPx))) { const t = o.basePx; o.basePx = o.tipPx; o.tipPx = t; }
    o.dir = d; return;
  }
  for (const k of ['x1', 'x2', 'y1', 'y2', 'basePy', 'tipPy', 'basePx', 'tipPx']) delete o[k];
  o.dir = d;
  if (nowH) Object.assign(o, { y1: b.y1, y2: b.y2, basePx: d === 'left' ? b.x2 : b.x1, tipPx: d === 'left' ? b.x1 : b.x2 });
  else Object.assign(o, { x1: b.x1, x2: b.x2, basePy: d === 'up' ? b.y2 : b.y1, tipPy: d === 'up' ? b.y1 : b.y2 });
}
function setPortalMode(o, m) {
  const wasFinish = o.mode === 'finish';
  o.mode = m;
  // id-ul automat urmează modul (i2_portal1 <-> i2_finish1), doar dacă era unul automat
  const sn = sheetNoOf(o.img);
  if ((m === 'finish') !== wasFinish && new RegExp('^i' + sn + '_(portal|finish)\\d+$').test(o.id)) {
    const nid = X.nextId(doc.objects, sn, 'portal', m);
    if (selId === o.id) selId = nid;
    o.id = nid;
  }
}

function duplicateSel() {
  const o = selObj();
  if (!o) return toast('Alege întâi un obiect.');
  const c = clone(o);
  c.id = X.nextId(doc.objects, sheetNoOf(o.img), o.kind, o.mode);
  moveFrom(clone(o), c, 20, o.kind === 'pad' ? 0 : -20);
  addObj(c, o);
}
function deleteSel() {
  const o = selObj();
  if (!o) return toast('Alege întâi un obiect.');
  pushUndo();
  doc.objects.splice(doc.objects.indexOf(o), 1);
  selId = null;
  changed();
}

// ═════════════════════ interfața: sus, foi, panou ═════════════════════
function renderTop() {
  $('docName').innerHTML = doc.name ? `<b>${esc(doc.name)}</b>` : '';
  const si = $('slugIn');
  if (document.activeElement !== si) si.value = doc.slug;
  si.readOnly = fromFile;
  si.title = fromFile ? 'Slug-ul nivelului (din fișier)' : 'Slug-ul nivelului nou (numele folderului din levels/)';
  const e = indexEntry(doc.slug);
  $('docBadge').innerHTML = (e && e.draft ? '<span class="badge">ciornă</span> ' : '') + (fromFile ? '' : '<span class="badge gray">nou / nesalvat în proiect</span>');
  $('undoBtn').disabled = !undoStack.length; $('redoBtn').disabled = !redoStack.length;
}
$('slugIn').addEventListener('change', (e) => {
  const v = e.target.value.trim();
  if (!SLUG_RE.test(v)) { e.target.classList.add('bad'); toast('Slug-ul poate avea doar litere mici, cifre și „-”.'); return; }
  e.target.classList.remove('bad');
  if (v === doc.slug) return;
  doc.slug = v; dirty = true; scheduleSave(); renderTop();
});

function renderTabs() {
  const el = $('tabs');
  el.innerHTML = doc.images.map((im, i) => {
    return `<button class="tab ${i === cur ? 'on' : ''}" data-i="${i}" title="${esc(im.src)} — ${doc.objects.filter((o) => o.img === im.id).length} obiecte"><span class="dot ${isCal(im) ? 'ok' : ''}" title="${isCal(im) ? 'calibrată' : 'necalibrată'}"></span>Foaia ${i + 1} · ${esc((SHEET_MODES.find((m) => m[0] === im.mode) || [0, im.mode || '?'])[1])}</button>`;
  }).join('') + '<button class="tab" id="addSheet" title="Adaugă o foaie (o poză nouă)">+ foaie</button>';
}
$('tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'addSheet') { $('addSheetFile').value = ''; $('addSheetFile').click(); return; }
  switchSheet(+b.dataset.i);
});
function switchSheet(i) {
  if (i < 0 || i >= doc.images.length || i === cur) return;
  if (lineDraft) finishLine();
  calib = null;
  cur = i;
  const so = selObj();
  if (so && so.img !== curImg().id) selId = null;
  renderTabs(); renderSide(); renderToolOpts(); renderBanner(); renderStatus(); requestDraw();
}
$('addSheetFile').addEventListener('change', (e) => {
  const files = Array.from(e.target.files || []);
  if (!files.length) return;
  pushUndo();
  for (const f of files) {
    let n = doc.images.length + 1;
    while (doc.images.some((im) => im.id === 'img' + n)) n++;
    const im = { id: 'img' + n, src: `drawings/${doc.slug}_${String.fromCharCode(96 + doc.images.length + 1)}${/\.png$/i.test(f.name) ? '.png' : '.jpeg'}`,
      mode: 'cube', widthPx: null, heightPx: null, floorPy: null, xOffset: null, pxPerBlockX: null, pxPerBlockY: null };
    photos[im.id] = { url: URL.createObjectURL(f) };
    doc.images.push(im);
    loadPhoto(im);
  }
  cur = doc.images.length - 1;
  changed();
});
$('sheetFile').addEventListener('change', (e) => {
  const f = (e.target.files || [])[0];
  if (!f) return;
  const im = curImg();
  photos[im.id] = { url: URL.createObjectURL(f) };
  if (views[im.id]) views[im.id].fitted = false;
  loadPhoto(im);
});

// ───────── panoul din dreapta ─────────
// fiecare secțiune: se reface doar când i se schimbă structura (sig); altfel doar valorile câmpurilor nefocalizate
function patch(el, sig, html) {
  if (el.dataset.sig !== sig) { el.innerHTML = html; el.dataset.sig = sig; return true; }
  return false;
}
function setVals(el, getter) {
  for (const inp of el.querySelectorAll('[data-k]')) {
    if (inp === document.activeElement) continue;
    const v = getter(inp.dataset.k);
    if (inp.type === 'checkbox') inp.checked = !!v;
    else inp.value = v == null ? '' : String(v);
    inp.classList.remove('bad');
  }
}
function renderSide() {
  if (!doc) return;
  renderSheetPanel(); renderObjPanel(); renderList(); renderRemoved(); renderSettings();
}

function renderSheetPanel() {
  const el = $('secSheet'), im = curImg();
  const sugg = xOffsetSuggestions();
  const missing = [];
  if (!isNum(im.floorPy)) missing.push('podeaua');
  if (!isNum(im.pxPerBlockY) || !isNum(im.pxPerBlockX)) missing.push('mărimea pătrățelului');
  if (!isNum(im.xOffset)) missing.push('unde începe foaia');
  const sig = [im.id, cur, missing.join(), sugg.map((s) => s.v + s.what).join(), (photos[im.id] || {}).ok].join('|');
  const sz = photoSize(im);
  // foaia calibrată: panoul e strâns (se deschide la cerere), ca să rămână loc pentru obiectul ales
  const open = sheetOpen[im.id] != null ? sheetOpen[im.id] : !isCal(im);
  patch(el, sig + '|' + open, `
    <details id="sheetDet" ${open ? 'open' : ''}><summary><h3>Foaia ${cur + 1} ${isCal(im) ? '<span class="badge" style="background:#3dff7a">calibrată</span>' : '<span class="badge">necalibrat</span>'}
      <span class="sumx">${isCal(im) ? `podea ${fmt(im.floorPy, 0)} · pătrățel ${fmt(im.pxPerBlockY)} px · x ${fmt(im.xOffset, 1)}` : ''}</span></h3></summary>
    ${missing.length ? `<div class="warn">Lipsește: ${missing.join(', ')}.</div><button class="primary" data-act="guided">Calibrează pas cu pas</button>` : ''}
    <div class="fld"><label>Poza (în proiect)</label><div class="inl"><input type="text" data-k="src" spellcheck="false"><button class="small" data-act="pickPhoto">Altă poză…</button></div></div>
    <div class="fld"><label>Modul foii</label><select data-k="mode">${SHEET_MODES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
    <div class="fld"><label>Mărimea pozei</label><span>${sz.w} × ${sz.h} px</span></div>
    <div class="fld"><label>Podeaua (y px)</label><div class="inl"><input type="number" step="1" data-k="floorPy"><button class="small" data-act="calFloor">Atinge pe poză</button></div></div>
    <div class="fld"><label>Pătrățel vertical<br>(pxPerBlockY)</label><input type="number" step="0.01" data-k="pxPerBlockY"></div>
    <div class="fld"><label>Pătrățel orizontal<br>(pxPerBlockX)</label><input type="number" step="0.01" data-k="pxPerBlockX"></div>
    <div class="fld"><label>Întindere orizontală</label><div class="inl"><input type="number" step="0.25" min="0.25" data-k="stretch" style="width:64px">× <button class="small" data-act="calGrid">Măsoară pătrățelul</button></div></div>
    <div class="fld"><label>Începe la x<br>(xOffset, blocuri)</label><input type="number" step="0.5" data-k="xOffset"></div>
    ${sugg.length ? `<div class="sugg">${sugg.map((s, i) => `<button class="small" data-act="xo${i}" title="${esc(s.what)}">x = ${s.v} · ${esc(s.what)}</button>`).join('')}</div>` : (cur > 0 ? '<div class="help">Calibrează întâi foaia anterioară ca să pot propune unde începe asta.</div>' : '')}
    <div class="help">Întinderea: 1 = pătrățelele rămân pătrate (pxPerBlockX = pxPerBlockY); la desenele înghesuite pe orizontală, nivelurile existente au folosit 1.5. Pe foile „navă”, obiectele de lângă tavan se lipesc de tavanul navei.</div></details>
  `);
  setVals(el, (k) => (k === 'stretch' ? stretchOf(im) : im[k]));
  const det = $('sheetDet');
  // doar clicul utilizatorului contează (evenimentul „toggle” vine și la crearea panoului deschis)
  det.querySelector('summary').onclick = () => setTimeout(() => { sheetOpen[im.id] = det.open; el.dataset.sig = sig + '|' + det.open; }, 0);
}
$('secSheet').addEventListener('change', (e) => {
  const k = e.target.dataset.k;
  if (!k) return;
  const im = curImg();
  const raw = e.target.value.trim();
  if (k === 'src') { if (!raw) { e.target.classList.add('bad'); return; } pushUndo(); im.src = raw; if (!(photos[im.id] && photos[im.id].url)) loadPhoto(im); changed(); return; }
  if (k === 'mode') { pushUndo(); im.mode = raw; changed(); return; }
  const v = raw === '' ? null : parseFloat(raw.replace(',', '.'));
  if (v !== null && !isFinite(v)) { e.target.classList.add('bad'); return; }
  pushUndo();
  if (k === 'stretch') {
    if (!(v > 0) || !isNum(im.pxPerBlockY)) { undoStack.pop(); e.target.classList.add('bad'); return; }
    im.pxPerBlockX = v === 1 ? im.pxPerBlockY : im.pxPerBlockY / v;
    calStretch = v;
  } else if (k === 'pxPerBlockY') {
    const st = stretchOf(im);
    im.pxPerBlockY = v;
    if (isNum(v) && st) im.pxPerBlockX = st === 1 ? v : v / st;   // păstrează întinderea
  } else im[k] = v;
  changed();
});
$('secSheet').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const a = b.dataset.act;
  if (a === 'guided') startCalib(isNum(curImg().floorPy) ? 'grid' : 'floor', true);
  else if (a === 'calFloor') startCalib('floor', false);
  else if (a === 'calGrid') startCalib('grid', false);
  else if (a === 'pickPhoto') { $('sheetFile').value = ''; $('sheetFile').click(); }
  else if (a.indexOf('xo') === 0) { const s = xOffsetSuggestions()[+a.slice(2)]; if (s) { pushUndo(); curImg().xOffset = s.v; changed(); } }
  closeSideOnNarrow(a === 'guided' || a === 'calFloor' || a === 'calGrid');
});

function objFields(o) {
  switch (o.kind) {
    case 'block': return ['x1', 'x2', 'y1', 'y2'];
    case 'portal': return ['x1', 'x2', 'y1', 'y2'];
    case 'slab': return ['x1', 'x2', 'y'];
    case 'spikes': return isH(o) ? ['y1', 'y2', 'basePx', 'tipPx', 'count'] : ['x1', 'x2', 'basePy', 'tipPy', 'count'];
    case 'orb': return ['cx', 'cy'];
    case 'pad': return ['x1', 'x2'];
  }
  return [];
}
const FIELD_HELP = { basePy: 'baza (y)', tipPy: 'vârfurile (y)', basePx: 'baza (x)', tipPx: 'vârfurile (x)', count: 'câți a desenat', cx: 'centru x', cy: 'centru y', y: 'fața de sus (y)' };
function renderObjPanel() {
  const el = $('secObj'), o = selObj();
  if (!o) {
    patch(el, 'none', '<h3>Obiectul ales</h3><div class="help">Niciun obiect ales. Cu unealta „Alege” (<kbd>V</kbd>) atinge un obiect pe poză sau în lista de mai jos.</div>');
    return;
  }
  const flds = objFields(o);
  const sig = [o.id, o.kind, o.dir, o.mode, flds.join()].join('|');
  const extra = o.kind === 'spikes' ? `<div class="fld"><label>Direcția</label><select data-k="dir">${DIRS.slice(1).map(([v, l]) => `<option value="${v}">${l} ${{ up: 'în sus', down: 'în jos', left: 'spre stânga', right: 'spre dreapta' }[v]}</option>`).join('')}</select></div>`
    : o.kind === 'portal' ? `<div class="fld"><label>Ce face</label><select data-k="mode">${PORTAL_MODES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>`
      : o.kind === 'wall' ? `<div class="fld"><label>Aspect</label><select data-k="skin">${SKINS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
        <div class="fld" style="grid-template-columns:1fr"><label>Punctele [[x,y],…] (cel puțin 3)</label><textarea data-k="points" rows="3" spellcheck="false"></textarea></div>`
      : o.kind === 'line' ? `<div class="fld"><label>Umplere</label><select data-k="fill">${FILLS.map(([v]) => `<option value="${v}">${FILL_LONG[v]}</option>`).join('')}</select></div>
        <div class="fld"><label>Stil</label><select data-k="style">${STYLES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
        <div class="fld" style="grid-template-columns:1fr"><label>Punctele [[x,y],…]</label><textarea data-k="points" rows="3" spellcheck="false"></textarea></div>` : '';
  patch(el, sig, `
    <h3>Obiectul ales <span class="badge gray">${esc(KIND_NAME[o.kind] || o.kind)}</span></h3>
    <div class="fld"><label>id</label><input type="text" data-k="id" spellcheck="false"></div>
    <div class="fld"><label>Notă</label><textarea data-k="note" rows="2" placeholder="ce e (ex. „Stâlpul T 1 — bara de sus”)"></textarea></div>
    ${extra}
    ${flds.map((k) => `<div class="fld"><label>${k}${FIELD_HELP[k] ? `<br><span style="opacity:.7">${FIELD_HELP[k]}</span>` : ''}</label><input type="number" step="1" data-k="${k}"></div>`).join('')}
    <div class="row"><button class="small" data-act="dup">Dublează</button><button class="small danger" data-act="del">Șterge</button></div>
    <div class="conv" id="convOut"></div>
  `);
  setVals(el, (k) => (k === 'points' ? JSON.stringify(o.points) : k === 'fill' ? (o.fill || '') : k === 'style' ? (o.style || '') : k === 'skin' ? (o.skin || '') : o[k]));
  // ce iese în joc din obiect
  const outs = built.objects.filter((g) => g.src === o.id);
  const rem = built.removed.filter((r) => r.src === o.id);
  const im = doc.images.find((i) => i.id === o.img);
  const lines = [];
  if (!isCal(im)) lines.push('(foaia nu e calibrată)');
  else if (o.kind === 'portal' && o.mode === 'finish') lines.push(`finalul nivelului: x = ${built.finishX}`);
  for (const g of outs.slice(0, 6)) {
    lines.push('→ ' + g.type + (g.dir ? ' ' + g.dir : '') + (g.small ? ' mic' : '') + (g.points ? ` (${g.points.length} puncte)` : g.type === 'deco' ? ` ${g.snake || ''} x ${g.x} y ${g.y}` : ` x ${g.x} y ${g.y}` + (g.w != null ? ` w ${g.w}` : '') + (g.h != null ? ` h ${g.h}` : '')));
  }
  if (outs.length > 6) lines.push(`… încă ${outs.length - 6}`);
  for (const r of rem) lines.push('✕ ' + (r.id || r.src) + ': ' + r.reason);
  $('convOut').textContent = lines.length ? 'În joc:\n' + lines.join('\n') : '';
}
$('secObj').addEventListener('change', (e) => {
  const k = e.target.dataset.k, o = selObj();
  if (!k || !o) return;
  const raw = e.target.value;
  if (k === 'id') {
    const v = raw.trim();
    if (!v || (v !== o.id && objById(v))) { e.target.classList.add('bad'); toast(v ? 'Există deja un obiect cu id-ul ' + v : 'id-ul nu poate fi gol.'); return; }
    pushUndo(); o.id = v; selId = v; changed(); return;
  }
  if (k === 'note') { pushUndo(); if (raw.trim()) o.note = raw.trim(); else delete o.note; changed(); return; }
  if (k === 'dir') { pushUndo(); setSpikeDir(o, raw); changed(); return; }
  if (k === 'mode') { pushUndo(); setPortalMode(o, raw); changed(); return; }
  if (k === 'fill') { pushUndo(); if (raw) o.fill = raw; else delete o.fill; changed(); return; }
  if (k === 'style') { pushUndo(); if (raw) o.style = raw; else delete o.style; changed(); return; }
  if (k === 'skin') { pushUndo(); if (raw) o.skin = raw; else delete o.skin; changed(); return; }
  if (k === 'points') {
    let pts;
    try { pts = JSON.parse(raw); } catch (err) { pts = null; }
    if (!Array.isArray(pts) || pts.length < (o.kind === 'wall' ? 3 : 2) || !pts.every((p) => Array.isArray(p) && p.length === 2 && isNum(p[0]) && isNum(p[1]))) { e.target.classList.add('bad'); toast('Punctele trebuie scrise ca [[x,y],[x,y],…] (cel puțin ' + (o.kind === 'wall' ? 'trei' : 'două') + ').'); return; }
    pushUndo(); o.points = pts; changed(); return;
  }
  const v = parseFloat(raw.replace(',', '.'));
  if (!isFinite(v)) { e.target.classList.add('bad'); return; }
  pushUndo(); o[k] = v; if (k !== 'count') normalize(o); changed();
});
$('secObj').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  if (b.dataset.act === 'dup') duplicateSel();
  if (b.dataset.act === 'del') deleteSel();
});

function renderList() {
  const el = $('secList'), im = curImg();
  const objs = doc.objects.filter((o) => o.img === im.id);
  const sig = objs.map((o) => o.id + ':' + (o.note || '')).join('|') + '#' + selId;
  patch(el, sig, `<h3>Obiectele foii (${objs.length})</h3>` + (objs.length
    ? `<ul class="objlist">${objs.map((o) => `<li data-id="${esc(o.id)}" class="${o.id === selId ? 'on' : ''}"><span class="sw" style="background:${COL[o.kind]}"></span><span class="id">${esc(o.id)}</span><span class="nt">${esc(o.note || KIND_NAME[o.kind] || '')}</span></li>`).join('')}</ul>`
    : '<div class="help">Încă nimic pe foaia asta. Alege o unealtă din stânga și desenează peste poză.</div>'));
  // derulează doar lista (nu tot panoul) până la obiectul ales
  const on = el.querySelector('li.on'), ul = el.querySelector('ul');
  if (on && ul && !el.dataset.noscroll) {
    if (on.offsetTop < ul.scrollTop) ul.scrollTop = on.offsetTop;
    else if (on.offsetTop + on.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = on.offsetTop + on.offsetHeight - ul.clientHeight;
  }
}
$('secList').addEventListener('click', (e) => {
  const li = e.target.closest('li[data-id]');
  if (!li) return;
  $('secList').dataset.noscroll = '1';
  selectAndShow(li.dataset.id);
  delete $('secList').dataset.noscroll;
});
function selectAndShow(id) {
  const o = objById(id);
  if (!o) return;
  const i = doc.images.findIndex((im) => im.id === o.img);
  if (i >= 0 && i !== cur) switchSheet(i);
  selId = id;
  if (tool !== 'select') setTool('select');
  // centrează obiectul dacă nu se vede
  const b = bbox(o, curImg()), v = view();
  if (b) {
    const a = toScr(b.x1, b.y1), c = toScr(b.x2, b.y2);
    if (c.x < 0 || a.x > cw || c.y < 0 || a.y > ch) { v.tx += cw / 2 - (a.x + c.x) / 2; v.ty += ch / 2 - (a.y + c.y) / 2; }
  }
  renderSide(); requestDraw();
}

function renderRemoved() {
  const el = $('secRemoved');
  const rem = built.removed;
  const sig = JSON.stringify(rem);
  patch(el, sig, `<h3>Scoase la conversie (${rem.length})</h3>` + (rem.length
    ? `<ul class="removed objlist">${rem.map((r) => `<li data-id="${esc(r.src)}"><b>${esc(r.id || r.src)}</b> — ${esc(r.reason)}</li>`).join('')}</ul>`
    : '<div class="help">Nimic: tot ce e trasat ajunge în joc.</div>'));
}
$('secRemoved').addEventListener('click', (e) => { const li = e.target.closest('li[data-id]'); if (li) selectAndShow(li.dataset.id); });

function renderSettings() {
  const el = $('secSettings');
  const sig = doc.images.map((im) => im.id).join() + (fromFile ? 'f' : 'n');
  patch(el, sig, `
    <h3>Setări</h3>
    <div class="fld"><label>Tavanul navei<br>(shipBounds.ceiling)</label><input type="number" step="1" min="1" data-k="ceiling"></div>
    <div class="help">Din <code>levels/${esc(doc.slug)}/mods.js</code> (browserul nu-l poate citi; îl iau din level.js dacă există, altfel 10).</div>
    ${doc.images.length > 1 ? doc.images.slice(1).map((im, i) => `<div class="fld"><label>Blocuri în plus înaintea foii ${i + 2} (extraX)</label><input type="number" step="1" data-k="extraX:${im.id}"></div>`).join('') : ''}
    <div class="fld"><label>Numele nivelului</label><input type="text" data-k="name" placeholder="(doar în antetul fișierului)"></div>
    <div class="fld" style="grid-template-columns:1fr"><label>Notițe în antetul fișierului (scara, întinderea, ce e ciudat în desen…)</label><textarea data-k="headerNote" rows="3"></textarea></div>
    <h3>Culori</h3>
    <div class="legend">
      ${Object.keys(COL).map((k) => `<span><i style="background:${COL[k]}"></i>${KIND_NAME[k]}</span>`).join('')}
      <span><i style="background:${PREV}"></i>în joc (convertit)</span><span><i style="background:#3dff7a"></i>podea / final</span>
    </div>
    <div class="row"><button class="small danger" data-act="clearDraft">Șterge ciorna salvată în browser</button></div>
  `);
  setVals(el, (k) => {
    if (k === 'ceiling') return settings.ceiling;
    if (k.indexOf('extraX:') === 0) return (settings.extraX || {})[k.slice(7)] || '';
    return doc[k];
  });
}
$('secSettings').addEventListener('change', (e) => {
  const k = e.target.dataset.k;
  if (!k) return;
  const raw = e.target.value;
  if (k === 'ceiling') { const v = parseFloat(raw); if (!(v > 0)) { e.target.classList.add('bad'); return; } settings.ceiling = v; saveSettings(); changed(true); return; }
  if (k.indexOf('extraX:') === 0) { const v = parseFloat(raw) || 0; settings.extraX = Object.assign({}, settings.extraX); if (v) settings.extraX[k.slice(7)] = v; else delete settings.extraX[k.slice(7)]; saveSettings(); changed(true); return; }
  if (k === 'name' || k === 'headerNote') { doc[k] = raw; dirty = true; scheduleSave(); }
});
$('secSettings').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (b && b.dataset.act === 'clearDraft' && confirm('Ștergi ciorna salvată în browser pentru „' + doc.slug + '”? (ce e acum pe ecran rămâne)')) {
    store.del(DRAFT_PREFIX + doc.slug); dirty = false; msgs.saved = 'Ciorna din browser a fost ștearsă.'; renderStatus();
  }
});

// ───────── bannerul de peste poză ─────────
function renderBanner() {
  const el = $('banner'), pm = $('photoMissing');
  const im = curImg(), p = photos[im.id] || {};
  if (draftPending) {
    el.hidden = false;
    el.innerHTML = `<span>Ai o <b>ciornă salvată</b> în acest browser (${esc(new Date(draftPending.savedAt || 0).toLocaleString('ro-RO'))}, ${draftPending.doc.objects.length} obiecte) care diferă de ${fromFile ? 'fișier' : 'ce e acum'}. Salvarea automată e oprită până alegi.</span>` +
      '<button class="primary small" id="resumeDraft">Reia ciorna salvată</button><button class="small" id="dropDraft">Renunță</button>';
    $('resumeDraft').onclick = resumeDraft;
    $('dropDraft').onclick = () => { if (!confirm('Ștergi ciorna salvată? Nu se mai poate recupera.')) return; store.del(DRAFT_PREFIX + doc.slug); draftPending = null; renderBanner(); if (dirty) scheduleSave(); };
  } else if (!isCal(im) && p.ok && !calib) {
    el.hidden = false;
    el.innerHTML = `<span>Foaia ${cur + 1} e <b>necalibrată</b> — spune-mi unde e podeaua și cât e un pătrățel, ca să știu cum se transformă desenul în blocuri.</span><button class="primary small" id="bannerCal">Calibrează</button>`;
    $('bannerCal').onclick = () => startCalib(isNum(im.floorPy) ? 'grid' : 'floor', true);
  } else el.hidden = true;
  pm.hidden = !p.err;
  if (p.err) {
    pm.innerHTML = `<div>Nu pot încărca poza foii ${cur + 1}: <code>${esc(im.src)}</code></div><button class="primary" id="pmPick">Alege poza de pe calculator…</button><div class="help">(calea din fișier rămâne aceeași; poza aleasă se folosește doar aici)</div>`;
    $('pmPick').onclick = () => { $('sheetFile').value = ''; $('sheetFile').click(); };
  }
}
function resumeDraft() {
  const d = draftPending.doc;
  pushUndo();
  doc.images = d.images; doc.objects = d.objects; doc.name = d.name || doc.name; doc.headerNote = d.headerNote || '';
  doc.images.forEach(loadPhoto);
  draftPending = null; selId = null; if (cur >= doc.images.length) cur = 0;
  changed();
  toast('Am reluat ciorna salvată. (Anulează = înapoi la fișier.)');
}

// ───────── bara de stare ─────────
function showCoords(q) {
  const im = curImg();
  let t = `px ${Math.round(q.x)}, ${Math.round(q.y)}`;
  if (isCal(im)) {
    const b = X.makeT({ images: doc.images, objects: [] }).toBlocks(im.id, q.x, q.y);
    t += ` · bloc x ${fmt(b.x + ((settings.extraX || {})[im.id] || 0), 1)}, y ${fmt(b.y, 1)}`;
  }
  $('coords').textContent = t;
}
function renderStatus() {
  const h = [];
  for (const e of msgs.errors) h.push(`<span class="e">${esc(e)}</span>`);
  for (const w of msgs.warns) h.push(`<span class="w">${esc(w)}</span>`);
  if (!msgs.errors.length && !msgs.warns.length) h.push('<span class="ok">Totul e în regulă.</span>');
  if (msgs.saved) h.push(`<span>${esc(msgs.saved)}</span>`);
  $('msgs').innerHTML = h.join('');
  $('counts').textContent = `${built.objects.length} ${built.objects.length === 1 ? 'obiect' : 'obiecte'} în joc · ${built.removed.length} ${built.removed.length === 1 ? 'scos' : 'scoase'}` + (isNum(built.finishX) ? ` · final la x = ${built.finishX}` : '');
  $('undoBtn').disabled = !undoStack.length; $('redoBtn').disabled = !redoStack.length;
}
let toastT = null;
function toast(t) {
  if (!t) return;
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); }
  el.textContent = t; el.style.opacity = '1';
  clearTimeout(toastT);
  toastT = setTimeout(() => { el.style.opacity = '0'; }, 3200);
}

// ═════════════════════ exportul ═════════════════════
function exportText() {
  return X.serialize({ slug: doc.slug, name: doc.name, headerNote: doc.headerNote, images: doc.images, objects: doc.objects });
}
function openExport() {
  if (lineDraft) finishLine();
  const text = exportText();
  $('exportText').value = text;
  const notes = [];
  notes.push(`Salvează fișierul ca <code>levels/${esc(doc.slug)}/transcription.js</code>${fromFile ? ' (îl înlocuiește pe cel vechi)' : ''}.`);
  notes.push(`Apoi, în terminal, din rădăcina proiectului: <code>node tools/build_level.js ${esc(doc.slug)} &amp;&amp; node tools/solve.js ${esc(doc.slug)}</code>`);
  if (!fromFile) notes.push(`Nivel nou: pune pozele în <code>drawings/</code> la căile din fișier (${doc.images.map((im) => `<code>${esc(im.src)}</code>`).join(', ')}) și urmează lista „Nivel nou” din docs/desen-in-nivel.md (mods.js etc.).`);
  if (fromFile) {
    notes.push('Fișierul scris de mână putea genera obiecte cu bucle JS (ex. scările) și avea comentarii printre obiecte: exportul le scrie ca listă simplă, câte un obiect pe rând — rezultatul conversiei e același.');
    notes.push('Antetul (comentariul de sus) e generat din nou: dacă cel vechi explica scara sau întinderea, copiază explicația în „Notițe în antetul fișierului” (Setări) înainte să exporți.');
  }
  for (const e of msgs.errors) notes.push(`<span class="err">${esc(e)}</span>`);
  for (const w of msgs.warns) notes.push(`<span style="color:#ffb21e">${esc(w)}</span>`);
  $('exportNotes').innerHTML = notes.map((n) => `<li>${n}</li>`).join('');
  $('copyMsg').textContent = '';
  $('exportDlg').showModal();
  $('exportText').scrollTop = 0; $('exportText').scrollLeft = 0;
}
$('exportBtn').onclick = openExport;
$('closeExport').onclick = () => $('exportDlg').close();
$('copyBtn').onclick = () => {
  const text = $('exportText').value;
  const fallback = () => {
    const ta = $('exportText'); ta.focus(); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    $('copyMsg').textContent = ok ? 'Copiat!' : 'Nu pot copia automat — selectează textul și copiază-l (Ctrl/Cmd+C).';
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => { $('copyMsg').textContent = 'Copiat!'; }, fallback);
  } else fallback();
};
$('downloadBtn').onclick = () => {
  const blob = new Blob([$('exportText').value], { type: 'text/javascript;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'transcription.js';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  $('copyMsg').textContent = `Descărcat ca transcription.js — mută-l în levels/${doc.slug}/.`;
};

// ═════════════════════ tastatura ═════════════════════
const HELP = [
  ['V / 1', 'Alege, mută, schimbă mărimea'], ['B / 2', 'Bloc'], ['P / 3', 'Platformă subțire'], ['T / 4', 'Țepi'], ['O / 5', 'Orb'],
  ['D / 6', 'Pad'], ['G / 7', 'Poartă (navă / cub / val / FINAL)'], ['L / 8', 'Linie (Enter sau dublu-clic = gata)'], ['W', 'Perete poligonal (Enter sau dublu-clic = gata)'], ['H / 9', 'Mută poza'],
  ['Spațiu + trage, rotița apăsată, clic dreapta', 'Mută poza'], ['Rotița, + / −, două degete', 'Zoom'], ['0', 'Toată poza'],
  ['Delete / Backspace', 'Șterge obiectul ales'], ['Ctrl/Cmd + D', 'Dublează'], ['Ctrl/Cmd + Z', 'Anulează'], ['Shift + Ctrl/Cmd + Z, Ctrl + Y', 'Refă'],
  ['Săgeți (Shift = ×10)', 'Mută obiectul ales cu 1 px'], ['[ / ]', 'Foaia anterioară / următoare'], ['R', 'Grila'], ['N', 'Obiectele de joc (convertite)'],
  ['Esc', 'Renunță / deselectează'], ['Ctrl/Cmd + S', 'Exportă'],
];
$('helpBody').innerHTML = '<table>' + HELP.map(([k, d]) => `<tr><td style="padding:2px 14px 2px 0"><kbd>${esc(k)}</kbd></td><td>${esc(d)}</td></tr>`).join('') + '</table>' +
  '<p class="help">Pe tabletă: un deget desenează cu unealta aleasă, două degete mută și măresc poza.</p>';
$('helpBtn').onclick = () => $('helpDlg').showModal();
$('closeHelp').onclick = () => $('helpDlg').close();
$('undoBtn').onclick = undo;
$('redoBtn').onclick = redo;
$('zoomIn').onclick = () => zoomAt(cw / 2, ch / 2, 1.4);
$('zoomOut').onclick = () => zoomAt(cw / 2, ch / 2, 1 / 1.4);
$('zoomFit').onclick = () => fitView();
$('sideToggle').onclick = () => document.body.classList.toggle('side-open');
$('sideClose').onclick = () => document.body.classList.remove('side-open');
function closeSideOnNarrow(yes) { if (yes && window.innerWidth <= 900) document.body.classList.remove('side-open'); }

window.addEventListener('keydown', (e) => {
  if (!doc || $('app').hidden) return;
  if ($('exportDlg').open || $('helpDlg').open) return;
  const t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
  const mod = e.ctrlKey || e.metaKey;
  const k = e.key;
  if (mod && (k === 's' || k === 'S')) { e.preventDefault(); openExport(); return; }
  if (typing) { if (k === 'Escape') t.blur(); return; }
  if (mod && (k === 'z' || k === 'Z')) { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
  if (mod && (k === 'y' || k === 'Y')) { e.preventDefault(); redo(); return; }
  if (mod && (k === 'd' || k === 'D')) { e.preventDefault(); duplicateSel(); return; }
  if (mod) return;
  if (k === ' ') { e.preventDefault(); if (!spaceDown) { spaceDown = true; updateCursor(); } return; }
  if (k === 'Escape') { if (calib) endCalib(); else if (lineDraft) { lineDraft = null; renderToolOpts(); requestDraw(); } else if (drag) abortDrag(); else { selId = null; renderSide(); requestDraw(); } return; }
  if (k === 'Enter') { if (lineDraft) finishLine(); return; }
  if (k === 'Delete' || k === 'Backspace') {
    e.preventDefault();
    if (lineDraft) { lineDraft.points.pop(); if (!lineDraft.points.length) lineDraft = null; renderToolOpts(); requestDraw(); }
    else if (selId) deleteSel();
    return;
  }
  if (k.indexOf('Arrow') === 0) {
    const o = selObj();
    if (!o) return;
    e.preventDefault();
    const n = e.shiftKey ? 10 : 1;
    const dx = k === 'ArrowLeft' ? -n : k === 'ArrowRight' ? n : 0, dy = k === 'ArrowUp' ? -n : k === 'ArrowDown' ? n : 0;
    pushUndo(null, 'nudge:' + o.id);
    moveFrom(clone(o), o, dx, dy);
    changed();
    return;
  }
  if (k === '+' || k === '=') { zoomAt(cw / 2, ch / 2, 1.4); return; }
  if (k === '-' || k === '_') { zoomAt(cw / 2, ch / 2, 1 / 1.4); return; }
  if (k === '0') { fitView(); return; }
  if (k === '[' || k === 'PageUp') { switchSheet(cur - 1); return; }
  if (k === ']' || k === 'PageDown') { switchSheet(cur + 1); return; }
  if (k === '?') { $('helpDlg').showModal(); return; }
  const lk = k.toLowerCase();
  if (lk === 'r') { settings.grid = !settings.grid; saveSettings(); renderViewOpts(); requestDraw(); return; }
  if (lk === 'n') { settings.preview = !settings.preview; saveSettings(); renderViewOpts(); requestDraw(); return; }
  const tl = TOOLS.find((x) => x.key === lk || x.num === k);
  if (tl) setTool(tl.id);
});
window.addEventListener('keyup', (e) => { if (e.key === ' ') { spaceDown = false; updateCursor(); } });
window.addEventListener('blur', () => { spaceDown = false; });

// banda de jos: atinge = sari la locul acela
strip.addEventListener('pointerdown', (e) => {
  if (!doc || !stripMap) return;
  const r = strip.getBoundingClientRect();
  const bx = (e.clientX - r.left - stripMap.ox) / stripMap.k;
  const by = (stripMap.oy - (e.clientY - r.top)) / stripMap.k;
  let i = doc.images.findIndex((im) => { const s = sheetRange(im); return s && bx >= s.x0 && bx < s.x1; });
  if (i < 0) return;
  switchSheet(i);
  const im = curImg(), v = view(), e2 = (settings.extraX || {})[im.id] || 0;
  const px = (bx - e2 - im.xOffset) * im.pxPerBlockX, py = im.floorPy - by * im.pxPerBlockY;
  v.tx = cw / 2 - px * v.s; v.ty = ch / 2 - py * v.s;
  requestDraw();
});

if (window.ResizeObserver) new ResizeObserver(() => resize()).observe($('canvasWrap'));
window.addEventListener('resize', resize);

// pentru teste / depanare din consolă
window.__tracer = {
  get doc() { return doc; }, get built() { return built; }, get msgs() { return msgs; }, get settings() { return settings; },
  get cur() { return cur; }, get selId() { return selId; }, get tool() { return tool; },
  exportText, setTool, switchSheet, undo, redo, view: () => view(),
  toScr: (x, y) => toScr(x, y),
};

start();
})();
