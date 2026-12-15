"""Check and fetch official posters for all titles from the TMDB API.

Usage (from backend/):
    export TMDB_API_KEY=...        # v3 key, or a v4 "API Read Access Token"
    .venv/bin/python scripts/tmdb_posters.py --check      # coverage report only, changes nothing
    .venv/bin/python scripts/tmdb_posters.py --download   # save posters + update titles.json

Posters are saved to frontend/public/media/posters/<slug>.jpg (w780). titles.json gets
`poster`, `tmdb` ({type, id, season}) and `posterSource` fields. TMDB's terms require the
attribution shown in the site footer ("This product uses the TMDB API but is not endorsed
or certified by TMDB") and a licence for commercial use.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TITLES = ROOT / "backend/app/data/titles.json"
POSTERS = ROOT / "frontend/public/media/posters"
API = "https://api.themoviedb.org/3"
IMG = "https://image.tmdb.org/t/p/w780"

# IDs confirmed by hand on themoviedb.org (Dec 2026) — skip searching for these.
PINNED: dict[str, tuple[str, int, int | None]] = {
    "avengers-doomsday": ("movie", 1003596, None),
    "spider-man-brand-new-day": ("movie", 969681, None),
    "werewolf-by-night": ("movie", 894205, None),
    "guardians-holiday-special": ("movie", 774752, None),
    "thunderbolts": ("movie", 986056, None),
    "fantastic-four-first-steps": ("movie", 617126, None),
    "loki-s1": ("tv", 84958, 1),
    "loki-s2": ("tv", 84958, 2),
    "what-if-s1": ("tv", 91363, 1),
    "daredevil-born-again": ("tv", 202555, 1),
    "ironheart": ("tv", 114471, 1),
    "echo": ("tv", 122226, 1),
    "agatha-all-along": ("tv", 138501, 1),
}


def _load_env() -> None:
    """Read backend/.env (git-ignored) so keys never need to be typed on the command line."""
    env = ROOT / "backend/.env"
    if env.exists():
        for line in env.read_text().splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def _auth() -> tuple[dict[str, str], dict[str, str]]:
    _load_env()
    key = (os.environ.get("TMDB_API_READ_ACCESS_TOKEN") or os.environ.get("TMDB_API_KEY") or "").strip()
    if not key:
        sys.exit("Set TMDB_API_READ_ACCESS_TOKEN or TMDB_API_KEY in backend/.env first (free at https://www.themoviedb.org/settings/api).")
    if key.startswith("eyJ"):  # v4 read-access token (JWT)
        return {"Authorization": f"Bearer {key}", "accept": "application/json"}, {}
    return {"accept": "application/json"}, {"api_key": key}


HEADERS, BASE_PARAMS = _auth() if __name__ == "__main__" else ({}, {})


def get(path: str, **params) -> dict:
    q = urllib.parse.urlencode({**BASE_PARAMS, **params})
    req = urllib.request.Request(f"{API}{path}?{q}", headers=HEADERS)
    for attempt in range(6):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504):
                time.sleep(2 * (attempt + 1))
                continue
            raise
        except (urllib.error.URLError, ConnectionError, TimeoutError) as e:
            # Flaky networks (some ISPs reset TMDB connections) — back off and retry.
            print(f"   network error on {path} ({e}); retry {attempt + 1}/6", file=sys.stderr)
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"TMDB unreachable for {path} after retries")


def clean(title: str) -> str:
    return re.sub(r"\s+—\s+Season\s+\d+$", "", title).replace("*", "").strip()


def resolve(t: dict) -> tuple[str, int, int | None] | None:
    if t["slug"] in PINNED:
        return PINNED[t["slug"]]
    year = t.get("releaseYear")
    if t["mediaType"] == "SERIES":
        m = re.search(r"Season\s+(\d+)", t["title"])
        res = get("/search/tv", query=clean(t["title"]), first_air_date_year=year or "")
        hit = next(iter(res.get("results") or []), None)
        return ("tv", hit["id"], int(m.group(1)) if m else 1) if hit else None
    for y in (year, (year or 0) - 1, (year or 0) + 1, None):
        res = get("/search/movie", query=clean(t["title"]), **({"year": y} if y else {}))
        hit = next(iter(res.get("results") or []), None)
        if hit:
            return ("movie", hit["id"], None)
    return None


def poster_path(kind: str, tid: int, season: int | None) -> str | None:
    if kind == "tv" and season:
        p = get(f"/tv/{tid}/season/{season}").get("poster_path")
        if p:
            return p
    return get(f"/{kind}/{tid}").get("poster_path")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--download", action="store_true", help="save posters and update titles.json")
    ap.add_argument("--check", action="store_true", help="report coverage only (default)")
    args = ap.parse_args()
    titles = json.loads(TITLES.read_text())
    found, missing = 0, []
    for t in titles:
        ref = resolve(t)
        path = poster_path(*ref) if ref else None
        status = "OK " if path else "MISSING"
        print(f"{status} {t['slug']:<40} {ref}")
        if not path:
            missing.append(t["slug"])
            continue
        found += 1
        if args.download:
            POSTERS.mkdir(parents=True, exist_ok=True)
            dest = POSTERS / f"{t['slug']}.jpg"
            urllib.request.urlretrieve(IMG + path, dest)
            t["poster"] = f"/media/posters/{t['slug']}.jpg"
            t["tmdb"] = {"type": ref[0], "id": ref[1], "season": ref[2]}
            t["posterSource"] = "TMDB"
        time.sleep(0.05)
    if args.download:
        TITLES.write_text(json.dumps(titles, indent=2, ensure_ascii=False))
    print(f"\n{found}/{len(titles)} posters available on TMDB" + (f"; missing: {', '.join(missing)}" if missing else ""))


if __name__ == "__main__":
    main()
