from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.core.config import BACKEND_ROOT, Settings
from app.core.security import hash_password
from app.db.init_db import init_db
from app.db.session import DatabaseManager
from app.main import create_app
from app.models import (
    Approval,
    Company,
    Delivery,
    Document,
    DocumentRevision,
    LineItem,
    User,
    ValidationResult,
)
from app.services.validation.calculations import (
    expected_line_gross_paise,
    expected_line_taxable_paise,
    expected_tax_amount_paise,
)
from app.services.validation.rules import validate_invoice_revision

DEMO_DOCS = BACKEND_ROOT / "demo" / "documents"


def _login(client: TestClient, email: str, password: str) -> None:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200


def _upload_sample(client: TestClient, filename: str, mime: str) -> str:
    data = (DEMO_DOCS / filename).read_bytes()
    resp = client.post(
        "/api/v1/documents/upload",
        files=[("files", (filename, data, mime))],
    )
    assert resp.status_code == 200
    item = resp.json()["items"][0]
    assert item["outcome"] == "accepted"
    return item["document_id"]


def _detail_to_save_payload(detail: dict, **overrides) -> dict:
    rev = detail["revision"]
    payload = {
        "expected_revision_number": detail["current_revision"],
        "document_type": detail["document_type"],
        "supplier_name": rev["supplier_name"],
        "supplier_gstin": rev["supplier_gstin"],
        "supplier_state": rev["supplier_state"],
        "reference_number": rev["reference_number"],
        "document_date": rev["document_date"],
        "place_of_supply": rev["place_of_supply"],
        "currency": rev["currency"],
        "taxable_amount_paise": rev["taxable_amount_paise"],
        "cgst_paise": rev["cgst_paise"],
        "sgst_paise": rev["sgst_paise"],
        "igst_paise": rev["igst_paise"],
        "other_charges_paise": rev["other_charges_paise"],
        "grand_total_paise": rev["grand_total_paise"],
        "line_items": [
            {
                "line_position": li["line_position"],
                "description": li["description"],
                "hsn_sac": li["hsn_sac"],
                "quantity_scaled": li["quantity_scaled"],
                "unit": li["unit"],
                "unit_price_paise": li["unit_price_paise"],
                "discount_paise": li["discount_paise"],
                "taxable_amount_paise": li["taxable_amount_paise"],
                "tax_rate_bps": li["tax_rate_bps"],
                "cgst_paise": li["cgst_paise"],
                "sgst_paise": li["sgst_paise"],
                "igst_paise": li["igst_paise"],
                "line_total_paise": li["line_total_paise"],
            }
            for li in rev["line_items"]
        ],
    }
    payload.update(overrides)
    return payload


def test_exact_calculations_and_rounding_policy() -> None:
    # Fractional quantity: 2.5000 * ₹400.01 = ₹1,000.025 -> ROUND_HALF_UP = 100003 paise
    assert expected_line_gross_paise(25_000, 40_001) == 100_003
    # With discount
    assert expected_line_taxable_paise(200_000, 25_000, 50_000) == 450_000
    # Tax at 18% (1800 bps)
    assert expected_tax_amount_paise(500_000, 1800) == 90_000
    # Zero-rated tax
    assert expected_tax_amount_paise(500_000, 0) == 0


def test_synthetic_gstin_warning_only_in_demo_mode() -> None:
    common = dict(
        supplier_name="ABC Industrial Supplies",
        supplier_gstin="29DEMO1111B1Z1",
        supplier_state="Karnataka",
        reference_number="ABC/2026/999",
        document_date="2026-12-10",
        place_of_supply="Karnataka (29)",
        currency="INR",
        taxable_amount_paise=100_000,
        cgst_paise=9_000,
        sgst_paise=9_000,
        igst_paise=0,
        other_charges_paise=0,
        grand_total_paise=118_000,
        line_items=[
            {
                "line_position": 1,
                "description": "Item",
                "quantity_scaled": 10_000,
                "unit_price_paise": 100_000,
                "discount_paise": 0,
                "taxable_amount_paise": 100_000,
                "tax_rate_bps": 1800,
                "cgst_paise": 9_000,
                "sgst_paise": 9_000,
                "igst_paise": 0,
                "line_total_paise": 118_000,
            }
        ],
        duplicate_refs=[],
    )
    demo_findings, _ = validate_invoice_revision(**common, demo_enabled=True)
    assert [f.code for f in demo_findings] == ["DEMO_GSTIN_UNVERIFIED"]
    assert demo_findings[0].blocking is False

    prod_findings, _ = validate_invoice_revision(**common, demo_enabled=False)
    assert any(f.code == "INVALID_GSTIN_FORMAT" and f.blocking for f in prod_findings)


