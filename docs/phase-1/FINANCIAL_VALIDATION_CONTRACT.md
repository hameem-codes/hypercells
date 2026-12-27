# Hypercells — Financial Validation Contract (Phase 1.5)

> **Scope:** Deterministic arithmetic, tax-treatment, required-field, receipt, and semantic duplicate validation. This is **not** comprehensive GST compliance or government GSTIN verification.

---

## 1. Exact Arithmetic & Rounding (`backend/app/services/validation/calculations.py`)

- **Ruleset version:** `1.0.0`
- **Money:** integer paise (`1 INR = 100 paise`).
- **Quantities:** integer scaled by `10,000` (4 decimal places).
- **Tax rates:** integer basis points (`18.00% = 1800 bps`).
- **Rounding policy:** `Decimal.quantize(Decimal("1"), rounding=ROUND_HALF_UP)` — zero binary floating point.
- **Line gross:** `round_paise(quantity_scaled * unit_price_paise / 10_000)`.
- **Line taxable:** `line_gross - (discount_paise or 0)`.
- **Line tax total:** `round_paise(taxable_paise * tax_rate_bps / 10_000)`.
- **Header expected grand total:** `taxable + cgst + sgst + igst + other_charges`.
- **No ground-truth dependency:** Never reads `backend/demo/fixtures/` or filenames.

## 2. Document-Type Required-Field Matrix

| Field | Invoice | Receipt | Unknown |
| --- | --- | --- | --- |
| `supplier_name` | Required (blocking) | Required (blocking) | `MANUAL_ENTRY_REQUIRED` |
| `reference_number` | Required (blocking) | Optional | `MANUAL_ENTRY_REQUIRED` |
| `document_date` | Required (blocking) | Required (blocking) | `MANUAL_ENTRY_REQUIRED` |
| `currency` | Required (blocking) | Required (blocking) | `MANUAL_ENTRY_REQUIRED` |
| `line_items` | ≥1 required | Optional (if present, summed vs total) | `MANUAL_ENTRY_REQUIRED` |
| `taxable_amount_paise` | Required (blocking) | May remain `null` | `MANUAL_ENTRY_REQUIRED` |
| `cgst/sgst/igst_paise` | Checked vs rate & treatment | May remain `null` (never zeroed) | `MANUAL_ENTRY_REQUIRED` |
| `grand_total_paise` | Required (blocking) | Required (blocking) | `MANUAL_ENTRY_REQUIRED` |

## 3. Finding Codes

- Blocking errors: `REQUIRED_FIELD_MISSING`, `INVALID_QUANTITY`, `INVALID_AMOUNT`, `INVALID_TAX_RATE`, `INVALID_GSTIN_FORMAT`, `LINE_AMOUNT_MISMATCH`, `TAX_AMOUNT_MISMATCH`, `TAXABLE_TOTAL_MISMATCH`, `CGST_AMOUNT_MISMATCH`, `SGST_AMOUNT_MISMATCH`, `IGST_AMOUNT_MISMATCH`, `GST_TREATMENT_INCONSISTENT`, `GRAND_TOTAL_MISMATCH`, `DUPLICATE_INVOICE`, `MANUAL_ENTRY_REQUIRED`.
- Non-blocking warnings: `DEMO_GSTIN_UNVERIFIED` (restricted strictly to `Settings.demo_enabled` + the 3 known synthetic demo GSTINs), `GST_TREATMENT_UNKNOWN`, state-code mismatch warning.

## 4. Outcomes & Lifecycle

- `blocking_error_count > 0` → `outcome: "failed"`, `lifecycle_status: "needs_review"`.
- `blocking_error_count == 0` and `warning_count > 0` → `outcome: "passed_with_warnings"`, `lifecycle_status: "validated"`.
- `blocking_error_count == 0` and `warning_count == 0` → `outcome: "passed"`, `lifecycle_status: "validated"`.
- Validation never marks a document `approved` or `exported`.
