# Hypercells — Phase 1.1 Backend Foundation Report

**Phase:** 1.1 (Backend, Database and API Foundation)
**Date:** 2026-12-28
**Branch:** `feat/phase-1-prototype`
**Original Baseline SHA:** `28c67c8d97e5fc1df4268bae19e06364f3a6c8b3`
**Phase 1.0 Checkpoint SHA:** `4c8da6b08f7fbf8008d25dbf16e86861fd2e204d` (`docs: establish phase 1 prototype baseline`)
**Overall Status:** PASS

---

## 1. Summary

Established the lightweight FastAPI + SQLAlchemy 2.x + SQLite backend foundation, safe local storage primitives, typed frontend API client (`src/lib/api/`), Vite development proxy (`/api` → `http://127.0.0.1:8000`), standard `npm test` script, `.gitignore` runtime protections, isolated `pytest` test suite, and Phase 1.1 documentation. No business workflows (auth, upload, mock extraction, validation, approvals, CSV export, Tally, MCP) were implemented and no demo/fictional records were seeded.

## 2. Python Environment & Dependencies

- **Python:** `3.11.9` via `py -3.11` (`backend\.venv\Scripts\python.exe`)
- **pip check:** `No broken requirements found.`
- **Direct Runtime (`backend/requirements.txt`):**
  - `fastapi==0.169.0`
  - `uvicorn==0.58.0`
  - `SQLAlchemy==2.1.10`
  - `pydantic==2.14.4`
  - `pydantic-settings==2.16.4`
  - `python-multipart==0.0.37`
- **Direct Dev (`backend/requirements-dev.txt`):**
  - `pytest==8.4.2`
  - `httpx==0.29.0`

## 3. Architecture & Deviations

Follows the proposed `backend/app/` layout with one small addition:
- Added `backend/app/models/enums.py` to keep Python 3.11-compatible `StrEnum` values cleanly centralized and reusable across models and future services.
- Used `UTCDateTime` custom SQLAlchemy `TypeDecorator` in `app/db/base.py` so SQLite round-trips always return timezone-aware UTC `datetime` values.
- Used integer paise (`BigInteger`) for currency, `quantity_scaled` (scale `10^4`) for quantities, and `tax_rate_bps` (`Integer`, basis points) for tax rates.

## 4. Verification Results

- **Backend `pytest -q`:** `13 passed, 1 warning in 9.63s` (exit code `0`).
  - Covers health, ready (200 & 503), meta accuracy/no-secrets, DB init & repeat safety, empty DB, reconnect persistence, SQLite FK enforcement, duplicate file hash, unique doc revision, delivery idempotency, exact paise round-trip, cross-company & revision mismatch constraints, storage traversal/absolute/overwrite rejection, SHA-256, and production OpenAPI hiding.
- **Direct FastAPI HTTP checks:**
  - `GET /api/v1/health` → `200` `{"app_name":"Hypercells","version":"0.1.0","status":"ok"}`
  - `GET /api/v1/ready` → `200` `{"status":"ready","checks":{"database":"ok","storage":"ok"}}`
  - `GET /api/v1/meta` → `200` (`extraction_mode: "simulated"`, all 9 feature flags `false`)
  - `GET /openapi.json` → `200` (3,121 bytes)
  - Restart check `GET /api/v1/ready` → `200`
- **Vite Proxy check:**
  - `GET http://127.0.0.1:5173/api/v1/health` → `200` `{"app_name":"Hypercells","version":"0.1.0","status":"ok"}`
- **Frontend Regression:**
  - `npm run typecheck` → exit `0`
  - `npm run build` → exit `0` (71 modules built in `17.46s`)
  - `npm test` → exit `0` (`All 6 dashboard data aggregation & sparkline assertions passed.`)
- **Browser Visual Verification:** `NOT VERIFIED` (Chrome remote debugging unavailable).

## 5. Known Limitations & Phase 1.2 Prerequisites

- Formal schema migrations (Alembic) are deferred until schema evolution or PostgreSQL migration.
- Service-level lifecycle transitions, revision immutability, approval-status checks before delivery creation, arithmetic validation, and RBAC are documented as deferred invariants in `DATABASE_SCHEMA.md`.
- One benign `StarletteDeprecationWarning` from `fastapi.testclient` regarding `httpx` vs `httpx2`.
- All Phase 1.1 changes remain uncommitted on `feat/phase-1-prototype` awaiting technical-lead review.
