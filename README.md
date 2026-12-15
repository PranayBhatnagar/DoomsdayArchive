# Doomsday Archive

A fan-made, 3D reimagining of marveltimeline.space in a Doctor Doom palette (Latverian green, gunmetal, gold, emerald glow). It has all the original content plus several new features. See [docs/CONCEPT.md](docs/CONCEPT.md) for the idea and its trade-offs.

## Run it

**Development (hot reload):**

```bash
# 1. API (port 8000)
cd backend
uv venv .venv && uv pip install --python .venv/bin/python fastapi "uvicorn[standard]" pydantic pytest httpx
.venv/bin/uvicorn app.main:app --reload --port 8000

# 2. Frontend (port 5173, proxies /api to 8000)
cd frontend
npm install
npm run dev
```

**Production (single server):** `cd frontend && npm run build`, then start uvicorn. FastAPI serves `frontend/dist` and the API from `http://127.0.0.1:8000`.

**Checks:** `cd backend && .venv/bin/python -m pytest -q` (12 API tests), and `cd frontend && npx tsc -b`.

## What's inside

| Route | Feature |
|---|---|
| `/` | **Time Helix**: 55 posters on a 3D spiral. Scroll flies the camera down through time. The **Incursion** switch (story ↔ release order) sends the posters flying to their new places with a shockwave. Also a 55-tick scrubber, a focus card, and the filterable **Ledger** list. |
| `/title/:slug` | Title dossier: story, when it takes place, credit scenes hidden behind spoiler reveals, cast, guides, previous/next, Disney+ link. |
| `/characters` | **Constellation**: 105 characters as stars clustered by affiliation, linked by shared titles. Orbit, filter, click for a card. Plus a searchable roster. |
| `/characters/:slug` | Powers, story, their path through time (with watched state), who they appear with. |
| `/guides`, `/guides/:slug` | 11 watch guides with progress rings and "mark all". |
| `/doom` | **Doomsday Clock**: rune rings and a crystal core that spin faster as release nears, a mega countdown, 8 dossier sections, FAQ, and titles to watch first. |
| `/verdict` | **Doom's Verdict**: rank, judgement, Doomsday readiness, allegiance, progress by phase, and a downloadable/shareable **Latverian Decree** PNG. Also a key to carry your progress to another device. |
| `/planner` | Binge planner: the server packs titles into days, splitting long series across days. |
| `/stones` | **Infinity Forge**: six glass gems orbiting a gold ring, plus "Replay Thanos's hunt" and every holder in order. |
| `/events` | 19 events across 5 eras, with why each matters and what to watch. |
| `/theories` | Theories stamped PROPHECY / CONFIRMED / DEBUNKED, and a submission form saved to SQLite. |
| `/quiz` | 10 questions scored on the server (z-score + cosine match, 72 results) and a flipping fate card. |
| `/comics`, `/shop` | 7 reading orders; 630 shop items with search and filters (affiliate tags removed). |

**On every page:**
- Doomsday countdown bar
- **Summon** palette (⌘K / Ctrl+K or `/`)
- **War-room hum**: a WebAudio drone with chimes, off by default
- Runic cursor trail
- First-visit boot sequence
- Watched state saved locally and synced to the server
- Respects reduced motion; keyboard and screen-reader friendly

## Stack

- **Frontend:** React 19 + TypeScript (Vite), react-three-fiber / drei / postprocessing (bloom, chromatic aberration, noise, vignette), framer-motion, zustand.
- **3D:** entirely procedural. Shaders, canvas-drawn rune textures and geometry, so there are no 3D model files.
- **Backend:** FastAPI + SQLite. Content lives in `backend/app/data/*.json`, extracted from the reference site's public pages. Release dates are **India** dates: the Indian cinema release for films, and the Disney+ Hotstar / JioHotstar release (IST) for series and specials. Each title keeps the US date in `releaseDateUS`, and the India date, platform and source in `releaseIndia`. Release order and the Doomsday countdown (midnight IST, 17 Dec 2026) use the India dates. 21 titles differ from the US date; for example, Thor, The Avengers, Iron Man 3 and Age of Ultron opened a week earlier in India, and Black Widow went straight to Disney+ Hotstar on 3 Sep 2021. The helix shows the release year on every poster, with the in-story setting underneath.

## Deploy on Render

The repo includes a `Dockerfile` (it builds the frontend, then FastAPI serves the site and the API) and a `render.yaml` Blueprint.

