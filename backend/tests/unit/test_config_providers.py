"""S9-01 / S9-02 / S9-09: config validation, provider factory and fake adapters."""

import asyncio
from collections.abc import AsyncIterator

import pytest

from app.config import PLACEHOLDER_SECRET, ConfigError, load_settings
from app.errors import ApiError, envelope
from app.providers.factory import build_providers
from app.providers.ports import LLM_TASKS, LlmPort, SttPort, TtsPort


def test_missing_app_env_names_variable() -> None:
    with pytest.raises(ConfigError, match="APP_ENV"):
        load_settings({})


def test_session_secret_required_outside_local() -> None:
    with pytest.raises(ConfigError, match="SESSION_SECRET"):
        load_settings({"APP_ENV": "dev"})
    with pytest.raises(ConfigError, match="placeholder"):
        load_settings({"APP_ENV": "dev", "SESSION_SECRET": PLACEHOLDER_SECRET})
    assert load_settings({"APP_ENV": "local"}).session_secret == PLACEHOLDER_SECRET


def test_postgres_requires_database_url() -> None:
    with pytest.raises(ConfigError, match="DATABASE_URL"):
        load_settings({"APP_ENV": "local", "STORE": "postgres"})


def test_defaults_and_validation() -> None:
    s = load_settings({"APP_ENV": "local"})
    assert (s.store, s.stt_provider, s.engine_config_version, s.max_jd_mb) == (
        "memory",
        "fake",
        "draft-0",
        10,
    )
    assert s.allowed_origins == ("http://localhost:3000",)
    with pytest.raises(ConfigError, match="ALLOWED_ORIGINS"):
        load_settings({"APP_ENV": "local", "ALLOWED_ORIGINS": "*"})
    with pytest.raises(ConfigError, match="SESSION_TTL_MINUTES"):
        load_settings({"APP_ENV": "local", "SESSION_TTL_MINUTES": "abc"})


@pytest.mark.parametrize("var", ["STT_PROVIDER", "TTS_PROVIDER", "LLM_PROVIDER"])
def test_unsupported_provider_fails_startup(var: str) -> None:
    s = load_settings({"APP_ENV": "local", var: "acme"})
    with pytest.raises(ConfigError, match="no adapter for provider 'acme' exists in this build"):
        build_providers(s)


def test_factory_returns_labelled_fakes() -> None:
    p = build_providers(load_settings({"APP_ENV": "local"}))
    assert isinstance(p.stt, SttPort) and isinstance(p.tts, TtsPort) and isinstance(p.llm, LlmPort)
    assert p.all_fake
    assert {p.stt.provider_name, p.tts.provider_name, p.llm.provider_name} == {"fake"}


def test_no_task_returns_difficulty_or_topic() -> None:
    assert set(LLM_TASKS) == {"jd_summary", "draft_question", "score_answer", "report_wording"}


def test_fakes_deterministic() -> None:
    p = build_providers(load_settings({"APP_ENV": "local"}))

    async def frames() -> AsyncIterator[bytes]:
        for _ in range(2):
            yield b"x"

    async def run() -> tuple[list[object], list[bytes], list[bytes], dict[str, object]]:
        ev = [e async for e in p.stt.stream(frames())]
        t1 = [c async for c in p.tts.synthesize("hello", "v")]
        t2 = [c async for c in p.tts.synthesize("hello", "v")]
        out = await p.llm.structured("jd_summary", {}, {})
        return ev, t1, t2, out

    ev, t1, t2, out = asyncio.run(run())
    assert [e.kind for e in ev] == ["partial", "partial", "final"]
    assert t1 == t2 and t1
    assert out["_fake"] is True and out["provider"] == "fake"


def test_tts_cancellable() -> None:
    p = build_providers(load_settings({"APP_ENV": "local"}))

    async def run() -> int:
        gen = p.tts.synthesize("hello", "v")
        first = await gen.__anext__()  # type: ignore[attr-defined]
        await gen.aclose()  # type: ignore[attr-defined]
        return len(first)

    assert asyncio.run(run()) > 0


def test_envelope_shape() -> None:
    e = envelope("NOT_FOUND", "x")
    assert set(e["error"]) == {"code", "message", "recoverable", "retry_after_s", "field"}
    assert ApiError("A", 400, "m", field="f").envelope()["error"]["field"] == "f"


def test_dotenv_loader_strips_inline_comments(tmp_path, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    import os

    from app.config import load_dotenv_file

    f = tmp_path / ".env"
    f.write_text(
        '# comment\nAPP_ENV=local        # local | dev | demo\nSTORE=memory\nEMPTY=   # nothing\nQ="a # b"\n',
        encoding="utf-8",
    )
    for k in ("APP_ENV", "STORE", "EMPTY", "Q"):
        monkeypatch.delenv(k, raising=False)
    assert load_dotenv_file(f)
    assert os.environ["APP_ENV"] == "local" and os.environ["STORE"] == "memory"
    assert os.environ["EMPTY"] == "" and os.environ["Q"] == "a # b"
    for k in ("APP_ENV", "STORE", "EMPTY", "Q"):
        monkeypatch.delenv(k, raising=False)
    # the real .env.example parses to a valid configuration
    root_example = tmp_path / "example.env"
    root_example.write_text(
        (__import__("pathlib").Path(__file__).resolve().parents[3] / ".env.example").read_text(),
        encoding="utf-8",
    )
    assert load_dotenv_file(root_example)
    s = load_settings(dict(os.environ))
    assert s.app_env == "local" and s.store == "memory" and s.stt_provider == "fake"
    for k in list(os.environ):
        if k.startswith(
            (
                "APP_ENV",
                "STORE",
                "DATABASE_URL",
                "SESSION_",
                "STT_",
                "TTS_",
                "LLM_",
                "MAX_",
                "PROVIDER_",
                "ENGINE_",
                "LOG_LEVEL",
                "ALLOWED_",
            )
        ):
            monkeypatch.delenv(k, raising=False)
