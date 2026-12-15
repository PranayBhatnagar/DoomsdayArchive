"""Domain logic: binge planner, Doom's verdict, constellation graph, search."""
from __future__ import annotations

import hashlib
import math
from collections import Counter, defaultdict
from datetime import date, timedelta
from itertools import combinations

from .data_store import DataStore

# ───────────────────────── Binge planner ─────────────────────────


def build_plan(
    store: DataStore,
    slugs: list[str],
    minutes_per_day: int,
    start: date,
    weekdays: list[int],
    skip_watched: list[str] | None = None,
) -> dict:
    """Pack titles into days. Long titles (series) may continue over several days."""
    skip = set(skip_watched or [])
    queue = [store.title_by_slug[s] for s in slugs if s in store.title_by_slug and s not in skip]
    active_days = set(weekdays) or set(range(7))
    remaining = [[t, int(t.get("runtime") or 0)] for t in queue if (t.get("runtime") or 0) > 0]
    total = sum(r for _, r in remaining)

    days: list[dict] = []
    day = start
    guard = 0
    while remaining and guard < 3650:
        guard += 1
        if day.weekday() not in active_days:
            day += timedelta(days=1)
            continue
        capacity = minutes_per_day
        items = []
        while remaining and capacity > 0:
            title, left = remaining[0]
            full = int(title.get("runtime") or 0)
            chunk = min(left, capacity)
            # Don't start a new film with less than 40% of it fitting today — save it for tomorrow.
            if left == full and title.get("mediaType") == "MOVIE" and chunk < full and chunk < 0.4 * full and items:
                break
            started_before = left < full
            left -= chunk
            capacity -= chunk
            part = "full" if (not started_before and left == 0) else "finish" if left == 0 else "continue" if started_before else "start"
            items.append({"slug": title["slug"], "title": title["title"], "minutes": chunk, "part": part, "mediaType": title.get("mediaType")})
            if left == 0:
                remaining.pop(0)
            else:
                remaining[0][1] = left
        days.append({"date": day.isoformat(), "items": items, "minutes": sum(i["minutes"] for i in items)})
        day += timedelta(days=1)

    return {
        "totalMinutes": total,
        "titleCount": len(queue),
        "days": days,
        "dayCount": len(days),
        "finishDate": days[-1]["date"] if days else start.isoformat(),
    }


# ───────────────────────── Doom's verdict ─────────────────────────

RANKS = [
    (0.0, "Latverian Peasant", "You have seen nothing. Doom is not surprised."),
    (0.1, "Village Scribe", "You have begun. Barely. Doom notes the attempt, not the achievement."),
    (0.25, "Doombot Apprentice", "Your circuits warm. A quarter of history is yours. The rest mocks you."),
    (0.45, "Castle Sentinel", "Half the chronicle stands behind you. Doom permits you to guard the outer gate."),
    (0.65, "Herald of Latveria", "You speak of Sakaar and the Snap with some authority. Do not let it go to your head."),
    (0.85, "Sorcerer of the Inner Sanctum", "Few mortals have seen this much. Doom grants you a seat — a lower one."),
    (1.0, "Equal of Doom (Almost)", "Every title. Every timeline. Doom acknowledges you. This will not happen again."),
]

TAUNTS = [
    "Richards would have finished by now. Then again, Richards finishes nothing that matters.",
    "Time is a resource. You are spending it on Doom's chronicle. Wise.",
    "The multiverse collapses as you dither. Press on.",
    "Doom has rewritten reality for less. You can rewrite your weekend.",
    "Your progress has been logged in the Latverian archives. In green ink. Doom's favourite.",
    "A king does not binge. A king *conquers the backlog*.",
]


def _seed(*parts: str) -> int:
    return int(hashlib.sha256("|".join(parts).encode()).hexdigest()[:8], 16)


def verdict(store: DataStore, watched: list[str], name: str | None = None) -> dict:
    titles = store.titles
    known = [s for s in watched if s in store.title_by_slug]
    wset = set(known)
    n, total = len(wset), len(titles) or 1
    pct = n / total

    rank = RANKS[0]
    for r in RANKS:
        if pct >= r[0]:
            rank = r

    minutes_done = sum(int(store.title_by_slug[s].get("runtime") or 0) for s in wset)
    minutes_all = sum(int(t.get("runtime") or 0) for t in titles)

    by_saga: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    by_phase: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    for t in titles:
        by_saga[t.get("saga") or "Unknown"][1] += 1
        by_phase[str(t.get("phase"))][1] += 1
        if t["slug"] in wset:
            by_saga[t.get("saga") or "Unknown"][0] += 1
            by_phase[str(t.get("phase"))][0] += 1

    # Allegiance: the affiliation you've spent the most screen-time with.
    aff = Counter()
    for s in wset:
        for c in store.title_by_slug[s].get("featuredCharacters") or []:
            ch = store.character_by_slug.get(c)
            if ch and ch.get("affiliation") and ch["affiliation"] != "None":
                aff[ch["affiliation"]] += 1
    allegiance = aff.most_common(1)[0][0] if aff else None

    # Doomsday readiness: titles Doom's own page says to watch before meeting him, else the last 12.
    doom_titles = [s for s in (store.doom.get("relatedTitles") or []) if s in store.title_by_slug] or [t["slug"] for t in titles[-12:]]
    readiness = round(100 * sum(1 for s in doom_titles if s in wset) / max(1, len(doom_titles)))

    next_up = next((t for t in titles if t["slug"] not in wset), None)
    taunt = TAUNTS[_seed(str(n), name or "") % len(TAUNTS)]

    return {
        "name": (name or "").strip()[:40] or None,
        "watched": n,
        "total": total,
        "percent": round(pct * 100),
        "rank": rank[1],
        "judgement": rank[2],
        "taunt": taunt,
        "hoursWatched": round(minutes_done / 60, 1),
        "hoursRemaining": round((minutes_all - minutes_done) / 60, 1),
        "allegiance": allegiance,
        "doomsdayReadiness": readiness,
        "doomsdayTitles": doom_titles,
        "bySaga": [{"saga": k, "watched": v[0], "total": v[1]} for k, v in by_saga.items()],
        "byPhase": [{"phase": k, "watched": v[0], "total": v[1]} for k, v in sorted(by_phase.items())],
        "nextMandate": {"slug": next_up["slug"], "title": next_up["title"]} if next_up else None,
        "decreeNumber": f"LTV-{_seed(*sorted(wset), name or '') % 100000:05d}",
    }


