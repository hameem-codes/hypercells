"""Verify integrity of the Hypercells demonstration dataset and manifest."""

from __future__ import annotations

import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.services.extraction.base import ExtractionError
from app.services.extraction.mock_provider import load_manifest_and_verify


def main() -> int:
    dataset_root = Path(__file__).resolve().parent
    try:
        manifest, by_hash, fixtures = load_manifest_and_verify(
            dataset_root,
            verify_document_hashes=True,
        )
    except ExtractionError as exc:
        print(f"DATASET VERIFICATION FAILED: {exc}", file=sys.stderr)
        return 1

    gt_total = sum(f.ground_truth.grand_total_paise or 0 for f in fixtures.values())
    ext_total = sum(f.extracted_result.grand_total_paise or 0 for f in fixtures.values())
    print(f"Manifest v{manifest.manifest_version}: {len(by_hash)} samples verified.")
    print(f"Combined ground-truth total: {gt_total} paise")
    print(f"Combined simulated extracted total: {ext_total} paise")
    for entry in manifest.samples:
        print(
            f"  - {entry.sample_id} ({entry.document_type}) "
            f"{entry.file_size_bytes} bytes sha256={entry.sha256}"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
