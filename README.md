# Kehribar Kahve — Scroll-driven Coffee Scrollytelling Site

A single-page, dark coffee-themed promo site that tells its story as you scroll: **a bean appears → cracks → bursts → is ground and enters the machine → espresso slowly fills the cup → latte art forms → the cup settles in a top-down view.** Text panels on the left and right fade in and out in sync with each stage.

The whole scene is drawn with **Canvas 2D in plain JavaScript** — no images, no animation libraries, and it works offline (except for the web font and the map).

<p align="center">
  <img src="docs/01-hero.png" alt="The bean cracks open" width="48%">
  <img src="docs/02-beans.png" alt="Beans enter the machine" width="48%">
</p>
<p align="center">
  <img src="docs/03-machine.png" alt="Espresso machine with pressure gauge" width="48%">
  <img src="docs/05-latte-art.png" alt="Top-down latte art" width="48%">
</p>

## Features

- **Scroll-scrubbed Canvas scene** with built-in smoothing (exponential lerp) and particle effects.
- **Synchronised text panels** whose timing is set by `data-a` / `data-b` attributes on each `.panel`.
- **Contact section** with e-mail, phone, opening hours and an embedded OpenStreetMap, plus a menu and reviews.
- **Contact form** stored in SQLite, protected by per-IP rate limiting.
- **Admin panel** (`/admin`) — list messages, mark as read, delete. HttpOnly + SameSite=Strict session cookie and CSRF protection.
- **Performance and accessibility** — automatic lightweight mode on weak devices (≤ 4 cores, < 760 px, or measured low FPS); `prefers-reduced-motion` shows a static final frame and lists the copy as cards.
- SEO: meta tags, Open Graph image, JSON-LD, custom 404 page.

## Tech stack

| Layer | Technology |
|---|---|
| Scene | Canvas 2D, vanilla JavaScript |
| Site | HTML, CSS (Cormorant Garamond + Manrope from Google Fonts) |
| Server | Node.js, Express |
| Storage | SQLite through the built-in `node:sqlite` module (no native build step) |

## Getting started

Requires **Node.js 22.5+** (uses the built-in `node:sqlite`).

```bash
npm install
cp env.example .env     # then set ADMIN_PASSWORD in .env
npm start               # http://localhost:3000  (admin: /admin)
npm test                # end-to-end smoke test (uses a temporary DB and password)
```

### Environment variables

| Variable | Description |
|---|---|
| `PORT` | Port to listen on (default `3000`) |
| `ADMIN_PASSWORD` | Password for `/admin`. If empty, the admin panel stays disabled. At least 10 characters recommended. |
| `DB_PATH` | SQLite file (default `backend/data/mesajlar.db`) |
| `TRUST_PROXY` | Set to `1` behind a reverse proxy (nginx, etc.) so rate limiting sees the real IP |

The `.env` file and the database in `backend/data/` are excluded from version control.

## Tuning the animation

- **Scene length:** `web/css/style.css` → `.scene{height:880vh}` (760vh on mobile). A larger value slows the animation down.
- **Timing:** the `AYAR` object at the top of `web/js/scene.js` (progress `p` from 0 to 1: crack, burst, machine, flow, fill, latte art…).
- **Particle count and quality:** `seedParticles()` in `scene.js`.
- **Preview a moment of the scene:** append `?p=0.5` to the URL to freeze the scene at that progress.

## Customising the content

The placeholders live in `web/index.html` (contact section and the JSON-LD in `<head>`) and `web/js/main.js`:

- E-mail, phone, address and opening hours (and the `openNow()` hours in `main.js`)
- Map: the iframe `src` (`bbox`, `marker=lat,lon`) and the directions link
- Social links, canonical and `og:url` / `og:image` domain
- Menu items and prices: the `MENU` array in `web/js/main.js`

## Project structure

```
web/                 Site: index.html, css/style.css, js/scene.js (canvas scene), js/main.js, 404.html, SVG assets
backend/server.js    Express: static site, POST /api/iletisim, /admin
backend/admin/       Admin panel UI
backend/smoke-test.js
docs/                README screenshots
SOZLESME.md          API contract (Turkish)
```

## Known limitations

- Fonts come from Google Fonts and the map is an OpenStreetMap iframe, so both need an internet connection (system fonts are used as a fallback).
- The rate limiter is in memory: it resets when the server restarts and is not shared across multiple instances.
- The contact form only stores messages; it does not send e-mail.
- The Open Graph image is an SVG; some social networks require a 1200×630 PNG, so convert it before publishing.
- The page copy is in Turkish. The brand, contact details and address are placeholders.

## Author

Berkay Özdemir — [GitHub](https://github.com/berkayozdmr21)