1. Sign in at [render.com](https://render.com) with GitHub.
2. **New → Blueprint** → choose `DoomsdayArchive` → **Apply**.
3. When asked for `ADMIN_TOKEN`, paste a long random string (`python3 -c "import secrets;print(secrets.token_urlsafe(32))"`). `IP_HASH_SALT` is generated for you.
4. The first build takes a few minutes. The site is then live at `https://doomsday-archive.onrender.com`, or whatever name Render assigns. Every push to `main` redeploys.

**Free plan limits:**
- The service sleeps after about 15 minutes idle, so the first visit after that takes about 30 seconds.
- There is no persistent disk, so synced progress and submitted theories reset on each deploy or restart. Visitors' ticks stay in their own browser and re-sync automatically.
- Backups are switched off (`BACKUP_INTERVAL_HOURS=0`), since there's no disk to keep them on.

**To keep data:** switch to the Starter plan, add a disk at `/data` in the Render dashboard, and set `BACKUP_INTERVAL_HOURS=24`.

**Custom domain:** Render → your service → Settings → Custom Domains. Add the DNS record it shows; HTTPS is automatic.

## Operations

Configuration lives in `backend/.env`. For local use it was generated with a random `ADMIN_TOKEN`, and it is git-ignored. Every option is listed in `backend/.env.example`. In production, set the same variables in your host's dashboard, and set `TRUST_PROXY=1` behind Fly, Render or Caddy.

### Spam protection

**Rate limits** (per IP, in memory):

| What | Limit |
|---|---|
| Theory posts | 3 per 10 minutes |
| Progress sync | 40 per minute |
| Verdict, quiz, planner | 60 per minute |
| Search | 90 per minute |

**Theory submissions** pass these checks:
- A hidden honeypot field and a minimum of 4 seconds on the form. Bots get a fake "accepted" reply and nothing is stored.
- At most one link, no all-caps shouting, no duplicates, and at most 5 per IP per day.
- Moderation: theories stay hidden until an admin approves them.

**Other limits:**
- At most 25 new devices per IP per day, so one client can't flood the progress database.
- A 32 KB request-size cap.
- IPs are stored only as salted hashes.

**Moderating:**
```bash
TOKEN=$(grep ^ADMIN_TOKEN backend/.env | cut -d= -f2)
curl -H "Authorization: Bearer $TOKEN" localhost:8000/api/admin/theories?status=pending
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Length: 0" localhost:8000/api/admin/theories/ID/approve   # or reject / delete
```

### Backups

The server backs up the SQLite database when it starts and then every `BACKUP_INTERVAL_HOURS` (default 24). Each backup uses SQLite's online backup API, so it's safe while the server is running. Each one is integrity-checked and gzipped into `BACKUP_DIR`, and the newest `BACKUP_KEEP` (14) are kept.

```bash
cd backend
.venv/bin/python -m app.backup                 # back up now
.venv/bin/python -m app.backup --list
.venv/bin/python -m app.backup --restore backups/doomsday-YYYYMMDD-HHMMSS.sqlite3.gz   # stop the server first
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Length: 0" localhost:8000/api/admin/backup                     # back up via the API
```

A restore keeps the previous database as `*.pre-restore.sqlite3`. In production, put `BACKUP_DIR` on the persistent volume and copy it off the machine as well, for example a nightly `rclone copy /data/backups remote:doomsday-backups`. A backup on the same disk won't survive losing that disk.

### Official posters (TMDB)

`backend/scripts/tmdb_posters.py` finds all 55 titles on TMDB. Thirteen IDs are pinned after a manual check, including season-specific posters for Loki S1/S2 and What If S1.

```bash
export TMDB_API_KEY=...            # free: https://www.themoviedb.org/settings/api
.venv/bin/python scripts/tmdb_posters.py --check       # coverage report, changes nothing
.venv/bin/python scripts/tmdb_posters.py --download    # writes posters/*.jpg + updates titles.json
```

After switching, add TMDB's required attribution to the footer: "This product uses the TMDB API but is not endorsed or certified by TMDB", with their logo. Commercial use needs a TMDB licence. TMDB has posters for titles, but **not character portraits**, only photos of actors. The 105 character images need another source, or you can switch to actor headshots.

## Content and licensing

Film posters and character images in `frontend/public/media` come from the reference site and belong to Marvel/Disney and the original photographers. That's fine for local development. Before deploying publicly, replace them with images from a licensed source such as the TMDB API (with attribution), and keep the "not affiliated" disclaimer.
