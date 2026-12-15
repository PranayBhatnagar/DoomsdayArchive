# Doomsday Archive

**The MCU timeline, rebuilt as Doctor Doom's war room.** A 3D, fan-made watch-order tracker for every Marvel Cinematic Universe film, series and special, in a Latverian palette of green-black, gunmetal, gold and emerald glow.

**Live:** https://doomsdayarchive.onrender.com (free hosting: the first visit after a quiet spell takes about 30 seconds to wake up)

![Doomsday Archive home: the Time Helix](docs/screenshots/hero.jpg)

- **55 titles** in story order or release order, with India release dates
- **105 characters**, each with their story, powers and appearances in order
- Watch guides, a binge planner, Infinity Stones, major events, fan theories, a quiz, comics and a shop
- Built with **React + TypeScript + react-three-fiber**, backed by **FastAPI + SQLite**
- All 3D is procedural (shaders and generated textures), so there are no 3D model files

---

## Tour

### The Time Helix
All 55 titles hang on a 3D spiral of time. Scrolling flies the camera down through the years, a focus card follows the title in view, and a 55-tick scrubber jumps anywhere. Each poster shows its **release year** (India) with its **in-story year** underneath.

![Riding the helix](docs/screenshots/helix.jpg)

### Incursion: story order ↔ release order
Switching the order sends every poster flying to its new place, with a shockwave and a camera shake.

![Incursion mid-flight](docs/screenshots/incursion.jpg)

### The Ledger
The same 55 titles as a fast, filterable list (type, saga, unwatched only) with one-tap watched toggles. Progress is saved in your browser and synced to the server.

![The Ledger](docs/screenshots/ledger.jpg)

### Character Constellation
105 characters as stars clustered by allegiance, with a line for every story they share. Drag to orbit, filter by affiliation, and click a star for its card. Each character also has a dossier page covering powers, story, their path through time, and who they appear with.

![Character Constellation](docs/screenshots/constellation.jpg)

### Infinity Forge
Six glass Infinity Stones orbit a gold forge ring. Select one to pull it into the core, or **replay Thanos's hunt** in the order he took them. Below are every holder in order and where each stone ended up.

![Infinity Forge](docs/screenshots/forge.jpg)

### The Doomsday Clock
A countdown to *Avengers: Doomsday* in India (midnight IST, 17 Dec 2026). The rune rings spin faster as release gets closer. Below it: Doom's powers, comics backstory, what the trailers show, an FAQ, and what to watch first.

![The Doomsday Clock](docs/screenshots/doom.jpg)

### Title dossiers
Every title has a page: story, when it takes place, spoiler-hidden credit scenes, cast, guides, India and US release dates, and the titles before and after it.

![Title dossier](docs/screenshots/dossier.jpg)

### Doom's Verdict
**Step 1, your ledger:** all 55 titles in one checklist. **Select all**, then untick what you haven't seen, or select and clear by phase. Every bulk change has an **Undo**. On phones it opens as a **swipe deck**: swipe right for watched, left for not yet, with an undo button. The arrow keys work too.

**Step 2, the judgement:** Doom reads your progress and ranks you, from *Latverian Peasant* to *Equal of Doom (Almost)*, with your Doomsday readiness, allegiance and progress by phase. It also produces a **Latverian Decree** image you can download and share. A ledger key carries your progress to another device.

