"""Store contract suite (S9-09). Memory always; SQLAlchemy/SQLite in-process (test only);
PostgreSQL only when DATABASE_URL is set, otherwise SKIPPED. SQLite is NOT a PostgreSQL claim."""

from __future__ import annotations

import os
import threading
import uuid
from collections.abc import Iterator
from datetime import UTC, datetime
from decimal import Decimal

import pytest
import sqlalchemy as sa

from app.store.base import Store
from app.store.memory import MemoryStore
from app.store.postgres import PostgresStore, SqlAlchemyStore

NOW = datetime(2026, 1, 1, tzinfo=UTC)


def _sqlite() -> Store:
    engine = sa.create_engine(
        "sqlite+pysqlite://", poolclass=sa.StaticPool, connect_args={"check_same_thread": False}
    )

    @sa.event.listens_for(engine, "connect")
    def _fk(dbapi_conn, _):  # type: ignore[no-untyped-def]
        dbapi_conn.execute("PRAGMA foreign_keys=ON")

    return SqlAlchemyStore(engine, create_tables=True)


@pytest.fixture(
    params=[
        "memory",
        "sqlalchemy-sqlite",
        pytest.param(
            "postgres",
            marks=pytest.mark.skipif(
                not os.environ.get("DATABASE_URL"),
                reason="SKIPPED: DATABASE_URL not set (PostgreSQL UNVERIFIED, DD-13)",
            ),
        ),
    ]
)
def store(request: pytest.FixtureRequest) -> Iterator[Store]:
    if request.param == "memory":
        s: Store = MemoryStore()
    elif request.param == "sqlalchemy-sqlite":
        s = _sqlite()
    else:
        s = PostgresStore(os.environ["DATABASE_URL"])
    s.seed_reference_data(NOW)
    yield s


PROFILE = {
    "name": "Asha Example",
    "candidate_type": "fresher",
    "years_experience": Decimal("1.5"),
    "target_roles": ["Data Analyst"],
    "key_skills": ["SQL"],
    "selected_level": None,
}


def _interview(created: datetime = NOW) -> dict:  # type: ignore[type-arg]
    return {
        "id": str(uuid.uuid4()),
        "mode": "role",
        "role_id": "data_analyst",
        "custom_role": None,
        "level": "fresher",
        "duration_minutes": 30,
        "voice_id": None,
        "config_version": "draft-0",
        "config_snapshot": {"phases": []},
        "status": "created",
        "created_at": created,
    }


def test_session_roundtrip(store: Store) -> None:
    sid = str(uuid.uuid4())
    store.create_session(sid, NOW)
    rec = store.get_session(sid)
    assert rec and rec["expires_at"] is None and rec["audio_check"] is None
    assert store.get_session(str(uuid.uuid4())) is None


def test_profile_consent_audio_interview(store: Store) -> None:
    sid = str(uuid.uuid4())
    store.create_session(sid, NOW)
    store.save_profile(sid, PROFILE, NOW)
    store.save_profile(sid, {**PROFILE, "name": "Asha Two"}, NOW)  # upsert
    p = store.get_profile(sid)
    assert p and p["name"] == "Asha Two" and Decimal(str(p["years_experience"])) == Decimal("1.5")
    store.save_consent(sid, False, "v", NOW)
    store.save_consent(sid, True, "v", NOW)  # latest wins
    c = store.get_consent(sid)
    assert c and c["accepted"] is True
    store.save_audio_check(sid, {"passed": True})
    s = store.get_session(sid)
    assert s and s["audio_check"] == {"passed": True}
    i = _interview()
    store.create_interview(sid, i)
    got = store.get_interview(i["id"])
    assert got and got["session_id"] == sid and got["status"] == "created"
    assert store.list_interview_ids(sid) == [i["id"]]


def test_unknown_session_raises(store: Store) -> None:
    with pytest.raises(KeyError):
        store.save_profile(str(uuid.uuid4()), PROFILE, NOW)


def test_reference_data(store: Store) -> None:
    assert len(store.list_roles()) == 6
    cv = store.get_config_version("draft-0")
    assert cv and cv["status"] == "draft"
    assert not any(k for k in cv if "weight" in k or "threshold" in k or "score" in k)
    store.seed_reference_data(NOW)  # idempotent
    assert len(store.list_roles()) == 6


def test_delete_cascades_and_logs_counts_only(store: Store) -> None:
    a, b = str(uuid.uuid4()), str(uuid.uuid4())
    for sid in (a, b):
        store.create_session(sid, NOW)
        store.save_profile(sid, PROFILE, NOW)
        store.save_consent(sid, True, "v", NOW)
    ia, ib = _interview(), _interview()
    store.create_interview(a, ia)
    store.create_interview(b, ib)
    counts = store.delete_session_data(a, NOW)
    assert counts == {"sessions": 1, "candidate_profiles": 1, "consents": 1, "interviews": 1}
    assert store.get_session(a) is None and store.get_profile(a) is None
    assert store.get_consent(a) is None and store.get_interview(ia["id"]) is None
    assert store.get_session(b) and store.get_interview(ib["id"])
    log = store.deletion_log()
    assert len(log) == 1 and "Asha" not in str(log) and a not in str(log)
    assert store.delete_session_data(a, NOW) is None


def test_concurrent_writes_safe(store: Store) -> None:
    if store.name == "sqlalchemy":
        pytest.skip("SKIPPED: the SQLite test harness shares one connection; not meaningful")
    sid = str(uuid.uuid4())
    store.create_session(sid, NOW)
    errors: list[Exception] = []

    def work() -> None:
        try:
            for _ in range(5):
                store.create_interview(sid, _interview())
        except Exception as exc:  # noqa: BLE001
            errors.append(exc)

    threads = [threading.Thread(target=work) for _ in range(4)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert not errors and len(store.list_interview_ids(sid)) == 20
