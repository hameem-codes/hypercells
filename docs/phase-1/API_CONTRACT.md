# Hypercells — API Contract (Phase 1.1)

**Base Prefix:** `/api/v1` (configurable via `API_PREFIX`)
**Dev Proxy (Vite):** `/api` → `http://127.0.0.1:8000` (`vite.config.ts`)
**Frontend Client:** `src/lib/api/client.ts` + `src/lib/api/types.ts` (native `fetch`, zero added deps)
**OpenAPI (Development Only):** `GET /docs`, `GET /openapi.json` (disabled when `APP_ENV=production`)

---

## 1. Error Response Convention

All handled errors return a consistent JSON envelope without stack traces, filesystem paths, or credentials:

```json
{
  "error": {
    "code": "http_404",
    "message": "Not Found"
  }
}
```

Codes currently produced by FastAPI handlers: `http_<status>`, `validation_error` (422), `internal_error` (500).

---

## 2. Implemented Endpoints

### `GET /api/v1/health`
Liveness check returning basic service metadata.

**Response (`200 OK`):**
```json
{
  "app_name": "Hypercells",
  "version": "0.1.0",
  "status": "ok"
}
```

### `GET /api/v1/ready`
Readiness check executing a live `SELECT 1` database check and storage directory availability check.

**Response (`200 OK`):**
```json
{
  "status": "ready",
  "checks": {
    "database": "ok",
    "storage": "ok"
  }
}
```

**Response (`503 Service Unavailable`):**
```json
{
  "status": "unavailable",
  "checks": {
    "database": "ok",
    "storage": "unavailable"
  }
}
```

### `GET /api/v1/meta`
Reports accurate environment, extraction mode, and actual feature availability. All unimplemented workflows are explicitly reported as `false`.

**Response (`200 OK`):**
```json
{
  "version": "0.1.0",
  "environment": "development",
  "demo_mode": true,
  "extraction_mode": "simulated",
  "supported_document_types": ["invoice", "receipt"],
  "features": {
    "authentication": false,
    "document_upload": false,
    "mock_extraction": false,
    "validation": false,
    "approvals": true,
    "csv_export": true,
    "learned_mappings": true,
    "tally_integration": false,
    "mcp_integration": false
  }
}
```

---

## 3. Authentication Endpoints (Phase 1.2)

### `POST /api/v1/auth/login`
Validates credentials, creates a persistent `user_sessions` record (storing only the SHA-256 token digest), sets the `HttpOnly` `hc_session` cookie, and records an `auth.login.succeeded` audit event. Protected by `verify_same_origin` (`403` on disallowed `Origin`/`Referer`).

**Request:** `{ "email": "demo@hypercells.app", "password": "demo1234" }`
**Response (`200 OK`):** `{ "user": { "id", "name", "email", "role" }, "company": { "id", "name" } }`
**Errors:** `401` generic `"Invalid email or password."`, `403` cross-origin rejected, `429` too many failed attempts.

### `GET /api/v1/auth/me`
Returns the authenticated `{ user, company }` from the active session cookie, or `401`.

### `POST /api/v1/auth/logout`
Idempotently revokes the active session, records `auth.logout` if newly revoked, clears the cookie, and returns `{ "status": "logged_out" }`. Protected by `verify_same_origin`.

---

## 4. Protected Read-Only Workspace Endpoints (Phase 1.2)

All require a valid session cookie (`401` otherwise) and derive company scope strictly from server-side session context:

- `GET /api/v1/workspace/summary` — real DB counts (`total_documents`, `uploaded_documents`, `processing_documents`, `needs_review_documents`, `validated_documents`, `pending_approvals`, `approved_documents`, `exported_documents`, `failed_documents`, `deliveries`, `learned_mappings`).
- `GET /api/v1/workspace/settings` — initialized `{ company_id, company_name, timezone, date_format, currency, updated_at }`.
- `GET /api/v1/documents` — `{ items: DocumentListItem[], total: number }`
- `GET /api/v1/approvals` — `{ items: ApprovalListItem[], total: number }`
- `GET /api/v1/deliveries` — `{ items: DeliveryListItem[], total: number }`
- `GET /api/v1/mappings` — `{ items: MappingListItem[], total: number }`
- `GET /api/v1/audit-events` — `{ items: AuditEventListItem[], total: number }`

`/api/v1/meta` reports `features.authentication: true`; all other workflow feature flags remain `false`.

---

## 5. Approval Workflow Endpoints (Phase 1.6)

All approval routes require authentication (`401` otherwise), derive company scope from the server-side session, and protect state-changing `POST` requests with `verify_same_origin`.

