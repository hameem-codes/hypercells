# Hypercells Demonstration Dataset (`backend/demo/`)

Fictional financial documents and deterministic extraction fixtures for the Hypercells Phase 1 prototype.

**DISCLAIMER:** All documents, addresses, and GSTIN-like identifiers (`29DEMO0000A1Z0`, `29DEMO1111B1Z1`, `27DEMO2222C1Z2`) are strictly fictional demonstration values and have not been verified against any tax registration database. **Do not use for accounting or tax filing.**

## Structure

- `documents/` — Generated sample files (tracked in Git; **never** auto-imported into the runtime DB):
  - `ABC_Invoice_001.pdf` (`Rs. 11,800.00` ground truth; `Rs. 11,300.00` simulated extraction — intentional ₹500 discrepancy for Phase 1.5 validation testing)
  - `Metro_Invoice_002.pdf` (`Rs. 5,900.00`, interstate IGST 18%)
  - `ABC_Invoice_003.pdf` (`Rs. 3,540.00`, intrastate CGST/SGST, repeats `ABC Industrial Supplies` + same stock items for Phase 1.8 learned mappings)
  - `Office_Receipt.jpg` (`Rs. 1,450.00`, thermal expense receipt; tax breakdown unstated / `null`)
- `fixtures/` — JSON fixtures separating `ground_truth`, `extracted_result`, and `intentional_discrepancies`.
- `manifest.json` — SHA-256 hashes, file sizes, MIME types, relative paths, and fixture versions.
- `generate_samples.py` — Repeatable deterministic generator (uses `reportlab` + `pillow`, listed in `requirements-dev.txt` only).
- `verify_dataset.py` — Integrity verification CLI.

## Commands

```powershell
# Regenerate documents, fixtures, and manifest together
backend\.venv\Scripts\python.exe backend\demo\generate_samples.py

# Verify manifest paths, fixture schemas, uniqueness, and real SHA-256 hashes
backend\.venv\Scripts\python.exe backend\demo\verify_dataset.py
```

## Totals Summary (Exact Integer Paise)

- Combined ground-truth total: `2,269,000` paise (`₹22,690.00`)
- Combined simulated extracted total: `2,219,000` paise (`₹22,190.00`)
- Only intended discrepancy: `abc_invoice_001.grand_total_paise` (`1,180,000` vs `1,130,000`)
