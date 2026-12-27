# Hypercells — Workspace Settings Contract (Phase 1.10)

**Endpoints:** `GET /api/v1/workspace/settings`, `PATCH /api/v1/workspace/settings` (auth + `require_admin` + `verify_same_origin`).

- **Supported editable fields:**
  - `company_name` — trimmed, non-empty, max 160 chars, no control chars, unique across companies.
  - `timezone` — explicit allowlist (`Asia/Kolkata`, `UTC`, `Asia/Dubai`, `Asia/Singapore`, `Europe/London`, `America/New_York`, `America/Los_Angeles`). Default: `Asia/Kolkata`.
  - `date_format` — explicit allowlist (`DD/MM/YYYY`, `DD MMM YYYY`, `YYYY-MM-DD`, `MM/DD/YYYY`).
  - `currency` — strictly `INR` in Phase 1 (rejects unsupported currencies with `400`).
- **Historical immutability:** Changing workspace display name or regional preferences never rewrites historical invoice contents, approved revisions, exported CSV/ZIP artifacts, or audit history.
- **Audit logging:** Records `settings.updated` with `{ changed_fields: { <field>: { from, to } } }` only when at least one field actually changed.
- **Analytics timezone note:** Dashboard `activity_series` buckets remain grouped in UTC.