- `POST /api/v1/documents/{document_id}/approval-requests` — request CSV approval for the current validated revision (`{ expected_revision_number, destination: "csv", expected_validation_run_id? }`). Idempotent if an active pending request already exists for the same revision and destination. Rejects non-`csv` destinations (`400`), stale revisions (`409`), unvalidated/blocking revisions (`409`), and newly introduced semantic duplicates (`409`).
- `GET /api/v1/approvals` — paginated company-scoped approval queue with optional `search`, `approval_status` (`pending` | `approved` | `returned` | `invalidated`), `page`, `page_size`. Returns `{ items, total, page, page_size, status_counts }`.
- `GET /api/v1/approvals/{approval_id}` — full detail view including bound revision snapshot (preserving `null` receipt tax fields), active warnings, acknowledgement metadata, invalidation details, `is_export_authorized`, `can_approve`, and `can_return`.
- `POST /api/v1/approvals/{approval_id}/approve` — approve a pending request (`{ expected_revision_number, expected_validation_run_id?, acknowledge_warnings, acknowledged_warning_codes? }`). Uses conditional atomic `UPDATE`, enforces warning acknowledgement when `warning_count > 0`, and blocks self-approval outside local demo mode.
- `POST /api/v1/approvals/{approval_id}/return` — return a pending request for correction (`{ expected_revision_number, reason }`). Requires a non-empty reason (≤500 chars) and transitions document lifecycle back to `needs_review` while preserving the immutable `returned` approval record.

---

## 6. Accounting Export & Delivery Endpoints (Phase 1.7)

All endpoints require authentication (`401` otherwise), derive company scope from the server-side session, and protect state-changing `POST` routes with `verify_same_origin`.

- `POST /api/v1/deliveries/exports` — all-or-nothing authorized CSV export generation (`{ destination: "csv", documents: [{ document_id, expected_revision_number }] }`). Reuses existing deliveries idempotently when already exported for the exact revision and destination.
- `GET /api/v1/deliveries` — paginated company-scoped delivery records with `search`, `delivery_status`, `page`, `page_size`, `status_counts`, and artifact download metadata.
- `GET /api/v1/deliveries/{delivery_id}` — delivery detail including historical revision snapshot, checksums, artifacts, and `can_retry`.
- `POST /api/v1/deliveries/{delivery_id}/retry` — controlled retry for `failed` deliveries only (rechecks `assert_export_authorized()`).
- `GET /api/v1/exports/{export_id}/artifacts/{artifact_id}/download` — authenticated file download with `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, and safe `Content-Disposition: attachment`. Logs `export.download_requested` without creating a delivery.

---

## 7. Learned Mapping Endpoints (Phase 1.8)

All endpoints require authentication (`401` otherwise), derive company scope from the server-side session, and protect state-changing routes with `verify_same_origin`.

- `GET /api/v1/mappings` — paginated company-scoped mappings with `search`, `mapping_type` (`vendor` | `stock_item`), `is_active`, `page`, `page_size`, and `counts`.
- `GET /api/v1/mappings/{mapping_id}` — mapping detail including deduplicated `usages` history.
- `PATCH /api/v1/mappings/{mapping_id}` — update `target_ledger` with optimistic concurrency (`expected_version`). Returns `409` on stale version.
- `POST /api/v1/mappings/{mapping_id}/deactivate` — deactivate mapping with `expected_version` (preserves history; hides from future suggestions).
- `GET /api/v1/documents/{document_id}/mapping-suggestions` — read-only deterministic vendor mapping suggestion for the current revision.
- `POST /api/v1/documents/{document_id}/mapping-confirmations` — explicit human confirmation creating/updating a vendor mapping and recording deduplicated usage.

---

## 8. Dashboard Analytics & Audit Endpoints (Phase 1.9)

- `GET /api/v1/workspace/dashboard?days=14` — company-scoped dashboard analytics (`summary`, `lifecycle_distribution`, `financial_summary`, `needs_attention`, `recent_documents`, `activity_series`, `available_processing_metrics: null`, `generated_at`). Reuses `compute_workspace_summary()` shared with `GET /api/v1/workspace/summary`.
- `GET /api/v1/audit-events` — paginated company-scoped audit trail supporting `search`, `action`, `entity_type`, `outcome`, `date_from`, `date_to`, `page`, `page_size` (`le=100`). Ordered deterministically by `created_at DESC, id DESC`.
- `GET /api/v1/audit-events/{event_id}` — safe company-scoped event detail (`404` if missing or cross-company).

---

## 9. Integrations, Settings, Account & Evaluation Endpoints (Phase 1.10)

- `GET /api/v1/integrations` — live backend capability status (`csv_export`, `rest_api`, `extraction_provider`, `validation_engine`, `approvals`, `learned_mappings`, `tally`, `mcp`).
- `PATCH /api/v1/workspace/settings` — admin-only CSRF-protected update of `company_name`, `timezone`, `date_format`, `currency` (`INR` only). Records `settings.updated` audit event only when values change.
- `GET /api/v1/workspace/members` — company-scoped member list (no password hashes or fake members).
- `GET /api/v1/evaluation/dataset` — read-only summary of `backend/demo/manifest.json` with AI benchmark metrics explicitly `null`.
- `POST /api/v1/evaluation/verify` — read-only deterministic verification of sample SHA-256 hashes, discrepancy preservation, combined ground-truth total (`2269000` paise), and unknown-document handling. Creates zero operational financial records.
