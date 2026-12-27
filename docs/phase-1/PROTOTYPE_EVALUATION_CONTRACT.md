# Hypercells — Prototype Evaluation Contract (Phase 1.10)

**Endpoints:** `GET /api/v1/evaluation/dataset`, `POST /api/v1/evaluation/verify` (auth + `verify_same_origin`).

- **Scope:** Read-only deterministic verification of `backend/demo/manifest.json`, sample file SHA-256 checksums, fixture JSON schema/discrepancy preservation (`ABC_Invoice_001.pdf`: ground truth `1180000` paise vs extracted `1130000` paise), combined ground-truth total (`2269000` paise), and unknown-document `manual_entry_required` outcome.
- **Database isolation:** Never creates operational documents, revisions, approvals, deliveries, or mappings. Records one `evaluation.verification.completed` audit event.
- **AI metrics explicitly unavailable (`null` / `—`):** `ocr_accuracy`, `field_precision`, `field_recall`, `inference_latency_ms`, `classification_accuracy`, `processing_cost`.
- **History persistence:** Run results are returned on-demand; persistent benchmark history is deferred to Phase 2 real OCR/AI evaluation.
