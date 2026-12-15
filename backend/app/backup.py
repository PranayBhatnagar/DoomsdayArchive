"""Consistent, rotated SQLite backups.

* Uses SQLite's online backup API, so it is safe while the server is running.
* Each snapshot is integrity-checked before it is kept, then gzipped:
  backups/doomsday-YYYYMMDD-HHMMSS.sqlite3.gz
* Keeps the newest BACKUP_KEEP files (default 14).

CLI (from backend/):
    .venv/bin/python -m app.backup                      # take a backup now
    .venv/bin/python -m app.backup --list
    .venv/bin/python -m app.backup --restore FILE.gz    # STOP THE SERVER FIRST
"""
from __future__ import annotations

import argparse
import asyncio
import gzip
import logging
import os
import shutil
import sqlite3
import sys
import tempfile
import time
from pathlib import Path

from .db import DB_PATH

log = logging.getLogger("doomsday.backup")
BACKUP_DIR = Path(os.environ.get("BACKUP_DIR", Path(__file__).parent.parent / "backups"))
BACKUP_KEEP = int(os.environ.get("BACKUP_KEEP", "14"))
BACKUP_INTERVAL_HOURS = float(os.environ.get("BACKUP_INTERVAL_HOURS", "24"))
PREFIX = "doomsday-"


def _integrity_ok(path: Path) -> bool:
    con = sqlite3.connect(path)
    try:
        return con.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
    finally:
        con.close()


def make_backup(dest: Path = BACKUP_DIR, keep: int = BACKUP_KEEP, db: Path = DB_PATH) -> Path:
    dest.mkdir(parents=True, exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S", time.gmtime())
    out = dest / f"{PREFIX}{stamp}.sqlite3.gz"
    with tempfile.TemporaryDirectory() as tmp:
        snap = Path(tmp) / "snap.sqlite3"
        src, dst = sqlite3.connect(db), sqlite3.connect(snap)
        try:
            src.backup(dst)
        finally:
            dst.close(); src.close()
        if not _integrity_ok(snap):
            raise RuntimeError("Backup snapshot failed integrity_check; not kept.")
        with snap.open("rb") as f, gzip.open(out, "wb", compresslevel=6) as g:
            shutil.copyfileobj(f, g)
    rotate(dest, keep)
    log.info("backup written: %s", out)
    return out


def list_backups(dest: Path = BACKUP_DIR) -> list[Path]:
    return sorted(dest.glob(f"{PREFIX}*.sqlite3.gz"))


def rotate(dest: Path = BACKUP_DIR, keep: int = BACKUP_KEEP) -> None:
    for old in list_backups(dest)[:-keep] if keep > 0 else []:
        old.unlink(missing_ok=True)


def restore(archive: Path, db: Path = DB_PATH) -> None:
    """Replace the live DB with a backup. Run only while the server is stopped."""
    with tempfile.TemporaryDirectory() as tmp:
        snap = Path(tmp) / "restore.sqlite3"
        with gzip.open(archive, "rb") as g, snap.open("wb") as f:
            shutil.copyfileobj(g, f)
        if not _integrity_ok(snap):
            raise RuntimeError(f"{archive} is corrupt; live database left untouched.")
        if db.exists():
            shutil.copy2(db, db.with_suffix(".pre-restore.sqlite3"))  # one last safety copy
        for side in (db.with_name(db.name + "-wal"), db.with_name(db.name + "-shm")):
            side.unlink(missing_ok=True)
        shutil.copy2(snap, db)


async def scheduler(stop: asyncio.Event) -> None:
    """Background task started from the app lifespan: back up now, then every N hours."""
    if BACKUP_INTERVAL_HOURS <= 0:
        return
    while not stop.is_set():
        try:
            await asyncio.to_thread(make_backup)
        except Exception:  # never let a failed backup take the server down
            log.exception("scheduled backup failed")
        try:
            await asyncio.wait_for(stop.wait(), timeout=BACKUP_INTERVAL_HOURS * 3600)
        except asyncio.TimeoutError:
            pass


def _cli() -> None:
    ap = argparse.ArgumentParser(prog="python -m app.backup")
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--restore", type=Path)
    a = ap.parse_args()
    if a.list:
        for p in list_backups():
            print(f"{p.stat().st_size:>10,}  {p.name}")
    elif a.restore:
        restore(a.restore)
        print(f"Restored {a.restore} → {DB_PATH} (previous DB kept as *.pre-restore.sqlite3)")
    else:
        print(make_backup())


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    sys.exit(_cli())
