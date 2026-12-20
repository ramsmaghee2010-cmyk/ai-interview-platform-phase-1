from __future__ import annotations

import os

import sqlalchemy as sa
from alembic import context

from app.store.models import Base

config = context.config
target_metadata = Base.metadata

# Offline SQL generation (`--sql`) only needs a dialect; use a credential-free placeholder.
OFFLINE_PLACEHOLDER_URL = "postgresql://offline-placeholder/none"


def _url() -> str:
    return os.environ.get("DATABASE_URL", "").strip()


def run_migrations_offline() -> None:
    context.configure(
        url=_url() or OFFLINE_PLACEHOLDER_URL,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    url = _url()
    if not url:
        raise SystemExit("DATABASE_URL is not set; cannot run an online migration.")
    engine = sa.create_engine(url)
    with engine.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
