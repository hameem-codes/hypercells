# Hypercells — Phase 2 Handoff Guide

## 1. Clean Replacement Point for Simulated Extraction
- **Protocol / Registry:** `backend/app/services/extraction/` (`ExtractionProvider`, `MockExtractionProvider`).
- **Phase 2 work:** Implement a real OCR/vision AI provider (e.g., PaddleOCR / OpenCV / LLM structured extraction) conforming to the exact same `ExtractionResult` contract (integer paise, scaled qty × 10,000, basis-point tax rates, nullable receipt tax fields).
- Zero changes required to validation, revisions, approvals, exports, mappings, dashboard, or frontend Review Studio when swapping providers.

## 2. Database Migration Path (SQLite → PostgreSQL)
- All SQLAlchemy 2.x models use portable `native_enum=False` `VARCHAR` enums and `UTCDateTime`.
- Update `DATABASE_URL` in `.env` and introduce Alembic migrations before production deployment.

## 3. Deferred Phase 2 Integrations
- Live Tally XML/HTTP voucher posting (must call `assert_export_authorized()` before posting).
- MCP server tools (read-only workspace/document queries + approval-gated actions).
- Stock-item learned mappings (`MappingType.STOCK_ITEM` enum already exists).
- Optional XLSX export (`openpyxl`).
- Production multi-user auth, SSO, password recovery, team invitations, and full RBAC.
- Persistent AI/OCR benchmark evaluation runs with real ground-truth precision/recall/latency tracking.
