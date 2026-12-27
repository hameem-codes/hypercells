from __future__ import annotations

from sqlalchemy import Engine, inspect, text

# Import all models so SQLAlchemy metadata contains every table before create_all.
from app import models  # noqa: F401
from app.db.base import Base


def _migrate_phase14_columns(engine: Engine) -> None:
    """Safely and idempotently apply Phase 1.4 additive schema updates.

    - Adds extraction_outcome, extraction_source, failure_code, failure_message
      to `documents` when absent.
    - Never drops or deletes existing user/financial data.
    """
    inspector = inspect(engine)
    if "documents" not in inspector.get_table_names():
        return

    existing_cols = {col["name"] for col in inspector.get_columns("documents")}
    additions = [
        ("extraction_outcome", "VARCHAR(48)"),
        ("extraction_source", "VARCHAR(64)"),
        ("failure_code", "VARCHAR(64)"),
        ("failure_message", "TEXT"),
    ]

    with engine.begin() as conn:
        for col_name, col_type in additions:
            if col_name not in existing_cols:
                conn.execute(text(f"ALTER TABLE documents ADD COLUMN {col_name} {col_type}"))

        # On SQLite, make line_items tax columns nullable if created in Phase 1.1 with NOT NULL.
        if engine.dialect.name == "sqlite" and "line_items" in inspector.get_table_names():
            li_cols = {col["name"]: col for col in inspector.get_columns("line_items")}
            needs_rebuild = any(
                col_name in li_cols and not li_cols[col_name].get("nullable", True)
                for col_name in ("tax_rate_bps", "cgst_paise", "sgst_paise", "igst_paise")
            )
            if needs_rebuild:
                conn.execute(text("PRAGMA foreign_keys=OFF"))
                try:
                    conn.execute(
                        text(
                            """
                            CREATE TABLE line_items_new (
                                id VARCHAR(36) NOT NULL,
                                document_revision_id VARCHAR(36) NOT NULL,
                                line_position INTEGER NOT NULL,
                                description VARCHAR(500) NOT NULL,
                                quantity_scaled BIGINT NOT NULL,
                                unit VARCHAR(32),
                                unit_price_paise BIGINT NOT NULL,
                                taxable_amount_paise BIGINT NOT NULL,
                                tax_rate_bps INTEGER,
                                cgst_paise BIGINT,
                                sgst_paise BIGINT,
                                igst_paise BIGINT,
                                line_total_paise BIGINT NOT NULL,
                                CONSTRAINT pk_line_items PRIMARY KEY (id),
                                CONSTRAINT uq_line_items_rev_pos UNIQUE (document_revision_id, line_position),
                                CONSTRAINT ck_line_items_line_position_positive CHECK (line_position >= 1),
                                CONSTRAINT fk_line_items_document_revision_id_document_revisions
                                    FOREIGN KEY(document_revision_id) REFERENCES document_revisions (id) ON DELETE RESTRICT
                            )
                            """
                        )
                    )
                    conn.execute(
                        text(
                            """
                            INSERT INTO line_items_new (
                                id, document_revision_id, line_position, description,
                                quantity_scaled, unit, unit_price_paise, taxable_amount_paise,
                                tax_rate_bps, cgst_paise, sgst_paise, igst_paise, line_total_paise
                            )
                            SELECT
                                id, document_revision_id, line_position, description,
                                quantity_scaled, unit, unit_price_paise, taxable_amount_paise,
                                tax_rate_bps, cgst_paise, sgst_paise, igst_paise, line_total_paise
                            FROM line_items
                            """
                        )
                    )
                    conn.execute(text("DROP TABLE line_items"))
                    conn.execute(text("ALTER TABLE line_items_new RENAME TO line_items"))
                    conn.execute(
                        text(
                            "CREATE INDEX IF NOT EXISTS ix_line_items_document_revision_id "
                            "ON line_items (document_revision_id)"
                        )
                    )
                finally:
                    conn.execute(text("PRAGMA foreign_keys=ON"))


def init_db(engine: Engine) -> None:
    """Idempotently create missing tables and apply safe Phase 1.4 additive migrations."""
    Base.metadata.create_all(bind=engine)
    _migrate_phase14_columns(engine)
