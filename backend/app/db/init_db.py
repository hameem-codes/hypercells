from __future__ import annotations

from sqlalchemy import Engine

# Import all models so SQLAlchemy metadata contains every table before create_all.
from app import models  # noqa: F401
from app.db.base import Base


def init_db(engine: Engine) -> None:
    """Idempotently create missing tables without dropping or altering existing data.

    Note: Formal schema migrations (e.g., Alembic) will be introduced when schema
    evolution or PostgreSQL migration begins.
    """
    Base.metadata.create_all(bind=engine)
