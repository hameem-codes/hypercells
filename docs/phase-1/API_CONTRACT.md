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

## 3. Not Implemented in Phase 1.1

No endpoints exist yet for authentication, document upload/listing, extraction, review/validation, approvals, CSV export, learned mappings, dashboard summaries, audit logs, settings, or account management.
