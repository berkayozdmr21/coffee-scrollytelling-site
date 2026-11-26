'use strict';
/* Kehribar Kahve - Express sunucusu: statik site + /api/iletisim + /admin */
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.join(__dirname, '..');
try { process.loadEnvFile(path.join(ROOT, '.env')); } catch { /* .env yoksa ortam değişkenleri kullanılır */ }

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'mesajlar.db');
const WEB = path.join(ROOT, 'web');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`CREATE TABLE IF NOT EXISTS mesajlar (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ad TEXT NOT NULL, email TEXT NOT NULL, konu TEXT NOT NULL DEFAULT '',
  mesaj TEXT NOT NULL, tur TEXT NOT NULL DEFAULT 'mesaj',
  okundu INTEGER NOT NULL DEFAULT 0, ip TEXT, tarih TEXT NOT NULL DEFAULT (datetime('now'))
)`);
const q = {
  ekle: db.prepare('INSERT INTO mesajlar (ad,email,konu,mesaj,tur,ip) VALUES (?,?,?,?,?,?)'),
  hepsi: db.prepare('SELECT * FROM mesajlar ORDER BY id DESC LIMIT 500'),
  okunmamis: db.prepare('SELECT * FROM mesajlar WHERE okundu = 0 ORDER BY id DESC LIMIT 500'),
  okundu: db.prepare('UPDATE mesajlar SET okundu = ? WHERE id = ?'),
  sil: db.prepare('DELETE FROM mesajlar WHERE id = ?'),
};

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);

/* Güvenlik başlıkları */
app.use((req, res, next) => {
  res.set({
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-src https://www.openstreetmap.org; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'SAMEORIGIN',
    'Permissions-Policy': 'geolocation=(), camera=(), microphone=()',
  });
  next();
});
app.use(express.json({ limit: '20kb' }));

/* Basit bellek içi hız sınırı */
function rateLimit(max, windowMs) {
  const hits = new Map();
  setInterval(() => { const n = Date.now(); for (const [k, v] of hits) if (v.reset < n) hits.delete(k); }, 60000).unref();
  return (req, res, next) => {
    const now = Date.now();
    let h = hits.get(req.ip);
    if (!h || h.reset < now) { h = { count: 0, reset: now + windowMs }; hits.set(req.ip, h); }
    if (++h.count > max) {
      res.set('Retry-After', String(Math.ceil((h.reset - now) / 1000)));
      return res.status(429).json({ ok: false, hata: 'Çok fazla istek. Lütfen biraz sonra tekrar deneyin.' });
    }
    next();
  };
}

const temiz = (s, max) => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* ---------- Genel API ---------- */
app.get('/api/saglik', (req, res) => res.json({ ok: true }));

app.post('/api/iletisim', rateLimit(5, 15 * 60 * 1000), (req, res) => {
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  if (b.website) return res.status(201).json({ ok: true }); // honeypot: botu sessizce yut
  const ad = temiz(b.ad, 80), email = temiz(b.email, 120), konu = temiz(b.konu, 120), mesaj = temiz(b.mesaj, 2000);
  const tur = b.tur === 'bulten' ? 'bulten' : 'mesaj';
  const hatalar = {};
  if (ad.length < 2) hatalar.ad = 'Lütfen adınızı yazın (en az 2 karakter).';
  if (!EMAIL_RE.test(email)) hatalar.email = 'Geçerli bir e-posta adresi girin.';
  if (mesaj.length < 10) hatalar.mesaj = 'Mesajınız en az 10 karakter olmalı.';
  if (Object.keys(hatalar).length) return res.status(400).json({ ok: false, hatalar });
  q.ekle.run(ad, email, konu, mesaj, tur, req.ip || '');
  res.status(201).json({ ok: true });
});

/* ---------- Admin ---------- */
const sessions = new Map(); // token -> bitiş zamanı
const SESSION_MS = 8 * 3600 * 1000;
const getCookie = (req, name) => (req.headers.cookie || '').split(';').map(s => s.trim().split('=')).find(p => p[0] === name)?.[1];
const safeEq = (a, b) => { const x = crypto.createHash('sha256').update(a).digest(), y = crypto.createHash('sha256').update(b).digest(); return crypto.timingSafeEqual(x, y); };

function auth(req, res, next) {
  const t = getCookie(req, 'kb_admin');
  const exp = t && sessions.get(t);
  if (!exp || exp < Date.now()) return res.status(401).json({ ok: false, hata: 'Oturum gerekli' });
  next();
}
function csrf(req, res, next) {
  if (req.get('X-Requested-With') !== 'fetch') return res.status(403).json({ ok: false, hata: 'Geçersiz istek' });
  next();
}

app.get(['/admin', '/admin/'], (req, res) => { res.set('Cache-Control', 'no-store'); res.sendFile(path.join(__dirname, 'admin', 'index.html')); });
app.use('/admin', express.static(path.join(__dirname, 'admin'), { index: false }));

app.post('/admin/api/login', rateLimit(10, 15 * 60 * 1000), csrf, (req, res) => {
  if (!ADMIN_PASSWORD) return res.status(503).json({ ok: false, hata: 'Admin paneli kapalı: .env içinde ADMIN_PASSWORD tanımlayın.' });
  const parola = typeof req.body?.parola === 'string' ? req.body.parola : '';
  if (!safeEq(parola, ADMIN_PASSWORD)) return res.status(401).json({ ok: false, hata: 'Parola hatalı' });
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, Date.now() + SESSION_MS);
  res.set('Set-Cookie', `kb_admin=${token}; HttpOnly; SameSite=Strict; Path=/admin; Max-Age=${SESSION_MS / 1000}`);
  res.json({ ok: true });
});
app.post('/admin/api/logout', csrf, (req, res) => {
  sessions.delete(getCookie(req, 'kb_admin'));
  res.set('Set-Cookie', 'kb_admin=; HttpOnly; SameSite=Strict; Path=/admin; Max-Age=0');
  res.json({ ok: true });
});
app.get('/admin/api/mesajlar', auth, (req, res) => {
  res.set('Cache-Control', 'no-store');
  const rows = (req.query.durum === 'okunmamis' ? q.okunmamis : q.hepsi).all();
  res.json({ ok: true, mesajlar: rows.map(r => ({ ...r, okundu: !!r.okundu })) });
});
app.post('/admin/api/mesajlar/:id/okundu', auth, csrf, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ ok: false });
  q.okundu.run(req.body?.okundu === false ? 0 : 1, id);
  res.json({ ok: true });
});
app.delete('/admin/api/mesajlar/:id', auth, csrf, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ ok: false });
  q.sil.run(id);
  res.json({ ok: true });
});

/* ---------- Statik site + 404 ---------- */
app.use(express.static(WEB, { extensions: ['html'], maxAge: '1h' }));
app.use((req, res) => {
  if (req.path.startsWith('/api/') || req.path.startsWith('/admin/api/')) return res.status(404).json({ ok: false, hata: 'Bulunamadı' });
  res.status(404).sendFile(path.join(WEB, '404.html'));
});
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  if (err.type === 'entity.parse.failed' || err.status === 400) return res.status(400).json({ ok: false, hata: 'Geçersiz veri' });
  console.error(err);
  res.status(500).json({ ok: false, hata: 'Sunucu hatası' });
});

app.listen(PORT, () => {
  console.log(`Kehribar Kahve çalışıyor: http://localhost:${PORT}`);
  console.log(ADMIN_PASSWORD ? `Admin paneli: http://localhost:${PORT}/admin` : 'UYARI: ADMIN_PASSWORD tanımlı değil, /admin kapalı.');
});
