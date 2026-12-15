"""Abuse protection: per-IP rate limits, client identification, admin auth.

In-memory sliding windows are enough for a single-instance deployment (which SQLite implies).
Raw IPs are never stored; only a salted hash is persisted for abuse caps.
"""
from __future__ import annotations

import hashlib
import os
import secrets
import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import Depends, Header, HTTPException, Request

TRUST_PROXY = os.environ.get("TRUST_PROXY", "0") == "1"   # set to 1 behind Fly/Render/Caddy
IP_SALT = os.environ.get("IP_HASH_SALT") or secrets.token_hex(16)  # set a fixed value in production
ADMIN_TOKEN = os.environ.get("ADMIN_TOKEN", "")
MAX_BODY_BYTES = 32 * 1024


def client_ip(request: Request) -> str:
    """Real visitor IP. Behind a proxy, never trust the left-most X-Forwarded-For entry:
    the client can put anything there. Prefer headers the edge network sets itself, else
    the right-most X-Forwarded-For hop (appended by our own proxy)."""
    if TRUST_PROXY:
        for h in ("cf-connecting-ip", "true-client-ip", "fly-client-ip"):
            v = request.headers.get(h)
            if v:
                return v.strip()
        fwd = request.headers.get("x-forwarded-for")
        if fwd:
            return fwd.split(",")[-1].strip()
    return request.client.host if request.client else "unknown"


def ip_hash(request: Request) -> str:
    return hashlib.sha256(f"{IP_SALT}|{client_ip(request)}".encode()).hexdigest()[:24]


class RateLimiter:
    """Sliding-window limiter keyed by (bucket, client)."""

    def __init__(self) -> None:
        self._hits: dict[tuple[str, str], deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def hit(self, bucket: str, key: str, limit: int, window: float) -> float | None:
        """Record a hit; return seconds to wait if over the limit, else None."""
        now = time.monotonic()
        with self._lock:
            q = self._hits[(bucket, key)]
            while q and now - q[0] > window:
                q.popleft()
            if len(q) >= limit:
                return window - (now - q[0])
            q.append(now)
            if len(self._hits) > 50_000:  # crude memory guard
                self._hits = defaultdict(deque, {k: v for k, v in self._hits.items() if v})
            return None

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


limiter = RateLimiter()


def rate_limit(bucket: str, limit: int, window: float):
    """FastAPI dependency: `dependencies=[Depends(rate_limit("theory", 3, 600))]`."""

    def dep(request: Request) -> None:
        wait = limiter.hit(bucket, client_ip(request), limit, window)
        if wait is not None:
            raise HTTPException(429, "Doom grows impatient. Slow down.", headers={"Retry-After": str(int(wait) + 1)})

    return Depends(dep)


def require_admin(authorization: str = Header("")) -> None:
    if not ADMIN_TOKEN:
        raise HTTPException(403, "Admin is disabled (set ADMIN_TOKEN).")
    token = authorization.removeprefix("Bearer ").strip()
    if not secrets.compare_digest(token, ADMIN_TOKEN):
        raise HTTPException(401, "Invalid admin token.")
