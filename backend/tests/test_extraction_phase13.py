from __future__ import annotations

import json
import shutil
from pathlib import Path

from fastapi.testclient import TestClient

from app.core.config import BACKEND_ROOT, Settings
from app.main import create_app
from app.models.enums import DocumentType
from app.schemas.extraction import ExtractionInput
from app.services.extraction.base import ExtractionError
from app.services.extraction.mock_provider import (
    MANUAL_ENTRY_MESSAGE,
    MockExtractionProvider,
    load_manifest_and_verify,
)
from app.services.extraction.registry import get_extraction_provider

DATASET_ROOT = BACKEND_ROOT / "demo"


def _meta(filename: str, mime: str) -> ExtractionInput:
    return ExtractionInput(original_filename=filename, mime_type=mime)


def test_dataset_manifest_signatures_and_hashes() -> None:
    manifest, by_hash, fixtures = load_manifest_and_verify(
        DATASET_ROOT, verify_document_hashes=True
    )
    assert manifest.manifest_version == 1
    assert len(manifest.samples) == 4
    assert len(by_hash) == 4
    assert len(fixtures) == 4

    for entry in manifest.samples:
        doc_bytes = (DATASET_ROOT / entry.document_path).read_bytes()
        if entry.mime_type == "application/pdf":
            assert doc_bytes.startswith(b"%PDF-")
        elif entry.mime_type == "image/jpeg":
            assert doc_bytes.startswith(b"\xff\xd8\xff")


def test_financial_arithmetic_discrepancy_and_repeat_identities() -> None:
    _manifest, _by_hash, fixtures = load_manifest_and_verify(
        DATASET_ROOT, verify_document_hashes=True
    )

    f1 = fixtures["abc_invoice_001"]
    f2 = fixtures["metro_invoice_002"]
    f3 = fixtures["abc_invoice_003"]
    f4 = fixtures["office_receipt"]

    # Combined exact integer totals
    assert sum(f.ground_truth.grand_total_paise or 0 for f in fixtures.values()) == 2_269_000
    assert sum(f.extracted_result.grand_total_paise or 0 for f in fixtures.values()) == 2_219_000

    # Sample 1: exact ₹500 intentional discrepancy on grand_total_paise only
    assert f1.document_type == DocumentType.INVOICE
    assert f1.ground_truth.grand_total_paise == 1_180_000
    assert f1.extracted_result.grand_total_paise == 1_130_000
    assert len(f1.intentional_discrepancies) == 1
    assert f1.intentional_discrepancies[0].field == "grand_total_paise"
    assert f1.ground_truth.taxable_amount_paise == 1_000_000
    assert f1.ground_truth.cgst_paise == 90_000
    assert f1.ground_truth.sgst_paise == 90_000
    assert f1.ground_truth.igst_paise == 0

    # Samples 2, 3, 4 match ground truth identically
    for fx in (f2, f3, f4):
        assert fx.intentional_discrepancies == []
        assert fx.extracted_result == fx.ground_truth

    # Sample 2: interstate IGST
    assert f2.ground_truth.cgst_paise == 0
    assert f2.ground_truth.sgst_paise == 0
    assert f2.ground_truth.igst_paise == 90_000
    assert f2.ground_truth.grand_total_paise == 590_000

    # Sample 3: intrastate + repeat supplier and stock-item identity consistency with Sample 1
    assert f3.ground_truth.supplier_name == f1.ground_truth.supplier_name
    assert f3.ground_truth.supplier_gstin == f1.ground_truth.supplier_gstin
    assert f3.ground_truth.grand_total_paise == 354_000
    assert [i.description for i in f3.ground_truth.line_items] == [
        i.description for i in f1.ground_truth.line_items
    ]
    assert f1.ground_truth.line_items[0].quantity_scaled == 200_000  # 20.0000
    assert f1.ground_truth.line_items[0].tax_rate_bps == 1800  # 18.00%

    # Sample 4: receipt classification with unstated GST left None (never zeroed)
    assert f4.document_type == DocumentType.RECEIPT
    assert f4.ground_truth.taxable_amount_paise is None
    assert f4.ground_truth.cgst_paise is None
    assert f4.ground_truth.sgst_paise is None
    assert f4.ground_truth.igst_paise is None
    assert f4.ground_truth.grand_total_paise == 145_000


def test_mock_provider_recognizes_all_samples_deterministically() -> None:
    provider = MockExtractionProvider(DATASET_ROOT, enabled=True)
    assert provider.is_available() is True

    manifest, _by_hash, _fixtures = load_manifest_and_verify(
        DATASET_ROOT, verify_document_hashes=True
    )
    for entry in manifest.samples:
        doc_bytes = (DATASET_ROOT / entry.document_path).read_bytes()
        r1 = provider.extract(doc_bytes, _meta("renamed_file.bin", "application/octet-stream"))
        r2 = provider.extract(doc_bytes, _meta("other_name.pdf", entry.mime_type))

        assert r1.outcome == "recognized_sample"
        assert r1.extraction_source == "mock_fixture"
        assert r1.sample_id == entry.sample_id
        assert r1.document_type == entry.document_type
        assert r1 == r2

        # Returned result mutation must not affect subsequent calls
        assert r1.extracted_data is not None
        r1.extracted_data.supplier_name = "MUTATED"
        r3 = provider.extract(doc_bytes, _meta("check.pdf", entry.mime_type))
        assert r3.extracted_data is not None
        assert r3.extracted_data.supplier_name != "MUTATED"


