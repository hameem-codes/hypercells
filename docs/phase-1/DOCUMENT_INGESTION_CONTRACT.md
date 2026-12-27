# Hypercells — Document Ingestion Contract (Phase 1.4)

**Scope:** Real file upload, signature/structure validation, safe local storage, company-scoped duplicate detection, deterministic simulated extraction, and read-only document inspection. Financial validation, editing, approvals, and CSV exports are **not** implemented yet.

---

## 1. Upload Limits (`backend/app/core/config.py`)

Exposed via `GET /api/v1/meta` (`upload_limits`):
- Max file size: `20 MiB` (`20971520` bytes) per file
- Max files per batch: `10`
- Max aggregate batch size: `100 MiB` (`104857600` bytes)
- Supported extensions (case-insensitive): `.pdf`, `.jpg`, `.jpeg`, `.png`
- Supported MIME types: `application/pdf`, `image/jpeg`, `image/png`

## 2. File Validation (`backend/app/services/upload_validation.py`)

- Rejects empty files, oversized files (bounded chunked reads), unsupported extensions/MIME types, invalid magic signatures, and extension↔signature mismatches.
- PDFs: checks `%PDF-` header, `%%EOF` trailer, and rejects `/Encrypt` PDFs.
- Images (JPEG/PNG): verified via `Pillow` (`img.verify()`), pixel cap `40,000,000`, format↔extension match. `pillow==11.3.0` is now a runtime dependency in `backend/requirements.txt`.
- Limitation: no malware scanning or full PDF sandboxing in local prototype mode.

## 3. Storage & DB Consistency (`document_ingestion.py`)

- Reuses `LocalStorageService` with UUID storage keys under `<company_id>/`.
- If DB insert fails with duplicate SHA-256 or persistence error, the newly written orphan file is deleted safely.
- Document references (`DOC-YYYY-NNNN`) are generated inside a retry loop guarded by `uq_documents_company_ref`.
- Initial `DocumentRevision` (rev `1`) + `LineItem` rows + `Document` status update commit atomically; failure rolls back cleanly and sets `lifecycle_status = 'failed'`.

## 4. Processing Lifecycle & Extraction Outcomes

- **Recognized sample:** `uploaded → processing → needs_review` (`extraction_outcome: "recognized_sample"`, `extraction_source: "mock_fixture"`).
  - Sample 1 intentionally persists `1,130,000` paise (`₹11,300.00`) for Phase 1.5 validation testing.
  - `Office_Receipt.jpg` preserves `null` tax fields (never zeroed).
- **Unknown valid file:** `uploaded → processing → needs_review` (`extraction_outcome: "manual_entry_required"`, `document_type: "unknown"`, `grand_total_paise: null`, `line_items: []`).
- **Provider/persistence failure:** `uploaded → processing → failed` (`failure_code`, safe `failure_message`, original file preserved).
- Synchronous deterministic execution eliminates race conditions and guarantees accurate immediate HTTP responses.
