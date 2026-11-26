/* Kehribar Kahve — sayfa davranışları + sahne sürücüsü */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Sahne: scroll ilerlemesi + panel senkronu ---------- */
  const sceneEl = $('#sahne'), canvas = $('#sahneCanvas'), panels = $$('.panel');
  const weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  const lite0 = innerWidth < 760 || weak;
  const qp = new URLSearchParams(location.search); // test/önizleme: ?p=0.5 sahneyi o ilerlemeye sabitler
  const forceP = qp.has('p') ? clamp(+qp.get('p') || 0) : null;
  let scene = null, targetP = 0, curP = 0, visible = true, last = performance.now(), slow = 0, frames = 0;
  if (reduced) { sceneEl.classList.add('static'); }
  if (window.KehribarScene && canvas.getContext) {
    scene = KehribarScene.create(canvas, { lite: lite0, reduced });
  }

  function sceneProgress() {
    const r = sceneEl.getBoundingClientRect(), total = sceneEl.offsetHeight - innerHeight;
    return clamp(-r.top / Math.max(1, total));
  }
  function syncPanels(p) {
    for (const el of panels) {
      const a = +el.dataset.a, b = +el.dataset.b, side = el.classList.contains('l') ? -1 : el.classList.contains('r') ? 1 : 0;
      const inn = sstep(a, a + .028, p), out = sstep(b - .028, b, p), o = inn * (1 - out);
      el.style.setProperty('--o', o.toFixed(3));
      el.style.setProperty('--v', o > .01 ? 'visible' : 'hidden');
      el.style.setProperty('--x', (side * (1 - inn) * 46 - side * out * 24).toFixed(1) + 'px');
      el.style.setProperty('--y', ((1 - inn) * 26 - out * 36).toFixed(1) + 'px');
    }
  }
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (!scene || reduced || !visible) return;
    targetP = forceP !== null ? forceP : sceneProgress();
    curP += (targetP - curP) * (1 - Math.exp(-dt * 8)); // yumuşatılmış (lerp) kaydırma
    if (Math.abs(targetP - curP) < 1e-4) curP = targetP;
    syncPanels(curP);
    scene.render(now / 1000, curP);
    // performans koruması: ortalama kare süresi yüksekse hafif moda geç
    if (!scene.isLite() && ++frames > 40) { slow += dt > .034 ? 1 : 0; if (frames > 130) { if (slow > 55) scene.setLite(true); frames = 0; slow = 0; } }
  }
  if (reduced) {
    sceneEl.classList.add('static');
    const still = () => { if (scene) { scene.resize(); scene.render(0, .975); } };
    document.fonts?.ready.then(still); still();
    addEventListener('resize', still);
  } else {
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; }, { rootMargin: '100px' }).observe(sceneEl);
    addEventListener('resize', () => scene && scene.resize());
    curP = targetP = sceneProgress(); syncPanels(curP);
    document.fonts?.ready.then(() => scene && scene.resize()); // makine üzerindeki yazı fontu için
    requestAnimationFrame(loop);
  }
  $('[data-scroll-start]')?.addEventListener('click', (e) => { e.preventDefault(); scrollTo({ top: sceneEl.offsetTop + innerHeight * .9, behavior: reduced ? 'auto' : 'smooth' }); });

  /* ---------- Navbar, ilerleme çubuğu, yukarı çık ---------- */
  const nav = $('#nav'), bar = $('#ilerleme'), toTop = $('#totop'), burger = $('#burger'), menuNav = $('#menuNav');
  function onScroll() {
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    nav.classList.toggle('solid', y > 30);
    bar.style.transform = `scaleX(${max > 0 ? clamp(y / max) : 0})`;
    toTop.classList.toggle('show', y > innerHeight * .8);
  }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  toTop.addEventListener('click', () => scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }));
  function setMenu(open) { burger.setAttribute('aria-expanded', String(open)); burger.setAttribute('aria-label', open ? 'Menüyü kapat' : 'Menüyü aç'); menuNav.classList.toggle('open', open); document.body.style.overflow = open ? 'hidden' : ''; }
  burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
  menuNav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href'); if (id.length < 2 || a.hasAttribute('data-scroll-start')) return;
    const t = $(id); if (!t) return; e.preventDefault();
    const top = id === '#sahne' ? 0 : t.getBoundingClientRect().top + scrollY - 64;
    scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' }); history.replaceState(null, '', id);
  }));
  $('#yil').textContent = new Date().getFullYear();

  /* ---------- Belirme animasyonları + sayaçlar ---------- */
  const io = new IntersectionObserver((es) => es.forEach((en) => {
    if (!en.isIntersecting) return; en.target.classList.add('in'); io.unobserve(en.target);
    $$('[data-count]', en.target).forEach(countUp);
  }), { threshold: .15 });
  function countUp(el) {
    const to = +el.dataset.count, suf = el.dataset.suffix || '', t0 = performance.now(), d = 1400;
    if (reduced) return;
    (function step(n) { const t = clamp((n - t0) / d), v = Math.round(to * (1 - Math.pow(1 - t, 3))); el.textContent = v.toLocaleString('tr-TR') + (t >= 1 ? suf : ''); if (t < 1) requestAnimationFrame(step); })(t0);
  }
  const watchReveal = () => $$('.reveal:not(.in)').forEach((el) => io.observe(el));

  /* ---------- Menü verisi + SVG ikonlar ---------- */
  const MENU = [
    { ad: 'Espresso', fiyat: 85, kat: 'espresso', tag: 'İmza', aciklama: 'Çift kazan, 36 g; bal ve bitter çikolata notaları.', art: 'none' },
    { ad: 'Doppio', fiyat: 105, kat: 'espresso', aciklama: 'Çift shot, yoğun gövde ve uzun bir final.', art: 'none', dark: 1 },
    { ad: 'Americano', fiyat: 110, kat: 'espresso', aciklama: 'Espresso üzerine sıcak su; temiz ve yumuşak.', art: 'ring' },
    { ad: 'Cortado', fiyat: 120, kat: 'sut', aciklama: 'Eşit oranda espresso ve ipeksi süt.', art: 'dot' },
    { ad: 'Flat White', fiyat: 135, kat: 'sut', tag: 'Favori', aciklama: 'Mikro köpüklü süt, çift ristretto.', art: 'heart' },
    { ad: 'Latte', fiyat: 140, kat: 'sut', aciklama: 'Kadife süt ve el yapımı latte art.', art: 'rosetta' },
    { ad: 'Cappuccino', fiyat: 135, kat: 'sut', aciklama: 'Köpüklü, kakaolu klasik İtalyan.', art: 'cocoa' },
    { ad: 'Mocha', fiyat: 150, kat: 'sut', aciklama: 'Belçika çikolatası, espresso ve süt.', art: 'swirl' },
    { ad: 'V60 Filtre', fiyat: 150, kat: 'filtre', tag: 'Tek köken', aciklama: 'Etiyopya Yirgacheffe; çiçeksi ve parlak.', art: 'filter' },
    { ad: 'Chemex', fiyat: 165, kat: 'filtre', aciklama: 'Temiz, çay inceliğinde, 2 kişilik.', art: 'filter', dark: 1 },
    { ad: 'Cold Brew', fiyat: 145, kat: 'soguk', aciklama: '18 saat soğuk demleme, buz ve portakal kabuğu.', art: 'ice' },
    { ad: 'Iced Latte', fiyat: 145, kat: 'soguk', aciklama: 'Buz üstünde espresso ve soğuk süt.', art: 'icelatte' },
  ];
  const KATS = [['hepsi', 'Tümü'], ['espresso', 'Espresso'], ['sut', 'Sütlü'], ['filtre', 'Filtre'], ['soguk', 'Soğuk']];
  let uid = 0;
  function cupIcon(it) {
    const i = 'c' + (++uid), dark = it.dark ? ['#2a1006', '#120502'] : ['#c98a4c', '#6e3414'];
    let art = '';
    switch (it.art) {
      case 'heart': art = `<path d="M60 76c-22-12-22-34-9-34 6 0 9 5 9 8 0-3 3-8 9-8 13 0 13 22-9 34z" fill="#fff3df"/>`; break;
      case 'rosetta': art = [0, 1, 2, 3].map((k) => `<path d="M60 ${74 - k * 9}c-${18 - k * 3}-9-${18 - k * 3}-24-7-24 5 0 7 4 7 6 0-2 2-6 7-6 11 0 11 15-7 24z" fill="#fff3df" stroke="#a45f2c" stroke-width=".8"/>`).join('') + '<path d="M60 80V36" stroke="#a45f2c" stroke-width="1.6" stroke-linecap="round"/>'; break;
      case 'cocoa': art = '<circle cx="60" cy="60" r="27" fill="#fff0da"/><circle cx="60" cy="60" r="12" fill="#6b3a1e" opacity=".55"/>'; break;
      case 'swirl': art = '<path d="M60 60m-24 0a24 24 0 1 1 24 24" fill="none" stroke="#f4dcc0" stroke-width="5" stroke-linecap="round" opacity=".9"/><path d="M60 60m-12 0a12 12 0 1 1 12 12" fill="none" stroke="#fff3df" stroke-width="4" stroke-linecap="round"/>'; break;
      case 'dot': art = '<circle cx="60" cy="60" r="14" fill="#fff3df"/>'; break;
      case 'ring': art = '<circle cx="60" cy="60" r="26" fill="none" stroke="#e0a468" stroke-width="3" opacity=".6"/>'; break;
      case 'ice': return `<svg class="ico" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="${i}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a2e16"/><stop offset="1" stop-color="#1f0c05"/></linearGradient></defs><path d="M34 22h52l-7 82a6 6 0 0 1-6 5H47a6 6 0 0 1-6-5z" fill="rgba(255,255,255,.1)" stroke="rgba(255,255,255,.5)" stroke-width="2"/><path d="M38 40h44l-5 62H43z" fill="url(#${i}g)"/><rect x="45" y="46" width="18" height="18" rx="4" fill="rgba(255,255,255,.35)" transform="rotate(-12 54 55)"/><rect x="62" y="62" width="16" height="16" rx="4" fill="rgba(255,255,255,.28)" transform="rotate(14 70 70)"/><path d="M78 6l-8 36" stroke="#d99a5b" stroke-width="4" stroke-linecap="round"/></svg>`;
      case 'icelatte': return `<svg class="ico" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="${i}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9d5b6"/><stop offset=".45" stop-color="#c79a66"/><stop offset="1" stop-color="#4a2410"/></linearGradient></defs><path d="M34 22h52l-7 82a6 6 0 0 1-6 5H47a6 6 0 0 1-6-5z" fill="rgba(255,255,255,.1)" stroke="rgba(255,255,255,.5)" stroke-width="2"/><path d="M38 38h44l-5 64H43z" fill="url(#${i}g)"/><rect x="46" y="44" width="16" height="16" rx="4" fill="rgba(255,255,255,.4)" transform="rotate(-12 54 52)"/><rect x="62" y="58" width="15" height="15" rx="4" fill="rgba(255,255,255,.3)" transform="rotate(14 70 66)"/></svg>`;
      case 'filter': return `<svg class="ico" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="${i}g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d99a5b"/><stop offset=".5" stop-color="#f6c791"/><stop offset="1" stop-color="#a86a35"/></linearGradient></defs><path d="M22 20h76L70 56H50z" fill="url(#${i}g)" opacity=".92"/><path d="M60 56v12" stroke="#7a3d17" stroke-width="3" stroke-linecap="round"/><path d="M36 70h48l-4 36a6 6 0 0 1-6 5H46a6 6 0 0 1-6-5z" fill="rgba(255,255,255,.12)" stroke="rgba(255,255,255,.5)" stroke-width="2"/><path d="M40 86h40l-2 20H42z" fill="${it.dark ? '#3a1a0a' : '#8a4a1d'}"/></svg>`;
    }
    return `<svg class="ico" viewBox="0 0 120 120" aria-hidden="true"><defs><radialGradient id="${i}a" cx=".35" cy=".3"><stop offset="0" stop-color="#fbf6ec"/><stop offset="1" stop-color="#bfae96"/></radialGradient><radialGradient id="${i}b" cx=".4" cy=".35"><stop offset="0" stop-color="${dark[0]}"/><stop offset="1" stop-color="${dark[1]}"/></radialGradient></defs><circle cx="60" cy="60" r="54" fill="url(#${i}a)"/><circle cx="60" cy="60" r="40" fill="none" stroke="rgba(0,0,0,.12)" stroke-width="2"/><circle cx="60" cy="60" r="34" fill="rgba(255,255,255,.55)"/><circle cx="60" cy="60" r="30" fill="url(#${i}b)"/>${art}<path d="M94 52a9 9 0 0 1 0 16" fill="none" stroke="rgba(255,255,255,.8)" stroke-width="5" stroke-linecap="round"/><path d="M38 38a28 28 0 0 1 14-8" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="3" stroke-linecap="round"/></svg>`;
  }
  const tabs = $('#menuTabs'), grid = $('#menuGrid');
  function renderMenu(kat) {
    grid.innerHTML = MENU.filter((m) => kat === 'hepsi' || m.kat === kat).map((m, i) =>
      `<article class="card" style="animation-delay:${i * 50}ms">${cupIcon(m)}<h3>${m.ad}</h3><p class="desc">${m.aciklama}</p><div class="foot"><span class="price">₺${m.fiyat}</span>${m.tag ? `<span class="tag">${m.tag}</span>` : ''}</div></article>`).join('');
  }
  tabs.innerHTML = KATS.map(([k, ad], i) => `<button class="tab" role="tab" data-k="${k}" aria-selected="${i === 0}">${ad}</button>`).join('');
  tabs.addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (!b) return; $$('.tab', tabs).forEach((t) => t.setAttribute('aria-selected', String(t === b))); renderMenu(b.dataset.k); });
  renderMenu('hepsi');
  grid.addEventListener('pointermove', (e) => { const c = e.target.closest('.card'); if (!c) return; const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px'); });

  /* ---------- Özellikler ---------- */
  const FEATS = [
    ['M12 3c3 4 5 6 5 10a5 5 0 0 1-10 0c0-4 2-6 5-10z', 'Günlük taze kavurma', 'Çekirdekler dükkânın arkasındaki atölyede, küçük partilerle ve her sabah kavrulur.'],
    ['M3 12h4l3-8 4 16 3-8h4', 'Tek köken şeffaflık', 'Her çekirdeğin çiftliğini, rakımını ve işleme yöntemini menüde açıkça paylaşırız.'],
    ['M5 20c0-8 5-14 14-16-1 9-6 15-14 16zM5 20c2-5 5-8 9-10', 'Sürdürülebilir kaynak', 'Çiftçilerle adil fiyatlı doğrudan ticaret; kompostlanabilir bardak ve çekirdek posası geri dönüşümü.'],
    ['M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z', 'Ödüllü baristalar', 'Latte art ve filtre kahve yarışmalarında dereceler almış, sürekli eğitim gören ekip.'],
    ['M4 18h16M6 18V9a6 6 0 0 1 12 0v9M12 3v3', 'Sıcak, sakin mekân', 'Ahşap, bakır ve yumuşak ışıkla tasarlanmış; çalışmak, sohbet etmek ya da sadece durmak için.'],
    ['M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z', 'Evde de Kehribar', 'Aynı çekirdekleri paketli olarak alın; demleme yöntemine göre öğütüp gönderelim.'],
  ];
  $('#featGrid').innerHTML = FEATS.map((f) => `<article class="reveal"><span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${f[0]}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span><h3>${f[1]}</h3><p>${f[2]}</p></article>`).join('');

  /* ---------- Galeri (kodla üretilmiş SVG'ler, görünce yüklenir) ---------- */
  function rnd(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
  const GAL = [
    ['Taze kavrulmuş çekirdekler', () => { const r = rnd(5); let b = ''; for (let i = 0; i < 70; i++) { const x = r() * 400, y = r() * 480, a = r() * 180, w = 22 + r() * 14; b += `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${a.toFixed(0)})"><ellipse rx="${w}" ry="${(w * .66).toFixed(0)}" fill="url(#bg)"/><path d="M${-w * .85} 0q${w * .8} ${(r() * 8 - 4).toFixed(0)} ${w * 1.7} 0" stroke="#150702" stroke-width="3" fill="none" stroke-linecap="round"/></g>`; } return `<svg viewBox="0 0 400 480" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="bg" cx=".35" cy=".3"><stop offset="0" stop-color="#9a6236"/><stop offset=".6" stop-color="#4a2511"/><stop offset="1" stop-color="#1d0d05"/></radialGradient></defs><rect width="400" height="480" fill="#1b0d06"/>${b}</svg>`; }],
    ['Kalp desenli latte', () => `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="la" cx=".4" cy=".35"><stop offset="0" stop-color="#d9a066"/><stop offset="1" stop-color="#6e3414"/></radialGradient></defs><rect width="400" height="300" fill="#3a2012"/><circle cx="200" cy="150" r="140" fill="#efe4d2"/><circle cx="200" cy="150" r="104" fill="rgba(255,255,255,.6)"/><circle cx="200" cy="150" r="96" fill="url(#la)"/>${[0, 1, 2, 3, 4].map((k) => `<path d="M200 ${208 - k * 24}c-${60 - k * 9}-30-${60 - k * 9}-80-22-80 14 0 22 12 22 18 0-6 8-18 22-18 44 0 44 50-22 80z" fill="#fff3df" stroke="#b06a32" stroke-width="1.5"/>`).join('')}<path d="M200 214V80" stroke="#b06a32" stroke-width="4" stroke-linecap="round"/></svg>`],
    ['V60 ile demleme', () => `<svg viewBox="0 0 300 300" preserveAspectRatio="xMidYMid slice"><rect width="300" height="300" fill="#24140c"/><path d="M70 60h160l-52 90h-56z" fill="#e8d4b4" opacity=".9"/><path d="M150 150v18" stroke="#c98a4c" stroke-width="4" stroke-linecap="round" class="dr"/><path d="M95 188h110l-8 70a8 8 0 0 1-8 7h-78a8 8 0 0 1-8-7z" fill="rgba(255,255,255,.12)" stroke="rgba(255,255,255,.5)" stroke-width="3"/><path d="M100 220h100l-4 38H104z" fill="#6a3416"/><path d="M230 30c-30 10-60 20-80 40" stroke="#bfae96" stroke-width="7" fill="none" stroke-linecap="round"/></svg>`],
    ['Bakır cezve', () => `<svg viewBox="0 0 400 130" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="cz" x1="0" x2="1"><stop offset="0" stop-color="#7a3b1c"/><stop offset=".4" stop-color="#f1b988"/><stop offset="1" stop-color="#7a3b1c"/></linearGradient></defs><rect width="400" height="130" fill="#1e1009"/><path d="M150 40h100l22 70H128z" fill="url(#cz)"/><ellipse cx="200" cy="40" rx="50" ry="9" fill="#5a2a12"/><path d="M270 60q60-4 70 24" stroke="#4a2a18" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M132 52q-24-6-36-26" stroke="#c47f3f" stroke-width="8" fill="none" stroke-linecap="round"/></svg>`],
    ['Kahve paketimiz', () => `<svg viewBox="0 0 300 300" preserveAspectRatio="xMidYMid slice"><rect width="300" height="300" fill="#2a1a10"/><path d="M80 60h140l12 200H68z" fill="#f0e2cc"/><path d="M80 60h140l4 40H76z" fill="#d99a5b"/><rect x="92" y="120" width="116" height="110" rx="8" fill="#150c07"/><text x="150" y="158" text-anchor="middle" font-family="Georgia,serif" font-size="20" fill="#f6ead8">Kehribar</text><text x="150" y="180" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="13" fill="#f0b97a">Yirgacheffe</text><ellipse cx="150" cy="208" rx="16" ry="11" fill="#d99a5b" transform="rotate(-25 150 208)"/></svg>`],
    ['Cappuccino anı', () => `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice"><rect width="400" height="300" fill="#24130b"/><path d="M110 120h160l-14 100a30 30 0 0 1-30 26h-72a30 30 0 0 1-30-26z" fill="#f2e8d8"/><path d="M270 140q50 0 46 38t-54 36" stroke="#f2e8d8" stroke-width="12" fill="none"/><ellipse cx="190" cy="120" rx="80" ry="16" fill="#fff0da"/><ellipse cx="190" cy="120" rx="46" ry="8" fill="#a8662f" opacity=".6"/><path d="M160 90c-14-16 14-20 0-40M200 90c-14-16 14-20 0-44M228 92c-10-14 10-18 0-34" stroke="#d99a5b" stroke-width="5" fill="none" stroke-linecap="round" opacity=".5" class="stm"/><ellipse cx="190" cy="262" rx="140" ry="16" fill="#efe4d2"/></svg>`],
  ];
  const galGrid = $('#galGrid');
  new IntersectionObserver((es, ob) => { if (!es[0].isIntersecting) return; ob.disconnect(); galGrid.innerHTML = GAL.map((g) => `<figure class="reveal" role="img" aria-label="${g[0]}">${g[1]()}<figcaption>${g[0]}</figcaption></figure>`).join(''); watchReveal(); }, { rootMargin: '300px' }).observe(galGrid);

  /* ---------- Çalışma saatleri: şu an açık mı? ---------- */
  function openNow() {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Istanbul', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
    const g = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(g.weekday), min = (+g.hour % 24) * 60 + +g.minute;
    const H = { 0: [540, 1260], 6: [510, 1380] }, [o, c] = H[day] || [450, 1320];
    const on = min >= o && min < c, el = $('#acikMi');
    el.textContent = on ? 'Şu an açık' : 'Şu an kapalı'; el.className = 'open ' + (on ? 'on' : 'off');
    $$('.hours tr').forEach((tr) => tr.classList.toggle('today', tr.dataset.g.split(',').includes(String(day))));
  }
  openNow();

  /* ---------- Formlar ---------- */
  async function gonder(data) {
    const r = await fetch('/api/iletisim', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    let j = {}; try { j = await r.json(); } catch { /* boş */ }
    return { status: r.status, ...j };
  }
  const form = $('#iletisimForm'), fMsg = $('#fMsg'), fBtn = $('#fBtn');
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  function hata(id, inp, text) { $(id).textContent = text || ''; if (text) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid'); return !!text; }
  function dogrula() {
    const ad = form.ad, em = form.email, ms = form.mesaj;
    const e1 = hata('#eAd', ad, ad.value.trim().length < 2 ? 'Lütfen adınızı yazın (en az 2 karakter).' : '');
    const e2 = hata('#eMail', em, !EMAIL.test(em.value.trim()) ? 'Geçerli bir e-posta adresi girin.' : '');
    const e3 = hata('#eMesaj', ms, ms.value.trim().length < 10 ? 'Mesajınız en az 10 karakter olmalı.' : '');
    return !(e1 || e2 || e3);
  }
  ['ad', 'email', 'mesaj'].forEach((n) => form[n].addEventListener('blur', () => form[n].value && dogrula()));
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); fMsg.className = 'msg'; fMsg.textContent = '';
    if (!dogrula()) { fMsg.className = 'msg bad'; fMsg.textContent = 'Lütfen işaretli alanları düzeltin.'; form.querySelector('[aria-invalid=true]')?.focus(); return; }
    fBtn.disabled = true; fBtn.textContent = 'Gönderiliyor…';
    try {
      const r = await gonder({ ad: form.ad.value, email: form.email.value, konu: form.konu.value, mesaj: form.mesaj.value, website: form.website.value, tur: 'mesaj' });
      if (r.ok) { form.reset(); fMsg.className = 'msg ok'; fMsg.textContent = 'Teşekkürler! Mesajınız bize ulaştı; en kısa sürede dönüş yapacağız.'; }
      else if (r.status === 429) { fMsg.className = 'msg bad'; fMsg.textContent = r.hata || 'Çok fazla deneme. Lütfen biraz sonra tekrar deneyin.'; }
      else if (r.hatalar) { hata('#eAd', form.ad, r.hatalar.ad); hata('#eMail', form.email, r.hatalar.email); hata('#eMesaj', form.mesaj, r.hatalar.mesaj); fMsg.className = 'msg bad'; fMsg.textContent = 'Lütfen işaretli alanları düzeltin.'; }
      else throw new Error('x');
    } catch { fMsg.className = 'msg bad'; fMsg.textContent = 'Mesaj gönderilemedi. Lütfen daha sonra deneyin ya da bize e-posta/telefonla ulaşın.'; }
    fBtn.disabled = false; fBtn.textContent = 'Mesajı gönder';
  });
  const bf = $('#bultenForm'), bMsg = $('#bMsg');
  bf.addEventListener('submit', async (e) => {
    e.preventDefault(); const mail = bf.email.value.trim(); bMsg.className = 'msg';
    if (!EMAIL.test(mail)) { bMsg.className = 'msg bad'; bMsg.textContent = 'Geçerli bir e-posta adresi girin.'; bf.email.focus(); return; }
    try {
      const r = await gonder({ ad: 'Bülten abonesi', email: mail, mesaj: 'Bülten aboneliği talebi', tur: 'bulten', website: bf.website.value });
      if (!r.ok) throw new Error('x'); bf.reset(); bMsg.className = 'msg ok'; bMsg.textContent = 'Abone oldunuz, teşekkürler! ☕';
    } catch { bMsg.className = 'msg bad'; bMsg.textContent = 'Şu an abone olunamadı, lütfen tekrar deneyin.'; }
  });

  /* ---------- Özel imleç (masaüstü) ---------- */
  if (matchMedia('(hover:hover) and (pointer:fine)').matches && !reduced) {
    const dot = $('#curDot'), ring = $('#curRing'); let mx = -100, my = -100, rx = -100, ry = -100;
    document.body.classList.add('has-cursor');
    addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; dot.style.transform = `translate3d(${mx}px,${my}px,0)`; });
    (function tick() { rx += (mx - rx) * .16; ry += (my - ry) * .16; ring.style.transform = `translate3d(${rx}px,${ry}px,0)`; requestAnimationFrame(tick); })();
    document.addEventListener('pointerover', (e) => { const t = e.target; ring.classList.toggle('big', !!t.closest('a,button,.card,.tab')); ring.classList.toggle('text', !!t.closest('input,textarea')); });
    document.addEventListener('mouseleave', () => { ring.style.opacity = dot.style.opacity = 0; }); document.addEventListener('mouseenter', () => { ring.style.opacity = dot.style.opacity = 1; });
  }

  watchReveal();
})();
