"""Edge protection for the API: a global per-IP request budget and HTTP caching.

1. Every /api request counts against a per-IP sliding window (API_RATE_LIMIT_PER_MIN, default
   300/min). Generous on purpose: Indian mobile carriers put many people behind one IP (CGNAT).
   /api/health is exempt so uptime pingers never trip it.
2. Read-only content endpoints only change when the app is redeployed, so they get
   `Cache-Control: public` plus an ETag derived from the data files. A repeat request with a
   matching If-None-Match is answered `304 Not Modified` *before* the route runs, so floods of
   repeat reads cost almost nothing. Personal or live data is marked `no-store`.
"""
from __future__ import annotations

import hashlib
import os
import re

from fastapi import Request
from fastapi.responses import JSONResponse, Response

from .data_store import DATA_DIR
from .security import client_ip, limiter

API_RATE_LIMIT_PER_MIN = int(os.environ.get("API_RATE_LIMIT_PER_MIN", "300"))
EXEMPT = {"/api/health"}

# Content that is identical for everyone and only changes on deploy.
CACHEABLE = re.compile(
    r"^/api/(site|titles(/[\w-]+)?|characters(/[\w-]+)?|constellation|guides(/[\w-]+)?|events|stones"
    r"|comics|shop|doom|quiz|planner|search)$"
)
# Per-visitor or frequently changing: never cache anywhere.
NO_STORE = re.compile(r"^/api/(progress/|admin/|theories$|verdict$|planner/plan$|quiz/score$)")

CONTENT_CACHE = "public, max-age=300, stale-while-revalidate=86400"


def _data_version() -> str:
    h = hashlib.sha256()
    for f in sorted(DATA_DIR.glob("*.json")):
        h.update(f.name.encode())
        h.update(f.read_bytes())
    return h.hexdigest()[:16]


DATA_VERSION = _data_version()


def _etag(request: Request) -> str:
    """Weak validator: same content, possibly different (gzip) bytes."""
    key = f"{DATA_VERSION}|{request.url.path}|{request.url.query}"
    return 'W/"' + hashlib.sha1(key.encode()).hexdigest()[:20] + '"'


def _etag_matches(header: str | None, etag: str) -> bool:
    """Weak comparison (RFC 9110 §8.8.3.2): ignore W/ on both sides."""
    if not header:
        return False
    want = etag.removeprefix("W/")
    tags = [t.strip().removeprefix("W/") for t in header.split(",")]
    return "*" in tags or want in tags


async def api_guard(request: Request, call_next):
    path = request.url.path
    if not path.startswith("/api/") or path in EXEMPT:
        return await call_next(request)

    wait = limiter.hit("api-global", client_ip(request), API_RATE_LIMIT_PER_MIN, 60)
    if wait is not None:
        return JSONResponse(
            {"detail": "Too many requests. Doom grows impatient — try again in a moment."},
            status_code=429,
            headers={"Retry-After": str(int(wait) + 1), "Cache-Control": "no-store"},
        )

    if request.method == "GET" and CACHEABLE.match(path):
        etag = _etag(request)
        if _etag_matches(request.headers.get("if-none-match"), etag):
            return Response(status_code=304, headers={"ETag": etag, "Cache-Control": CONTENT_CACHE})
        resp = await call_next(request)
        if resp.status_code == 200:
            resp.headers["ETag"] = etag
            resp.headers["Cache-Control"] = CONTENT_CACHE
        return resp

    resp = await call_next(request)
    if NO_STORE.match(path):
        resp.headers["Cache-Control"] = "no-store"
    return resp