def test_full_four_document_review_validation_and_revision_flow(demo_settings: Settings) -> None:
    app1 = create_app(demo_settings)
    with TestClient(app1) as c:
        _login(c, demo_settings.demo_user_email, demo_settings.demo_user_password)

        id1 = _upload_sample(c, "ABC_Invoice_001.pdf", "application/pdf")
        id2 = _upload_sample(c, "Metro_Invoice_002.pdf", "application/pdf")
        id3 = _upload_sample(c, "ABC_Invoice_003.pdf", "application/pdf")
        id4 = _upload_sample(c, "Office_Receipt.jpg", "image/jpeg")

        # Validate Sample 1 BEFORE correction -> GRAND_TOTAL_MISMATCH (1180000 vs 1130000, diff 50000)
        v1 = c.post(f"/api/v1/documents/{id1}/validate", json={"expected_revision_number": 1})
        assert v1.status_code == 200
        v1_body = v1.json()
        assert v1_body["validation"]["outcome"] == "failed"
        assert v1_body["lifecycle_status"] == "needs_review"
        mismatch = next(f for f in v1_body["findings"] if f["code"] == "GRAND_TOTAL_MISMATCH")
        assert mismatch["expected_value"] == "1180000"
        assert mismatch["actual_value"] == "1130000"
        assert mismatch["difference_value"] == "50000"
        assert mismatch["blocking"] is True

        # No-op save does NOT create revision 2
        d1 = c.get(f"/api/v1/documents/{id1}").json()
        noop = c.post(f"/api/v1/documents/{id1}/revisions", json=_detail_to_save_payload(d1))
        assert noop.status_code == 200
        assert noop.json()["current_revision"] == 1

        # Save corrected grand total -> creates immutable revision 2
        corrected = c.post(
            f"/api/v1/documents/{id1}/revisions",
            json=_detail_to_save_payload(
                d1, grand_total_paise=1_180_000, change_note="Corrected total from PDF"
            ),
        )
        assert corrected.status_code == 200
        c_body = corrected.json()
        assert c_body["current_revision"] == 2
        assert c_body["lifecycle_status"] == "needs_review"
        assert c_body["revision"]["grand_total_paise"] == 1_180_000
        assert c_body["revision"]["extraction_source"] == "human_review"

        # Verify revision 1 remains immutable at 1130000 with its historical validation finding
        history = c.get(f"/api/v1/documents/{id1}/revisions").json()
        assert len(history) == 2
        rev1_hist = next(r for r in history if r["revision_number"] == 1)
        assert rev1_hist["grand_total_paise"] == 1_130_000
        assert rev1_hist["validation_outcome"] == "failed"

        # Stale revision save & stale validate return 409
        assert (
            c.post(
                f"/api/v1/documents/{id1}/revisions",
                json=_detail_to_save_payload(d1, grand_total_paise=1_190_000),
            ).status_code
            == 409
        )
        assert (
            c.post(f"/api/v1/documents/{id1}/validate", json={"expected_revision_number": 1}).status_code
            == 409
        )

        # Revalidate revision 2 -> passes blocking checks (only DEMO_GSTIN_UNVERIFIED warning)
        v2 = c.post(f"/api/v1/documents/{id1}/validate", json={"expected_revision_number": 2})
        assert v2.status_code == 200
        assert v2.json()["validation"]["blocking_error_count"] == 0
        assert v2.json()["validation"]["outcome"] == "passed_with_warnings"
        assert v2.json()["lifecycle_status"] == "validated"

        # Validate remaining 3 samples
        for doc_id in (id2, id3, id4):
            vr = c.post(f"/api/v1/documents/{doc_id}/validate", json={"expected_revision_number": 1})
            assert vr.status_code == 200
            assert vr.json()["validation"]["blocking_error_count"] == 0
            assert vr.json()["lifecycle_status"] == "validated"

        # Verify Office Receipt tax fields stayed null
        rec = c.get(f"/api/v1/documents/{id4}").json()
        assert rec["revision"]["taxable_amount_paise"] is None
        assert rec["revision"]["cgst_paise"] is None

        # Combined current revision value = 2269000 paise
        listed = c.get("/api/v1/documents").json()
        assert sum(i["grand_total_paise"] or 0 for i in listed["items"]) == 2_269_000

        # Editing an already validated document moves it back to needs_review
        d2 = c.get(f"/api/v1/documents/{id2}").json()
        edited = c.post(
            f"/api/v1/documents/{id2}/revisions",
            json=_detail_to_save_payload(d2, change_note="Edit test", place_of_supply="Karnataka"),
        )
        assert edited.status_code == 200
        assert edited.json()["lifecycle_status"] == "needs_review"

        # DB integrity: zero approvals / deliveries created
        with c.app.state.db_manager.session_factory() as db:
            assert db.execute(select(func.count(Document.id))).scalar_one() == 4
            assert db.execute(select(func.count(DocumentRevision.id))).scalar_one() == 6
            assert db.execute(select(func.count(LineItem.id))).scalar_one() == 13
            assert db.execute(select(func.count(Approval.id))).scalar_one() == 0
            assert db.execute(select(func.count(Delivery.id))).scalar_one() == 0
            assert db.execute(select(func.count(ValidationResult.id))).scalar_one() > 0

        token = c.cookies.get(demo_settings.session_cookie_name)

    # Restart persistence check
    app2 = create_app(demo_settings)
    with TestClient(app2) as c2:
        c2.cookies.set(demo_settings.session_cookie_name, token)
        assert len(c2.get(f"/api/v1/documents/{id1}/revisions").json()) == 2


