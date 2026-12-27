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


def _migrate_phase15_columns(engine: Engine) -> None:
    """Safely and idempotently apply Phase 1.5 additive schema updates."""
    inspector = inspect(engine)
    table_names = set(inspector.get_table_names())

    specs: list[tuple[str, list[tuple[str, str]]]] = [
        (
            "document_revisions",
            [
                ("parent_revision_id", "VARCHAR(36)"),
                ("revision_origin", "VARCHAR(32)"),
                ("change_note", "TEXT"),
            ],
        ),
        (
            "line_items",
            [
                ("hsn_sac", "VARCHAR(32)"),
                ("discount_paise", "BIGINT"),
            ],
        ),
        (
            "validation_results",
            [
                ("run_id", "VARCHAR(36)"),
                ("ruleset_version", "VARCHAR(32)"),
                ("expected_value", "VARCHAR(120)"),
                ("actual_value", "VARCHAR(120)"),
                ("difference_value", "VARCHAR(120)"),
                ("blocking", "BOOLEAN"),
                ("line_item_position", "INTEGER"),
            ],
        ),
    ]

    with engine.begin() as conn:
        for table, additions in specs:
            if table not in table_names:
                continue
            existing = {col["name"] for col in inspector.get_columns(table)}
            for col_name, col_type in additions:
                if col_name not in existing:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_type}"))
        if "validation_results" in table_names:
            conn.execute(
                text(
                    "CREATE INDEX IF NOT EXISTS ix_validation_results_run_id "
                    "ON validation_results (run_id)"
                )
            )


def _migrate_phase16_columns(engine: Engine) -> None:
    """Safely and idempotently apply Phase 1.6 additive columns to `approvals`."""
    inspector = inspect(engine)
    if "approvals" not in inspector.get_table_names():
        return

    existing = {col["name"] for col in inspector.get_columns("approvals")}
    additions = [
        ("revision_number", "INTEGER"),
        ("validation_run_id", "VARCHAR(36)"),
        ("ruleset_version", "VARCHAR(32)"),
        ("warning_count", "INTEGER DEFAULT 0"),
        ("warnings_acknowledged", "BOOLEAN DEFAULT 0"),
        ("acknowledged_warning_codes", "JSON"),
        ("acknowledged_at", "DATETIME"),
        ("invalidated_at", "DATETIME"),
        ("invalidation_reason", "TEXT"),
        ("superseded_by_revision_id", "VARCHAR(36)"),
    ]
    with engine.begin() as conn:
        for col_name, col_type in additions:
            if col_name not in existing:
                conn.execute(text(f"ALTER TABLE approvals ADD COLUMN {col_name} {col_type}"))
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_approvals_validation_run_id "
                "ON approvals (validation_run_id)"
            )
        )


def _migrate_phase17_columns(engine: Engine) -> None:
    """Safely and idempotently apply Phase 1.7 additive columns to `deliveries`."""
    inspector = inspect(engine)
    if "deliveries" not in inspector.get_table_names():
        return

    existing = {col["name"] for col in inspector.get_columns("deliveries")}
    additions = [
        ("export_batch_id", "VARCHAR(36)"),
        ("revision_number", "INTEGER"),
        ("exported_amount_paise", "BIGINT"),
        ("currency", "VARCHAR(8)"),
        ("requested_by_user_id", "VARCHAR(36)"),
        ("export_sha256", "VARCHAR(64)"),
        ("export_size_bytes", "BIGINT"),
        ("attempt_count", "INTEGER DEFAULT 1"),
    ]
    with engine.begin() as conn:
        for col_name, col_type in additions:
            if col_name not in existing:
                conn.execute(text(f"ALTER TABLE deliveries ADD COLUMN {col_name} {col_type}"))
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_deliveries_export_batch_id "
                "ON deliveries (export_batch_id)"
            )
        )


def _migrate_phase18_columns(engine: Engine) -> None:
    """Safely and idempotently apply Phase 1.8 additive columns to `learned_mappings`."""
    inspector = inspect(engine)
    if "learned_mappings" not in inspector.get_table_names():
        return

    existing = {col["name"] for col in inspector.get_columns("learned_mappings")}
    additions = [
        ("supplier_gstin", "VARCHAR(32)"),
        ("source_document_id", "VARCHAR(36)"),
        ("source_revision_id", "VARCHAR(36)"),
        ("last_used_at", "DATETIME"),
        ("version", "INTEGER DEFAULT 1"),
    ]
    with engine.begin() as conn:
        for col_name, col_type in additions:
            if col_name not in existing:
                conn.execute(text(f"ALTER TABLE learned_mappings ADD COLUMN {col_name} {col_type}"))


def init_db(engine: Engine) -> None:
    """Idempotently create missing tables and apply safe Phase 1.4–1.8 additive migrations."""
    Base.metadata.create_all(bind=engine)
    _migrate_phase14_columns(engine)
    _migrate_phase15_columns(engine)
    _migrate_phase16_columns(engine)
    _migrate_phase17_columns(engine)
    _migrate_phase18_columns(engine)
