from __future__ import annotations

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.api.deps import AppContext
from app.config import Settings, load_settings
from app.main import create_app
from app.providers.factory import build_providers
from app.store.memory import MemoryStore

API = "/api/v1"
SECRET = "test-only-secret-value-unit-tests"


class Clock:
    def __init__(self) -> None:
        self.now = datetime(2026, 1, 1, 12, 0, tzinfo=UTC)

    def __call__(self) -> datetime:
        return self.now

    def advance(self, **kw: float) -> None:
        self.now += timedelta(**kw)


def make_settings(**overrides: str) -> Settings:
    env = {"APP_ENV": "local", "SESSION_SECRET": SECRET, **overrides}
    return load_settings(env)


@pytest.fixture
def clock() -> Clock:
    return Clock()


@pytest.fixture
def client(clock: Clock) -> Iterator[TestClient]:
    settings = make_settings()
    ctx = AppContext(
        settings=settings, store=MemoryStore(), providers=build_providers(settings), clock=clock
    )
    with TestClient(create_app(settings, ctx)) as c:
        yield c


def start(client: TestClient) -> tuple[str, dict[str, str]]:
    r = client.post(f"{API}/sessions")
    assert r.status_code == 201
    body = r.json()
    return body["session_id"], {"Authorization": f"Bearer {body['session_token']}"}


PROFILE = {
    "name": "Asha Example",
    "candidate_type": "fresher",
    "years_experience": 0.5,
    "target_roles": ["Data Analyst"],
    "key_skills": ["SQL", "Excel"],
}
AUDIO_OK = {"permission_granted": True, "input_level_detected": True, "speaker_test_played": True}
INTERVIEW = {
    "mode": "role",
    "role_id": "data_analyst",
    "level": "fresher",
    "duration_minutes": 30,
}
