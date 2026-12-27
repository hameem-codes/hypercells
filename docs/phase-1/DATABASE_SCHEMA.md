# Hypercells — Database Schema (Phase 1.1)

**Database Engine (Prototype):** SQLite (`sqlite:///./data/hypercells.db`, configurable via `DATABASE_URL` for future PostgreSQL migration)
**ORM:** SQLAlchemy `2.1.10` declarative base with deterministic naming conventions (`app/db/base.py`)
**Foreign Keys:** `PRAGMA foreign_keys=ON` and `PRAGMA busy_timeout=30000` enforced on every SQLite connection.
**Timestamps:** `UTCDateTime` custom TypeDecorator normalizes writes to UTC and always returns timezone-aware UTC `datetime` objects on reads.
**Schema Initialization:** Idempotent `Base.metadata.create_all(bind=engine)` (`app/db/init_db.py`). Never drops or recreates existing tables. Formal migrations (e.g., Alembic) will be introduced when schema evolution or PostgreSQL migration begins.
**Initial State:** All 11 tables are **empty (0 rows)**. No demo users, companies, or financial records are seeded in Phase 1.1.

---

## 1. Exact Monetary & Numeric Representation

Binary floating-point types (`FLOAT`/`REAL`) are **never** used for financial amounts, quantities, or tax rates.

| Domain | Column Suffix | SQL Type | Scale | Example |
| --- | --- | --- | --- | --- |
| Monetary amounts (INR) | `*_paise` | `BIGINT` (`BigInteger`) | `10^2` (1 INR = 100 paise) | `₹11,800.39` → `1180039` |
| Quantities | `quantity_scaled` | `BIGINT` (`BigInteger`) | `10^4` (4 decimal places) | `2.5000` → `25000` |
| Tax rates | `tax_rate_bps` | `INTEGER` | `10^2` (basis points) | `18.00%` → `1800` |

---

## 2. Lifecycle & Domain Enums (`backend/app/models/enums.py`)

Stored with `native_enum=False` (`VARCHAR`) for clean portability between SQLite and PostgreSQL.

- **`DocumentLifecycleStatus`:** `uploaded`, `processing`, `needs_review`, `validated`, `awaiting_approval`, `approved`, `exported`, `failed`
- **`DocumentType`:** `invoice`, `receipt`, `unknown`
- **`ApprovalStatus`:** `pending`, `approved`, `returned`, `invalidated`
- **`DeliveryDestination`:** `csv`
- **`DeliveryStatus`:** `pending`, `processing`, `exported`, `failed`
- **`MappingType`:** `vendor`, `stock_item`
- **`ValidationSeverity`:** `info`, `warning`, `error`
- **`ValidationOutcome`:** `pass`, `fail`, `warning`
- **`AuditOutcome`:** `success`, `attention`, `blocked`, `failed`

---

## 3. Tables & Integrity Constraints

All foreign keys use `ON DELETE RESTRICT` so cascading deletions cannot silently erase financial approval, delivery, or audit history.

### 3.1 `companies` (`app/models/identity.py`)
- Columns: `id` (PK, UUID str), `name` (unique, not null), `created_at`, `updated_at`.

### 3.2 `users` (`app/models/identity.py`)
- Columns: `id` (PK), `company_id` (FK → `companies.id`, indexed), `name`, `email` (indexed), `password_hash`, `role`, `is_active`, `created_at`, `updated_at`.
- Constraints: `uq_users_id_company(id, company_id)` (supports composite same-company FKs), `uq_users_company_email(company_id, email)`.

### 3.3 `workspace_settings` (`app/models/identity.py`)
- Columns: `id` (PK), `company_id` (FK → `companies.id`, unique), `timezone` (default `Asia/Kolkata`), `date_format` (default `DD MMM YYYY`), `currency` (default `INR`), `updated_at`.

