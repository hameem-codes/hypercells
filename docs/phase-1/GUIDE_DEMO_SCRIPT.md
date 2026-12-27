# Hypercells — 5–8 Minute Guide Demonstration Script

> **Honest framing:** *"The current prototype uses deterministic sample-based extraction to demonstrate the complete document-processing workflow. The document storage, financial validation, revision management, human approvals, CSV generation, learned vendor mappings, dashboard analytics, and audit records are functional. Actual OCR and vision-based extraction will replace the simulated provider in Phase 2."*

1. **Empty Workspace (30s):** Sign in at `http://127.0.0.1:5173` (`demo@hypercells.app` / `demo1234`). Show **Dashboard**: `0` documents, `0` approvals, `0` deliveries, `0` learned mappings.
2. **Upload First Invoice (1m):** Upload `ABC_Invoice_001.pdf`. Open **Review Studio**. Compare the PDF (`₹11,800`) against the simulated extracted total (`₹11,300`).
3. **Validation Catches ₹500 Mismatch (45s):** Click **Run validation**. Point out the blocking mismatch (`1180000` vs `1130000` paise). Show **Request approval** is disabled.
4. **Human Correction & Immutable Revision (45s):** Correct grand total to `11800`, save (creates Revision 2; Revision 1 remains preserved in **View history**), and re-run validation (passes with synthetic GSTIN warning).
5. **Confirm Vendor Mapping & Approve (45s):** Open **Mappings** tab, enter `Safety Supplies Purchases`, click **Confirm mapping** (`usage: 1`). Request approval → open **Approvals** → acknowledge warning → approve Rev 2.
6. **Learned Mapping Reuse (45s):** Upload `ABC_Invoice_003.pdf` → open **Mappings** tab → show automatic suggestion `Safety Supplies Purchases` (`exact_gstin`, usage still `1` until confirmed). Confirm (`usage: 2`). Validate & approve.
7. **Interstate Invoice, Receipt & Duplicate Check (1m):** Upload `Metro_Invoice_002.pdf` (IGST `₹5,900`) and `Office_Receipt.jpg` (`₹1,450`, blank GST — no fabricated tax). Approve both. Re-upload `ABC_Invoice_001.pdf` to show SHA-256 duplicate rejection (`total` stays `4`).
8. **Batch CSV Export & Deliveries (1m):** In **Documents**, select all 4 approved documents → **Export CSV →**. Open **Deliveries** → download `hypercells_export_*.zip` / individual CSVs (`₹21,240` invoices + `₹1,450` receipt = **`₹22,690`**). Repeat export to prove idempotency (`4` deliveries, no duplicates).
9. **Dashboard, Audit Logs, Evaluation Lab & Phase 2 (1m):** Show live **Dashboard** (`₹22,690` exported), **Audit Logs** (real append-only events), **Integrations** (CSV ready, Tally disconnected, MCP unavailable), and **Evaluation Lab** (run 8 deterministic checks; AI metrics honestly `—`).
