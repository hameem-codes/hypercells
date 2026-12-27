# Hypercells — Phase 1.3 Extraction Report

**Phase:** 1.3 (Demonstration Dataset and Deterministic Mock Extraction Engine)
**Date:** 2026-12-28
**Branch:** `feat/phase-1-prototype`
**Phase 1.2 Checkpoint SHA:** `eb4e9e1929284c7b6da857bb9c34cf60c2c627fb` (`feat: implement demo authentication and empty workspace`)
**Overall Status:** PASS

---

## 1. Summary

- Hardened `Settings.demo_enabled` and `Settings.mock_extraction_active` to strictly allow only explicit `development` and `testing` environments (rejecting `production`, `staging`, `preview`, and unknown names).
- Generated 3 deterministic A4 PDF invoices (`reportlab==4.5.1`) and 1 thermal JPEG receipt (`pillow==11.3.0`) under `backend/demo/documents/`, with all 4 documents visually inspected and verified.
- Created 4 JSON fixtures (`backend/demo/fixtures/`) and `backend/demo/manifest.json` with verified SHA-256 hashes and exact integer paise / scaled-quantity / basis-point representations.
- Implemented `ExtractionProvider` protocol, `MockExtractionProvider` (strictly SHA-256 byte-matched, deep-copied, safe path/manifest validation, `manual_entry_required` fallback for unknown/modified/spoofed files), and `registry.py`.
- Updated `GET /api/v1/meta` to distinguish `mock_provider_ready: true` (internal) from end-user workflow feature flags (all `false` except `authentication: true`).
- Runtime database remains financially empty (0 documents/revisions/line items/validations/approvals/deliveries/mappings).

## 2. Generated Dataset Summary

| Sample ID | File | Type | Size | Pages / Dims | SHA-256 | Ground Truth | Extracted | Visual Check |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `abc_invoice_001` | `backend/demo/documents/ABC_Invoice_001.pdf` | Invoice | 2,871 B | 1 page A4 | `29f32e6b83c580c44bb9d7d6d5e90b9a7a8d057f05c7b77bd0541cfe515a7467` | `₹11,800.00` | `₹11,300.00` (−₹500 intentional) | PASS |
| `metro_invoice_002` | `backend/demo/documents/Metro_Invoice_002.pdf` | Invoice | 2,895 B | 1 page A4 | `7942c4076dfbae46f4c495e9d9a7d72ab8575f22a3c503ac611d4108a9163123` | `₹5,900.00` | `₹5,900.00` | PASS |
| `abc_invoice_003` | `backend/demo/documents/ABC_Invoice_003.pdf` | Invoice | 2,871 B | 1 page A4 | `f207068d9532353c529d25d7396a0ed6a0f8978e7f38e8876b462582bca1acb3` | `₹3,540.00` | `₹3,540.00` | PASS |
| `office_receipt` | `backend/demo/documents/Office_Receipt.jpg` | Receipt | 68,203 B | 600×960 px | `f8150438a1b4dbb2bf436e2ac5f8736375b5fadb35fc821f95bb6e2d7e228000` | `₹1,450.00` | `₹1,450.00` | PASS |

Combined ground-truth total: `2,269,000` paise (`₹22,690.00`).
Combined simulated extracted total: `2,219,000` paise (`₹22,190.00`).

## 3. Scope & Protection

- Zero frontend source files, CSS stylesheets, or landing page components were modified.
- No OCR/AI/OpenCV/PaddleOCR dependencies were installed (`reportlab` and `pillow` are in `requirements-dev.txt` only).
- No public upload or extraction endpoints were added.
- All Phase 1.3 changes remain uncommitted on `feat/phase-1-prototype`.