### 3.4 `documents` (`app/models/document.py`)
- Columns: `id` (PK), `document_ref`, `company_id` (FK → `companies.id`), `uploaded_by_user_id`, `original_filename`, `storage_key` (unique), `mime_type`, `file_size_bytes`, `file_sha256`, `document_type`, `lifecycle_status`, `current_revision`, `created_at`, `updated_at`.
- Constraints: `uq_documents_id_company`, `uq_documents_company_ref`, `uq_documents_company_sha256`, `ck_documents_file_size_non_negative`, `ck_documents_current_revision_non_negative`, composite FK `(uploaded_by_user_id, company_id)` → `users(id, company_id)`.
- Index: `ix_documents_company_status(company_id, lifecycle_status)`.

### 3.5 `document_revisions` (`app/models/document.py`)
- Columns: `id` (PK), `company_id`, `document_id`, `revision_number`, `supplier_name`, `supplier_gstin`, `reference_number`, `document_date`, `place_of_supply`, `currency`, `taxable_amount_paise`, `cgst_paise`, `sgst_paise`, `igst_paise`, `other_charges_paise`, `grand_total_paise`, `extraction_source`, `extraction_metadata` (JSON), `created_by_user_id`, `created_at`.
- Constraints: `uq_doc_revisions_doc_num(document_id, revision_number)`, `uq_doc_revisions_id_doc_company(id, document_id, company_id)`, `ck_doc_revisions_revision_number_positive`, composite FKs matching document and creator to the same `company_id`.

### 3.6 `line_items` (`app/models/document.py`)
- Columns: `id` (PK), `document_revision_id` (FK → `document_revisions.id`), `line_position`, `description`, `quantity_scaled`, `unit`, `unit_price_paise`, `taxable_amount_paise`, `tax_rate_bps`, `cgst_paise`, `sgst_paise`, `igst_paise`, `line_total_paise`.
- Constraints: `uq_line_items_rev_pos(document_revision_id, line_position)`, `ck_line_items_line_position_positive`.

### 3.7 `validation_results` (`app/models/document.py`)
- Columns: `id` (PK), `document_revision_id` (FK → `document_revisions.id`), `validation_code`, `severity`, `outcome`, `message`, `related_field`, `created_at`.
- Index: `ix_validation_results_rev_outcome(document_revision_id, outcome)`.

### 3.8 `approvals` (`app/models/approval.py`, extended in Phase 1.6)
- Columns: `id` (PK), `company_id`, `document_id`, `document_revision_id`, `revision_number` (INTEGER), `requested_by_user_id`, `requested_at`, `approval_status`, `decided_by_user_id`, `decided_at`, `decision_reason`, `authorized_destination`, `validation_run_id`, `ruleset_version`, `warning_count`, `warnings_acknowledged`, `acknowledged_warning_codes` (JSON), `acknowledged_at`, `invalidated_at`, `invalidation_reason`, `superseded_by_revision_id`.
- Migration: idempotent `_migrate_phase16_columns(engine)` in `app/db/init_db.py` safely adds Phase 1.6 columns without deleting or recreating existing tables.
- Constraints: `uq_approvals_delivery_binding(id, company_id, document_id, document_revision_id, authorized_destination)`, composite FKs ensuring document, revision, requester, and decider all belong to the exact same `company_id` and that the revision belongs to the referenced `document_id`.
- Index: `ix_approvals_company_status(company_id, approval_status)`.

### 3.9 `deliveries` (`app/models/delivery.py`, extended in Phase 1.7)
- Columns: `id` (PK), `company_id`, `document_id`, `document_revision_id`, `approval_id`, `destination`, `delivery_status`, `idempotency_key`, `export_storage_key` (unique, nullable), `export_batch_id` (indexed, nullable), `revision_number` (nullable), `exported_amount_paise` (nullable), `currency` (nullable), `requested_by_user_id` (nullable), `export_sha256` (nullable), `export_size_bytes` (nullable), `attempt_count` (default 1), `created_at`, `completed_at`, `error_details`.
- Migration: idempotent `_migrate_phase17_columns(engine)` in `app/db/init_db.py`.
- Constraints: `uq_deliveries_idempotency_key`, `uq_deliveries_revision_destination(document_revision_id, destination)`, `uq_deliveries_approval_destination(approval_id, destination)`, composite FK `(approval_id, company_id, document_id, document_revision_id, destination)` → `approvals(id, company_id, document_id, document_revision_id, authorized_destination)`.
- Index: `ix_deliveries_company_status(company_id, delivery_status)`, `ix_deliveries_export_batch_id`.

