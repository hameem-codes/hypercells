# Hypercells — Prototype Scope Matrix (Phase 1 vs Phase 2)

| Capability | Status | Evidence / Notes |
| --- | --- | --- |
| Local demo authentication (`HttpOnly` cookie, `scrypt`) | **IMPLEMENTED** | `backend/app/services/auth.py` |
| Document upload, validation & SHA-256 duplicate detection | **IMPLEMENTED** | `backend/app/services/ingestion.py` |
| Financial document extraction | **SIMULATED** | Deterministic SHA-256 fixture provider (`backend/app/services/extraction/`) |
| Human Review Studio, immutable revisions, optimistic locking | **IMPLEMENTED** | `backend/app/services/revision_service.py` |
| Deterministic financial validation (paise, FY duplicate check) | **IMPLEMENTED** | `backend/app/services/validation/` |
| Revision-bound human approvals & export guard | **IMPLEMENTED** | `backend/app/services/approval_service.py` |
| Idempotent CSV / ZIP / manifest exports & downloads | **IMPLEMENTED** | `backend/app/services/export_service.py` |
| Human-confirmed vendor learned mappings & deduped usage | **IMPLEMENTED** | `backend/app/services/mapping_service.py` |
| Dashboard analytics & append-only audit logs | **IMPLEMENTED** | `backend/app/services/dashboard_service.py`, `routes/audit.py` |
| Integrations capability status & Workspace Settings | **IMPLEMENTED** | `routes/integrations.py`, `PATCH /workspace/settings` |
| Account info & real member list | **IMPLEMENTED** | `GET /workspace/members` (read-only profile) |
| Deterministic prototype evaluation checks | **IMPLEMENTED** | `POST /evaluation/verify` (8 checks; AI metrics `null`) |
| Real OCR / Vision AI extraction | **DEFERRED** | Phase 2 |
| Live Tally integration & voucher posting | **DEFERRED** | Phase 2 |
| MCP server integration | **DEFERRED** | Phase 2 |
| PostgreSQL migration & production RBAC / invitations | **DEFERRED** | Phase 2 |
| Stock-item mappings & XLSX export | **DEFERRED** | Phase 2 |
| Browser visual QA (1440/1280/390 viewports) | **NOT VERIFIED** | Chrome remote debugging unavailable |
