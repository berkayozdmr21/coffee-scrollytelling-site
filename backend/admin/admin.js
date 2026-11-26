'use strict';
const $ = (id) => document.getElementById(id);
const H = { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' };

async function api(url, opt = {}) {
  const r = await fetch(url, { credentials: 'same-origin', ...opt, headers: { ...H, ...(opt.headers || {}) } });
  let d = {}; try { d = await r.json(); } catch { /* boş */ }
  return { status: r.status, ...d };
}
function goster(giris) { $('giris').hidden = !giris; $('panel').hidden = giris; }

async function yukle() {
  const r = await api('/admin/api/mesajlar?durum=' + $('filtre').value);
  if (r.status === 401) { goster(true); return; }
  goster(false);
  const liste = $('liste'); liste.textContent = '';
  const yeni = r.mesajlar.filter(m => !m.okundu).length;
  $('sayac').textContent = `(${r.mesajlar.length} · ${yeni} yeni)`;
  $('bos').hidden = r.mesajlar.length > 0;
  for (const m of r.mesajlar) {
    const li = document.createElement('li'); if (!m.okundu) li.className = 'yeni';
    const ust = document.createElement('div'); ust.className = 'ust';
    const sol = document.createElement('span');
    const ad = document.createElement('span'); ad.className = 'ad'; ad.textContent = m.ad; sol.append(ad);
    if (m.tur === 'bulten') { const e = document.createElement('span'); e.className = 'etiket'; e.textContent = 'bülten'; sol.append(e); }
    const mail = document.createElement('a'); mail.href = 'mailto:' + m.email; mail.textContent = ' · ' + m.email; sol.append(mail);
    const tarih = document.createElement('time'); tarih.textContent = m.tarih + ' (UTC)';
    ust.append(sol, tarih); li.append(ust);
    if (m.konu) { const k = document.createElement('div'); k.className = 'konu'; k.textContent = m.konu; li.append(k); }
    const pre = document.createElement('pre'); pre.textContent = m.mesaj; li.append(pre);
    const is = document.createElement('div'); is.className = 'islem';
    const b1 = document.createElement('button'); b1.type = 'button'; b1.className = 'ikincil';
    b1.textContent = m.okundu ? 'Okunmadı yap' : 'Okundu işaretle';
    b1.onclick = async () => { await api(`/admin/api/mesajlar/${m.id}/okundu`, { method: 'POST', body: JSON.stringify({ okundu: !m.okundu }) }); yukle(); };
    const b2 = document.createElement('button'); b2.type = 'button'; b2.className = 'sil'; b2.textContent = 'Sil';
    b2.onclick = async () => { if (!confirm('Bu mesaj kalıcı olarak silinsin mi?')) return; await api(`/admin/api/mesajlar/${m.id}`, { method: 'DELETE' }); yukle(); };
    is.append(b1, b2); li.append(is); liste.append(li);
  }
}

$('girisForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('girisHata').textContent = '';
  const r = await api('/admin/api/login', { method: 'POST', body: JSON.stringify({ parola: $('parola').value }) });
  if (r.ok) { $('parola').value = ''; yukle(); } else $('girisHata').textContent = r.hata || 'Giriş başarısız';
});
$('yenile').onclick = yukle;
$('filtre').onchange = yukle;
$('cikis').onclick = async () => { await api('/admin/api/logout', { method: 'POST' }); goster(true); };
yukle();