def test_semantic_duplicate_invoice_and_unknown_manual_entry(demo_settings: Settings) -> None:
    app = create_app(demo_settings)
    with TestClient(app) as c:
        _login(c, demo_settings.demo_user_email, demo_settings.demo_user_password)
        id1 = _upload_sample(c, "ABC_Invoice_001.pdf", "application/pdf")
        d1 = c.get(f"/api/v1/documents/{id1}").json()

        # Upload unknown PDF, manually classify as invoice with SAME supplier GSTIN & invoice number
        unknown_pdf = b"%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\nsem-dup-test\n%%EOF\n"
        up = c.post(
            "/api/v1/documents/upload",
            files=[("files", ("copy_scan.pdf", unknown_pdf, "application/pdf"))],
        )
        id_dup = up.json()["items"][0]["document_id"]

        # Before manual entry, unknown document fails with MANUAL_ENTRY_REQUIRED
        v_unk = c.post(f"/api/v1/documents/{id_dup}/validate", json={"expected_revision_number": 1})
        assert v_unk.json()["findings"][0]["code"] == "MANUAL_ENTRY_REQUIRED"

        # Save manual entry matching ABC/2026/001 -> DUPLICATE_INVOICE blocking error
        d_unk = c.get(f"/api/v1/documents/{id_dup}").json()
        manual_payload = _detail_to_save_payload(
            d1,
            expected_revision_number=d_unk["current_revision"],
            grand_total_paise=1_180_000,
        )
        assert c.post(f"/api/v1/documents/{id_dup}/revisions", json=manual_payload).status_code == 200
        v_dup = c.post(f"/api/v1/documents/{id_dup}/validate", json={"expected_revision_number": 2})
        codes = {f["code"] for f in v_dup.json()["findings"]}
        assert "DUPLICATE_INVOICE" in codes
        assert v_dup.json()["lifecycle_status"] == "needs_review"


def test_cross_company_and_csrf_protection_on_review_endpoints(demo_settings: Settings) -> None:
    app = create_app(demo_settings)
    with TestClient(app) as c:
        _login(c, demo_settings.demo_user_email, demo_settings.demo_user_password)
        doc_id = _upload_sample(c, "ABC_Invoice_001.pdf", "application/pdf")

        # Cross-origin validate rejected
        assert (
            c.post(
                f"/api/v1/documents/{doc_id}/validate",
                json={"expected_revision_number": 1},
                headers={"Origin": "https://evil.example"},
            ).status_code
            == 403
        )

        # Second company cannot access revisions or validate
        with c.app.state.db_manager.session_factory() as db:
            other = Company(name="Second Co")
            db.add(other)
            db.flush()
            db.add(
                User(
                    company_id=other.id,
                    name="Second",
                    email="second@example.com",
                    password_hash=hash_password("pw123456"),
                    role="reviewer",
                )
            )
            db.commit()

        c2 = TestClient(app)
        _login(c2, "second@example.com", "pw123456")
        assert c2.get(f"/api/v1/documents/{doc_id}/revisions").status_code == 404
        assert (
            c2.post(f"/api/v1/documents/{doc_id}/validate", json={"expected_revision_number": 1}).status_code
            == 404
        )


def test_phase15_migration_is_idempotent(isolated_settings: Settings) -> None:
    manager = DatabaseManager(isolated_settings)
    try:
        init_db(manager.engine)
        init_db(manager.engine)
    finally:
        manager.dispose()
