"""Doomsday Archive API."""
from __future__ import annotations

import asyncio
import mimetypes
import os
import re
import time
from contextlib import asynccontextmanager
from datetime import date
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

from . import backup, db
from .edge import api_guard
from .data_store import store
from .security import MAX_BODY_BYTES, ip_hash, rate_limit, require_admin
from .quiz import score_quiz
from .services import build_plan, constellation, search, verdict

# Slim container images ship without /etc/mime.types, so register the formats we serve.
for _type, _ext in (("image/webp", ".webp"), ("image/avif", ".avif"), ("font/woff2", ".woff2"), ("font/woff", ".woff"), ("image/svg+xml", ".svg")):
    mimetypes.add_type(_type, _ext)


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.init()
    stop = asyncio.Event()
    task = asyncio.create_task(backup.scheduler(stop)) if os.environ.get("BACKUP_SCHEDULER", "1") == "1" else None
    yield
    stop.set()
    if task:
        await task


app = FastAPI(title="Doomsday Archive API", version="1.1.0", lifespan=lifespan)
app.add_middleware(GZipMiddleware, minimum_size=1024)
ALLOWED_ORIGINS = [o for o in os.environ.get("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o]
app.add_middleware(CORSMiddleware, allow_origins=ALLOWED_ORIGINS, allow_methods=["GET", "POST", "PUT"], allow_headers=["Content-Type", "Authorization"])


# Global per-IP API budget + ETag/Cache-Control for content (see app/edge.py).
app.middleware("http")(api_guard)


@app.middleware("http")
async def limit_body(request: Request, call_next):
    """Reject oversized write requests before they are parsed."""
    if request.method in ("POST", "PUT", "PATCH"):
        size = request.headers.get("content-length")
        if size is None or not size.isdigit():
            if request.url.path.startswith("/api/"):
                return JSONResponse({"detail": "Content-Length required"}, status_code=411)
        elif int(size) > MAX_BODY_BYTES:
            return JSONResponse({"detail": "Request too large"}, status_code=413)
    return await call_next(request)


DEVICE_RE = re.compile(r"^[A-Za-z0-9_-]{8,64}$")


# ───────────────────────── Content ─────────────────────────


@app.get("/api/health")
def health() -> dict:
    return {"ok": True, "titles": len(store.titles), "characters": len(store.characters)}


@app.get("/api/site")
def site() -> dict:
    return store.site


@app.get("/api/titles")
def titles(order: str = Query("story", pattern="^(story|release)$")) -> list[dict]:
    if order == "release":
        return [store.title_by_slug[s] for s in store.release_order()]
    return store.titles


@app.get("/api/titles/{slug}")
def title(slug: str) -> dict:
    t = store.title_by_slug.get(slug)
    if not t:
        raise HTTPException(404, "Doom has no record of this title.")
    idx = store.titles.index(t)
    cast = [store.character_by_slug[c] for c in (t.get("mainCharacters") or t.get("featuredCharacters") or []) if c in store.character_by_slug]
    return {
        **t,
        "cast": [{k: c.get(k) for k in ("slug", "name", "realName", "portrait", "thumb", "affiliation", "status")} for c in cast],
        "prev": _brief(store.titles[idx - 1]) if idx > 0 else None,
        "next": _brief(store.titles[idx + 1]) if idx + 1 < len(store.titles) else None,
        "guides": [{"slug": g["slug"], "title": g["title"]} for g in store.guides.get("guides", []) if slug in (g.get("items") or [])],
    }


def _brief(t: dict) -> dict:
    return {k: t.get(k) for k in ("slug", "title", "poster", "order", "timelineDate", "mediaType", "phase")}


@app.get("/api/characters")
def characters() -> list[dict]:
    return store.characters


@app.get("/api/characters/{slug}")
def character(slug: str) -> dict:
    c = store.character_by_slug.get(slug)
    if not c:
        raise HTTPException(404, "This individual is unknown to Latveria.")
    return {
        **c,
        "appearanceTitles": [_brief(store.title_by_slug[s]) | {"overview": store.title_by_slug[s].get("overview")} for s in (c.get("appearances") or []) if s in store.title_by_slug],
        "allies": [{k: store.character_by_slug[s].get(k) for k in ("slug", "name", "thumb", "portrait")} for s in (c.get("appearsWith") or []) if s in store.character_by_slug],
    }


@app.get("/api/constellation")
def get_constellation() -> dict:
    return constellation(store)


@app.get("/api/guides")
def guides() -> dict:
    g = store.guides
    return {**g, "guides": [{**x, "count": len(x.get("items") or [])} for x in g.get("guides", [])]}


@app.get("/api/guides/{slug}")
def guide(slug: str) -> dict:
    g = store.guide_by_slug.get(slug)
    if not g:
        raise HTTPException(404, "No such path through time.")
    return {**g, "titles": [_brief(store.title_by_slug[s]) | {"runtime": store.title_by_slug[s].get("runtime"), "overview": store.title_by_slug[s].get("overview")} for s in g.get("items") or [] if s in store.title_by_slug]}


@app.get("/api/events")
def events() -> dict:
    return store.events


@app.get("/api/stones")
def stones() -> dict:
    return store.stones


@app.get("/api/theories")
def theories() -> dict:
    return {**store.theories, "submitted": db.list_theories()}


@app.get("/api/comics")
def comics():
    return store.comics


@app.get("/api/shop")
def shop() -> dict:
    return store.shop


@app.get("/api/doom")
def doom() -> dict:
    d = store.doom
    return {**d, "relatedTitleData": [_brief(store.title_by_slug[s]) for s in d.get("relatedTitles") or [] if s in store.title_by_slug]}


@app.get("/api/quiz")
def quiz() -> dict:
    return store.quiz


@app.get("/api/planner")
def planner_meta() -> dict:
    return {**store.planner, "guides": [{"slug": g["slug"], "title": g["title"], "items": g.get("items") or []} for g in store.guides.get("guides", [])]}


@app.get("/api/search", dependencies=[rate_limit("search", 90, 60)])
def do_search(q: str = Query("", max_length=80)) -> list[dict]:
    return search(store, q)


# ───────────────────────── Actions ─────────────────────────


class PlanRequest(BaseModel):
    slugs: list[str] = Field(default_factory=list, max_length=200)
    minutesPerDay: int = Field(120, ge=20, le=1200)
    startDate: date
    weekdays: list[int] = Field(default_factory=lambda: list(range(7)))
    skipWatched: list[str] = Field(default_factory=list, max_length=200)

    @field_validator("weekdays")
    @classmethod
    def _wd(cls, v: list[int]) -> list[int]:
        if any(d < 0 or d > 6 for d in v):
            raise ValueError("weekdays must be 0 (Mon) – 6 (Sun)")
        return v


@app.post("/api/planner/plan", dependencies=[rate_limit("compute", 60, 60)])
def plan(req: PlanRequest) -> dict:
    slugs = req.slugs or [t["slug"] for t in store.titles]
    return build_plan(store, slugs, req.minutesPerDay, req.startDate, req.weekdays, req.skipWatched)


class QuizAnswers(BaseModel):
    answers: list[int] = Field(..., min_length=1, max_length=40)


@app.post("/api/quiz/score", dependencies=[rate_limit("compute", 60, 60)])
def quiz_score(body: QuizAnswers) -> dict:
    try:
        return score_quiz(store, body.answers)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e


class VerdictRequest(BaseModel):
    watched: list[str] = Field(default_factory=list, max_length=200)
    name: str | None = Field(None, max_length=40)


@app.post("/api/verdict", dependencies=[rate_limit("compute", 60, 60)])
def get_verdict(req: VerdictRequest) -> dict:
    return verdict(store, req.watched, req.name)


class Progress(BaseModel):
    watched: list[str] = Field(default_factory=list, max_length=200)


def _device(device_id: str) -> str:
    if not DEVICE_RE.match(device_id):
        raise HTTPException(400, "Invalid device id")
    return device_id


@app.get("/api/progress/{device_id}", dependencies=[rate_limit("progress-read", 60, 60)])
def read_progress(device_id: str) -> dict:
    watched, updated = db.get_progress(_device(device_id))
    return {"watched": watched, "updated": updated}


NEW_DEVICES_PER_IP_PER_DAY = 25


@app.put("/api/progress/{device_id}", dependencies=[rate_limit("progress", 40, 60)])
def write_progress(device_id: str, body: Progress, request: Request) -> dict:
    device_id = _device(device_id)
    clean = [s for s in dict.fromkeys(body.watched) if s in store.title_by_slug]
    who = ip_hash(request)
    # Stop one client from filling the database with throwaway device ids.
    if not db.device_exists(device_id) and db.new_devices_from(who, time.time() - 86400) >= NEW_DEVICES_PER_IP_PER_DAY:
        raise HTTPException(429, "Too many new ledgers from this network today.")
    updated = db.put_progress(device_id, clean, who)
    return {"watched": clean, "updated": updated}


URL_RE = re.compile(r"(https?://|www\.|\b[a-z0-9-]+\.(com|net|org|io|xyz|ru|top|info|biz)\b)", re.I)
THEORIES_PER_IP_PER_DAY = 5
MIN_FILL_MS = 4000


class TheorySubmission(BaseModel):
    name: str | None = Field(None, max_length=60)
    title: str = Field(..., min_length=4, max_length=140)
    body: str = Field(..., min_length=20, max_length=2000)
    website: str | None = Field(None, max_length=200)   # honeypot: hidden from humans, bots fill it
    elapsedMs: int | None = Field(None, ge=0)             # time the form was open before submit


ACCEPTED = "Your theory is in the Latverian archive, awaiting Doom's review. Approved theories appear below."


@app.post("/api/theories", status_code=202, dependencies=[rate_limit("theory", 3, 600)])
def submit_theory(t: TheorySubmission, request: Request) -> dict:
    # Bots: pretend success so they learn nothing, but store nothing.
    if t.website or (t.elapsedMs is not None and t.elapsedMs < MIN_FILL_MS):
        return {"id": None, "status": "pending", "message": ACCEPTED}
    text = f"{t.name or ''} {t.title} {t.body}"
    if len(URL_RE.findall(text)) > 1:
        raise HTTPException(422, "Too many links. Theories are evidence, not advertisements.")
    letters = [c for c in t.body if c.isalpha()]
    if letters and sum(c.isupper() for c in letters) / len(letters) > 0.7:
        raise HTTPException(422, "Doom does not respond to shouting.")
    who = ip_hash(request)
    if db.theories_from(who, time.time() - 86400) >= THEORIES_PER_IP_PER_DAY:
        raise HTTPException(429, "You have submitted enough theories for today.")
    if db.duplicate_theory(db.body_hash(t.body)):
        raise HTTPException(409, "This theory is already in the archive.")
    tid = db.add_theory((t.name or "").strip() or None, t.title.strip(), t.body.strip(), who)
    return {"id": tid, "status": "pending", "message": ACCEPTED}


# ───────────────────────── Admin (moderation + backups) ─────────────────────────


@app.get("/api/admin/theories", dependencies=[Depends(require_admin)])
def admin_theories(status: str = Query("pending", pattern="^(pending|approved|rejected)$")) -> list[dict]:
    return db.list_theories(200, status)


@app.post("/api/admin/theories/{theory_id}/{action}", dependencies=[Depends(require_admin)])
def admin_moderate(theory_id: int, action: str) -> dict:
    if action == "delete":
        ok = db.delete_theory(theory_id)
    elif action in ("approve", "reject"):
        ok = db.set_theory_status(theory_id, "approved" if action == "approve" else "rejected")
    else:
        raise HTTPException(400, "action must be approve, reject or delete")
    if not ok:
        raise HTTPException(404, "No such theory")
    return {"id": theory_id, "action": action}


@app.post("/api/admin/backup", dependencies=[Depends(require_admin)])
def admin_backup() -> dict:
    path = backup.make_backup()
    return {"file": path.name, "bytes": path.stat().st_size, "kept": [p.name for p in backup.list_backups()]}


@app.get("/api/admin/backups", dependencies=[Depends(require_admin)])
def admin_backups() -> list[dict]:
    return [{"file": p.name, "bytes": p.stat().st_size} for p in backup.list_backups()]


# ───────────────────────── Static frontend (production) ─────────────────────────

DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")
    if (DIST / "media").exists():
        app.mount("/media", StaticFiles(directory=DIST / "media"), name="media")

    # index.html must always be revalidated so a new build is picked up immediately;
    # hashed files under /assets never change, so they can be cached forever.
    @app.middleware("http")
    async def cache_headers(request, call_next):
        resp = await call_next(request)
        if request.url.path.startswith("/assets/"):
            resp.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        elif request.url.path.startswith("/media/"):
            resp.headers["Cache-Control"] = "public, max-age=604800"  # posters/portraits: 1 week
        return resp

    @app.get("/{full_path:path}", include_in_schema=False)
    def spa(full_path: str):
        f = DIST / full_path
        if full_path and f.is_file():
            return FileResponse(f)
        return FileResponse(DIST / "index.html", headers={"Cache-Control": "no-cache, must-revalidate"})
