"""SQLite persistence: watch-progress sync and moderated fan-theory submissions."""
from __future__ import annotations

import hashlib
import json
import os
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

DB_PATH = Path(os.environ.get("DOOMSDAY_DB", Path(__file__).parent.parent / "doomsday.sqlite3"))

SCHEMA = """
CREATE TABLE IF NOT EXISTS progress (
    device_id TEXT PRIMARY KEY,
    watched   TEXT NOT NULL,
    updated   REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS theory_submission (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    name    TEXT,
    title   TEXT NOT NULL,
    body    TEXT NOT NULL,
    created REAL NOT NULL
);
"""
# Columns added after the first release; applied idempotently on startup.
MIGRATIONS = {
    "progress": {"created": "REAL", "ip_hash": "TEXT"},
    "theory_submission": {"status": "TEXT NOT NULL DEFAULT 'pending'", "ip_hash": "TEXT", "body_hash": "TEXT", "reviewed": "REAL"},
}


@contextmanager
def connect() -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init() -> None:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with connect() as c:
        c.executescript(SCHEMA)
        for table, cols in MIGRATIONS.items():
            have = {r["name"] for r in c.execute(f"PRAGMA table_info({table})")}
            for col, decl in cols.items():
                if col not in have:
                    c.execute(f"ALTER TABLE {table} ADD COLUMN {col} {decl}")
        # Note: rows that predate moderation receive the column default ('pending'),
        # so nothing old is published without review.
        c.execute("CREATE INDEX IF NOT EXISTS ix_theory_status ON theory_submission(status, id)")
        c.execute("CREATE INDEX IF NOT EXISTS ix_theory_ip ON theory_submission(ip_hash, created)")
        c.execute("CREATE INDEX IF NOT EXISTS ix_progress_ip ON progress(ip_hash, created)")


# ───────────── progress ─────────────

def get_progress(device_id: str) -> tuple[list[str], float | None]:
    with connect() as c:
        row = c.execute("SELECT watched, updated FROM progress WHERE device_id = ?", (device_id,)).fetchone()
    if not row:
        return [], None
    return json.loads(row["watched"]), row["updated"]


def device_exists(device_id: str) -> bool:
    with connect() as c:
        return c.execute("SELECT 1 FROM progress WHERE device_id = ?", (device_id,)).fetchone() is not None


def new_devices_from(ip_hash: str, since: float) -> int:
    with connect() as c:
        return c.execute("SELECT COUNT(*) FROM progress WHERE ip_hash = ? AND created >= ?", (ip_hash, since)).fetchone()[0]


def put_progress(device_id: str, watched: list[str], ip_hash: str | None = None) -> float:
    now = time.time()
    with connect() as c:
        c.execute(
            "INSERT INTO progress(device_id, watched, updated, created, ip_hash) VALUES(?,?,?,?,?) "
            "ON CONFLICT(device_id) DO UPDATE SET watched = excluded.watched, updated = excluded.updated",
            (device_id, json.dumps(watched), now, now, ip_hash),
        )
    return now


# ───────────── theories ─────────────

def body_hash(text: str) -> str:
    return hashlib.sha256(" ".join(text.lower().split()).encode()).hexdigest()[:32]


def theories_from(ip_hash: str, since: float) -> int:
    with connect() as c:
        return c.execute("SELECT COUNT(*) FROM theory_submission WHERE ip_hash = ? AND created >= ?", (ip_hash, since)).fetchone()[0]


def duplicate_theory(bhash: str) -> bool:
    with connect() as c:
        return c.execute("SELECT 1 FROM theory_submission WHERE body_hash = ? AND status != 'rejected'", (bhash,)).fetchone() is not None


def add_theory(name: str | None, title: str, body: str, ip_hash: str | None = None, status: str = "pending") -> int:
    with connect() as c:
        cur = c.execute(
            "INSERT INTO theory_submission(name, title, body, created, status, ip_hash, body_hash) VALUES(?,?,?,?,?,?,?)",
            (name, title, body, time.time(), status, ip_hash, body_hash(body)),
        )
        return int(cur.lastrowid)


def list_theories(limit: int = 50, status: str = "approved") -> list[dict]:
    with connect() as c:
        rows = c.execute(
            "SELECT id, name, title, body, created, status FROM theory_submission WHERE status = ? ORDER BY id DESC LIMIT ?",
            (status, limit),
        ).fetchall()
    return [dict(r) for r in rows]


def set_theory_status(theory_id: int, status: str) -> bool:
    with connect() as c:
        cur = c.execute("UPDATE theory_submission SET status = ?, reviewed = ? WHERE id = ?", (status, time.time(), theory_id))
        return cur.rowcount > 0


def delete_theory(theory_id: int) -> bool:
    with connect() as c:
        return c.execute("DELETE FROM theory_submission WHERE id = ?", (theory_id,)).rowcount > 0
