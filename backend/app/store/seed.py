"""Seed script (synthetic reference data only): python -m app.store.seed"""

from __future__ import annotations

from datetime import UTC, datetime

from app.config import load_settings_from_environment
from app.store import build_store


def main() -> None:
    settings = load_settings_from_environment()
    store = build_store(settings)
    store.seed_reference_data(datetime.now(UTC))
    print(f"Seeded role_catalog and config_versions into store '{store.name}'.")


if __name__ == "__main__":
    main()
