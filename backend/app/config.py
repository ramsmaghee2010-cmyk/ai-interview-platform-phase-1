"""Typed settings from environment. Fails fast with a message naming the variable.

No provider keys are read: the only provider adapters in Phase 1 are fakes.
"""

from __future__ import annotations

import os
import re
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

from app.constants import SESSION_TTL_DEV_DEFAULT_MINUTES

PLACEHOLDER_SECRET = "dev-only-placeholder-secret-not-for-use"
APP_ENVS = ("local", "dev", "demo")
STORES = ("memory", "postgres")


class ConfigError(Exception):
    """Startup configuration problem. The message is safe to print (never contains values)."""


@dataclass(frozen=True)
class Settings:
    app_env: str
    store: str
    database_url: str
    allowed_origins: tuple[str, ...]
    session_secret: str
    session_ttl_minutes: int
    stt_provider: str
    tts_provider: str
    llm_provider: str
    max_jd_mb: int
    max_sessions_per_ip: int | None  # not enforced in Phase 1 (S7-10 is Phase 3)
    max_concurrent_sessions: int | None  # not enforced in Phase 1
    provider_spend_cap: str | None  # owner to decide; unset
    engine_config_version: str
    log_level: str


def _int(env: Mapping[str, str], name: str, default: int | None) -> int | None:
    raw = env.get(name, "").strip()
    if raw == "":
        return default
    try:
        value = int(raw)
    except ValueError as exc:
        raise ConfigError(f"Environment variable {name} must be a whole number.") from exc
    if value <= 0:
        raise ConfigError(f"Environment variable {name} must be greater than zero.")
    return value


def load_settings(env: Mapping[str, str]) -> Settings:
    app_env = env.get("APP_ENV", "").strip()
    if not app_env:
        raise ConfigError(
            "Missing required environment variable APP_ENV (local|dev|demo). "
            "Copy .env.example to .env and set it."
        )
    if app_env not in APP_ENVS:
        raise ConfigError("Environment variable APP_ENV must be one of: local, dev, demo.")

    store = env.get("STORE", "memory").strip() or "memory"
    if store not in STORES:
        raise ConfigError("Environment variable STORE must be 'memory' or 'postgres'.")
    database_url = env.get("DATABASE_URL", "").strip()
    if store == "postgres" and not database_url:
        raise ConfigError("Missing required environment variable DATABASE_URL (STORE=postgres).")

    secret = env.get("SESSION_SECRET", "").strip()
    if not secret:
        if app_env == "local":
            secret = PLACEHOLDER_SECRET
        else:
            raise ConfigError("Missing required environment variable SESSION_SECRET.")
    elif secret == PLACEHOLDER_SECRET and app_env != "local":
        raise ConfigError("SESSION_SECRET must not be the placeholder outside APP_ENV=local.")

    origins_raw = env.get("ALLOWED_ORIGINS", "http://localhost:3000")
    origins = tuple(o.strip().rstrip("/") for o in origins_raw.split(",") if o.strip())
    if not origins or "*" in origins:
        raise ConfigError("Environment variable ALLOWED_ORIGINS must list explicit origins.")

    ttl = _int(env, "SESSION_TTL_MINUTES", SESSION_TTL_DEV_DEFAULT_MINUTES)
    max_jd = _int(env, "MAX_JD_MB", 10)
    assert ttl is not None and max_jd is not None

    return Settings(
        app_env=app_env,
        store=store,
        database_url=database_url,
        allowed_origins=origins,
        session_secret=secret,
        session_ttl_minutes=ttl,
        stt_provider=env.get("STT_PROVIDER", "fake").strip() or "fake",
        tts_provider=env.get("TTS_PROVIDER", "fake").strip() or "fake",
        llm_provider=env.get("LLM_PROVIDER", "fake").strip() or "fake",
        max_jd_mb=max_jd,
        max_sessions_per_ip=_int(env, "MAX_SESSIONS_PER_IP", None),
        max_concurrent_sessions=_int(env, "MAX_CONCURRENT_SESSIONS", None),
        provider_spend_cap=env.get("PROVIDER_SPEND_CAP", "").strip() or None,
        engine_config_version=env.get("ENGINE_CONFIG_VERSION", "draft-0").strip() or "draft-0",
        log_level=(env.get("LOG_LEVEL", "INFO").strip() or "INFO").upper(),
    )


def load_dotenv_file(path: Path) -> bool:
    """Tiny .env loader (stdlib). Never overrides existing variables, never prints values."""
    if not path.is_file():
        return False
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        value = value.strip()
        if value[:1] in ("'", '"') and value[-1:] == value[:1] and len(value) >= 2:
            value = value[1:-1]
        else:  # unquoted: drop an inline "  # comment"
            value = re.sub(r"(^|\s)#.*$", "", value).strip()
        if key and key not in os.environ:
            os.environ[key] = value
    return True


def load_settings_from_environment() -> Settings:
    backend_dir = Path(__file__).resolve().parent.parent
    for candidate in (backend_dir / ".env", backend_dir.parent / ".env"):
        if load_dotenv_file(candidate):
            break
    return load_settings(os.environ)
