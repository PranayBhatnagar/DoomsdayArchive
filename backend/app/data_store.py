"""Loads the extracted site data once and builds lookup indexes."""
from __future__ import annotations

import json
from functools import cached_property
from pathlib import Path
from typing import Any

DATA_DIR = Path(__file__).parent / "data"


def _load(name: str, default: Any) -> Any:
    path = DATA_DIR / name
    if not path.exists():
        return default
    with path.open(encoding="utf-8") as f:
        return json.load(f)


class DataStore:
    """Read-only content. Re-created on startup; cheap (a few MB of JSON)."""

    @cached_property
    def titles(self) -> list[dict]:
        items = _load("titles.json", [])
        return sorted(items, key=lambda t: t.get("order") or 0)

    @cached_property
    def characters(self) -> list[dict]:
        return _load("characters.json", [])

    @cached_property
    def guides(self) -> dict:
        return _load("guides.json", {"groups": [], "guides": []})

    @cached_property
    def events(self) -> dict:
        return _load("events.json", {})

    @cached_property
    def stones(self) -> dict:
        return _load("stones.json", {})

    @cached_property
    def theories(self) -> dict:
        return _load("theories.json", {})

    @cached_property
    def quiz(self) -> dict:
        return _load("quiz.json", {})

    @cached_property
    def planner(self) -> dict:
        return _load("planner.json", {})

    @cached_property
    def comics(self) -> Any:
        return _load("comics.json", [])

    @cached_property
    def shop(self) -> dict:
        return _load("shop.json", {})

    @cached_property
    def doom(self) -> dict:
        return _load("doom.json", {})

    @cached_property
    def site(self) -> dict:
        return _load("site.json", {})

    # ── indexes ──
    @cached_property
    def title_by_slug(self) -> dict[str, dict]:
        return {t["slug"]: t for t in self.titles}

    @cached_property
    def character_by_slug(self) -> dict[str, dict]:
        return {c["slug"]: c for c in self.characters}

    @cached_property
    def guide_by_slug(self) -> dict[str, dict]:
        return {g["slug"]: g for g in self.guides.get("guides", [])}

    def release_order(self) -> list[str]:
        """Slugs sorted by real-world release year, falling back to timeline order."""
        return [
            t["slug"]
            for t in sorted(
                self.titles,
                key=lambda t: (t.get("releaseDate") or f"{t.get('releaseYear') or 9999}-12-31", t.get("order") or 0),
            )
        ]


store = DataStore()
