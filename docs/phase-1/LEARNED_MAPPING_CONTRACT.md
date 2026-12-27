# Hypercells — Learned Mapping Contract (Phase 1.8)

**Scope:** Deterministic, company-scoped, human-confirmed vendor-to-accounting-ledger mappings (`backend/app/services/mapping_service.py`).
**Stock-item mappings:** Deferred honestly (empty/deferred state in UI; zero fabricated stock items).
**AI/OCR/Tally status:** Zero AI models, zero fabricated confidence scores, zero Tally ledger connections.

---

## 1. Deterministic Vendor Identity Normalization
1. **Priority 1 — Exact Supplier GSTIN (`exact_gstin`):** strip whitespace, uppercase → `gstin:<GSTIN>`. Synthetic demo GSTINs (containing `DEMO`) match deterministically for prototype demonstration while preserving `is_synthetic_gstin=true`.
2. **Priority 2 — Conservative Name Fallback (`normalized_name`):** collapse repeated internal whitespace, trim, uppercase → `name:<NAME>`. Does not strip legal suffixes or fuzzy-merge unrelated suppliers.
3. **Missing Identity (`none`):** returns `identity_missing` and blocks confirmation until supplier name or GSTIN exists.

---

## 2. Human Confirmation & Learning Policy
- Upload, extraction, validation, and `GET /api/v1/documents/{id}/mapping-suggestions` **never** create a mapping and **never** increment usage.
- Mappings are created/updated **only** on explicit `POST /api/v1/documents/{id}/mapping-confirmations`.
- Usage is deduplicated per `(mapping_id, document_id)` in `mapping_usages` (`uq_mapping_usages_mapping_document`).
  - Repeat confirmation on the same document updates the confirmation record without inflating `usage_count`.
  - Confirming the same mapping on a second matching document increments `usage_count` to `2`.
- Concurrent duplicate confirmations are protected by DB unique constraints (`uq_learned_mappings_company_type_source` and `uq_mapping_usages_mapping_document`).

---

## 3. Advisory Separation & Historical Integrity
- Confirmed vendor mappings are stored as company-scoped accounting labels (not Tally-verified ledger IDs).
- Mappings do **not** alter extracted financial amounts, validation outcomes, approval eligibility, or previously generated CSV exports.
- Editing a mapping (`PATCH /api/v1/mappings/{id}`) requires `expected_version` (optimistic concurrency, `409 MAPPING_VERSION_CONFLICT` on mismatch) and records `previous_target_ledger` / `new_target_ledger` in `audit_events`.
- Deactivation (`POST /api/v1/mappings/{id}/deactivate`) preserves historical usage and stops future suggestions.

---

## 4. Company Isolation
- Every query and mutation derives `company_id` strictly from the authenticated server-side session.
- Composite FK `fk_learned_mappings_confirmer_same_company` prevents cross-company confirmer links.
- Cross-company listing returns `0` items; cross-company detail/update/deactivate returns `404`.
