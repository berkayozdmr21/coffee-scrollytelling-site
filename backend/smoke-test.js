'use strict';
/* Duman testi: sunucuyu geçici veritabanı + geçici parolayla başlatır, uçları dener, kapatır.  Çalıştır: npm test */
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

const PORT = 3217, B = `http://localhost:${PORT}`, PAROLA = 'gecici-test-parolasi';
const DB = path.join(os.tmpdir(), `kb-smoke-${Date.now()}.db`);
const srv = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env: { ...process.env, PORT, ADMIN_PASSWORD: PAROLA, DB_PATH: DB }, stdio: 'ignore' });
let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'HATA ') + m); if (!c) fail++; };
const J = { 'Content-Type': 'application/json' }, X = { 'X-Requested-With': 'fetch' };
const post = (u, b, h = {}) => fetch(B + u, { method: 'POST', headers: { ...J, ...h }, body: JSON.stringify(b) });

(async () => {
  for (let i = 0; i < 30; i++) { try { await fetch(B + '/api/saglik'); break; } catch { await new Promise((r) => setTimeout(r, 200)); } }
  for (const u of ['/', '/404.html', '/css/style.css', '/js/scene.js', '/js/main.js', '/favicon.svg', '/og-image.svg', '/admin', '/admin/admin.js']) ok((await fetch(B + u)).status === 200, 'GET ' + u);
  ok((await fetch(B + '/olmayan')).status === 404, '404 sayfası');
  let r = await post('/api/iletisim', { ad: 'a', email: 'x', mesaj: 'kısa' });
  ok(r.status === 400 && (await r.json()).hatalar.email, 'geçersiz form 400');
  r = await post('/api/iletisim', { ad: 'Test Kişi', email: 't@ornek.com', mesaj: 'Merhaba, bu bir deneme mesajıdır.' });
  ok(r.status === 201, 'geçerli form 201');
  ok((await fetch(B + '/admin/api/mesajlar')).status === 401, 'admin yetkisiz 401');
  ok((await post('/admin/api/login', { parola: 'yanlis' }, X)).status === 401, 'yanlış parola 401');
  ok((await post('/admin/api/login', { parola: PAROLA })).status === 403, 'CSRF başlığı yoksa 403');
  r = await post('/admin/api/login', { parola: PAROLA }, X);
  const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
  ok(r.status === 200 && cookie, 'giriş 200 + cookie');
  const A = { Cookie: cookie, ...X };
  let l = await (await fetch(B + '/admin/api/mesajlar', { headers: A })).json();
  ok(l.mesajlar.length === 1 && l.mesajlar[0].okundu === false, 'mesaj listelendi (okunmamış)');
  const id = l.mesajlar[0].id;
  await post(`/admin/api/mesajlar/${id}/okundu`, { okundu: true }, A);
  l = await (await fetch(B + '/admin/api/mesajlar?durum=okunmamis', { headers: A })).json();
  ok(l.mesajlar.length === 0, 'okundu işaretlendi');
  await fetch(B + `/admin/api/mesajlar/${id}`, { method: 'DELETE', headers: A });
  l = await (await fetch(B + '/admin/api/mesajlar', { headers: A })).json();
  ok(l.mesajlar.length === 0, 'mesaj silindi');
  const codes = [];
  for (let i = 0; i < 6; i++) codes.push((await post('/api/iletisim', { ad: 'Test Kişi', email: 't@ornek.com', mesaj: 'Merhaba, bu bir deneme mesajıdır.' })).status);
  ok(codes.includes(429), 'hız sınırı 429 (' + codes.join(',') + ')');
})().catch((e) => { console.log('HATA', e); fail++; }).finally(() => { srv.kill(); try { fs.rmSync(DB, { force: true }); } catch { /* yoksay */ } console.log(fail ? `${fail} HATA` : 'TÜM TESTLER GEÇTİ'); process.exit(fail ? 1 : 0); });
