/* render.js — desenarea jocului „Tudash" (canvas 2D, fără librării).
 *
 * Totul e desenat procedural, în stil neon/geometric original (nu folosește grafica jocului
 * care l-a inspirat). Lumea e în unități de bloc (y în SUS, podeaua y = 0); conversia în pixeli
 * se face cu sx()/sy() în funcție de cameră.
 *
 * API: window.GDRender = { V, create(canvas, level, sim) }
 *   const r = GDRender.create(canvas, LEVEL, sim);   // câte un renderer pe nivel (la schimbarea nivelului se face altul)
 *   r.resize();                  // la schimbarea dimensiunii ferestrei (se cheamă și automat)
 *   r.resetCamera(p);            // mută camera instantaneu la jucătorul p (la începutul unei încercări)
 *   r.frame(dt, view);           // actualizează efectele + camera și desenează un cadru
 *   r.ring / burst / explode / flash / shake / confetti / clearFx   // efecte
 */
(function (root) {
  'use strict';

  // ═══════════════════ Constante vizuale (de reglat) ═══════════════════
  const V = {
    // cameră
    VIEW_H: 12.5,            // câte blocuri pe verticală se văd (tot culoarul navei 0–10 + margini)
    MIN_VIEW_W: 15,          // pe ecrane înguste (portret) se văd cel puțin atâtea blocuri pe orizontală
    PLAYER_SX: 0.30,         // jucătorul stă la 30% din lățime
    CAM_CUBE_BOTTOM: -2.2,   // în modul cub, marginea de jos a ecranului nu coboară sub y = -2.2
    CAM_DZ_TOP: 3.4,         // zona moartă: camera urcă doar când jucătorul e la < 3.4 blocuri de sus
    CAM_DZ_BOTTOM: 2.4,      // ... și coboară doar când e la < 2.4 blocuri de jos
    CAM_EASE: 4.5,           // viteza de urmărire verticală (1/s)
    CAM_EASE_SHIP: 2.6,      // viteza cu care camera încadrează culoarul navei
    SHIP_BAND: [0, 10],      // culoarul navei (podea, tavan) implicit; nivelul îl dă în shipBounds
    SHIP_CAM_LIFT: 0.4,      // în modul navă, ridică puțin încadrarea ca tavanul să nu stea sub bara de progres
    SHIP_FIT_MARGIN: 0.5,    // culoar înalt: dacă tot culoarul + 0.5 blocuri sus și jos încape pe ecran, camera îl încadrează fix (ca la nivelul 3)
    SHIP_FOLLOW_DZ: 4.5,     // culoar înalt: zona moartă a camerei navei, simetrică — urcă/coboară când nava e la < 4.5 blocuri de margine (se văd ~3+ blocuri înainte)
    CAM_EASE_FOLLOW: 6,      // culoar înalt: viteza de urmărire verticală a navei (1/s)
    SHIP_EDGE_MARGIN: 0.6,   // culoar înalt: camera nu arată mai mult de 0.6 blocuri sub podea / peste tavan
    DPR_MAX: 2,              // limita pentru devicePixelRatio (performanță pe telefoane)

    // fundal
    BLOCK_LINE: null,        // culoarea conturului blocurilor; null = derivată din nuanța fundalului (teme: blockLine)
    HUE_CUBE: 226,           // nuanța de bază în secțiunea cub (albastru-indigo)
    HUE_SHIP: 300,           // nuanța de bază în secțiunea navă (magenta-violet)
    HUE_DRIFT: 16,           // amplitudinea derivei de nuanță
    HUE_PERIOD: 26,          // perioada derivei (s)
    HUE_PER_BLOCK: 0.22,     // cât se schimbă nuanța cu progresul (grade / bloc)
    BG_SAT: 62, BG_L_TOP: 13, BG_L_BOTTOM: 33,

    // sol / tavan
    GROUND_SEG: 4,           // distanța dintre liniile verticale din bandă (blocuri)
    GROUND_LINE: 'rgba(235,245,255,0.95)',
    // blocuri
    BLOCK_FILL_TOP: '#0d1030', BLOCK_FILL_BOTTOM: '#05060f',
    BLOCK_LINE_W: 0.07,      // grosimea conturului (blocuri)
    BLOCK_GRID: 1,           // pasul grilei interioare (blocuri, aliniată la lume)
    BLOCK_GRID_ALPHA: 0.20,
    // țepi
    SPIKE_FILL: '#04050b', SPIKE_LINE: '#f4f7ff', SPIKE_LINE_W: 0.055,
    // orb / pad
    ORB_COLOR: '#ffe14a', PAD_COLOR: '#ffd23a',
    // portal
    PORTAL_A: '#ff4fd8', PORTAL_B: '#8af6ff',
    PORTAL_WAVE: '#8dff3a',  // portalul valului: verde-lime, distinct de cub/navă
    // jucător
    CUBE_OUTER: '#ffb21e', CUBE_INNER: '#2fe0ff', CUBE_DARK: '#141026', CUBE_EYE: '#fff7d6',
    SHIP_BODY: '#ffb21e', SHIP_TRIM: '#2fe0ff', SHIP_DARK: '#141026',
    WAVE_BODY: '#ffb21e', WAVE_TRIM: '#2fe0ff', WAVE_DARK: '#141026',
    WAVE_TRAIL: { MAX_BACK: 8, W: 0.17, STEP: 0.05 },  // urma valului: lungime (blocuri în urmă), grosime, pas de eșantionare pe x (blocuri)
    ROT_SPEED: 180 / (2 * 19 / 86),   // grade/s: 180° pe durata unui salt (2·v/g)
    SHIP_TILT: 0.75,                  // cât de mult se înclină nava după vy
    // efecte
    TRAIL_EVERY: 0.018,      // secunde între particulele de urmă
    SHAKE_AMP: 0.28,         // blocuri
    SHAKE_TIME: 0.38,
    CHECKPOINT: '#3dff7a',
    FINISH: '#ffffff',
    FONT: '"Trebuchet MS", "Segoe UI", system-ui, sans-serif',
  };

  const TAU = Math.PI * 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const ease = (dt, k) => 1 - Math.exp(-dt * k);
  // hash determinist (pentru straturile de paralaxă — mereu aceleași forme la același index)
  function hash(n) {
    let x = (n | 0) * 374761393 + 668265263;
    x = (x ^ (x >>> 13)) * 1274126177;
    x = x ^ (x >>> 16);
    return (x >>> 0) / 4294967296;
  }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // tema nivelului (game/themes.js): culorile ei suprascriu constantele V doar pentru acest renderer
  const THEME_KEYS = {
    hueCube: 'HUE_CUBE', hueShip: 'HUE_SHIP', bgSat: 'BG_SAT', groundLine: 'GROUND_LINE',
    blockFillTop: 'BLOCK_FILL_TOP', blockFillBottom: 'BLOCK_FILL_BOTTOM', blockLine: 'BLOCK_LINE',
    orb: 'ORB_COLOR', pad: 'PAD_COLOR', portalA: 'PORTAL_A', portalB: 'PORTAL_B', portalWave: 'PORTAL_WAVE',
  };
  function themedV(slug) {
    const T = root.TUDASH_THEMES || {};
    const colors = ((T[slug] || T.default || {}).colors) || {};
    const out = Object.assign({}, V);
    for (const k in colors) if (THEME_KEYS[k]) out[THEME_KEYS[k]] = colors[k];
    return out;
  }

  function create(canvas, level, sim) {
    const V = themedV(level && level.slug); // umbrește V-ul global: tot restul funcției folosește culorile temei
    const ctx = canvas.getContext('2d');
    const P = root.GDPhysics;

    // obiectele, grupate pe tip și sortate după x (pentru decupare rapidă la ecran)
    const byType = { block: [], spike: [], orb: [], pad: [], portal: [], deco: [] };
    for (const o of level.objects) if (byType[o.type]) byType[o.type].push(o);
    for (const k in byType) byType[k].sort((a, b) => (a.x || 0) - (b.x || 0));
    const minXOf = (o) => (o.points ? Math.min.apply(null, o.points.map((p) => p[0])) : o.x - 1);
    const maxXOf = (o) => (o.points ? Math.max.apply(null, o.points.map((p) => p[0])) : o.x + (o.w || 1) + 1);
    // biții „folosit" pentru orburi / pad-uri (din indexul simulatorului)
    const bitOf = {};
    for (const o of sim.orbs) bitOf[o.id] = o.bit;
    for (const o of sim.pads) bitOf[o.id] = o.bit;
    // culoarul navei (podea, tavan) — din nivel, dacă îl are
    const SHIP_BAND = level.shipBounds ? [level.shipBounds.floor, level.shipBounds.ceiling] : V.SHIP_BAND;

    // starea vizuală
    let W = 1, H = 1, dpr = 1, S = 40;     // dimensiuni CSS, scara (px / bloc)
    let camX = 0, camY = V.CAM_CUBE_BOTTOM, camTarget = V.CAM_CUBE_BOTTOM;
    let modeMix = 0;                      // 0 = cub, 1 = navă (tranziție lină pentru culori / tavan)
    let shakeT = 0, shakeX = 0, shakeY = 0, flashA = 0, flashColor = '255,255,255';
    let trailT = 0;
    let time = 0;
    const parts = [];   // particule în lume: {x,y,vx,vy,g,life,max,size,color,shape,rot,vr}
    const rings = [];   // inele: {x,y,r0,r1,life,max,color,w}
    const conf = [];    // confetti în ecran (px)

    function resize() {
      const rect = canvas.getBoundingClientRect();
      W = Math.max(1, rect.width); H = Math.max(1, rect.height);
      dpr = Math.min(V.DPR_MAX, root.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      S = Math.min(H / V.VIEW_H, W / V.MIN_VIEW_W);
    }
    resize();

    const sx = (wx) => (wx - camX) * S + shakeX;
    const sy = (wy) => H - (wy - camY) * S + shakeY;
    const viewW = () => W / S, viewH = () => H / S;

    // ─────────── cameră ───────────
    function shipCamY() { return (SHIP_BAND[0] + SHIP_BAND[1]) / 2 + V.SHIP_CAM_LIFT - viewH() / 2; }
    // culoarul (cu margini) încape în ecran? atunci camera îl încadrează fix; altfel urmărește nava
    function shipBandFits() { return SHIP_BAND[1] - SHIP_BAND[0] + 2 * V.SHIP_FIT_MARGIN <= viewH(); }
    // ținta camerei pentru un culoar înalt: zonă moartă simetrică în jurul navei, apoi limitare la culoar
    function shipFollowTarget(py, cur) {
      const vh = viewH(), dz = Math.min(V.SHIP_FOLLOW_DZ, vh / 2 - 0.5);
      let t = cur;
      if (py + 1 > t + vh - dz) t = py + 1 - (vh - dz);
      if (py < t + dz) t = py - dz;
      const lo = SHIP_BAND[0] - V.SHIP_EDGE_MARGIN, hi = SHIP_BAND[1] + V.SHIP_EDGE_MARGIN - vh;
      return Math.min(hi, Math.max(lo, t));
    }
    function shipCamTarget(py, cur) { return shipBandFits() ? shipCamY() : shipFollowTarget(py, cur); }
    function cubeCamTarget(py, cur) {
      let t = cur;
      const top = t + viewH();
      if (py + 1 > top - V.CAM_DZ_TOP) t = py + 1 - (viewH() - V.CAM_DZ_TOP);
      if (py < t + V.CAM_DZ_BOTTOM) t = py - V.CAM_DZ_BOTTOM;
      return Math.max(cubeFloorBottom(), t);
    }
    // cea mai joasă poziție a camerei în modul cub; pe ecrane foarte înalte (portret) podeaua urcă spre
    // mijloc, ca acțiunea să nu stea lipită de marginea de jos
    function cubeFloorBottom() { return Math.min(V.CAM_CUBE_BOTTOM, -(viewH() - V.VIEW_H) / 2 + V.CAM_CUBE_BOTTOM); }
    const flying = (m) => m === 'ship' || m === 'wave';   // valul se încadrează ca nava
    function resetCamera(p) {
      waveTrail.length = 0;
      modeMix = flying(p.mode) ? 1 : 0;
      camTarget = flying(p.mode) ? shipCamTarget(p.y, camY) : cubeCamTarget(p.y, cubeFloorBottom());
      camY = camTarget;
      camX = p.x - V.PLAYER_SX * viewW();
    }
    function updateCamera(dt, p) {
      modeMix += ((flying(p.mode) ? 1 : 0) - modeMix) * ease(dt, 3);
      camX = p.x - V.PLAYER_SX * viewW();
      if (flying(p.mode)) {
        const fits = shipBandFits();
        camTarget = shipCamTarget(p.y, camTarget);
        camY += (camTarget - camY) * ease(dt, fits ? V.CAM_EASE_SHIP : V.CAM_EASE_FOLLOW);
      } else {
        camTarget = cubeCamTarget(p.y, camTarget);
        camY += (camTarget - camY) * ease(dt, V.CAM_EASE);
      }
    }

    // ─────────── efecte ───────────
    function ring(x, y, color, r1, life, w) {
      rings.push({ x, y, r0: 0.2, r1: r1 || 1.6, life: life || 0.45, max: life || 0.45, color, w: w || 0.12 });
    }
    function burst(x, y, n, color, speed, life, size) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, v = (0.3 + Math.random()) * (speed || 6);
        parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: -12, life: (life || 0.6) * (0.6 + Math.random() * 0.6),
          max: life || 0.6, size: (size || 0.16) * (0.6 + Math.random() * 0.8), color, shape: 'sq', rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 12 });
      }
    }
    function explode(x, y) {
      burst(x, y, 26, V.CUBE_OUTER, 9, 0.8, 0.22);
      burst(x, y, 16, V.CUBE_INNER, 7, 0.7, 0.16);
      burst(x, y, 10, '#ffffff', 12, 0.35, 0.1);
      ring(x, y, '#ffffff', 2.4, 0.5, 0.16);
      ring(x, y, V.CUBE_OUTER, 1.6, 0.4, 0.1);
      shake(V.SHAKE_AMP, V.SHAKE_TIME);
      flash(0.25, '255,255,255');
    }
    function flash(a, rgb) { flashA = Math.max(flashA, a); flashColor = rgb || '255,255,255'; }
    function shake(amp, t) { shakeT = t; shakeAmp = amp; shakeMax = t; }
    let shakeAmp = 0, shakeMax = 1;
    function confetti() {
      const cols = ['#ffe14a', '#2fe0ff', '#ff4fd8', '#3dff7a', '#ffb21e', '#ffffff'];
      for (let i = 0; i < 160; i++) {
        conf.push({ x: W * (0.1 + Math.random() * 0.8), y: -20 - Math.random() * H * 0.6,
          vx: (Math.random() - 0.5) * 140, vy: 60 + Math.random() * 160, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 10,
          w: 6 + Math.random() * 8, h: 4 + Math.random() * 6, color: cols[i % cols.length], life: 4 + Math.random() * 3 });
      }
    }
    function clearFx() { waveTrail.length = 0; parts.length = 0; rings.length = 0; conf.length = 0; shakeT = 0; flashA = 0; }

    // urma valului: poligonală din pozițiile recente ale centrului; colțurile apar la schimbarea lui vy
    const waveTrail = [];
    let waveIdle = 0;
    function updateWaveTrail(dt, v) {
      const p = v.p, W_ = V.WAVE_TRAIL;
      if (v.phase === 'play' && p && !p.dead && p.mode === 'wave') {
        waveIdle = 0;
        const cx = p.x + 0.5, cy = p.y + 0.5, last = waveTrail[waveTrail.length - 1];
        if (last && cx < last.x - 0.5) waveTrail.length = 0;          // săritură înapoi (checkpoint / reluare)
        else if (!last || cx - last.x >= W_.STEP) waveTrail.push({ x: cx, y: cy });
      } else if (++waveIdle > 20 && waveTrail.length) waveTrail.length = 0;
      // pe distanță, nu pe timp: urma are mereu aceeași lungime vizuală
      while (waveTrail.length > 1 && p && waveTrail[0].x < p.x - W_.MAX_BACK) waveTrail.shift();
    }
    function updateFx(dt, v) {
      updateWaveTrail(dt, v);
      // urma jucătorului
      const p = v.p;
      if (v.phase === 'play' && p && !p.dead) {
        trailT -= dt;
        while (trailT <= 0) {
          trailT += V.TRAIL_EVERY;
          if (p.mode === 'cube' && p.grounded) {
            parts.push({ x: p.x + 0.05 + Math.random() * 0.15, y: p.y + 0.04, vx: -1.2 - Math.random() * 1.5, vy: 0.5 + Math.random() * 1.6,
              g: -6, life: 0.32, max: 0.32, size: 0.11 + Math.random() * 0.07, color: V.CUBE_OUTER, shape: 'sq', rot: 0, vr: 0 });
          } else if (p.mode === 'ship') {
            const a = (v.tilt || 0);
            const bx = p.x + 0.5 - Math.cos(a) * 0.55, by = p.y + 0.22 - Math.sin(a) * 0.55;
            parts.push({ x: bx, y: by + (Math.random() - 0.5) * 0.12, vx: -2 - Math.random() * 2, vy: (Math.random() - 0.5) * 1.2,
              g: 0, life: 0.38, max: 0.38, size: 0.13 + Math.random() * 0.08, color: Math.random() < 0.5 ? V.SHIP_BODY : V.SHIP_TRIM, shape: 'ci', rot: 0, vr: 0 });
          }
        }
      }
      // sclipiri în jurul portalului (doar dacă e aproape de ecran)
      for (const o of byType.portal) {
        if (o.x > camX - 2 && o.x < camX + viewW() + 2 && Math.random() < dt * 30) {
          const a = Math.random() * TAU;
          const cx = o.x + 0.6, cy = o.y + o.h / 2;
          parts.push({ x: cx + Math.cos(a) * 0.9, y: cy + Math.sin(a) * (o.h / 2 + 0.6), vx: -Math.cos(a) * 1.2, vy: -Math.sin(a) * 1.2,
            g: 0, life: 0.6, max: 0.6, size: 0.08, color: o.mode === 'wave' ? (Math.random() < 0.5 ? V.PORTAL_WAVE : '#ffffff') : Math.random() < 0.5 ? V.PORTAL_A : V.PORTAL_B, shape: 'ci', rot: 0, vr: 0 });
        }
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const q = parts[i];
        q.life -= dt;
        if (q.life <= 0) { parts.splice(i, 1); continue; }
        q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt;
      }
      for (let i = rings.length - 1; i >= 0; i--) { rings[i].life -= dt; if (rings[i].life <= 0) rings.splice(i, 1); }
      for (let i = conf.length - 1; i >= 0; i--) {
        const c = conf[i];
        c.life -= dt;
        if (c.life <= 0 || c.y > H + 40) { conf.splice(i, 1); continue; }
        c.vy += 220 * dt; c.vx *= 1 - dt * 0.8; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
      }
      if (dt > 0 && shakeT > 0) {
        shakeT -= dt;
        const k = Math.max(0, shakeT / shakeMax) * shakeAmp * S;
        shakeX = (Math.random() - 0.5) * 2 * k; shakeY = (Math.random() - 0.5) * 2 * k;
      } else if (shakeT <= 0) { shakeX = shakeY = 0; }
      flashA = Math.max(0, flashA - dt * 2.2);
    }

    // ─────────── fundal ───────────
    function hueNow(p) {
      const base = lerp(V.HUE_CUBE, V.HUE_SHIP, modeMix);
      return base + V.HUE_DRIFT * Math.sin(time * TAU / V.HUE_PERIOD) + (p ? p.x : 0) * V.HUE_PER_BLOCK;
    }
    function drawBackground(h) {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, `hsl(${h + 18},${V.BG_SAT}%,${V.BG_L_TOP}%)`);
      g.addColorStop(0.65, `hsl(${h},${V.BG_SAT}%,${(V.BG_L_TOP + V.BG_L_BOTTOM) / 2}%)`);
      g.addColorStop(1, `hsl(${h - 14},${V.BG_SAT + 8}%,${V.BG_L_BOTTOM}%)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // stratul 1 (cel mai îndepărtat): romburi mari, contur subțire
      parallax(0.07, 7, (k, x) => {
        const r = hash(k * 3 + 1), s = (1.6 + r * 2.4) * S;
        const y = H * (0.15 + hash(k * 7 + 2) * 0.45) - (camY - cubeFloorBottom()) * S * 0.07;
        ctx.save();
        ctx.translate(x, y); ctx.rotate(Math.PI / 4 + Math.sin(time * 0.2 + k) * 0.15);
        ctx.strokeStyle = `hsla(${h + 40},90%,80%,0.10)`; ctx.lineWidth = Math.max(1, S * 0.05);
        ctx.strokeRect(-s / 2, -s / 2, s, s);
        ctx.fillStyle = `hsla(${h + 40},90%,80%,0.03)`; ctx.fillRect(-s / 2, -s / 2, s, s);
        ctx.restore();
      });
      // stratul 2: turnuri dreptunghiulare (silueta unui oraș abstract)
      const groundY = sy(0);
      parallax(0.2, 2.2, (k, x) => {
        const r = hash(k * 11 + 5);
        if (r < 0.25) return;
        const w = (0.8 + hash(k * 13 + 3) * 1.6) * S, hh = (2 + r * 6) * S;
        const base = groundY + (camY - cubeFloorBottom()) * S * 0.8;
        ctx.fillStyle = `hsla(${h - 10},55%,${8 + r * 6}%,0.42)`;
        ctx.fillRect(x, base - hh, w, hh);
        ctx.fillStyle = `hsla(${h + 30},90%,75%,0.16)`;
        ctx.fillRect(x, base - hh, w, Math.max(1, S * 0.06));
      });
      // stratul 3 (cel mai apropiat): dealuri triunghiulare joase
      parallax(0.45, 3.1, (k, x) => {
        const r = hash(k * 17 + 9), w = (2.5 + r * 3) * S, hh = (1 + hash(k * 19 + 4) * 2.2) * S;
        const base = groundY + (camY - cubeFloorBottom()) * S * 0.5;
        ctx.fillStyle = `hsla(${h - 20},50%,7%,0.45)`;
        ctx.beginPath(); ctx.moveTo(x - w / 2, base); ctx.lineTo(x, base - hh); ctx.lineTo(x + w / 2, base); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = `hsla(${h + 20},90%,75%,0.12)`; ctx.lineWidth = Math.max(1, S * 0.04);
        ctx.beginPath(); ctx.moveTo(x - w / 2, base); ctx.lineTo(x, base - hh); ctx.lineTo(x + w / 2, base); ctx.stroke();
      });
    }
    // desenează forme repetate la pasul `step` (blocuri) într-un strat care se mișcă cu factorul f
    function parallax(f, step, draw) {
      const off = camX * f;
      const k0 = Math.floor(off / step) - 2, k1 = Math.ceil((off + viewW()) / step) + 2;
      for (let k = k0; k <= k1; k++) draw(k, (k * step - off) * S + shakeX * f);
    }

    function drawGround(h) {
      const y0 = sy(0);
      if (y0 < H) {
        const g = ctx.createLinearGradient(0, y0, 0, H);
        g.addColorStop(0, `hsl(${h - 10},60%,14%)`);
        g.addColorStop(1, `hsl(${h - 10},60%,5%)`);
        ctx.fillStyle = g;
        ctx.fillRect(0, y0, W, H - y0);
        // linii verticale care se mișcă odată cu lumea
        ctx.strokeStyle = `hsla(${h + 20},80%,70%,0.12)`; ctx.lineWidth = Math.max(1, S * 0.04);
        const k0 = Math.floor(camX / V.GROUND_SEG), k1 = Math.ceil((camX + viewW()) / V.GROUND_SEG);
        ctx.beginPath();
        for (let k = k0; k <= k1; k++) { const x = sx(k * V.GROUND_SEG); ctx.moveTo(x, y0 + S * 0.15); ctx.lineTo(x - S * 0.6, H); }
        ctx.stroke();
        glowLine(0, y0, W, y0, V.GROUND_LINE);
      }
      // tavanul navei (apare lin odată cu modul navă)
      if (modeMix > 0.01) {
        const yc = sy(SHIP_BAND[1]);
        ctx.save();
        ctx.globalAlpha = modeMix;
        if (yc > 0) {
          const g = ctx.createLinearGradient(0, 0, 0, yc);
          g.addColorStop(0, `hsl(${h - 10},60%,5%)`);
          g.addColorStop(1, `hsl(${h - 10},60%,14%)`);
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, W, yc);
        }
        glowLine(0, yc, W, yc, V.GROUND_LINE);
        ctx.restore();
      }
    }
    function glowLine(x0, y0, x1, y1, color) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = color;
      ctx.globalAlpha *= 0.18; ctx.lineWidth = S * 0.35;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.globalAlpha /= 0.18; ctx.globalAlpha *= 0.35; ctx.lineWidth = S * 0.14;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.globalAlpha /= 0.35; ctx.lineWidth = Math.max(1.5, S * 0.05);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.restore();
    }

    // ─────────── obiectele nivelului ───────────
    function visible(list, margin) {
      const a = camX - (margin || 2), b = camX + viewW() + (margin || 2);
      return list.filter((o) => maxXOf(o) >= a && minXOf(o) <= b);
    }

    // decor cu umplere (tavan / dealuri): sub tot restul
    function drawDeco(h) {
      for (const o of visible(byType.deco, 4)) {
        if (o.fill === 'none') continue;
        const pts = o.points;
        const avgY = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        // fill 'up' = linie de tavan (umplere în sus), 'down' = deal (umplere în jos); fără fill: după înălțime
        const ceiling = o.fill ? o.fill === 'up' : avgY > 4;
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(sx(p[0]), sy(p[1])) : ctx.moveTo(sx(p[0]), sy(p[1]))));
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.strokeStyle = `hsla(${h + 30},90%,85%,0.32)`; ctx.lineWidth = Math.max(1, S * 0.05);
        ctx.stroke();
        const last = pts[pts.length - 1], first = pts[0];
        const edge = ceiling ? -10 : H + 10;
        ctx.lineTo(sx(last[0]), edge); ctx.lineTo(sx(first[0]), edge); ctx.closePath();
        ctx.fillStyle = `hsla(${h - 10},60%,6%,${ceiling ? 0.28 : 0.3})`;
        ctx.fill();
        ctx.restore();
      }
    }

    // decor doar contur (fill: 'none' — lanțuri, fețe, tufișuri, grila castelului): desenat peste blocuri
    function drawDecoOutlines(h) {
      const list = visible(byType.deco, 4).filter((o) => o.fill === 'none');
      if (!list.length) return;
      ctx.save();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.strokeStyle = `hsla(${h + 30},90%,88%,0.5)`; ctx.lineWidth = Math.max(1, S * 0.06);
      for (const o of list) {
        ctx.beginPath();
        o.points.forEach((p, i) => (i ? ctx.lineTo(sx(p[0]), sy(p[1])) : ctx.moveTo(sx(p[0]), sy(p[1]))));
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawBlocks(h) {
      const list = visible(byType.block, 2);
      if (!list.length) return;
      const lw = V.BLOCK_LINE_W * S;
      const line = V.BLOCK_LINE || `hsl(${h + 150},100%,78%)`;
      // 1) străluciri + contur dublu, 2) umpluturile peste ele => rămâne doar conturul exterior al
      //    structurii (blocurile lipite se citesc ca o singură construcție)
      ctx.save();
      ctx.lineJoin = 'miter';
      ctx.strokeStyle = line;
      ctx.globalAlpha = 0.16; ctx.lineWidth = lw * 6;
      for (const o of list) ctx.strokeRect(sx(o.x), sy(o.y + o.h), o.w * S, o.h * S);
      ctx.globalAlpha = 1; ctx.lineWidth = lw * 2;
      for (const o of list) ctx.strokeRect(sx(o.x), sy(o.y + o.h), o.w * S, o.h * S);
      for (const o of list) {
        const x = sx(o.x), y = sy(o.y + o.h), w = o.w * S, hh = o.h * S;
        const g = ctx.createLinearGradient(0, y, 0, y + hh);
        g.addColorStop(0, V.BLOCK_FILL_TOP); g.addColorStop(1, V.BLOCK_FILL_BOTTOM);
        ctx.fillStyle = g;
        ctx.fillRect(x - 0.5, y - 0.5, w + 1, hh + 1);
      }
      // 3) grila interioară, aliniată la lume
      ctx.strokeStyle = line; ctx.globalAlpha = V.BLOCK_GRID_ALPHA; ctx.lineWidth = Math.max(1, S * 0.03);
      ctx.beginPath();
      for (const o of list) {
        const gs = V.BLOCK_GRID;
        for (let gx = Math.ceil(o.x / gs + 1e-6) * gs; gx < o.x + o.w - 1e-6; gx += gs) { ctx.moveTo(sx(gx), sy(o.y)); ctx.lineTo(sx(gx), sy(o.y + o.h)); }
        for (let gy = Math.ceil(o.y / gs + 1e-6) * gs; gy < o.y + o.h - 1e-6; gy += gs) { ctx.moveTo(sx(o.x), sy(gy)); ctx.lineTo(sx(o.x + o.w), sy(gy)); }
      }
      ctx.stroke();
      // 4) un mic pătrat luminos în fiecare celulă întreagă (detaliu de „panou")
      ctx.globalAlpha = 0.07; ctx.fillStyle = line;
      for (const o of list) {
        for (let gx = Math.floor(o.x); gx < o.x + o.w; gx++) for (let gy = Math.floor(o.y); gy < o.y + o.h; gy++) {
          const x0 = Math.max(gx, o.x), x1 = Math.min(gx + 1, o.x + o.w), y0 = Math.max(gy, o.y), y1 = Math.min(gy + 1, o.y + o.h);
          if (x1 - x0 < 0.99 || y1 - y0 < 0.99) continue;
          ctx.fillRect(sx(gx + 0.3), sy(gy + 0.7), 0.4 * S, 0.4 * S);
        }
      }
      ctx.restore();
    }

    // vârfurile unui țep (în coordonate de lume), după SPEC
    function spikePoly(o) {
      if (o.dir === 'left' || o.dir === 'right') {
        // țepi laterali: baza pe perete, vârful orizontal la mijlocul înălțimii
        const w = o.small ? 0.5 : 1, inset = o.small ? 0.12 : 0.06;
        return o.dir === 'right'
          ? [[o.x, o.y + inset], [o.x, o.y + 1 - inset], [o.x + w, o.y + 0.5]]
          : [[o.x + w, o.y + inset], [o.x + w, o.y + 1 - inset], [o.x, o.y + 0.5]];   // celula x..x+w, baza la dreapta
      }
      const hh = o.small ? 0.5 : 1, inset = o.small ? 0.12 : 0.06;
      if (o.dir === 'down') {
        const top = o.small ? o.y + 0.5 : o.y + 1;
        return [[o.x + inset, top], [o.x + 1 - inset, top], [o.x + 0.5, top - hh]];
      }
      return [[o.x + inset, o.y], [o.x + 1 - inset, o.y], [o.x + 0.5, o.y + hh]];
    }
    function drawSpikes(h) {
      const list = visible(byType.spike, 2);
      ctx.save();
      ctx.lineJoin = 'round';
      for (const o of list) {
        const p = spikePoly(o);
        ctx.beginPath();
        ctx.moveTo(sx(p[0][0]), sy(p[0][1])); ctx.lineTo(sx(p[1][0]), sy(p[1][1])); ctx.lineTo(sx(p[2][0]), sy(p[2][1])); ctx.closePath();
        // strălucire discretă în spate, ca să se vadă pe orice fundal
        ctx.strokeStyle = `hsla(${h + 150},100%,85%,0.18)`; ctx.lineWidth = V.SPIKE_LINE_W * S * 4; ctx.stroke();
        const side = o.dir === 'left' || o.dir === 'right';
        const g = side ? ctx.createLinearGradient(sx(p[2][0]), 0, sx(p[0][0]), 0) : ctx.createLinearGradient(0, sy(p[2][1]), 0, sy(p[0][1]));
        g.addColorStop(0, '#1a1d33'); g.addColorStop(1, V.SPIKE_FILL);
        ctx.fillStyle = g; ctx.fill();
        ctx.strokeStyle = V.SPIKE_LINE; ctx.lineWidth = Math.max(1.2, V.SPIKE_LINE_W * S); ctx.stroke();
        // triunghi interior subțire (detaliu)
        const cx = (p[0][0] + p[1][0] + p[2][0]) / 3, cy = (p[0][1] + p[1][1] + p[2][1]) / 3;
        ctx.beginPath();
        p.forEach((q, i) => { const X = sx(cx + (q[0] - cx) * 0.45), Y = sy(cy + (q[1] - cy) * 0.45); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
        ctx.closePath();
        ctx.strokeStyle = 'rgba(244,247,255,0.28)'; ctx.lineWidth = Math.max(1, S * 0.025); ctx.stroke();
      }
      ctx.restore();
    }

    function drawOrbs(used) {
      for (const o of visible(byType.orb, 2)) {
        const isUsed = used & bitOf[o.id];
        const x = sx(o.x), y = sy(o.y);
        const pulse = Math.sin(time * 6 + o.x) * 0.5 + 0.5;
        ctx.save();
        ctx.globalAlpha = isUsed ? 0.45 : 1;
        // halou
        const g = ctx.createRadialGradient(x, y, 0, x, y, S * 0.9);
        g.addColorStop(0, 'rgba(255,225,74,0.45)'); g.addColorStop(1, 'rgba(255,225,74,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, S * 0.9, 0, TAU); ctx.fill();
        // inelul exterior pulsatoriu
        ctx.strokeStyle = V.ORB_COLOR; ctx.lineWidth = S * 0.07;
        ctx.beginPath(); ctx.arc(x, y, S * (0.4 + pulse * 0.08), 0, TAU); ctx.stroke();
        ctx.globalAlpha *= 0.5; ctx.lineWidth = S * 0.035;
        ctx.beginPath(); ctx.arc(x, y, S * (0.55 + pulse * 0.12), 0, TAU); ctx.stroke();
        ctx.globalAlpha = isUsed ? 0.45 : 1;
        // miezul
        const c = ctx.createRadialGradient(x - S * 0.06, y - S * 0.06, 0, x, y, S * 0.27);
        c.addColorStop(0, '#ffffff'); c.addColorStop(0.45, V.ORB_COLOR); c.addColorStop(1, '#c78a00');
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, S * 0.26, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#3a2800'; ctx.lineWidth = Math.max(1, S * 0.025); ctx.stroke();
        ctx.restore();
      }
    }

    function drawPads(used) {
      for (const o of visible(byType.pad, 2)) {
        const isUsed = used & bitOf[o.id];
        const cx = sx(o.x + (o.w || 1) / 2), y = sy(o.y);
        const rx = (o.w || 1) * 0.46 * S, ry = 0.3 * S;
        const pulse = Math.sin(time * 7) * 0.5 + 0.5;
        ctx.save();
        ctx.globalAlpha = isUsed ? 0.5 : 1;
        // strălucire în sus
        const g = ctx.createLinearGradient(0, y, 0, y - S * 1.4);
        g.addColorStop(0, `rgba(255,210,58,${0.35 + pulse * 0.2})`); g.addColorStop(1, 'rgba(255,210,58,0)');
        ctx.fillStyle = g; ctx.fillRect(cx - rx, y - S * 1.4, rx * 2, S * 1.4);
        // semidiscul
        ctx.beginPath(); ctx.ellipse(cx, y, rx, ry, 0, Math.PI, TAU); ctx.closePath();
        const f = ctx.createLinearGradient(0, y - ry, 0, y);
        f.addColorStop(0, '#fff3b0'); f.addColorStop(1, V.PAD_COLOR);
        ctx.fillStyle = f; ctx.fill();
        ctx.strokeStyle = '#3a2800'; ctx.lineWidth = Math.max(1, S * 0.03); ctx.stroke();
        ctx.restore();
      }
    }

    function rgba(hex, a) {
      const n = parseInt(hex.slice(1), 16);
      return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
    }
    // portalul: un oval înalt, cu două contururi colorate și un vârtej interior (design original)
    function drawPortal(o, back) {
      const cx = sx(o.x + 0.6), cy = sy(o.y + o.h / 2);
      const rx = 0.55 * S, ry = (o.h / 2 + 0.55) * S;
      const t = time;
      const wave = o.mode === 'wave';
      const cA = wave ? V.PORTAL_WAVE : V.PORTAL_A, cB = wave ? '#f4ffd0' : V.PORTAL_B;
      ctx.save();
      if (back) {
        // interiorul: gradient + linii care se rotesc
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, ry);
        g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.4, wave ? rgba(cA, 0.35) : 'rgba(255,79,216,0.35)'); g.addColorStop(1, wave ? rgba(cA, 0.05) : 'rgba(138,246,255,0.05)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.clip();
        ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = Math.max(1, S * 0.04);
        for (let i = 0; i < 5; i++) {
          const k = ((t * 0.8 + i / 5) % 1);
          ctx.beginPath(); ctx.ellipse(cx, cy, rx * k, ry * k, 0, 0, TAU); ctx.stroke();
        }
      } else {
        // rama: oval dublu + „dinți" mici pe exterior
        ctx.lineWidth = S * 0.16; ctx.strokeStyle = cA;
        ctx.globalAlpha = 0.25; ctx.lineWidth = S * 0.45;
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 1; ctx.lineWidth = S * 0.14;
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = cB; ctx.lineWidth = S * 0.05;
        ctx.beginPath(); ctx.ellipse(cx, cy, rx - S * 0.13, ry - S * 0.13, 0, 0, TAU); ctx.stroke();
        ctx.fillStyle = cB;
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU + t * 0.6;
          const px = cx + Math.cos(a) * (rx + S * 0.14), py = cy + Math.sin(a) * (ry + S * 0.14);
          ctx.beginPath(); ctx.arc(px, py, S * 0.05, 0, TAU); ctx.fill();
        }
        // un mic simbol de navă deasupra (indică modul în care intră)
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        const ty = cy - ry - S * 0.45;
        if (wave) {
          // simbolul valului: un zig-zag (urcă / coboară), în loc de nava triunghiulară
          ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1.5, S * 0.07); ctx.lineJoin = 'round';
          ctx.beginPath(); ctx.moveTo(cx - S * 0.3, ty + S * 0.12); ctx.lineTo(cx - S * 0.1, ty - S * 0.12); ctx.lineTo(cx + S * 0.1, ty + S * 0.12); ctx.lineTo(cx + S * 0.3, ty - S * 0.12); ctx.stroke();
        } else {
          ctx.beginPath(); ctx.moveTo(cx - S * 0.25, ty + S * 0.1); ctx.lineTo(cx + S * 0.25, ty); ctx.lineTo(cx - S * 0.25, ty - S * 0.1); ctx.closePath(); ctx.fill();
        }
      }
      ctx.restore();
    }

    function drawFinish() {
      const fx = level.finishX;
      if (fx == null || fx < camX - 3 || fx > camX + viewW() + 3) return;
      // culoar mai înalt decât ecranul: linia acoperă doar partea vizibilă
      const x = sx(fx), y0 = Math.min(sy(0), H + S), y1 = Math.max(sy(SHIP_BAND[1]), -S);
      const pulse = Math.sin(time * 5) * 0.5 + 0.5;
      ctx.save();
      const g = ctx.createLinearGradient(x - S * 1.2, 0, x + S * 1.2, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${0.28 + pulse * 0.15})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(x - S * 1.2, y1, S * 2.4, y0 - y1);
      ctx.strokeStyle = V.FINISH; ctx.lineWidth = Math.max(2, S * 0.08);
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
      // romburi care urcă pe linie
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 6; i++) {
        const k = ((time * 0.35 + i / 6) % 1);
        const yy = lerp(y0, y1, k), r = S * 0.14;
        ctx.globalAlpha = Math.sin(k * Math.PI);
        ctx.beginPath(); ctx.moveTo(x, yy - r); ctx.lineTo(x + r, yy); ctx.lineTo(x, yy + r); ctx.lineTo(x - r, yy); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    // ─────────── jucătorul ───────────
    // cubul: pătrat în două tonuri, cu un model interior simplu (romb + două „ochi" pătrați)
    function drawCubeAt(cx, cy, size, rotRad) {
      const s = size * S, h = s / 2;
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(rotRad);
      ctx.fillStyle = V.CUBE_DARK; ctx.fillRect(-h, -h, s, s);
      ctx.fillStyle = V.CUBE_OUTER; ctx.fillRect(-h + s * 0.07, -h + s * 0.07, s * 0.86, s * 0.86);
      ctx.fillStyle = V.CUBE_DARK; ctx.fillRect(-h + s * 0.2, -h + s * 0.2, s * 0.6, s * 0.6);
      ctx.fillStyle = V.CUBE_INNER; ctx.fillRect(-h + s * 0.25, -h + s * 0.25, s * 0.5, s * 0.5);
      // romb central
      ctx.fillStyle = V.CUBE_DARK;
      ctx.beginPath(); ctx.moveTo(0, -s * 0.17); ctx.lineTo(s * 0.17, 0); ctx.lineTo(0, s * 0.17); ctx.lineTo(-s * 0.17, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = V.CUBE_EYE;
      ctx.beginPath(); ctx.moveTo(0, -s * 0.08); ctx.lineTo(s * 0.08, 0); ctx.lineTo(0, s * 0.08); ctx.lineTo(-s * 0.08, 0); ctx.closePath(); ctx.fill();
      // colțuri luminoase
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(-h + s * 0.07, -h + s * 0.07, s * 0.12, s * 0.12);
      ctx.restore();
    }
    // nava: siluetă originală (fuzelaj în pană, aripă și propulsor), cu cubul mic în carlingă
    function drawShip(p, tilt) {
      const cx = sx(p.x + 0.5), cy = sy(p.y + 0.3);
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(-tilt);
      const u = S;
      // cubul mic, în spate-sus
      drawCubeAt(-0.08 * u, -0.32 * u, 0.48, 0);
      ctx.lineJoin = 'round';
      // fuzelajul
      ctx.beginPath();
      ctx.moveTo(-0.62 * u, -0.12 * u);
      ctx.lineTo(0.18 * u, -0.12 * u);
      ctx.lineTo(0.66 * u, 0.06 * u);
      ctx.lineTo(0.3 * u, 0.28 * u);
      ctx.lineTo(-0.55 * u, 0.28 * u);
      ctx.lineTo(-0.66 * u, 0.1 * u);
      ctx.closePath();
      ctx.fillStyle = V.SHIP_BODY; ctx.fill();
      ctx.strokeStyle = V.SHIP_DARK; ctx.lineWidth = Math.max(1.5, u * 0.06); ctx.stroke();
      // dunga
      ctx.beginPath(); ctx.moveTo(-0.5 * u, 0.08 * u); ctx.lineTo(0.38 * u, 0.08 * u);
      ctx.strokeStyle = V.SHIP_TRIM; ctx.lineWidth = Math.max(1.5, u * 0.07); ctx.stroke();
      // aripa
      ctx.beginPath(); ctx.moveTo(-0.3 * u, 0.28 * u); ctx.lineTo(-0.05 * u, 0.28 * u); ctx.lineTo(-0.35 * u, 0.46 * u); ctx.closePath();
      ctx.fillStyle = V.SHIP_TRIM; ctx.fill(); ctx.strokeStyle = V.SHIP_DARK; ctx.lineWidth = Math.max(1, u * 0.04); ctx.stroke();
      // propulsorul
      ctx.fillStyle = V.SHIP_DARK; ctx.fillRect(-0.74 * u, -0.06 * u, 0.12 * u, 0.28 * u);
      ctx.restore();
    }

    // valul: o săgeată (dart) originală în două tonuri, cu vârful în direcția mișcării; centru (x+0.5, y+0.5)
    function drawWave(p, tilt) {
      const cx = sx(p.x + 0.5), cy = sy(p.y + 0.5), u = S;
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(-tilt);
      ctx.lineJoin = 'round';
      // strălucire
      ctx.shadowColor = V.WAVE_TRIM; ctx.shadowBlur = u * 0.35;
      // corpul: vârf ascuțit în față, două aripi înapoi și o crestătură în spate
      ctx.beginPath();
      ctx.moveTo(0.42 * u, 0);
      ctx.lineTo(-0.3 * u, -0.3 * u);
      ctx.lineTo(-0.14 * u, 0);
      ctx.lineTo(-0.3 * u, 0.3 * u);
      ctx.closePath();
      ctx.fillStyle = V.WAVE_BODY; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = V.WAVE_DARK; ctx.lineWidth = Math.max(1.5, u * 0.05); ctx.stroke();
      // jumătatea inferioară în ton secundar + miez luminos
      ctx.beginPath(); ctx.moveTo(0.42 * u, 0); ctx.lineTo(-0.14 * u, 0); ctx.lineTo(-0.3 * u, 0.3 * u); ctx.closePath();
      ctx.fillStyle = V.WAVE_TRIM; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0.26 * u, 0); ctx.lineTo(-0.06 * u, -0.09 * u); ctx.lineTo(-0.06 * u, 0.09 * u); ctx.closePath();
      ctx.fillStyle = '#fff7d6'; ctx.fill();
      ctx.restore();
    }
    // urma valului: linie strălucitoare care se estompează spre coadă
    function drawWaveTrail(v) {
      const p = v.p;
      if (waveTrail.length < 1 || !p || p.mode !== 'wave') return;
      const hx = p.x + 0.5, MB = V.WAVE_TRAIL.MAX_BACK;
      const pts = waveTrail.map((q) => [sx(q.x), sy(q.y), 1 - (hx - q.x) / MB]);
      pts.push([sx(hx), sy(p.y + 0.5), 1]);
      const n = pts.length;
      ctx.save();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      // segmente scurte, ca estomparea să fie progresivă (3 treceri: halou, linie, miez)
      const passes = [[V.WAVE_TRAIL.W * 2.6, V.WAVE_TRIM, 0.22], [V.WAVE_TRAIL.W, V.WAVE_BODY, 1], [V.WAVE_TRAIL.W * 0.4, '#fff7d6', 0.9]];
      for (const [w, col, al] of passes) {
        ctx.strokeStyle = col; ctx.lineWidth = w * S;
        for (let i = 1; i < n; i++) {
          ctx.globalAlpha = al * Math.pow(clamp(pts[i][2], 0, 1), 0.9);
          ctx.beginPath(); ctx.moveTo(pts[i - 1][0], pts[i - 1][1]); ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
        }
      }
      ctx.restore();
    }

    function drawPlayer(v) {
      const p = v.p;
      if (!p || p.dead || v.phase === 'dead') return;
      if (p.mode === 'wave') { drawWaveTrail(v); drawWave(p, v.tilt || 0); }
      else if (p.mode === 'ship') drawShip(p, v.tilt || 0);
      else drawCubeAt(sx(p.x + 0.5), sy(p.y + 0.5), 1, (v.rot || 0) * Math.PI / 180);
    }

    // ─────────── efecte (desen) ───────────
    function drawParts() {
      for (const q of parts) {
        const a = clamp(q.life / q.max, 0, 1);
        ctx.globalAlpha = a;
        ctx.fillStyle = q.color;
        const s = q.size * S * (0.5 + a * 0.5);
        if (q.shape === 'ci') { ctx.beginPath(); ctx.arc(sx(q.x), sy(q.y), s / 2, 0, TAU); ctx.fill(); }
        else {
          ctx.save(); ctx.translate(sx(q.x), sy(q.y)); ctx.rotate(q.rot); ctx.fillRect(-s / 2, -s / 2, s, s); ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
      for (const r of rings) {
        const k = 1 - r.life / r.max;
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = r.color; ctx.lineWidth = r.w * S * (1 - k * 0.6);
        ctx.beginPath(); ctx.arc(sx(r.x), sy(r.y), lerp(r.r0, r.r1, 1 - Math.pow(1 - k, 3)) * S, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function drawCheckpoints(list) {
      for (const c of list || []) {
        const x = sx(c.x + 0.5), y = sy(c.y + (c.mode === 'ship' ? 0.3 : 0.5)), r = S * 0.32;
        ctx.save();
        ctx.fillStyle = 'rgba(61,255,122,0.25)';
        ctx.beginPath(); ctx.arc(x, y, r * 1.6, 0, TAU); ctx.fill();
        ctx.fillStyle = V.CHECKPOINT; ctx.strokeStyle = '#06210f'; ctx.lineWidth = Math.max(1, S * 0.04);
        ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.75, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.75, y); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }

    // hitbox-urile reale (H): cele din fizică, nu desenul
    function drawHitboxes(v) {
      const rect = (b) => ctx.strokeRect(sx(b[0]), sy(b[3]), (b[1] - b[0]) * S, (b[3] - b[2]) * S);
      const fillRect = (b) => ctx.fillRect(sx(b[0]), sy(b[3]), (b[1] - b[0]) * S, (b[3] - b[2]) * S);
      ctx.save();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(80,160,255,0.9)';
      for (const o of visible(byType.block, 2)) rect([o.x, o.x + o.w, o.y, o.y + o.h]);
      ctx.strokeStyle = '#ff3355'; ctx.fillStyle = 'rgba(255,51,85,0.55)';
      for (const o of visible(byType.spike, 2)) { const b = P.spikeHitbox(o); fillRect(b); rect(b); }
      ctx.strokeStyle = '#ffe14a';
      for (const o of visible(byType.orb, 2)) { const h = P.CONST.ORB_ZONE / 2; rect([o.x - h, o.x + h, o.y - h, o.y + h]); }
      for (const o of visible(byType.pad, 2)) rect([o.x, o.x + (o.w || 1), o.y, o.y + P.CONST.PAD_H]);
      ctx.strokeStyle = '#8af6ff';
      for (const o of visible(byType.portal, 2)) rect([o.x, o.x + o.w, o.y, o.y + o.h]);
      ctx.strokeStyle = '#ffffff'; ctx.setLineDash([6, 4]);
      if (level.finishX != null) { ctx.beginPath(); ctx.moveTo(sx(level.finishX), 0); ctx.lineTo(sx(level.finishX), H); ctx.stroke(); }
      ctx.setLineDash([]);
      if (v.p && !v.p.dead) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#3dff7a'; rect(P.hitbox(v.p));
        ctx.strokeStyle = '#ff3355'; ctx.fillStyle = 'rgba(255,51,85,0.6)';
        const ib = P.innerHitbox(v.p); fillRect(ib); rect(ib);
      }
      ctx.restore();
    }

    // ─────────── HUD (în ecran) ───────────
    function drawHUD(v) {
      const small = H < 500;
      // bara de progres
      const bw = Math.min(W * 0.46, 460), bh = small ? 8 : 10, bx = (W - bw) / 2, by = small ? 10 : 16;
      if (v.phase !== 'start') {
        ctx.save();
        roundRect(ctx, bx, by, bw, bh, bh / 2);
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
        const k = clamp(v.progress, 0, 1);
        if (k > 0) {
          roundRect(ctx, bx + 2, by + 2, Math.max(bh - 4, (bw - 4) * k), bh - 4, (bh - 4) / 2);
          const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
          g.addColorStop(0, '#3dff7a'); g.addColorStop(1, '#2fe0ff');
          ctx.fillStyle = g; ctx.fill();
        }
        ctx.font = `bold ${small ? 13 : 16}px ${V.FONT}`;
        ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
        ctx.fillStyle = '#ffffff'; ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 4;
        ctx.fillText(Math.floor(k * 100) + '%', bx + bw + 10, by + bh / 2 + 1);
        ctx.restore();
      }
      // etichete stânga-sus
      ctx.save();
      ctx.textBaseline = 'top'; ctx.textAlign = 'left';
      ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 4;
      // pe ecrane înguste etichetele ar intra peste bară: le mutăm sub ea
      let y = bx < 230 ? by + bh + 12 : (small ? 8 : 14);
      const label = (text, color, size) => {
        ctx.font = `bold ${size}px ${V.FONT}`; ctx.fillStyle = color; ctx.fillText(text, 14, y); y += size + 6;
      };
      if (v.levelName && v.phase !== 'start') label(v.levelName, 'rgba(255,255,255,0.9)', small ? 13 : 16);
      if (v.demo) label('Demo automat', '#ffe14a', small ? 14 : 17);
      if (v.practice) {
        label('Mod antrenament', V.CHECKPOINT, small ? 14 : 17);
        label('Z: punct de control · X: șterge ultimul', 'rgba(255,255,255,0.8)', small ? 11 : 13);
      }
      if (v.hitboxes) label('Hitbox-uri (H)', '#ff8899', small ? 11 : 13);
      if (v.muted) label('Sunet oprit (M)', 'rgba(255,255,255,0.75)', small ? 11 : 13);
      ctx.restore();
    }

    // „Încercarea N", scris în lume lângă start (se duce odată cu nivelul, ca în gen)
    function drawAttemptText(v) {
      if (!v.attempt || v.phase === 'start') return;
      const x = sx((level.startX || 0) + 4.5), y = sy(5.2);
      if (x > W + 400) return;
      ctx.save();
      ctx.font = `bold ${Math.round(S * 0.95)}px ${V.FONT}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(2, S * 0.1); ctx.strokeStyle = 'rgba(5,6,15,0.85)'; ctx.lineJoin = 'round';
      const t = 'Încercarea ' + v.attempt;
      ctx.strokeText(t, x, y);
      ctx.fillStyle = '#ffffff'; ctx.fillText(t, x, y);
      ctx.restore();
    }

    // ─────────── cadrul ───────────
    function frame(dt, v) {
      if (v.frozen) dt = 0;   // pauză: efectele și animațiile stau pe loc
      time += dt;
      if (v.p) updateCamera(dt, v.p);
      updateFx(dt, v);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const h = hueNow(v.p);
      drawBackground(h);
      drawDeco(h);
      drawAttemptText(v);
      drawFinish();
      for (const o of visible(byType.portal, 3)) drawPortal(o, true);
      drawBlocks(h);
      drawDecoOutlines(h);
      drawPads(v.used || 0);
      drawSpikes(h);
      drawOrbs(v.used || 0);
      drawCheckpoints(v.checkpoints);
      drawParts();
      drawPlayer(v);
      for (const o of visible(byType.portal, 3)) drawPortal(o, false);
      drawGround(h);
      if (v.hitboxes) drawHitboxes(v);
      if (flashA > 0) { ctx.fillStyle = `rgba(${flashColor},${flashA})`; ctx.fillRect(0, 0, W, H); }
      // confetti (în ecran)
      for (const c of conf) {
        ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
        ctx.globalAlpha = clamp(c.life, 0, 1);
        ctx.fillStyle = c.color; ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h * Math.abs(Math.cos(c.rot * 1.3)));
        ctx.restore();
      }
      drawHUD(v);
    }

    return {
      resize, resetCamera, frame, ring, burst, explode, flash, shake, confetti, clearFx,
      get scale() { return S; }, get camera() { return { x: camX, y: camY, viewW: viewW(), viewH: viewH() }; },
    };
  }

  root.GDRender = { V, create };
})(window);