def test_unknown_modified_and_spoofed_filename_return_manual_entry() -> None:
    provider = MockExtractionProvider(DATASET_ROOT, enabled=True)
    sample1_bytes = (DATASET_ROOT / "documents/ABC_Invoice_001.pdf").read_bytes()

    for content, fake_name in (
        (b"completely unknown invoice bytes", "ABC_Invoice_001.pdf"),
        (sample1_bytes + b" ", "ABC_Invoice_001.pdf"),
        (b"random receipt", "Office_Receipt.jpg"),
    ):
        res = provider.extract(content, _meta(fake_name, "application/pdf"))
        assert res.outcome == "manual_entry_required"
        assert res.extraction_source == "none"
        assert res.sample_id is None
        assert res.extracted_data is None
        assert res.message == MANUAL_ENTRY_MESSAGE


def test_manifest_integrity_rejects_traversal_absolute_duplicate_and_corrupt(tmp_path: Path) -> None:
    # 1. Missing manifest -> controlled failure
    empty_provider = MockExtractionProvider(tmp_path / "missing", enabled=True)
    assert empty_provider.is_available() is False
    assert empty_provider.extract(b"x", _meta("a.pdf", "application/pdf")).outcome == "extraction_failed"

    # 2. Traversal path rejected
    ds = tmp_path / "ds"
    ds.mkdir()
    (ds / "manifest.json").write_text(
        json.dumps(
            {
                "manifest_version": 1,
                "samples": [
                    {
                        "sample_id": "bad",
                        "document_path": "../escape.pdf",
                        "fixture_path": "fixtures/bad.json",
                        "sha256": "a" * 64,
                        "mime_type": "application/pdf",
                        "file_size_bytes": 1,
                        "document_type": "invoice",
                        "fixture_version": 1,
                    }
                ],
            }
        ),
        encoding="utf-8",
    )
    try:
        load_manifest_and_verify(ds, verify_document_hashes=False)
        raise AssertionError("Expected ExtractionError for traversal path")
    except ExtractionError:
        pass

    # 3. Absolute fixture path rejected
    (ds / "manifest.json").write_text(
        json.dumps(
            {
                "manifest_version": 1,
                "samples": [
                    {
                        "sample_id": "bad",
                        "document_path": "documents/a.pdf",
                        "fixture_path": "C:/Windows/win.ini",
                        "sha256": "a" * 64,
                        "mime_type": "application/pdf",
                        "file_size_bytes": 1,
                        "document_type": "invoice",
                        "fixture_version": 1,
                    }
                ],
            }
        ),
        encoding="utf-8",
    )
    try:
        load_manifest_and_verify(ds, verify_document_hashes=False)
        raise AssertionError("Expected ExtractionError for absolute path")
    except ExtractionError:
        pass

    # 4. Duplicate manifest sample IDs rejected
    ds_dup = tmp_path / "ds_dup"
    shutil.copytree(DATASET_ROOT / "documents", ds_dup / "documents")
    shutil.copytree(DATASET_ROOT / "fixtures", ds_dup / "fixtures")
    raw_manifest = json.loads((DATASET_ROOT / "manifest.json").read_text(encoding="utf-8"))
    raw_manifest["samples"].append(raw_manifest["samples"][0])
    (ds_dup / "manifest.json").write_text(json.dumps(raw_manifest), encoding="utf-8")
    try:
        load_manifest_and_verify(ds_dup, verify_document_hashes=False)
        raise AssertionError("Expected ExtractionError for duplicate manifest entry")
    except ExtractionError:
        pass

    # 5. Malformed fixture produces controlled failure
    ds_bad = tmp_path / "ds_bad"
    shutil.copytree(DATASET_ROOT / "documents", ds_bad / "documents")
    shutil.copytree(DATASET_ROOT / "fixtures", ds_bad / "fixtures")
    shutil.copy2(DATASET_ROOT / "manifest.json", ds_bad / "manifest.json")
    (ds_bad / "fixtures/abc_invoice_001.json").write_text("{not-json", encoding="utf-8")
    bad_provider = MockExtractionProvider(ds_bad, enabled=True)
    assert bad_provider.is_available() is False
    assert bad_provider.extract(b"x", _meta("a.pdf", "application/pdf")).outcome == "extraction_failed"


def test_environment_restrictions_for_demo_and_mock_provider(tmp_path: Path) -> None:
    for env_name in ("production", "staging", "preview", "unknown"):
        s = Settings(
            app_env=env_name,
            demo_mode=True,
            mock_extraction_enabled=True,
            data_dir=tmp_path / env_name,
            upload_dir=tmp_path / env_name / "uploads",
            export_dir=tmp_path / env_name / "exports",
            database_url=f"sqlite:///{(tmp_path / env_name / 'db.sqlite').as_posix()}",
        )
        assert s.demo_enabled is False
        assert s.mock_extraction_active is False
        provider = get_extraction_provider(s)
        assert provider.is_available() is False

    # Permitted explicit local dev/test envs
    for env_name in ("development", "testing"):
        s = Settings(
            app_env=env_name,
            demo_mode=True,
            mock_extraction_enabled=True,
            demo_dataset_dir=DATASET_ROOT,
        )
        assert s.demo_enabled is True
        assert s.mock_extraction_active is True


def test_meta_distinguishes_mock_provider_readiness_from_workflow_features(demo_settings: Settings) -> None:
    app = create_app(demo_settings)
    with TestClient(app) as c:
        resp = c.get("/api/v1/meta")
        assert resp.status_code == 200
        body = resp.json()
        assert body["extraction_mode"] == "simulated"
        assert body["mock_provider_ready"] is True
        assert body["features"]["authentication"] is True
        assert body["features"]["document_upload"] is False
        assert body["features"]["mock_extraction"] is False
        assert body["features"]["validation"] is False
        assert body["features"]["approvals"] is False
        assert body["features"]["csv_export"] is False
