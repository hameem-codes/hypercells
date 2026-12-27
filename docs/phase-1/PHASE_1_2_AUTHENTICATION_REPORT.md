# Hypercells — Phase 1.2 Authentication Report

**Phase:** 1.2 (Authentication, Company Context and Empty Workspace)
**Date:** 2026-12-28
**Branch:** `feat/phase-1-prototype`
**Original Baseline SHA:** `28c67c8d97e5fc1df4268bae19e06364f3a6c8b3`
**Phase 1.0 Checkpoint SHA:** `4c8da6b08f7fbf8008d25dbf16e86861fd2e204d`
**Phase 1.1 Checkpoint SHA:** `1c8ac2fa4d64e8aab8fb99eecfd614df44c90dc0` (`feat: establish prototype backend and database foundation`)
**Overall Status:** PASS (browser visual verification remains `NOT VERIFIED`)

---

## 1. Summary

Implemented server-side local demonstration authentication (`scrypt` password hashing, persistent SHA-256-digested `user_sessions`, `HttpOnly` cookie, `SameSite=Lax`, CSRF origin verification, in-memory login throttling), idempotent demo initialization (`ABC Enterprises`, `Syed Mateen`, `demo@hypercells.app`, role `administrator`, `Asia/Kolkata` / `INR` / `DD/MM/YYYY`), protected `/workspace/summary`, `/workspace/settings`, and read-only collection endpoints, React `AuthContext`, route guards in the custom `App.tsx` router, and connected all 13 workspace screens to empty API-backed states with zero active fictional financial records.

## 2. Verification Summary

- **Backend `pytest -q`:** `21 passed, 2 warnings in 35.45s` (exit code `0`).
- **Frontend:**
  - `npm run typecheck` → exit `0`
  - `npm run build` → exit `0` (74 modules built in `33.82s`; CSS unchanged at `115.32 kB`, JS `390.89 kB`)
  - `npm test` → exit `0` (`6` dashboard assertions + `4` auth/empty-workspace helper assertions)
- **Live HTTP Cookie Flow via Vite Proxy (`http://127.0.0.1:5173/api/v1`):**
  1. Unauthenticated `GET /workspace/summary` → `401`
  2. Invalid `POST /auth/login` → `401` generic message
  3. Valid `POST /auth/login` → `200`, `HttpOnly; Max-Age=86400; Path=/; SameSite=lax`
  4. `GET /auth/me` → `200` (actual user & company IDs)
  5. `GET /workspace/summary` → `200` (all 11 counts `0`)
  6. `GET /documents`, `/approvals`, `/deliveries`, `/mappings` → `200`, `total=0`; `/audit-events` → `200`, `total=1`
  7. Backend restart → `GET /auth/me` → `200` (persistent session survived restart)
  8. `POST /auth/logout` → `200`, cookie cleared
  9. Replay revoked token → `GET /auth/me` → `401`
- **Actual Demo SQLite Row Counts (`backend/data/hypercells.db`):**
  - `companies: 1`, `users: 1`, `workspace_settings: 1`
  - `documents: 0`, `document_revisions: 0`, `line_items: 0`, `validation_results: 0`, `approvals: 0`, `deliveries: 0`, `learned_mappings: 0`
  - `user_sessions: 1` (revoked test session), `audit_events: 2` (`auth.login.succeeded`, `auth.logout`)
- **Browser Visual Verification:** `NOT VERIFIED` (Chrome remote debugging unavailable).

## 3. Design Protection

- Landing page components: **unchanged**.
- CSS stylesheets (`src/styles/*.css`): **unchanged**.
- Shared UI primitives (`InteractiveUI.tsx`, `FilterSheet.tsx`, `DashboardCharts.tsx`, `AuthLayout.tsx`): **unchanged**.
- Role inconsistency resolved: `WorkspaceLayout` and `AccountPage` both display the authenticated backend role (`Administrator`).
- All Phase 1.2 changes remain uncommitted on `feat/phase-1-prototype`.
