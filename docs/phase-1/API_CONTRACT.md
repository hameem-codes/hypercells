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
    "approvals": false,
    "csv_export": false,
    "learned_mappings": false,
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

## 5. Not Implemented Yet (Phases 1.3–1.11)

No endpoints exist yet for document upload, simulated extraction, revision editing, financial validation, approval mutations, CSV export generation, learned mapping creation/editing, settings mutation, or account/team management.