![Doom's Verdict and decree](docs/screenshots/verdict.jpg)

### Character quiz
Ten questions, scored on the server against 72 characters, revealed on a card that flips over.

![Quiz result](docs/screenshots/quiz.jpg)

### Binge planner
Pick what to watch, hours per day and viewing days; the server packs it into a day-by-day schedule and tells you when you'll finish.

![Binge planner](docs/screenshots/planner.jpg)

### Summon (⌘K / Ctrl+K)
Search every title, character, guide and section from anywhere.

![Summon search](docs/screenshots/summon.jpg)

### On phones
Every page is responsive and touch-friendly. Phones get a lighter 3D budget, finger-sized controls, a bottom tab bar, and the helix framed below the headline.

![Phone views: home, constellation, Doom, title dossier](docs/screenshots/mobile.jpg)

**Also on every page:** the Doomsday countdown bar, an optional synthesised war-room hum, a runic cursor trail, and a one-time boot sequence. The site respects reduced-motion settings and works with a keyboard and screen readers.

---

## Run it locally

```bash
# API: http://127.0.0.1:8000
cd backend
uv venv .venv && uv pip install --python .venv/bin/python -r requirements.txt pytest httpx
.venv/bin/uvicorn app.main:app --reload --port 8000

# Frontend: http://localhost:5173 (proxies /api to port 8000)
cd frontend
npm install
npm run dev
```

**One server instead of two:** run `npm run build` in `frontend/`, then start uvicorn; FastAPI serves the built site and the API from port 8000.

**Checks:** `cd backend && .venv/bin/python -m pytest -q` (22 API tests) and `cd frontend && npx tsc -b`.

**Configuration:** copy `backend/.env.example` to `backend/.env`. It's git-ignored and lists every option.

## Project layout

```
backend/
  app/main.py          API routes, static site serving, caching headers
  app/services.py      planner, verdict, constellation layout, search
  app/quiz.py          quiz scoring (z-score + cosine match)
  app/security.py      rate limits, client IP, admin auth
  app/backup.py        rotated, integrity-checked SQLite backups
  app/data/*.json      all site content (titles, characters, guides, …)
  scripts/tmdb_posters.py   fetch official posters from TMDB
  tests/               API tests
frontend/
  src/pages/           one file per route
  src/three/           3D scenes: helix, constellation, forge, clock, embers
  src/components/      nav, Summon, countdown, audio, boot sequence
  public/media/        posters and character images
Dockerfile, render.yaml     deployment
docs/CONCEPT.md        the design idea and its trade-offs
```

## Deploy (Render)

The `Dockerfile` builds the frontend, then runs FastAPI to serve the site and the API. `render.yaml` describes a free web service in Singapore.

1. On [render.com](https://render.com), sign in with GitHub and choose **New → Blueprint** → this repo → **Apply**, or create a **Web Service** with runtime **Docker**.
2. Set the environment variables:

   | Key | Value |
   |---|---|
   | `ADMIN_TOKEN` | a long random string |
   | `IP_HASH_SALT` | a long random string |
   | `TRUST_PROXY` | `1` |
   | `DOOMSDAY_DB` | `/data/doomsday.sqlite3` |
   | `BACKUP_INTERVAL_HOURS` | `0` on the free plan |

3. Set the health check path to `/api/health`.
4. For deploy on every push, connect the repo through Render's GitHub integration and set **Auto-Deploy: On Commit**. Otherwise use **Manual Deploy → Deploy latest commit**.

**Free plan limits:**
- The service sleeps when idle.
- There's no persistent disk, so synced progress and submitted theories reset on each deploy. Visitors' ticks stay in their own browser and re-sync.

**To keep data:** use a paid plan, add a disk at `/data`, and set `BACKUP_INTERVAL_HOURS=24`.

## Operations

### Spam protection
- **DDoS protection:** Render routes traffic through Cloudflare, which absorbs network-level floods. On top of that, every `/api` request counts against a per-IP budget (`API_RATE_LIMIT_PER_MIN`, default 300). It's set generously because mobile carriers put many people behind one IP, and `/api/health` is exempt for uptime pingers.
- **Caching:** content endpoints (titles, characters, guides…) send `Cache-Control: public` and an ETag tied to the data files. Repeat requests get `304 Not Modified` before any route code runs. Personal or live data (progress, theories, admin) is `no-store`.
- **Per-IP rate limits:** theory posts 3 per 10 minutes, progress sync 40 per minute, verdict/quiz/planner 60 per minute, search 90 per minute.
- **Theory form:** a hidden honeypot field and a minimum time on the form (bots get a fake "accepted"), at most one link, no shouting, no duplicates, and 5 per IP per day.
- **Moderation:** submitted theories stay hidden until approved.
- **Other limits:** at most 25 new devices per IP per day and a 32 KB request cap. IPs are stored only as salted hashes, and spoofed `X-Forwarded-For` headers are ignored.

```bash
curl -H "Authorization: Bearer $ADMIN_TOKEN" https://<host>/api/admin/theories?status=pending
curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Length: 0" https://<host>/api/admin/theories/<id>/approve   # or reject / delete
```

### Backups
When `BACKUP_INTERVAL_HOURS` is above 0, the server backs up SQLite on start and then on that interval. Backups are taken online, integrity-checked, gzipped and rotated (newest 14 kept).

```bash
cd backend
.venv/bin/python -m app.backup                  # back up now
.venv/bin/python -m app.backup --list
.venv/bin/python -m app.backup --restore backups/doomsday-YYYYMMDD-HHMMSS.sqlite3.gz   # stop the server first
```

Copy backups off the machine as well, for example a nightly `rclone copy /data/backups remote:doomsday-backups`.

### Release dates
Dates are **India** dates: the cinema release for films, and the Disney+ Hotstar / JioHotstar release (IST) for series and specials. Each title keeps its US date in `releaseDateUS`, and its India date, platform and source in `releaseIndia`. 21 titles differ from the US; for example, Thor, The Avengers, Iron Man 3 and Age of Ultron opened a week earlier in India.

### Official posters (TMDB)
`backend/scripts/tmdb_posters.py` checks and downloads posters for all 55 titles. It reads `TMDB_API_READ_ACCESS_TOKEN` or `TMDB_API_KEY` from `backend/.env`.

```bash
.venv/bin/python scripts/tmdb_posters.py --check      # coverage report only
.venv/bin/python scripts/tmdb_posters.py --download   # save posters, update titles.json
```

Some Indian ISPs (Jio) block `api.themoviedb.org`. If so, run it with a different DNS server or network. Once TMDB posters are in use, add TMDB's attribution to the footer.

## Credits and disclaimer

Fan-made and non-commercial. **Not affiliated with Marvel, Disney or TMDB.** Characters, titles and imagery belong to their respective owners. The posters and character images in `frontend/public/media` are placeholders for local development; replace them with licensed images (for example from the TMDB API, with attribution) before promoting a public deployment.
