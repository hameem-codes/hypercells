# Hypercells — Mock Extraction Contract (Phase 1.3)

> **Important:** The extraction engine in Phase 1 is **simulated**. It does **not** perform OCR, AI inference, computer vision, or external API calls.

---

## 1. Provider Interface (`backend/app/services/extraction/base.py`)

```python
class ExtractionProvider(Protocol):
    def is_available(self) -> bool: ...
    def extract(self, content: bytes, metadata: ExtractionInput) -> ExtractionResult: ...
```

Contract guarantees:
- Pure extraction only: providers **never** mutate the database, approve documents, create deliveries, alter lifecycle states, or read arbitrary filesystem paths.
- Never exposes `ground_truth` or `intentional_discrepancies` to callers.
- Returns deep-copied `ExtractionResult` instances so callers cannot mutate cached fixture data.

## 2. Deterministic Recognition (`mock_provider.py`)

1. Computes SHA-256 digest of raw `content` bytes (`metadata.original_filename` is strictly ignored for matching).
2. Loads and validates `backend/demo/manifest.json` and matching fixture safely (rejecting absolute paths, `..` traversal, root escapes, duplicate IDs/hashes, missing/corrupt fixtures, and ID/type/version mismatches).
3. If matched: returns `outcome="recognized_sample"`, `extraction_source="mock_fixture"`, `sample_id`, `document_type`, and deep-copied `extracted_data`.
4. If unknown (including modified bytes or spoofed filename): returns `outcome="manual_entry_required"`, `extraction_source="none"`, `extracted_data=None`, and message:
   `"Automatic extraction is unavailable for this document in demo mode. Manual entry is required."`
5. If disabled or manifest/fixture corrupted: returns `outcome="extraction_failed"`, `extraction_source="none"`.

## 3. Exact Numeric Representation (`app/schemas/extraction.py`)

- Monetary fields (`*_paise`): integer paise (`1 INR = 100 paise`).
- Quantities (`quantity_scaled`): integer scaled by `10,000` (4 decimal places).
- Tax rates (`tax_rate_bps`): integer basis points (`18.00% = 1800`).
- Unavailable values (e.g., tax breakdown on `Office_Receipt.jpg`): explicitly `None` (never replaced with `0`).

## 4. Environment Restrictions

`Settings.mock_extraction_active` is `True` **only** when:
- `DEMO_MODE=true`
- `APP_ENV` is explicitly `"development"` or `"testing"` (staging, preview, unknown, and production are rejected)
- `MOCK_EXTRACTION_ENABLED=true`
- `EXTRACTION_MODE="simulated"`

## 5. Phase 2 Replacement Strategy

To replace mock extraction with real OCR/AI in Phase 2, implement a new class conforming to `ExtractionProvider` and select it inside `backend/app/services/extraction/registry.py` based on `Settings.extraction_mode`. No database, API, or frontend contract changes are required.
