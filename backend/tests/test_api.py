import gzip
import os
import tempfile
from pathlib import Path

import pytest

_TMP = tempfile.mkdtemp()
os.environ["DOOMSDAY_DB"] = os.path.join(_TMP, "test.sqlite3")
os.environ["BACKUP_DIR"] = os.path.join(_TMP, "backups")
os.environ["BACKUP_SCHEDULER"] = "0"
os.environ["ADMIN_TOKEN"] = "test-admin-token"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

from app import backup, db  # noqa: E402
from app.security import limiter  # noqa: E402

client = TestClient(app)
client.__enter__()  # run startup (creates tables)
ADMIN = {"Authorization": "Bearer test-admin-token"}


@pytest.fixture(autouse=True)
def _fresh_limits(monkeypatch):
    import app.main as m
    limiter.reset()
    monkeypatch.setattr(m, "THEORIES_PER_IP_PER_DAY", 1000)  # tested separately below
    yield


def test_health_counts():
    r = client.get("/api/health").json()
    assert r["titles"] == 55 and r["characters"] == 105


def test_titles_story_and_release_order_differ():
    story = [t["slug"] for t in client.get("/api/titles").json()]
    release = [t["slug"] for t in client.get("/api/titles?order=release").json()]
    assert len(story) == len(release) == 55 and set(story) == set(release)
    assert story != release
    assert release[0] == "iron-man"


def test_title_detail_has_neighbours_and_cast():
    t = client.get("/api/titles/iron-man").json()
    assert t["prev"]["slug"] and t["next"]["slug"]
    assert t["cast"] and t["story"]
    assert client.get("/api/titles/nope").status_code == 404


def test_character_detail():
    c = client.get("/api/characters/loki").json()
    assert c["powers"] and c["appearanceTitles"]


def test_constellation_shape():
    g = client.get("/api/constellation").json()
    assert len(g["nodes"]) == 105 and g["edges"] and g["clusters"]


def test_planner_splits_and_finishes():
    r = client.post("/api/planner/plan", json={"slugs": ["iron-man", "wandavision"], "minutesPerDay": 90, "startDate": "2026-12-20", "weekdays": [0, 1, 2, 3, 4, 5, 6]}).json()
    total = sum(i["minutes"] for d in r["days"] for i in d["items"])
    assert total == r["totalMinutes"]
    assert all(d["minutes"] <= 90 for d in r["days"])
    assert r["days"][0]["date"] == "2026-12-20"


def test_planner_validation():
    assert client.post("/api/planner/plan", json={"minutesPerDay": 5, "startDate": "2026-12-20"}).status_code == 422


def test_quiz_scoring():
    q = client.get("/api/quiz").json()
    r = client.post("/api/quiz/score", json={"answers": [0] * len(q["questions"])}).json()
    assert r["result"]["slug"] and 0 <= r["result"]["match"] <= 100 and len(r["card"]) == 4
    assert client.post("/api/quiz/score", json={"answers": [0]}).status_code == 422


def test_verdict_ranks_scale():
    empty = client.post("/api/verdict", json={"watched": []}).json()
    allw = client.post("/api/verdict", json={"watched": [t["slug"] for t in client.get("/api/titles").json()]}).json()
    assert empty["percent"] == 0 and allw["percent"] == 100 and empty["rank"] != allw["rank"]
    assert allw["nextMandate"] is None


def test_progress_roundtrip_filters_unknown():
    dev = "test_device_123"
    client.put(f"/api/progress/{dev}", json={"watched": ["iron-man", "not-a-title", "iron-man"]})
    assert client.get(f"/api/progress/{dev}").json()["watched"] == ["iron-man"]
    assert client.get("/api/progress/bad id!").status_code in (400, 404)


def _theory(**kw):
    body = {"title": "Doom wins it all", "body": "Battleworld is permanent and Doom keeps it forever.", "elapsedMs": 9000}
    body.update(kw)
    return client.post("/api/theories", json=body)


def test_theory_is_moderated_before_publishing():
    r = _theory()
    assert r.status_code == 202 and r.json()["status"] == "pending"
    tid = r.json()["id"]
    assert all(t["id"] != tid for t in client.get("/api/theories").json()["submitted"])
    assert client.post(f"/api/admin/theories/{tid}/approve").status_code == 401  # no token
    assert client.post(f"/api/admin/theories/{tid}/approve", headers=ADMIN).status_code == 200
    assert client.get("/api/theories").json()["submitted"][0]["id"] == tid


def test_theory_honeypot_and_speed_trap_store_nothing():
    before = len(client.get("/api/admin/theories", headers=ADMIN).json())
    assert _theory(title="Bot theory one", website="http://spam.example").json()["id"] is None
    assert _theory(title="Bot theory two", body="Typed this whole thing far too quickly indeed.", elapsedMs=300).json()["id"] is None
    assert len(client.get("/api/admin/theories", headers=ADMIN).json()) == before


