# Sözleşme (Kehribar Kahve)
- Web: `web/` (statik, tek sayfa). Backend: `backend/server.js` (Express, node:sqlite).
- POST /api/iletisim  JSON {ad(2-80), email, konu?(<=120), mesaj(10-2000), tur?("mesaj"|"bulten"), website(honeypot, boş olmalı)} -> 201 {ok:true} | 400 {ok:false,hatalar:{alan:msg}} | 429
- GET /api/saglik -> {ok:true}
- Admin (cookie oturumu, ADMIN_PASSWORD): GET /admin ; POST /admin/api/login {parola} ; POST /admin/api/logout ;
  GET /admin/api/mesajlar?durum=hepsi|okunmamis ; POST /admin/api/mesajlar/:id/okundu {okundu:bool} ; DELETE /admin/api/mesajlar/:id
  (durum değiştirenlerde `X-Requested-With: fetch` başlığı zorunlu)
