# Hypercells — Revision Management Contract (Phase 1.5)

## 1. Immutable Snapshots (`backend/app/services/revision_service.py`)

- Every document starts with Revision `1` (`extraction_source: "mock_fixture"` or `"none"` for manual-entry/unknown files).
- Every non-no-op human correction saved via `POST /api/v1/documents/{id}/revisions` creates a **new** `DocumentRevision` row (`revision_number = previous + 1`, `parent_revision_id = previous.id`, `revision_origin = "human_review"`, `extraction_source = "human_review"`).
- Historical revisions and their `line_items` and `validation_results` are **never** modified or deleted.
- No-op saves (no changed header field or line item) return the existing revision without creating a duplicate row.

## 2. Optimistic Concurrency

- Both `POST /revisions` and `POST /validate` require `expected_revision_number`.
- If `document.current_revision != expected_revision_number`, the API returns `HTTP 409 Conflict` and preserves the user's unsaved client draft.
- Database unique constraint `uq_doc_revisions_doc_num(document_id, revision_number)` guards concurrent inserts.

## 3. Validation Eligibility Reset

- Saving any new revision transitions `validated → needs_review`, invalidating prior validation eligibility until the new revision is explicitly revalidated.
- Historical validation runs remain attached to their original `document_revision_id` and `run_id`.
