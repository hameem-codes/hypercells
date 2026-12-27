# Hypercells — Dashboard Metrics Contract (Phase 1.9)

**Shared Backend Source of Truth:** `backend/app/services/dashboard_service.py` (`compute_workspace_summary`, `compute_dashboard_payload`).
**Endpoints:** `GET /api/v1/workspace/summary`, `GET /api/v1/workspace/dashboard?days=14` (`days` ∈ `[1, 90]`).

---

## 1. Metric Dictionary

| Metric | Source | Scope & Semantics |
| --- | --- | --- |
| `total_documents` | `documents` | Current company documents; equals sum of `lifecycle_distribution` |
| `uploaded_documents` .. `failed_documents` | `documents.lifecycle_status` | Exact single current lifecycle state per document; historical revisions excluded |
| `pending_approvals` | `approvals` | `approval_status = 'pending'` AND `invalidated_at IS NULL` |
| `deliveries` | `deliveries` | Successful exported accounting deliveries (`delivery_status = 'exported'`) |
| `learned_mappings` | `learned_mappings` | Active vendor mappings (`is_active = true`) |
| `financial_summary.validated_paise` | `document_revisions` (current) | Integer paise, `INR`, `lifecycle_status = 'validated'` |
| `financial_summary.approved_unexported_paise` | `document_revisions` (current) | Integer paise, `INR`, `lifecycle_status = 'approved'` |
| `financial_summary.exported_current_paise` | `document_revisions` (current) | Integer paise, `INR`, `lifecycle_status = 'exported'` |
| `financial_summary.invoice_exported_current_paise` | `document_revisions` (current) | Subset of current exported docs with `document_type = 'invoice'` |
| `financial_summary.receipt_exported_current_paise` | `document_revisions` (current) | Subset of current exported docs with `document_type = 'receipt'` |
| `financial_summary.historical_delivered_paise` | `deliveries` (`exported`) | Sum of persisted `exported_amount_paise` across successful deliveries (remains unchanged even if a document is later edited to a newer revision) |
| `needs_attention` | `documents` (current) | Deduplicated per document, ordered by priority (`failed` → `needs_review` → `awaiting_approval`) then `updated_at DESC` |
| `recent_documents` | `documents` + current revision | Top 5 ordered by `created_at DESC, id DESC`; preserves `null` amounts |
| `activity_series` | `audit_events` | Zero-filled UTC daily buckets over requested `days`; counts actual `document.uploaded`, validation pass, `approval.approved`, `delivery.exported` events |
| `available_processing_metrics` | — | Explicitly `null` (extraction is simulated; real OCR/AI latency is unavailable) |

---

## 2. Current vs Historical Integrity
When an already-exported document is edited to a new revision (`Rev 2`, `needs_review`):
- `exported_documents` and `exported_current_paise` immediately reflect `0` for that document.
- `deliveries` and `historical_delivered_paise` retain the immutable historical export snapshot (`Rev 1`).
