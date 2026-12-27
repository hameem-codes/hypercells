# Hypercells — Approval & Export Authorization Contract (Phase 1.6)

**Scope:** Revision-bound human approval workflow and server-side export authorization guard (`backend/app/services/approval_service.py`).
**Supported Destination (Phase 1.6):** `csv` only. Tally, MCP, and REST-as-destination remain unavailable.

---

## 1. Approval Lifecycle & Document State Transitions

```text
needs_review
  └─ POST /documents/{id}/validate (0 blocking errors) ──► validated
       └─ POST /documents/{id}/approval-requests (csv) ──► awaiting_approval
            ├─ POST /approvals/{id}/approve ─────────────► approved (export-eligible for exact revision + csv)
            └─ POST /approvals/{id}/return (reason req) ─► needs_review (historical decision preserved)

awaiting_approval or approved
  └─ POST /documents/{id}/revisions (new financial rev) ─► needs_review
       • Pending approval requests  → approval_status = 'invalidated', invalidated_at set, superseded_by_revision_id set
       • Approved historical rows   → approval_status remains 'approved' (decision immutable),
                                      invalidated_at set, superseded_by_revision_id set (no longer export-authorized)
```

### Forbidden Transitions
- Unvalidated or `needs_review` document → approval request (`409 DOCUMENT_NOT_VALIDATED` / `409 BLOCKING_VALIDATION_ERRORS`).
- Returned or invalidated approval → approve (`409 APPROVAL_NOT_PENDING`).
- Any approval bound to a non-current revision → approve or export (`409 STALE_REVISION` / `403 STALE_REVISION_NOT_AUTHORIZED`).
- Any destination other than `csv` → rejected (`400 UNSUPPORTED_DESTINATION`).
- Blank return reason (`""` or whitespace) or >500 chars → rejected (`400 RETURN_REASON_REQUIRED` / `400 RETURN_REASON_TOO_LONG`).
- Pending approval with active warnings approved without `acknowledge_warnings: true` → rejected (`400 WARNING_ACKNOWLEDGEMENT_REQUIRED`).
- Self-approval outside explicitly permitted local demo mode (`APP_ENV` in `{"development", "testing"}` and `DEMO_MODE=true`) → rejected (`403 SELF_APPROVAL_FORBIDDEN`).

---

## 2. Approval Status Semantics

| Status | Meaning | Eligible for Decision | Eligible for Export |
| --- | --- | --- | --- |
| `pending` | Active request awaiting human decision on the current validated revision | Yes (approve / return) | No |
| `approved` | Human decision recorded; export-authorized **only** if `invalidated_at IS NULL`, `revision_number == document.current_revision`, validation passes, and required warnings are acknowledged | No | Yes (when all guards pass) |
| `returned` | Returned for correction with mandatory non-empty `decision_reason`; immutable historical record | No | No |
| `invalidated` | Previously `pending` request superseded by a newer financial revision | No | No |

Historical `approved` decisions are **never** overwritten to `invalidated`. Instead, supersession records `invalidated_at`, `invalidation_reason`, and `superseded_by_revision_id` while preserving the original decision fields (`decided_by_user_id`, `decided_at`, `warnings_acknowledged`, `acknowledged_warning_codes`).

---

## 3. Warning Acknowledgement Policy

- Warnings are non-blocking findings (`blocking=False`, `outcome='warning'`), such as `DEMO_GSTIN_UNVERIFIED` on synthetic demonstration invoices.
- Clean receipts with zero warnings (e.g., `Office_Receipt.jpg`) require **no** warning acknowledgement.
- Every validation run persists at least one row in `validation_results` (a `VALIDATION_PASSED` `INFO`/`PASS` row when zero findings exist) so `get_latest_validation_for_revision()` always returns a durable `run_id`, `ruleset_version`, and timestamp.
- When `warning_count > 0`, `approve_request()` requires `acknowledge_warnings: true` and verifies that any supplied `acknowledged_warning_codes` cover all current warning codes.

---

## 4. Concurrency & Race Protection

- `approve_request()` and `return_request()` execute a conditional atomic SQL `UPDATE` checking `id == approval.id`, `approval_status == 'pending'`, and `invalidated_at IS NULL`.
- If `rowcount != 1`, the transaction rolls back and returns `409 APPROVAL_CONFLICT`.
- Repeating an identical `POST /documents/{id}/approval-requests` while a pending request already exists for the same `(company_id, document_id, document_revision_id, destination)` returns the existing pending request idempotently.

---

## 5. Semantic Duplicate & Indian Financial Year Context

- `_indian_financial_year(doc_date)` in `backend/app/services/validation/engine.py` maps dates using the Indian financial year (`April 1 – March 31`).
- Both `request_approval()`, `approve_request()`, and `assert_export_authorized()` re-run `_find_semantic_duplicate_invoices()` so a conflicting invoice uploaded after initial validation blocks authorization (`409 DUPLICATE_INVOICE_DETECTED`).

---

## 6. Reusable Phase 1.7 Export Authorization Guard

`assert_export_authorized(db, company_id, document_id, revision_id, destination)` enforces:
1. Destination is `csv`.
2. Document and revision exist and belong to `company_id`.
3. `document.current_revision == revision.revision_number`.
4. An active `Approval` row exists with `approval_status == 'approved'`, `invalidated_at IS NULL`, matching `(company_id, document_id, document_revision_id, authorized_destination)`.
5. Latest validation run for that revision has zero blocking errors.
6. All current warnings were acknowledged at approval time.
7. No newly introduced semantic duplicate invoice exists.

Returns `ExportAuthorizationResult(approval, revision)` on success, or raises `ApprovalError` (`403`/`404`/`409`).
