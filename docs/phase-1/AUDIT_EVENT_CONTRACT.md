# Hypercells — Audit Event Contract (Phase 1.9)

**Model:** `audit_events` (`backend/app/models/audit.py`).
**Immutability Policy:** Application-level append-only. No `PATCH`, `PUT`, or `DELETE` endpoints exist. (Not cryptographically tamper-evident.)
**Endpoints:** `GET /api/v1/audit-events` (paginated + filtered), `GET /api/v1/audit-events/{event_id}`.

---

## 1. Taxonomy of Real Event Actions

| Category | Event Action | Outcome |
| --- | --- | --- |
| Auth | `auth.login.succeeded`, `auth.logout` | `success` |
| Ingestion | `document.uploaded`, `document.extraction.completed` | `success` |
| Ingestion | `document.duplicate_detected`, `document.extraction.manual_required` | `attention` |
| Ingestion | `document.extraction.failed` | `failed` |
| Review | `document.revision.created`, `document.validation.passed`, `document.validation.passed_with_warnings` | `success` |
| Review | `document.validation.failed` | `attention` |
| Approval | `approval.requested`, `approval.approved` | `success` |
| Approval | `approval.returned`, `approval.superseded`, `approval.authorization.invalidated` | `attention` |
| Export | `export.generated`, `export.reused`, `export.download_requested`, `delivery.exported` | `success` |
| Export | `export.failed` | `failed` |
| Mappings | `mapping.created`, `mapping.confirmed`, `mapping.updated`, `mapping.applied` | `success` |
| Mappings | `mapping.deactivated` | `attention` |

---

## 2. Metadata Safety & Ordering
- Ordered deterministically by `created_at DESC, id DESC`.
- Never stores passwords, password hashes, raw session tokens, raw file bytes, or absolute local filesystem paths.
- Audit events are written inside the same DB transaction as the mutation they describe so rolled-back transactions do not leave misleading success events.
