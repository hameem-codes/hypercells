# Hypercells — Accounting Export Contract (Phase 1.7)

**Scope:** Deterministic CSV export generation, ZIP packaging, idempotent delivery records, and authenticated artifact downloads (`backend/app/services/export_service.py`).
**Destination Supported:** `csv` only. Tally posting, MCP, and learned mapping persistence are **not** implemented.
**Excel (`hypercells_export.xlsx`):** Explicitly deferred to avoid unnecessary dependencies (`openpyxl`).

---

## 1. Distinction Between Exported and Posted
- `delivery_status = "exported"` and `document.lifecycle_status = "exported"` mean that accounting CSV files were successfully generated and durably persisted with verified SHA-256 checksums.
- It does **not** mean the files were imported into Tally or any external accounting system.
- It does **not** prove the user saved a downloaded copy locally.

---

## 2. Exact Numeric & Text Serialization
- **Monetary values:** exact integer paise formatted as decimal strings with 2 fractional digits (`1180000` → `"11800.00"`). No currency symbols or thousands separators. Zero floating-point arithmetic.
- **Quantities:** exact integer scaled by `10,000` formatted via `Decimal` (`200000` → `"20"`, `25000` → `"2.5"`).
- **Tax rates:** exact basis points formatted to 2 decimal places (`1800` → `"18.00"`).
- **Null vs zero:** `None` serializes as `""` (empty cell); `0` serializes as `"0.00"` / `"0"`. Unstated receipt GST fields remain blank.
- **Encoding:** UTF-8 with standard CSV escaping (commas, quotes, newlines).
- **Formula-injection protection:** untrusted text cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` (or leading whitespace followed by `=`, `+`, `@`) are prefixed with `'`. Numeric fields bypass text sanitization so negative numbers stay numeric.

---

## 3. Output Artifacts & Schemas

### `purchase_invoice_headers.csv`
`document_ref,revision_number,supplier_name,supplier_gstin,invoice_number,invoice_date,place_of_supply,currency,taxable_amount,cgst,sgst,igst,other_charges,grand_total,approval_id,destination`

### `purchase_invoice_line_items.csv`
`document_ref,revision_number,invoice_number,line_number,description,hsn_sac,quantity,unit,unit_rate,discount,taxable_amount,gst_rate_pct,cgst,sgst,igst,line_total`

### `receipts.csv`
`document_ref,revision_number,supplier_name,receipt_number,receipt_date,currency,total_paid,taxable_amount,cgst,sgst,igst,approval_id,destination`

### `manifest.json`
Contains `export_batch_id`, `generated_at`, `destination`, disclaimer note, ordered `documents` array (with `document_ref`, `revision_number`, `approval_id`, `grand_total`, `currency`), and `files` array (`filename`, `sha256`, `size_bytes`, `record_count`). Zero internal filesystem paths.

### `hypercells_export_<short_id>.zip`
Deterministic ZIP archive bundling all generated CSVs and `manifest.json`.

---

## 4. Authorization, Idempotency & Batch Semantics
- **All-or-nothing authorization:** Every requested document passes `assert_export_authorized()` before any files or delivery rows are created.
- **Idempotency key:** `f"{company_id}:{document_id}:{revision_id}:{destination}"`, backed by database unique constraints (`uq_deliveries_idempotency_key`, `uq_deliveries_revision_destination`, `uq_deliveries_approval_destination`).
- Repeated export requests for already-exported authorized revisions reuse existing deliveries (`export.reused`) without creating duplicate accounting deliveries.
- Concurrent export requests are protected by DB uniqueness constraints (winners return `200`; conflicting race returns `409 EXPORT_CONFLICT`).
- Repeated authenticated downloads never create new deliveries.

---

## 5. Failure Handling & Historical Preservation
- Files are written under `exports/<company_id>/<batch_id>/<filename>` via `LocalStorageService` (`overwrite=False`).
- If generation fails, written files are deleted, no document is marked `exported`, and a `failed` `ExportBatch` + `export.failed` audit event are recorded.
- Creating a new document revision after export preserves the historical `Delivery`, `ExportBatch`, and `ExportArtifact` snapshots unchanged (`is_current_revision=false`), while rejecting export of the new revision until re-validated and re-approved.
