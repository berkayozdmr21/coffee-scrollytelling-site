/* Kehribar Kahve — scroll'a bağlı sinematik Canvas sahnesi
   Çekirdek -> çatlama/patlama -> öğütme -> makine -> espresso akışı -> bardak -> latte art.
   Tüm kareler saf bir fonksiyondur: render(zaman, p) ; p = 0..1 (scroll ilerlemesi).
   Ayarlar için "AYAR" nesnesine ve README'deki "Animasyon ayarları" bölümüne bakın. */
(() => {
  'use strict';

  /* ===== AYAR: zamanlama (p = 0..1) ve renkler burada ===== */
  const AYAR = {
    kirik:   [0.05, 0.13],   // çekirdek çatlıyor
    patlama: [0.13, 0.215],  // patlama
    makine:  [0.16, 0.28],   // makine görünür
    toplan:  [0.20, 0.38],   // parçalar/kahve hopera akar
    manometre: [0.34, 0.44], // basınç yükselir
    akis:    [0.43, 0.455],  // espresso akışı başlar
    dolum:   [0.45, 0.78],   // bardak seviyesi
    akisBitis: [0.755, 0.79],
    final:   [0.78, 0.93],   // makine kayar, bardak ortaya gelir + yukarıdan görünüm
    art:     [0.84, 0.965],  // latte art
  };

  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const ss = (r, x) => sstep(r[0], r[1], x);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const bell = (x, c, w) => Math.exp(-Math.pow((x - c) / w, 2));
  const rng = (seed) => { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  function rrect(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath(); g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function sprite(size, stops) {
    const c = mk(size, size), g = c.getContext('2d'), r = size / 2;
    const gr = g.createRadialGradient(r, r, 0, r, r, r);
    stops.forEach((s) => gr.addColorStop(s[0], s[1]));
    g.fillStyle = gr; g.fillRect(0, 0, size, size); return c;
  }
  function steelH(g, x0, x1) {
    const gr = g.createLinearGradient(x0, 0, x1, 0);
    [[0, '#3f3b37'], [.07, '#9c968d'], [.18, '#ebe7e0'], [.32, '#8f8981'], [.48, '#cfcac2'], [.62, '#7c766e'], [.8, '#e2ded6'], [.92, '#8c867e'], [1, '#37332f']].forEach((s) => gr.addColorStop(s[0], s[1]));
    return gr;
  }
  function copperH(g, x0, x1) {
    const gr = g.createLinearGradient(x0, 0, x1, 0);
    [[0, '#5a2a12'], [.2, '#e9a470'], [.45, '#b8683a'], [.7, '#f1b988'], [1, '#6a3216']].forEach((s) => gr.addColorStop(s[0], s[1]));
    return gr;
  }

  /* ---------- Çekirdek dokusu (bir kez üretilir) ---------- */
  const BRX = 150, BRY = 230, TW = 400, TH = 560;
  function makeBean() {
    const c = mk(TW, TH), g = c.getContext('2d');
    g.translate(TW / 2, TH / 2);
    g.save(); g.beginPath(); g.ellipse(0, 0, BRX, BRY, 0, 0, TAU); g.clip();
    let gr = g.createRadialGradient(-55, -95, 8, 0, 0, 270);
    [[0, '#a56a3c'], [.3, '#6a3a1c'], [.7, '#38190b'], [1, '#140702']].forEach((s) => gr.addColorStop(s[0], s[1]));
    g.fillStyle = gr; g.fillRect(-TW / 2, -TH / 2, TW, TH);
    const r = rng(7);
    for (let i = 0; i < 2600; i++) {
      const x = (r() - .5) * TW, y = (r() - .5) * TH, s = r() * 2.4 + .4;
      g.fillStyle = r() < .55 ? 'rgba(0,0,0,.2)' : 'rgba(205,135,80,.11)'; g.fillRect(x, y, s, s);
    }
    g.lineCap = 'round'; g.strokeStyle = 'rgba(30,12,4,.35)';
    for (let i = 0; i < 34; i++) { // kavurma kırışıkları
      const x = (r() - .5) * 260, y = (r() - .5) * 430, l = 14 + r() * 36, a = r() * TAU;
      g.lineWidth = .6 + r() * 1.4; g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * l * .5 + 6, y + Math.sin(a) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    const crease = () => { g.beginPath(); g.moveTo(0, -BRY * .96); g.bezierCurveTo(46, -110, -54, -26, 0, 8); g.bezierCurveTo(48, 72, -34, 140, 0, BRY * .96); };
    g.strokeStyle = 'rgba(8,3,1,.92)'; g.lineWidth = 15; crease(); g.stroke();
    g.save(); g.translate(8, 1); g.strokeStyle = 'rgba(210,150,95,.28)'; g.lineWidth = 3; crease(); g.stroke(); g.restore();
    g.save(); g.translate(-7, 0); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 6; crease(); g.stroke(); g.restore();
    gr = g.createRadialGradient(-62, -135, 1, -62, -135, 82);
    gr.addColorStop(0, 'rgba(255,232,205,.62)'); gr.addColorStop(1, 'rgba(255,232,205,0)');
    g.fillStyle = gr; g.fillRect(-TW / 2, -TH / 2, TW, TH);
    gr = g.createLinearGradient(-BRX, 0, BRX, 0); // kenar karartması
    gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(.18, 'rgba(0,0,0,0)'); gr.addColorStop(.82, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.55)');
    g.fillStyle = gr; g.fillRect(-TW / 2, -TH / 2, TW, TH);
    g.restore();
    return c;
  }

  /* ---------- Çekirdek parçaları (kırık çizgileri ortak kenarlıdır) ---------- */
  function makeShards(n) {
    const R = rng(11), angs = [], rays = [];
    const a0 = R() * TAU;
    for (let i = 0; i < n; i++) angs.push(a0 + ((i + (R() - .5) * .55) / n) * TAU);
    angs.push(angs[0] + TAU);
    for (let i = 0; i < n; i++) {
      const a = angs[i], pts = [];
      [.33, .66, 1.0, 1.4].forEach((rad, k) => {
        const off = (R() - .5) * (k === 3 ? .1 : .17);
        pts.push([(Math.cos(a) * rad - Math.sin(a) * off) * BRX, (Math.sin(a) * rad + Math.cos(a) * off) * BRY]);
      });
      rays.push(pts);
    }
    rays.push(rays[0]);
    const shards = [];
    for (let i = 0; i < n; i++) {
      const poly = [[0, 0], ...rays[i]];
      for (let k = 1; k <= 3; k++) { const a = lerp(angs[i], angs[i + 1], k / 4); poly.push([Math.cos(a) * 1.5 * BRX, Math.sin(a) * 1.5 * BRY]); }
      for (let k = 3; k >= 0; k--) poly.push(rays[i + 1][k]);
      const mid = (angs[i] + angs[i + 1]) / 2;
      shards.push({
        poly, mid, c: [Math.cos(mid) * .5 * BRX, Math.sin(mid) * .5 * BRY],
        edges: [rays[i], rays[i + 1]],
        dist: 250 + R() * 210, spin: (R() - .5) * 8, z: .85 + R() * .85, delay: R(), swirl: (R() - .5) * 220,
      });
    }
    return { shards, rays: rays.slice(0, n) };
  }

  /* ================== SAHNE ================== */
  function create(canvas, opts = {}) {
    const ctx = canvas.getContext('2d', { alpha: false });
    let lite = !!opts.lite;
    let W = 1, H = 1, dpr = 1, S = 1, cx = 0, cy = 0, mobile = false, mcache = null, mcacheKey = '';
    const bean = makeBean();
    const geo = makeShards(9);
    const soft = sprite(128, [[0, 'rgba(255,255,255,1)'], [.4, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']]);
    const warm = sprite(128, [[0, 'rgba(255,200,130,1)'], [.35, 'rgba(255,140,60,.42)'], [1, 'rgba(255,110,30,0)']]);
    const dustC = sprite(64, [[0, 'rgba(120,70,35,1)'], [.5, 'rgba(90,50,22,.55)'], [1, 'rgba(70,38,16,0)']]);
    const canFilter = typeof ctx.filter === 'string';

    /* Parçacıklar: öğütülmüş kahve (deterministik) */
    let parts = [];
    let ambient = [];
    let bokeh = [];
    function seedParticles() {
      const R = rng(99), n = lite ? 90 : 230;
      parts = [];
      for (let i = 0; i < n; i++) {
        const a = R() * TAU;
        parts.push({
          a, sp: 120 + Math.pow(R(), 1.6) * 520, size: .8 + R() * 3.2, ox: (R() - .5) * 60, oy: (R() - .5) * 90,
          d: R(), grav: 30 + R() * 110, tone: R(), sx: (R() - .5) * 70, sw: (R() - .5) * 120, fg: R() < .12,
        });
      }
      const A = rng(5); ambient = [];
      for (let i = 0; i < (lite ? 14 : 44); i++) ambient.push({ x: A(), y: A(), s: .6 + A() * 1.8, v: .02 + A() * .06, ph: A() * TAU, z: A() });
      bokeh = [];
      for (let i = 0; i < (lite ? 0 : 9); i++) bokeh.push({ x: A(), y: A(), s: 30 + A() * 90, a: .05 + A() * .1, z: .3 + A() * .9, ph: A() * TAU });
    }
    seedParticles();

    const bubbles = []; { const B = rng(21); for (let i = 0; i < 46; i++) { const r = Math.sqrt(B()) * .92, a = B() * TAU; bubbles.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, s: .6 + B() * 2.2, a: .15 + B() * .4 }); } }
    const hopperBeans = []; { const B = rng(33); for (let i = 0; i < 46; i++) hopperBeans.push({ x: (B() - .5) * 150, y: -392 + B() * 92, r: B() * TAU, w: 15 + B() * 7 }); }

    /* ---------- Makine (statik katman, yeniden boyutta bir kez çizilir) ---------- */
    function buildMachine() {
      const res = clamp(S * dpr, .5, 2.6), key = res.toFixed(2);
      if (mcache && mcacheKey === key) return;
      mcacheKey = key;
      mcache = mk(Math.ceil(620 * res), Math.ceil(830 * res));
      const g = mcache.getContext('2d');
      g.setTransform(res, 0, 0, res, 310 * res, 430 * res);
      // zemin gölgesi
      let gr = g.createRadialGradient(0, 372, 10, 0, 372, 270); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.scale(1, .16); g.translate(0, 372 / .16 - 372); g.fillStyle = gr; g.beginPath(); g.arc(0, 372, 270, 0, TAU); g.fill(); g.restore();

      // gövde
      rrect(g, -235, -300, 470, 635, 36); g.fillStyle = steelH(g, -235, 235); g.fill();
      gr = g.createLinearGradient(0, -300, 0, 335);
      gr.addColorStop(0, 'rgba(255,255,255,.2)'); gr.addColorStop(.25, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.34)');
      g.fillStyle = gr; rrect(g, -235, -300, 470, 635, 36); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.4; rrect(g, -234, -299, 468, 633, 35); g.stroke();
      // fırçalanmış çelik çizgileri
      const BR = rng(3); g.save(); rrect(g, -235, -300, 470, 635, 36); g.clip(); g.lineWidth = .6;
      for (let i = 0; i < 90; i++) { g.strokeStyle = BR() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.05)'; const y = -300 + BR() * 635; g.beginPath(); g.moveTo(-235, y); g.lineTo(235, y + (BR() - .5) * 2); g.stroke(); }
      g.restore();
      // bakır şerit
      g.fillStyle = copperH(g, -235, 235); g.fillRect(-235, -52, 470, 9);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-235, -43, 470, 2);
      // üst plaka
      g.fillStyle = 'rgba(0,0,0,.28)'; rrect(g, -215, -296, 430, 9, 4); g.fill();

      // ön panel
      gr = g.createLinearGradient(0, -268, 0, -66); gr.addColorStop(0, '#241914'); gr.addColorStop(1, '#0d0806');
      rrect(g, -195, -268, 390, 202, 22); g.fillStyle = gr; g.fill();
      g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1.5; g.stroke();
      g.save(); rrect(g, -195, -268, 390, 202, 22); g.clip(); g.fillStyle = 'rgba(255,255,255,.045)';
      g.beginPath(); g.moveTo(-195, -268); g.lineTo(60, -268); g.lineTo(-120, -66); g.lineTo(-195, -66); g.fill(); g.restore();

      // manometre
      const GX = -105, GY = -165;
      gr = g.createLinearGradient(GX - 64, GY - 64, GX + 64, GY + 64); gr.addColorStop(0, '#f6c79b'); gr.addColorStop(.5, '#a85f30'); gr.addColorStop(1, '#5a2a12');
      g.fillStyle = gr; g.beginPath(); g.arc(GX, GY, 64, 0, TAU); g.fill();
      gr = g.createLinearGradient(GX - 56, GY - 56, GX + 56, GY + 56); gr.addColorStop(0, '#4a2a18'); gr.addColorStop(1, '#f1c9a0');
      g.fillStyle = gr; g.beginPath(); g.arc(GX, GY, 58, 0, TAU); g.fill();
      gr = g.createRadialGradient(GX - 12, GY - 14, 4, GX, GY, 54); gr.addColorStop(0, '#fbf3e2'); gr.addColorStop(1, '#dccbaa');
      g.fillStyle = gr; g.beginPath(); g.arc(GX, GY, 54, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(190,40,20,.85)'; g.lineWidth = 5; g.beginPath(); g.arc(GX, GY, 44, ang(10) - Math.PI / 2, ang(12) - Math.PI / 2); g.stroke();
      g.fillStyle = '#2a1a10'; g.strokeStyle = '#2a1a10'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 9px Manrope, Arial, sans-serif';
      for (let v = 0; v <= 12; v++) {
        const a = ang(v), len = v % 3 === 0 ? 9 : 5; g.lineWidth = v % 3 === 0 ? 2 : 1;
        g.beginPath(); g.moveTo(GX + Math.sin(a) * 51, GY - Math.cos(a) * 51); g.lineTo(GX + Math.sin(a) * (51 - len), GY - Math.cos(a) * (51 - len)); g.stroke();
        if (v % 3 === 0) g.fillText(String(v), GX + Math.sin(a) * 31, GY - Math.cos(a) * 31);
      }
      g.font = '700 8px Manrope, Arial, sans-serif'; g.fillText('BAR', GX, GY + 22);
      // ekran çerçevesi
      rrect(g, 12, -224, 160, 82, 10); g.fillStyle = '#050302'; g.fill(); g.strokeStyle = 'rgba(217,154,91,.35)'; g.lineWidth = 1.2; g.stroke();
      // LED yuvaları
      [36, 66, 96].forEach((x) => { g.fillStyle = '#1a0f09'; g.beginPath(); g.arc(x, -118, 7, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 1; g.stroke(); });
      // marka
      g.font = '600 15px "Cormorant Garamond", Georgia, serif'; g.fillStyle = '#e8b27a';
      if ('letterSpacing' in g) g.letterSpacing = '5px';
      g.fillText('KEHRİBAR', 0, -84);
      if ('letterSpacing' in g) g.letterSpacing = '0px';

      // alkov (fincan bölmesi)
      gr = g.createLinearGradient(0, 52, 0, 335); gr.addColorStop(0, '#07040300'.slice(0, 7)); gr.addColorStop(1, '#2c1f17');
      rrect(g, -165, 52, 330, 283, 18); g.fillStyle = gr; g.fill();
      g.save(); rrect(g, -165, 52, 330, 283, 18); g.clip();
      gr = g.createLinearGradient(0, 52, 0, 140); gr.addColorStop(0, 'rgba(0,0,0,.65)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(-165, 52, 330, 90);
      g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1; for (let x = -120; x <= 120; x += 40) { g.beginPath(); g.moveTo(x, 52); g.lineTo(x, 335); g.stroke(); }
      gr = g.createLinearGradient(-165, 0, 165, 0); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(.15, 'rgba(0,0,0,0)'); gr.addColorStop(.85, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = gr; g.fillRect(-165, 52, 330, 283);
      g.restore();
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1.5; rrect(g, -165, 52, 330, 283, 18); g.stroke();

      // grup başı
      rrect(g, -98, -36, 196, 92, 20); g.fillStyle = steelH(g, -98, 98); g.fill();
      gr = g.createLinearGradient(0, -36, 0, 56); gr.addColorStop(0, 'rgba(255,255,255,.25)'); gr.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = gr; rrect(g, -98, -36, 196, 92, 20); g.fill();
      g.fillStyle = copperH(g, -98, 98); g.fillRect(-98, 22, 196, 7);
      g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1; g.strokeRect(-98, 22, 196, 7);
      // portafiltre kasesi
      g.beginPath(); g.moveTo(-68, 56); g.lineTo(68, 56); g.lineTo(60, 82); g.quadraticCurveTo(0, 90, -60, 82); g.closePath();
      g.fillStyle = steelH(g, -68, 68); g.fill(); g.strokeStyle = 'rgba(0,0,0,.45)'; g.stroke();
      [-14, 14].forEach((x) => { g.fillStyle = '#9a948b'; g.beginPath(); g.moveTo(x - 8, 84); g.lineTo(x + 8, 84); g.lineTo(x + 3, 98); g.lineTo(x - 3, 98); g.closePath(); g.fill(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.stroke(); });
      // sap
      g.save(); g.translate(58, 68); g.rotate(.2);
      gr = g.createLinearGradient(0, -10, 0, 12); gr.addColorStop(0, '#4a3a30'); gr.addColorStop(.5, '#241812'); gr.addColorStop(1, '#0b0705');
      rrect(g, 0, -10, 150, 22, 11); g.fillStyle = gr; g.fill();
      g.fillStyle = 'rgba(255,255,255,.14)'; rrect(g, 8, -7, 130, 4, 2); g.fill(); g.restore();

      // buhar çubuğu
      g.strokeStyle = steelH(g, 232, 270); g.lineWidth = 9; g.lineCap = 'round';
      g.beginPath(); g.moveTo(228, -4); g.quadraticCurveTo(272, -6, 268, 70); g.lineTo(262, 150); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(228, -6); g.quadraticCurveTo(270, -8, 265, 70); g.stroke();
      g.fillStyle = '#1a1511'; g.beginPath(); g.arc(256, -8, 12, 0, TAU); g.fill();
      g.fillStyle = copperH(g, 244, 268); g.beginPath(); g.arc(256, -8, 8, 0, TAU); g.fill();
      g.lineCap = 'butt';

      // damlama tepsisi
      rrect(g, -240, 335, 480, 22, 7); g.fillStyle = steelH(g, -240, 240); g.fill();
      g.fillStyle = 'rgba(0,0,0,.55)'; for (let x = -200; x <= 200; x += 16) g.fillRect(x, 340, 9, 4);
      g.fillStyle = 'rgba(0,0,0,.35)'; rrect(g, -236, 351, 472, 12, 6); g.fill();

      // hopper
      g.fillStyle = steelH(g, -90, 90); rrect(g, -92, -312, 184, 24, 8); g.fill();
      g.fillStyle = copperH(g, -92, 92); g.fillRect(-92, -314, 184, 4);
      g.save(); g.beginPath(); g.moveTo(-76, -306); g.lineTo(76, -306); g.lineTo(106, -395); g.lineTo(-106, -395); g.closePath();
      g.fillStyle = 'rgba(26,12,6,.7)'; g.fill(); g.clip();
      hopperBeans.forEach((b) => {
        g.save(); g.translate(b.x * (1 + (b.y + 392) / 400 * .3), b.y); g.rotate(b.r);
        const bg = g.createRadialGradient(-b.w * .2, -b.w * .15, 1, 0, 0, b.w * .7); bg.addColorStop(0, '#9a6236'); bg.addColorStop(.6, '#4c2713'); bg.addColorStop(1, '#1e0e06');
        g.fillStyle = bg; g.beginPath(); g.ellipse(0, 0, b.w * .5, b.w * .34, 0, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-b.w * .42, 0); g.quadraticCurveTo(0, b.w * .12, b.w * .42, -1); g.stroke(); g.restore();
      });
      g.restore();
      gr = g.createLinearGradient(-106, 0, 106, 0); gr.addColorStop(0, 'rgba(255,255,255,.28)'); gr.addColorStop(.18, 'rgba(255,255,255,.04)'); gr.addColorStop(.8, 'rgba(255,255,255,.04)'); gr.addColorStop(1, 'rgba(255,255,255,.22)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(-76, -306); g.lineTo(76, -306); g.lineTo(106, -395); g.lineTo(-106, -395); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(-60, -304); g.lineTo(-48, -304); g.lineTo(-76, -392); g.lineTo(-88, -392); g.fill();
      // kapak halkası + ağız
      g.fillStyle = steelH(g, -112, 112); g.beginPath(); g.ellipse(0, -396, 112, 15, 0, 0, TAU); g.fill();
      g.fillStyle = '#0a0503'; g.beginPath(); g.ellipse(0, -396, 98, 10, 0, 0, TAU); g.fill();
    }
    function ang(v) { return ((-120 + v * 20) * Math.PI) / 180; } // manometre açısı (0 = yukarı)

    /* ---------- Boyut ---------- */
    function resize() {
      const r = canvas.getBoundingClientRect();
      mobile = r.width < 760;
      dpr = Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 2);
      W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      if (mobile) { S = Math.min(W / 560, (H * .64) / 840); cx = W / 2; cy = H * .385; }
      else { S = Math.min(H / 860, W / 640); cx = W / 2; cy = H / 2 + 10; }
      mcache = null; buildMachine();
    }

    /* ---------- Fincan ---------- */
    const CUP = { Rt: 105, Rb: 66, H: 140 };
    function cupGeo(k, f) {
      const ratio = .2 + .8 * k, h = CUP.H * (1 - k), t = (10 + (CUP.H - 22) * f) / CUP.H;
      return { ratio, h, ly: -(10 + (CUP.H - 22) * f) * (1 - k), rad: lerp(CUP.Rb, CUP.Rt, t) - 5 };
    }
    function bodyPath(g, rt, rb, h, ratio) {
      g.beginPath(); g.moveTo(-rt, -h); g.lineTo(-rb, 0);
      g.ellipse(0, 0, rb, rb * ratio, 0, Math.PI, 0, true);
      g.lineTo(rt, -h); g.ellipse(0, -h, rt, rt * ratio, 0, 0, Math.PI, true); g.closePath();
    }
    const HEART = (g, cx0, cy0, w, h) => {
      g.beginPath(); g.moveTo(cx0, cy0 + h * .5);
      g.bezierCurveTo(cx0 - w * 1.05, cy0 + h * .05, cx0 - w * .75, cy0 - h * .7, cx0, cy0 - h * .22);
      g.bezierCurveTo(cx0 + w * .75, cy0 - h * .7, cx0 + w * 1.05, cy0 + h * .05, cx0, cy0 + h * .5); g.closePath();
    };

    function drawArt(g, rad, la, time) {
      // yüzey çemberi içinde (yarıçap = rad) latte art
      g.save(); g.beginPath(); g.arc(0, 0, rad, 0, TAU); g.clip();
      // süt akışı: merkezden açılan krem
      const layers = 6;
      for (let i = 0; i < layers; i++) {
        const li = clamp(la * (layers + 1.4) - i * .95);
        if (li <= 0) continue;
        const e = easeOut(li), y = rad * (.36 - .21 * i), w = rad * (.74 - .098 * i) * e, h = rad * (.66 - .075 * i) * e;
        HEART(g, 0, y, w, h);
        g.shadowColor = 'rgba(255,240,215,.7)'; g.shadowBlur = lite ? 0 : 7;
        const mg = g.createLinearGradient(0, y - h * .5, 0, y + h * .5); mg.addColorStop(0, '#fffaf0'); mg.addColorStop(1, '#f1dcc0');
        g.fillStyle = mg; g.fill(); g.shadowBlur = 0;
        g.strokeStyle = 'rgba(150,84,36,.55)'; g.lineWidth = rad * .018; g.stroke();
      }
      // çekme çizgisi
      const pull = clamp((la - .55) / .4);
      if (pull > 0) {
        g.strokeStyle = 'rgba(176,102,48,.95)'; g.lineWidth = rad * .042; g.lineCap = 'round';
        g.beginPath(); g.moveTo(0, rad * .72); g.lineTo(Math.sin(time * 2) * 0.4, rad * .72 - rad * 1.58 * easeOut(pull)); g.stroke();
      }
      g.restore();
    }

    function drawCup(g, o) {
      const { k, f, la, z, time, cb, fa } = o;
      const { ratio, h, ly, rad } = cupGeo(k, f);
      const Rt = CUP.Rt, Rb = CUP.Rb;
      // fincan tabağı
      const sy = 8 * (1 - k);
      let gr = g.createRadialGradient(-40, sy - 20, 10, 0, sy, 160);
      gr.addColorStop(0, '#fbf6ec'); gr.addColorStop(.7, '#e7dccb'); gr.addColorStop(1, '#bfae96');
      g.save(); g.translate(0, sy); g.scale(1, ratio); g.beginPath(); g.arc(0, 0, 158, 0, TAU); g.fillStyle = gr; g.fill(); g.restore();
      g.save(); g.translate(0, sy); g.scale(1, ratio); g.beginPath(); g.arc(0, 0, 118, 0, TAU);
      gr = g.createRadialGradient(0, 0, 60, 0, 0, 120); gr.addColorStop(0, 'rgba(0,0,0,.03)'); gr.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = gr; g.fill();
      g.lineWidth = 1.5; g.strokeStyle = 'rgba(120,98,70,.35)'; g.stroke(); g.restore();
      // temas gölgesi
      g.save(); g.translate(0, 2); g.scale(1, ratio); g.beginPath(); g.arc(0, 0, Rb + 14, 0, TAU); g.fillStyle = 'rgba(40,24,12,.35)'; g.fill(); g.restore();
      // kulp
      const hk = Math.max(.0001, h);
      g.strokeStyle = 'rgba(235,240,245,.55)'; g.lineWidth = 7; g.lineCap = 'round';
      g.beginPath(); g.moveTo(Rt - 2, -hk * .86); g.bezierCurveTo(Rt + 58, -hk * .92, Rt + 62, -hk * .2, Rb + 6, -hk * .2 - 2); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(Rt - 2, -hk * .9); g.bezierCurveTo(Rt + 54, -hk * .96, Rt + 58, -hk * .24, Rb + 6, -hk * .24); g.stroke();
      g.lineCap = 'butt';
      // cam gövde (arka)
      bodyPath(g, Rt, Rb, h, ratio);
      gr = g.createLinearGradient(-Rt, 0, Rt, 0);
      [[0, 'rgba(255,255,255,.26)'], [.12, 'rgba(255,255,255,.06)'], [.5, 'rgba(255,255,255,.03)'], [.88, 'rgba(255,255,255,.1)'], [1, 'rgba(255,255,255,.3)']].forEach((s) => gr.addColorStop(s[0], s[1]));
      g.fillStyle = gr; g.fill();
      // sıvı
      if (f > 0.001 || k > .5) {
        g.save(); bodyPath(g, Rt - 5, Rb - 5, h, ratio); g.clip();
        const top = ly, vg = g.createLinearGradient(0, top, 0, 4);
        vg.addColorStop(0, '#4a2210'); vg.addColorStop(.5, '#2a1208'); vg.addColorStop(1, '#130602');
        g.fillStyle = vg; g.fillRect(-Rt, top, Rt * 2, -top + 20);
        const hg = g.createLinearGradient(-Rt, 0, Rt, 0); hg.addColorStop(0, 'rgba(255,150,70,.2)'); hg.addColorStop(.2, 'rgba(255,150,70,0)'); hg.addColorStop(.8, 'rgba(255,150,70,0)'); hg.addColorStop(1, 'rgba(255,150,70,.16)');
        g.fillStyle = hg; g.fillRect(-Rt, top, Rt * 2, -top + 20);
        const cg = g.createLinearGradient(0, top, 0, top + 20 * (1 - k) + 1); cg.addColorStop(0, '#c98a4c'); cg.addColorStop(1, 'rgba(120,64,26,0)');
        g.fillStyle = cg; g.fillRect(-Rt, top, Rt * 2, 20 * (1 - k) + 1);
        g.restore();
        // yüzey
        g.save(); g.translate(0, ly); g.scale(1, ratio);
        const sg = g.createRadialGradient(-rad * .2, -rad * .25, rad * .05, 0, 0, rad);
        sg.addColorStop(0, '#dca566'); sg.addColorStop(.55, '#b9773a'); sg.addColorStop(1, '#7a3d16');
        g.beginPath(); g.arc(0, 0, rad, 0, TAU); g.fillStyle = sg; g.fill();
        g.save(); g.clip();
        bubbles.forEach((b) => { g.globalAlpha = b.a * clamp(f * 3); g.fillStyle = '#f4d3a4'; g.beginPath(); g.arc(b.x * rad, b.y * rad, b.s * (1 + .15 * Math.sin(time * 2 + b.x * 9)), 0, TAU); g.fill(); });
        g.globalAlpha = 1; g.restore();
        if (fa > .02) { // dalgalanma halkaları
          for (let i = 0; i < 3; i++) { const ph = (time * .8 + i / 3) % 1; g.strokeStyle = `rgba(255,222,176,${(1 - ph) * .5 * fa})`; g.lineWidth = 1.6 * (1 - ph) + .4; g.beginPath(); g.arc(0, 0, 6 + ph * 48, 0, TAU); g.stroke(); }
        }
        if (la > 0) drawArt(g, rad - 1, la, time);
        g.restore();
      }
      if (cb) cb(g, ly, ratio);
      // ön cam: kenar halkası + yansımalar
      g.lineWidth = 2.4; g.strokeStyle = 'rgba(255,255,255,.65)';
      g.beginPath(); g.ellipse(0, -h, Rt, Rt * ratio, 0, 0, TAU); g.stroke();
      g.lineWidth = 1.2; g.strokeStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.ellipse(0, -h, Rt - 6, (Rt - 6) * ratio, 0, 0, TAU); g.stroke();
      if (h > 6) {
        g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-Rt, -h); g.lineTo(-Rb, 0); g.moveTo(Rt, -h); g.lineTo(Rb, 0); g.stroke();
        g.beginPath(); g.ellipse(0, 0, Rb, Rb * ratio, 0, 0, Math.PI); g.strokeStyle = 'rgba(255,255,255,.35)'; g.stroke();
        gr = g.createLinearGradient(0, -h, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,.05)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(-Rt + 14, -h + 6); g.lineTo(-Rt + 26, -h + 6); g.lineTo(-Rb + 22, -8); g.lineTo(-Rb + 12, -8); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(Rt - 22, -h + 8); g.lineTo(Rt - 15, -h + 8); g.lineTo(Rb - 12, -10); g.lineTo(Rb - 17, -10); g.closePath(); g.fill();
      }
      if (k > .3) { // yukarıdan bakışta cam kenar parlaması
        g.lineWidth = 5; g.lineCap = 'round';
        g.strokeStyle = `rgba(255,255,255,${.55 * k})`; g.beginPath(); g.arc(0, 0, Rt - 3, Math.PI * 1.08, Math.PI * 1.42); g.stroke();
        g.strokeStyle = `rgba(255,255,255,${.3 * k})`; g.beginPath(); g.arc(0, 0, Rt - 3, Math.PI * .08, Math.PI * .3); g.stroke(); g.lineCap = 'butt';
      }
    }

    /* ---------- Ana çizim ---------- */
    function render(time, p) {
      if (!mcache) buildMachine();
      const lowMotion = !!opts.reduced;
      // --- zaman çizelgesi değerleri
      const intro = lowMotion ? 1 : easeOut(clamp((time - .15) / 1.7));
      const ck = ss(AYAR.kirik, p), bt = easeOut(ss(AYAR.patlama, p));
      const mA = ss(AYAR.makine, p) * (1 - ss([.8, .9], p));
      const fin = easeInOut(ss(AYAR.final, p));
      const k = easeInOut(ss([.8, .93], p));
      const brewPow = ss(AYAR.manometre, p);
      const fa = ss(AYAR.akis, p) * (1 - ss(AYAR.akisBitis, p));
      const f = ss(AYAR.dolum, p) * .985 + (p > AYAR.dolum[1] ? clamp((p - AYAR.dolum[1]) / .06) * .015 : 0);
      const la = ss(AYAR.art, p);
      const pressure = brewPow * (1 - ss([.78, .84], p)) * 9;

      // --- arka plan
      const gl = (n, a, b) => Math.round(lerp(a, b, n));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bg = ctx.createRadialGradient(cx, cy * .9, 20, cx, cy, Math.max(W, H) * .78);
      bg.addColorStop(0, `rgb(${gl(k, 58, 112)},${gl(k, 32, 66)},${gl(k, 17, 34)})`);
      bg.addColorStop(.55, `rgb(${gl(k, 28, 54)},${gl(k, 15, 30)},${gl(k, 9, 17)})`);
      bg.addColorStop(1, '#0a0503');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      // ışık huzmeleri
      ctx.save(); ctx.globalAlpha = .55 * (1 - k * .6);
      for (let i = 0; i < 2; i++) {
        const x0 = W * (.18 + i * .5) + Math.sin(time * .2 + i) * 14, lg = ctx.createLinearGradient(x0, 0, x0 + W * .25, H);
        lg.addColorStop(0, 'rgba(255,196,130,.13)'); lg.addColorStop(1, 'rgba(255,196,130,0)');
        ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0 + W * .16, 0); ctx.lineTo(x0 + W * .5, H); ctx.lineTo(x0 + W * .12, H); ctx.fill();
      }
      ctx.restore();
      if (bokeh.length) { // uzak bokeh
        ctx.globalCompositeOperation = 'lighter';
        bokeh.forEach((b) => {
          const par = (p - .5) * 160 * b.z, x = b.x * W + Math.sin(time * .3 + b.ph) * 20, y = ((b.y * H - par + H * 2) % (H * 1.2)) - H * .1;
          ctx.globalAlpha = b.a * (b.z < .7 ? 1 : .7); ctx.drawImage(warm, x - b.s, y - b.s, b.s * 2, b.s * 2);
        });
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      }

      // --- kamera
      const shake = lowMotion ? 0 : (bell(p, .15, .022) * 9 + ss([.05, .13], p) * (1 - bt) * 1.8 + fa * .25 * (1 - k));
      const shx = (Math.sin(time * 63) + Math.sin(time * 41.7 + 1.3)) * .5 * shake, shy = (Math.cos(time * 57) + Math.sin(time * 37.1)) * .5 * shake;
      const zoomCam = 1 + .05 * bell(p, .16, .05);
      const T = S * zoomCam * dpr;
      ctx.setTransform(T, 0, 0, T, dpr * (cx + shx), dpr * (cy + shy));

      // --- çekirdek merkezi (parlama / patlama anı)
      const bScale = lerp(.78, .98, ss([0, .13], p)) * lerp(.72, 1, intro);
      const bX = 0, bY = lerp(-70, -22, ss([0, .12], p)) + Math.sin(time * 1.1) * 6 * (1 - ck);
      const bRot = -.5 + .9 * ss([0, .13], p) + (lowMotion ? 0 : Math.sin(time * .6) * .03 * (1 - ck));
      const cR = Math.cos(bRot), sR = Math.sin(bRot);
      const glowA = (.22 + ck * .5) * (1 - ss([.2, .3], p)) * intro;
      if (glowA > .01) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = glowA; ctx.drawImage(warm, bX - 330, bY - 330, 660, 660); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }

      // --- makine
      if (mA > .002) {
        const mOff = lerp(70, 0, easeOut(ss(AYAR.makine, p))) + easeInOut(ss([.8, .93], p)) * 420;
        const vib = lowMotion ? 0 : bell(p, .31, .045) * Math.sin(time * 80) * 1.1 + fa * Math.sin(time * 95) * .35;
        ctx.save(); ctx.translate(vib, mOff); ctx.globalAlpha = mA;
        ctx.drawImage(mcache, -310, -430, 620, 830);
        drawMachineDynamic(time, p, brewPow, pressure, fa, f, mA);
        ctx.restore(); ctx.globalAlpha = 1;
      }

      // --- fincan
      const cupA = ss([.2, .3], p);
      if (cupA > .002) {
        const cz = lerp(1, Math.min(2.05, (mobile ? W * .88 : Math.min(W * .9, H * .84)) / (316 * S)), fin);
        const cupX = 0, cupY = lerp(334, mobile ? -10 : -6, fin);
        const g = ctx;
        g.save(); g.globalAlpha = cupA; g.translate(cupX, cupY); g.scale(cz, cz);
        // gölge (yukarıdan görünümde yumuşak)
        if (k > .05) { const sh = g.createRadialGradient(0, 8, 130, 0, 8, 215); sh.addColorStop(0, `rgba(0,0,0,${.5 * k})`); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sh; g.beginPath(); g.arc(0, 8, 215, 0, TAU); g.fill(); }
        const cb = (gg, ly, ratio) => drawStream(gg, { time, p, fa, ly, ratio, cupX, cupY, cz, f });
        drawCup(g, { k, f, la, z: cz, time, cb, fa });
        g.restore(); g.globalAlpha = 1;
        // buhar
        if (!lowMotion || p > .9) drawSteam(time, cupX, cupY, cz, k, f, la);
      }

      // --- çekirdek parçaları + toz
      if (p < .5 || lowMotion) drawBean(time, p, { bScale, bX, bY, bRot, cR, sR, intro, ck, bt });

      // --- ön plan toz zerreleri
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < ambient.length; i++) {
        const a = ambient[i], y = (((a.y - time * a.v * (lowMotion ? 0 : 1) - p * .3 * a.z) % 1) + 1) % 1, x = (a.x + Math.sin(time * .4 + a.ph) * .02) * W;
        ctx.globalAlpha = (.18 + .25 * a.z) * (.5 + .5 * Math.sin(time * 1.3 + a.ph)); ctx.drawImage(soft, x - a.s * 3, y * H - a.s * 3, a.s * 6, a.s * 6);
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      // patlama anı flaşı
      const fl = bell(p, .136, .01) * .5;
      if (fl > .01) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fl; ctx.drawImage(warm, cx - W * .5, cy - H * .5, W, H); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
      // vinyet
      const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .78);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.62)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    }

    /* ---------- Çekirdek + parçacıklar ---------- */
    function drawBean(time, p, b) {
      const { bScale: sc, bX, bY, bRot, cR, sR, intro, ck, bt } = b;
      const burstEnd = ss([.2, .38], p);
      if (burstEnd >= 1 && p > .5) return;
      const sep = ck * 3.2;
      // patlama sırasında toz bulutu
      if (bt > 0.01 && bt < .99) {
        for (let i = 0; i < 5; i++) {
          const a = i / 5 * TAU + .5, r = lerp(30, 330, bt), al = (1 - bt) * .5 * (1 - bt);
          ctx.globalAlpha = al; ctx.drawImage(dustC, bX + Math.cos(a) * r * .55 - r * .6, bY + Math.sin(a) * r * .45 - r * .6, r * 1.2, r * 1.2);
        }
        ctx.globalAlpha = 1;
      }
      // parçalar
      geo.shards.forEach((s, i) => {
        const conv = easeInOut(ss([AYAR.toplan[0] + s.delay * .05, AYAR.toplan[1] + s.delay * .05], p));
        if (conv >= 1) return;
        const ux = s.c[0] * sc, uy = s.c[1] * sc;
        let x = bX + ux * cR - uy * sR, y = bY + ux * sR + uy * cR;
        const dir = s.mid + bRot, fly = bt * s.dist * s.z;
        x += Math.cos(dir) * (fly + sep); y += Math.sin(dir) * (fly + sep) + bt * bt * 70 * s.z;
        // hopera doğru toplan
        const hx = 0, hy = -392, perp = Math.sin(conv * Math.PI) * s.swirl;
        x = lerp(x, hx, conv) + perp; y = lerp(y, hy, conv * conv * .6 + conv * .4);
        const scl = sc * (1 + bt * .12 * s.z) * lerp(1, .12, Math.pow(conv, 1.2));
        const rot = bRot + bt * s.spin + conv * s.spin * 1.5 + (ck > 0 && bt < .02 ? Math.sin(time * 70 + i) * .004 * ck : 0);
        const alpha = (1 - ss([.82, 1], conv)) * intro;
        const blur = canFilter && !lite && bt > .02 && bt < .9 && s.z > 1.25 ? (1 - Math.abs(bt - .35) * 1.3) * 3.2 : 0;
        ctx.save(); ctx.globalAlpha = alpha;
        if (blur > .6) ctx.filter = `blur(${blur.toFixed(1)}px)`;
        else if (intro < 1 && canFilter && !lite) ctx.filter = `blur(${((1 - intro) * 8).toFixed(1)}px)`;
        ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scl, scl); ctx.translate(-s.c[0], -s.c[1]);
        ctx.beginPath(); s.poly.forEach((q, j) => (j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath();
        ctx.save(); ctx.clip(); ctx.drawImage(bean, -TW / 2, -TH / 2);
        // kırık yüzeyi: açık, taze kahve rengi kenar
        ctx.lineJoin = 'round';
        s.edges.forEach((e) => { ctx.beginPath(); ctx.moveTo(0, 0); for (let j = 0; j < 3; j++) ctx.lineTo(e[j][0], e[j][1]); ctx.strokeStyle = `rgba(120,70,36,${.55 + bt * .4})`; ctx.lineWidth = 7 + bt * 4; ctx.stroke(); ctx.strokeStyle = `rgba(224,170,112,${.35 + bt * .6})`; ctx.lineWidth = 2.4; ctx.stroke(); });
        ctx.restore(); ctx.restore();
      });
      ctx.filter = 'none';
      // çatlak çizgileri (patlamadan önce)
      if (ck > 0 && bt < .12) {
        ctx.save(); ctx.globalAlpha = (1 - bt * 8) * intro; ctx.translate(bX, bY); ctx.rotate(bRot); ctx.scale(sc, sc);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        geo.rays.forEach((ray, i) => {
          const len = clamp(ck * 1.5 - (i % 3) * .12) * 3; // 0..3 segment
          if (len <= 0) return;
          const pts = [[0, 0], ray[0], ray[1], ray[2]];
          ctx.beginPath(); ctx.moveTo(0, 0);
          for (let j = 1; j <= 3; j++) { const t = clamp(len - (j - 1)); if (t <= 0) break; const a = pts[j - 1], c = pts[j]; ctx.lineTo(lerp(a[0], c[0], t), lerp(a[1], c[1], t)); }
          ctx.strokeStyle = 'rgba(8,3,1,.95)'; ctx.lineWidth = 5; ctx.stroke();
          ctx.strokeStyle = `rgba(255,176,96,${.35 + ck * .6})`; ctx.lineWidth = 1.8; if (!lite) { ctx.shadowColor = 'rgba(255,150,60,.9)'; ctx.shadowBlur = 10; } ctx.stroke(); ctx.shadowBlur = 0;
        });
        ctx.restore();
      }
      // kırıntı parçacıkları
      if (bt > 0.002) {
        for (let i = 0; i < parts.length; i++) {
          const q = parts[i];
          const conv = easeInOut(ss([AYAR.toplan[0] + .03 + q.d * .08, AYAR.toplan[1] + .02 + q.d * .06], p));
          if (conv >= 1) continue;
          const fly = bt * q.sp;
          let x = bX + q.ox * (1 - bt) + Math.cos(q.a) * fly, y = bY + q.oy * (1 - bt) + Math.sin(q.a) * fly + bt * bt * q.grav;
          const perp = Math.sin(conv * Math.PI) * q.sw;
          x = lerp(x, q.sx, conv) + perp; y = lerp(y, -392, conv * conv * .5 + conv * .5);
          const al = (1 - ss([.8, 1], conv)) * clamp(bt * 6) * (q.fg ? .75 : 1);
          const s = q.size * (q.fg ? 1.9 : 1) * lerp(1, .6, conv);
          ctx.globalAlpha = al;
          const sp = (1 - bt) * (1 - bt) * clamp(bt * 22) * q.sp * .06;
          if (sp > 2) { ctx.strokeStyle = q.tone < .5 ? '#6a3c1d' : '#3b1d0c'; ctx.lineWidth = s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(q.a) * sp, y - Math.sin(q.a) * sp); ctx.stroke(); }
          ctx.fillStyle = q.tone < .33 ? '#8a5530' : q.tone < .7 ? '#4a2612' : '#2a1208';
          ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }

    /* ---------- Makine dinamik parçaları ---------- */
    function drawMachineDynamic(time, p, brewPow, pressure, fa, f, mA) {
      const g = ctx;
      // grup başı ışığı
      if (fa > .01 || brewPow > .5) {
        g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = (.14 + .22 * fa) * brewPow;
        g.drawImage(warm, -190, 40, 380, 300); g.restore();
      }
      // hopera giren öğütülmüş kahve tozu
      const ing = bell(p, .3, .07);
      if (ing > .02) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = ing * .5; g.drawImage(warm, -90, -470, 180, 160); g.restore(); }
      // manometre ibresi
      const GX = -105, GY = -165, a = ang(pressure) + (fa > 0 && !opts.reduced ? Math.sin(time * 14) * .012 : 0);
      g.save(); g.translate(GX, GY); g.rotate(a);
      g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 3; g.shadowOffsetX = 2; g.shadowOffsetY = 2;
      g.fillStyle = '#c2271a'; g.beginPath(); g.moveTo(-2.4, 6); g.lineTo(0, -46); g.lineTo(2.4, 6); g.closePath(); g.fill();
      g.restore();
      g.fillStyle = '#2a1a10'; g.beginPath(); g.arc(GX, GY, 5, 0, TAU); g.fill(); g.fillStyle = '#d9a46a'; g.beginPath(); g.arc(GX, GY, 2.2, 0, TAU); g.fill();
      // cam parlaması (manometre)
      const gg = g.createLinearGradient(GX - 50, GY - 50, GX + 20, GY + 10); gg.addColorStop(0, 'rgba(255,255,255,.35)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gg; g.beginPath(); g.arc(GX, GY, 54, Math.PI * 1.05, Math.PI * 1.75); g.lineTo(GX, GY); g.fill();
      // ekran
      const temp = lerp(24, 93, ss([.2, .38], p)), sec = f * 28;
      g.save(); g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = '700 21px "Courier New", ui-monospace, monospace';
      g.shadowColor = 'rgba(255,170,70,.9)'; g.shadowBlur = 8; g.fillStyle = '#ffb457';
      g.fillText(temp.toFixed(1).padStart(4, ' ') + '°C', 24, -199);
      g.font = '700 15px "Courier New", ui-monospace, monospace'; g.fillStyle = '#ffd08a';
      g.fillText(pressure.toFixed(1) + ' BAR', 24, -172);
      g.fillText('00:' + String(Math.floor(sec)).padStart(2, '0'), 112, -172); g.restore();
      // LED'ler
      const leds = [[36, '#ff4a2a', p > .1], [66, '#5cff8a', brewPow > .98], [96, '#ffb457', fa > .05]];
      leds.forEach(([x, c, on]) => {
        if (!on) return; const pulse = x === 96 ? .7 + .3 * Math.sin(time * 6) : 1;
        g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .9 * pulse; g.fillStyle = c; g.beginPath(); g.arc(x, -118, 5, 0, TAU); g.fill();
        g.globalAlpha = .45 * pulse; g.drawImage(soft, x - 22, -118 - 22, 44, 44); g.restore();
      });
      // buhar çubuğu buharı
      if (brewPow > .3 && !opts.reduced) {
        const n = lite ? 4 : 7;
        for (let i = 0; i < n; i++) {
          const ph = (time * .35 + i / n) % 1, r = 8 + ph * 34;
          g.globalAlpha = (1 - ph) * .2 * brewPow * (1 - ss([.78, .84], p)); g.drawImage(soft, 262 + Math.sin(time * 2 + i) * 6 + ph * 14 - r, 150 - ph * 120 - r, r * 2, r * 2);
        }
        g.globalAlpha = mA;
      }
    }

    /* ---------- Espresso akışı (fincan yerel koordinatlarında) ---------- */
    function drawStream(g, o) {
      const { time, p, fa, ly, cupX, cupY, cz } = o;
      const lx = (wx) => (wx - cupX) / cz, lyy = (wy) => (wy - cupY) / cz;
      const y0 = lyy(98);
      // damlalar (akıştan önce ve sonra)
      const dripA = ss([.395, .42], p) * (1 - ss([.43, .455], p)) + ss([.755, .775], p) * (1 - ss([.79, .81], p));
      if (dripA > .01) {
        [-14, 14].forEach((sx, i) => {
          const ph = ((p * 55 + i * .5) % 1), yy = lerp(y0, ly - 2, ph * ph);
          g.globalAlpha = dripA; const dg = g.createRadialGradient(lx(sx) - 1, yy - 1, .5, lx(sx), yy, 4);
          dg.addColorStop(0, '#d79a5c'); dg.addColorStop(.5, '#4a2210'); dg.addColorStop(1, '#1d0b04');
          g.fillStyle = dg; g.beginPath(); g.ellipse(lx(sx), yy, 2.6, 3.8, 0, 0, TAU); g.fill();
        });
        g.globalAlpha = 1;
      }
      if (fa < .01) return;
      [-14, 14].forEach((sx, i) => {
        const x0 = lx(sx), x1 = sx * .15 + Math.sin(time * 7 + i * 2) * .7, w0 = 4.2 * fa, w1 = 2.3 * fa;
        const mx = lerp(x0, x1, .5) + Math.sin(time * 9 + i) * 1.3;
        const my = lerp(y0, ly, .5);
        g.beginPath(); g.moveTo(x0 - w0, y0); g.quadraticCurveTo(mx - w0 * .8, my, x1 - w1, ly); g.lineTo(x1 + w1, ly); g.quadraticCurveTo(mx + w0 * .8, my, x0 + w0, y0); g.closePath();
        const sg = g.createLinearGradient(x0 - w0, 0, x0 + w0, 0); sg.addColorStop(0, '#1b0a03'); sg.addColorStop(.35, '#8a4a20'); sg.addColorStop(.6, '#4a2210'); sg.addColorStop(1, '#190802');
        g.fillStyle = sg; g.fill();
        g.strokeStyle = `rgba(255,205,150,${.55 * fa})`; g.lineWidth = .9; g.beginPath(); g.moveTo(x0 - w0 * .4, y0 + 2); g.quadraticCurveTo(mx - w0 * .4, my, x1 - w1 * .4, ly - 1); g.stroke();
      });
      // sıçrayan damlacıklar
      for (let i = 0; i < 6; i++) {
        const ph = (time * 1.9 + i / 6) % 1, dx = (i - 2.5) * 7 * ph, dy = -16 * Math.sin(ph * Math.PI) * (.6 + (i % 3) * .25);
        g.globalAlpha = fa * (1 - ph) * .85; g.fillStyle = '#9b5a2c'; g.beginPath(); g.arc(dx, ly + dy, 1.7 * (1 - ph) + .4, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
    }

    /* ---------- Fincan buharı ---------- */
    function drawSteam(time, cupX, cupY, cz, k, f, la) {
      const a = ss([.5, .62], f) * (1 - ss([.4, .75], k)) * (1 - ss([.97, 1], la) * .0);
      if (a < .01) return;
      const { ly } = cupGeo(k, f), n = lite ? 6 : 12, baseY = cupY + ly * cz;
      for (let i = 0; i < n; i++) {
        const ph = (time * .22 + i / n) % 1, r = (16 + ph * 52) * cz * .7;
        const x = cupX + (Math.sin(time * 1.4 + i * 2.1) * 18 + Math.sin(ph * 5 + i) * 10) * cz * .8, y = baseY - ph * 190 * cz * .8 - 20;
        ctx.globalAlpha = Math.sin(ph * Math.PI) * .2 * a; ctx.drawImage(soft, x - r, y - r, r * 2, r * 2);
      }
      ctx.globalAlpha = 1;
    }

    resize();
    return {
      render, resize,
      setLite(v) { if (lite === v) return; lite = v; seedParticles(); resize(); },
      isLite: () => lite,
    };
  }

  window.KehribarScene = { create };
})();
