"""Character quiz scoring.

Method (recovered from the original site's quiz logic, see data/quiz.json → scoring.method):
  * each answer adds trait points;
  * the player's per-trait total is z-scored against the theoretical distribution of totals
    (sum of per-question answer means / sqrt of summed per-question variances);
  * every character's trait vector is z-scored per trait across the roster;
  * closeness = cosine similarity of the two z-vectors; match% = max(0, round(100·cos)).
"""
from __future__ import annotations

import math
from functools import lru_cache

from .data_store import DataStore, store as _store


def _cos(a: list[float], b: list[float]) -> float:
    na = math.sqrt(sum(x * x for x in a)); nb = math.sqrt(sum(x * x for x in b))
    return 0.0 if not na or not nb else sum(x * y for x, y in zip(a, b)) / (na * nb)


@lru_cache(maxsize=1)
def _model(_key: int = 0):
    quiz = _store.quiz
    traits: list[str] = quiz["scoring"]["traitOrder"]
    mean = {t: 0.0 for t in traits}; var = {t: 0.0 for t in traits}
    for q in quiz["questions"]:
        ans = q["answers"]
        for t in traits:
            pts = [a["points"].get(t, 0) for a in ans]
            m = sum(pts) / len(pts)
            mean[t] += m
            var[t] += sum((p - m) ** 2 for p in pts) / len(pts)
    sd = {t: math.sqrt(v) for t, v in var.items()}

    results = quiz["results"]
    col = {t: [r["traits"].get(t, 0) for r in results] for t in traits}
    cmean = {t: sum(v) / len(v) for t, v in col.items()}
    cstd = {t: math.sqrt(sum((x - cmean[t]) ** 2 for x in v) / len(v)) for t, v in col.items()}
    rz = [[(r["traits"].get(t, 0) - cmean[t]) / cstd[t] if cstd[t] else 0.0 for t in traits] for r in results]
    return traits, mean, sd, rz


def score_quiz(store: DataStore, answers: list[int]) -> dict:
    quiz = store.quiz
    qs = quiz.get("questions") or []
    if not qs:
        raise ValueError("Quiz data not loaded")
    if len(answers) != len(qs):
        raise ValueError(f"Expected {len(qs)} answers, got {len(answers)}")
    traits, mean, sd, rz = _model()
    totals = {t: 0 for t in traits}
    stamps = []
    for q, a in zip(qs, answers):
        if not 0 <= a < len(q["answers"]):
            raise ValueError("Answer index out of range")
        pts = q["answers"][a]["points"]
        for t, v in pts.items():
            totals[t] = totals.get(t, 0) + v
        stamps.append(next(iter(pts), None))
    pz = [(totals[t] - mean[t]) / sd[t] if sd[t] else 0.0 for t in traits]
    ranked = sorted(((_cos(pz, z), i) for i, z in enumerate(rz)), reverse=True)
    results = quiz["results"]

    def pack(c: float, i: int) -> dict:
        r = results[i]
        return {**{k: r.get(k) for k in ("slug", "name", "realName", "line", "why", "color", "image", "traits")}, "match": max(0, round(100 * c))}

    levels = sorted(
        ({"trait": t, "label": quiz["scoring"]["traitMeta"][t]["label"], "color": quiz["scoring"]["traitMeta"][t]["color"], "level": min(10, max(1, round(5 + 2 * z)))} for t, z in zip(traits, pz)),
        key=lambda x: -x["level"],
    )
    return {
        "result": pack(*ranked[0]),
        "runnersUp": [pack(c, i) for c, i in ranked[1:4]],
        "card": levels[:4],
        "allLevels": levels,
        "totals": totals,
        "stamps": stamps,
    }
