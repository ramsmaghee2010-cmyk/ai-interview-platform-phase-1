from app.config import Settings
from app.store.base import Store


def build_store(settings: Settings) -> Store:
    if settings.store == "postgres":
        from app.store.postgres import PostgresStore  # optional extra; UNVERIFIED (DD-13)

        return PostgresStore(settings.database_url)
    from app.store.memory import MemoryStore

    return MemoryStore()
