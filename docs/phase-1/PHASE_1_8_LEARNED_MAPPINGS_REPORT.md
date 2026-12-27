# Hypercells — Phase 1.8 Learned Mappings Execution Report

**Branch:** `feat/phase-1-prototype`
**Phase 1.7 Checkpoint SHA:** `4722c38b6b050a60818008b9b5cc6daa758394d1` (`feat: implement authorized accounting exports and delivery management`)
**Commit Status:** Phase 1.8 changes remain **uncommitted** (awaiting technical-lead review).
**Browser Visual Verification:** **NOT VERIFIED** (Chrome remote debugging unavailable in this environment).
**Stock-item mappings:** Deferred honestly (zero fabricated stock items).

---

## 1. Verification Summary

| Check | Result | Evidence |
| --- | --- | --- |
| Backend `pytest -q` | **PASS** | `52 passed, 2 warnings in 54.85s` (exit `0`) |
| Backend `pip check` | **PASS** | `No broken requirements found.` (exit `0`) |
| `npm run typecheck` | **PASS** | Exit `0` |
| `npm run build` | **PASS** | `dist/assets/index-C03ZDVzN.css 115.32 kB` (unchanged), `dist/assets/index-Hs3WKEvD.js 443.01 kB` |
| `npm test` | **PASS** | 7/7 suites (`dashboardData`, `authHelpers`, `documentHelpers`, `moneyHelpers`, `approvalHelpers`, `deliveryHelpers`, `mappingHelpers`) |
| Live isolated E2E (Vite proxy `127.0.0.1:5173/api/v1` → `127.0.0.1:8000`) | **PASS** | `E2E_18_RESULT: PASS` — `mapping_id=1a4bf775-8553-4d8c-b862-3a57c3814592`, `usage=2`, `exported_paise=2269000`, `deliveries=4`, `learned_mappings=1` post-restart, ZIP SHA match |
| Normal demo DB (`backend/data/hypercells.db`) | **PASS** | All 7 financial tables remain at `0` rows |
| `git diff --check` | **PASS** | Clean; zero CSS or landing page edits; zero tracked DBs/exports |
| Browser visual QA | **NOT VERIFIED** | Chrome remote debugging unavailable |

---

## 2. Implemented Scope
- Extended `LearnedMapping` and added deduplicated `MappingUsage` table in `backend/app/models/mapping.py` with idempotent additive migration `_migrate_phase18_columns(engine)` in `backend/app/db/init_db.py`.
- Implemented deterministic vendor identity normalization (`exact_gstin` → `normalized_name` fallback), read-only suggestions, explicit human confirmation, optimistic-concurrency edit/deactivate, and audit events in `backend/app/services/mapping_service.py`.
- Added API routes in `backend/app/api/routes/mappings.py` and updated `/meta` (`features.learned_mappings = true`).
- Connected Review Studio `Mappings` tab (`src/components/workspace/ReviewStudioPage.tsx`), live Learned Mappings table/edit/deactivate (`src/components/workspace/MappingsPage.tsx`), and Documents multi-select CSV batch export toolbar (`src/components/workspace/DocumentsPage.tsx`).
- Zero changes to `src/styles/*.css`, landing page components, or runtime dependencies.