# ───────────────────────── Constellation graph ─────────────────────────


def _fib_sphere(i: int, n: int, r: float) -> tuple[float, float, float]:
    phi = math.acos(1 - 2 * (i + 0.5) / max(n, 1))
    theta = math.pi * (1 + 5**0.5) * i
    return (r * math.cos(theta) * math.sin(phi), r * math.cos(phi), r * math.sin(theta) * math.sin(phi))


def constellation(store: DataStore) -> dict:
    chars = store.characters
    groups: dict[str, list[dict]] = defaultdict(list)
    for c in chars:
        groups[c.get("affiliation") or "None"].append(c)
    # Biggest affiliations closest to the core; "None" (rogues & loners) form the outer halo.
    order = sorted((g for g in groups if g != "None"), key=lambda g: -len(groups[g]))
    nodes = []
    cluster_centres = {}
    for gi, g in enumerate(order):
        cx, cy, cz = _fib_sphere(gi, len(order), 11.0)
        cluster_centres[g] = (cx, cy, cz)
        members = groups[g]
        for mi, c in enumerate(members):
            ox, oy, oz = _fib_sphere(mi, len(members), 1.2 + 0.35 * math.sqrt(len(members)))
            nodes.append((c, (cx + ox, cy + oy, cz + oz)))
    loners = groups.get("None", [])
    for mi, c in enumerate(loners):
        nodes.append((c, _fib_sphere(mi, len(loners), 19.0)))

    shared: Counter = Counter()
    for t in store.titles:
        cast = sorted(set(t.get("featuredCharacters") or []) | set(t.get("mainCharacters") or []))
        for a, b in combinations(cast, 2):
            shared[(a, b)] += 1
    valid = {c["slug"] for c in chars}
    edges = [{"a": a, "b": b, "weight": w} for (a, b), w in shared.items() if a in valid and b in valid]

    return {
        "nodes": [
            {
                "slug": c["slug"],
                "name": c.get("name"),
                "affiliation": c.get("affiliation") or "None",
                "status": c.get("status"),
                "thumb": c.get("thumb") or c.get("portrait"),
                "appearances": len(c.get("appearances") or []),
                "position": [round(v, 3) for v in pos],
            }
            for c, pos in nodes
        ],
        "edges": edges,
        "clusters": [{"name": g, "size": len(groups[g]), "position": [round(v, 3) for v in cluster_centres[g]]} for g in order],
    }


# ───────────────────────── Search ─────────────────────────


def search(store: DataStore, q: str, limit: int = 24) -> list[dict]:
    q = q.strip().lower()
    if not q:
        return []
    out: list[tuple[int, dict]] = []

    def score(*fields: str | None) -> int:
        best = 0
        for i, f in enumerate(fields):
            if not f:
                continue
            f = f.lower()
            if f == q:
                best = max(best, 100 - i)
            elif f.startswith(q):
                best = max(best, 80 - i)
            elif q in f:
                best = max(best, 50 - i * 5)
        return best

    for t in store.titles:
        s = score(t.get("title"), t.get("overview"))
        if s:
            out.append((s + 5, {"kind": "title", "slug": t["slug"], "label": t["title"], "sub": f"{t.get('mediaType','').title()} · Phase {t.get('phase')} · {t.get('timelineDate')}", "image": t.get("poster"), "href": f"/title/{t['slug']}"}))
    for c in store.characters:
        s = score(c.get("name"), c.get("realName"), c.get("affiliation"), c.get("bio"))
        if s:
            out.append((s + 4, {"kind": "character", "slug": c["slug"], "label": c.get("name"), "sub": c.get("realName") or (c.get("affiliation") if c.get("affiliation") not in (None, "None") else "Unaligned"), "image": c.get("thumb") or c.get("portrait"), "href": f"/characters/{c['slug']}"}))
    for g in store.guides.get("guides", []):
        s = score(g.get("title"), g.get("description"))
        if s:
            out.append((s, {"kind": "guide", "slug": g["slug"], "label": g.get("title"), "sub": "Watch guide", "href": f"/guides/{g['slug']}"}))
    for page, label in [("/stones", "Infinity Stones"), ("/events", "Major events"), ("/theories", "Fan theories"), ("/quiz", "Character quiz"), ("/planner", "Binge planner"), ("/comics", "Comics"), ("/shop", "Shop"), ("/doom", "Doctor Doom"), ("/verdict", "Doom's verdict"), ("/characters", "Constellation")]:
        s = score(label)
        if s:
            out.append((s, {"kind": "page", "slug": page, "label": label, "sub": "Section", "href": page}))
    out.sort(key=lambda x: -x[0])
    return [o for _, o in out[:limit]]