### 3.9b `export_batches` & `export_artifacts` (`app/models/delivery.py`, added in Phase 1.7)
- `export_batches`: `id` (PK), `company_id`, `requested_by_user_id`, `destination`, `status`, `document_count`, `reused_count`, `created_at`, `completed_at`, `error_details`.
- `export_artifacts`: `id` (PK), `export_batch_id` (FK → `export_batches.id`), `company_id`, `artifact_type`, `filename`, `content_type`, `storage_key` (unique), `sha256`, `size_bytes`, `record_count`, `created_at`.

### 3.10 `learned_mappings` & `mapping_usages` (`app/models/mapping.py`, extended in Phase 1.8)
- `learned_mappings`: `id` (PK), `company_id`, `mapping_type`, `normalized_source_identity`, `extracted_source_name`, `supplier_gstin` (nullable), `target_name`, `confirmation_source`, `confirmed_by_user_id`, `source_document_id` (nullable), `source_revision_id` (nullable), `is_active`, `usage_count`, `last_used_at` (nullable), `version` (default 1), `created_at`, `updated_at`.
- Migration: idempotent `_migrate_phase18_columns(engine)` in `app/db/init_db.py`.
- Constraints: `uq_learned_mappings_company_type_source`, `ck_learned_mappings_usage_count_non_negative`, composite FK `(confirmed_by_user_id, company_id)` → `users(id, company_id)`.
- `mapping_usages`: `id` (PK), `company_id`, `mapping_id` (FK → `learned_mappings.id`), `document_id`, `document_revision_id`, `applied_target_name`, `confirmed_by_user_id`, `confirmed_at`. Unique constraint `uq_mapping_usages_mapping_document(mapping_id, document_id)` prevents duplicate usage inflation.

### 3.11 `audit_events` (`app/models/audit.py`)
- Columns: `id` (PK), `company_id`, `actor_user_id` (nullable for system events), `action`, `entity_type`, `entity_id`, `outcome`, `event_metadata` (JSON), `created_at`.
- Constraints: composite FK `(actor_user_id, company_id)` → `users(id, company_id)`.
- Indexes: `ix_audit_events_company_created`, `ix_audit_events_entity`.

### 3.12 `user_sessions` (`app/models/identity.py`, added in Phase 1.2)
- Columns: `id` (PK, UUID str), `user_id` (FK → `users.id`, `ON DELETE RESTRICT`, indexed), `token_digest` (VARCHAR 64, unique, SHA-256 hex of raw token), `created_at` (UTC), `expires_at` (UTC, indexed), `revoked_at` (UTC, nullable).
- Index: `ix_user_sessions_user_expires(user_id, expires_at)`.
- Created idempotently via `Base.metadata.create_all(bind=engine)` without modifying existing tables.

---

## 4. Deferred Service-Level Invariants (Not Yet Enforced)

The following rules require application/service-layer enforcement in Phases 1.4–1.9:
1. Valid `DocumentLifecycleStatus` state-machine transitions.
2. Immutability of `document_revisions` and `audit_events` (preventing UPDATE/DELETE via service layer).
3. Verifying `approvals.approval_status == 'approved'` before creating a `Delivery` row.
4. Verifying arithmetic equality (`taxable + cgst + sgst + igst + other_charges == grand_total`) and blocking approval on unresolved `error` validation results.
5. Verifying `documents.current_revision` points to an existing latest `DocumentRevision`.
6. Password hashing and user role/RBAC authorization checks.