def test_theory_content_rules():
    assert _theory(body="Buy now at http://a.example and http://b.example cheap pills").status_code == 422
    assert _theory(body="DOOM WILL WIN EVERYTHING AND NOTHING CAN STOP HIM").status_code == 422
    limiter.reset()
    assert _theory(title="Original", body="Kang returns as a variant in Secret Wars.").status_code == 202
    assert _theory(title="Copy", body="Kang returns as a  variant in SECRET wars.").status_code == 409


def test_theory_rate_limit():
    codes = [_theory(title=f"Theory {i}", body=f"Unique theory number {i} about the multiverse.").status_code for i in range(4)]
    assert codes[:3] == [202, 202, 202] and codes[3] == 429


def test_theory_daily_cap(monkeypatch):
    import app.main as m
    monkeypatch.setattr(m, "THEORIES_PER_IP_PER_DAY", 0)
    assert _theory(title="Capped", body="This one should be over the daily cap.").status_code == 429


def test_oversized_body_rejected():
    assert client.post("/api/theories", content=b"x" * 40_000, headers={"Content-Type": "application/json"}).status_code == 413


def test_backup_rotate_and_restore(tmp_path):
    d = tmp_path / "bk"
    for _ in range(3):
        backup.make_backup(dest=d, keep=2)
    files = backup.list_backups(d)
    assert len(files) <= 2 and all(f.name.endswith(".sqlite3.gz") for f in files)
    with gzip.open(files[-1]) as g:
        assert g.read(16).startswith(b"SQLite format 3")
    copy = tmp_path / "restored.sqlite3"
    backup.restore(files[-1], db=copy)
    assert copy.stat().st_size > 0


def test_admin_backup_endpoint():
    r = client.post("/api/admin/backup", headers=ADMIN)
    assert r.status_code == 200 and r.json()["file"].startswith("doomsday-")
    assert Path(os.environ["BACKUP_DIR"], r.json()["file"]).exists()


def test_search():
    hits = client.get("/api/search?q=loki").json()
    assert any(h["kind"] == "character" and h["slug"] == "loki" for h in hits)


def test_release_order_sorted_by_verified_date():
    rel = client.get("/api/titles?order=release").json()
    dates = [t["releaseDate"] for t in rel]
    assert dates == sorted(dates)
    assert all(str(t["releaseYear"]) == t["releaseDate"][:4] for t in rel)
    by = {t["slug"]: t for t in rel}
    assert by["avengers-doomsday"]["releaseDate"] == "2026-12-17"
    assert by["iron-man"]["releaseYear"] == 2008 and by["captain-america-the-first-avenger"]["releaseYear"] == 2011


def test_client_ip_ignores_spoofed_forwarded_for(monkeypatch):
    from starlette.requests import Request
    import app.security as sec
    monkeypatch.setattr(sec, "TRUST_PROXY", True)
    def req(headers):
        return Request({"type": "http", "headers": [(k.encode(), v.encode()) for k, v in headers.items()], "client": ("10.0.0.1", 1)})
    assert sec.client_ip(req({"x-forwarded-for": "6.6.6.6, 203.0.113.7"})) == "203.0.113.7"
    assert sec.client_ip(req({"x-forwarded-for": "6.6.6.6", "cf-connecting-ip": "198.51.100.2"})) == "198.51.100.2"
    monkeypatch.setattr(sec, "TRUST_PROXY", False)
    assert sec.client_ip(req({"x-forwarded-for": "6.6.6.6"})) == "10.0.0.1"


def test_static_media_types_registered():
    import mimetypes
    assert mimetypes.guess_type("x.webp")[0] == "image/webp"
    assert mimetypes.guess_type("x.woff2")[0] == "font/woff2"
    assert mimetypes.guess_type("x.avif")[0] == "image/avif"


def test_content_is_cacheable_with_etag_and_304():
    r = client.get("/api/titles")
    assert r.status_code == 200 and r.headers["cache-control"].startswith("public") and r.headers["etag"]
    again = client.get("/api/titles", headers={"If-None-Match": r.headers["etag"]})
    assert again.status_code == 304 and again.content == b""
    # different URL, different tag
    assert client.get("/api/titles?order=release").headers["etag"] != r.headers["etag"]


def test_personal_and_live_data_never_cached():
    assert client.get("/api/progress/test_device_123").headers["cache-control"] == "no-store"
    assert client.get("/api/theories").headers["cache-control"] == "no-store"
    assert client.post("/api/verdict", json={"watched": []}).headers["cache-control"] == "no-store"


def test_global_api_rate_limit_and_health_exempt(monkeypatch):
    import app.edge as edge
    monkeypatch.setattr(edge, "API_RATE_LIMIT_PER_MIN", 5)
    codes = [client.get("/api/stones").status_code for _ in range(7)]
    assert codes[:5] == [200] * 5 and codes[5] == 429
    r = client.get("/api/doom")
    assert r.status_code == 429 and int(r.headers["retry-after"]) >= 1 and r.headers["cache-control"] == "no-store"
    assert client.get("/api/health").status_code == 200   # pingers never blocked
