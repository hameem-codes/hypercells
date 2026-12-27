from __future__ import annotations

import csv
import hashlib
import io
import json
import zipfile
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.core.config import BACKEND_ROOT, Settings
from app.core.security import hash_password
from app.main import create_app
from app.models import Company, Delivery, Document, User
from app.services.export_service import (
    ExportError,
    create_csv_export,
    format_paise_decimal,
    format_quantity_scaled,
    format_tax_bps,
    sanitize_csv_text,
)

DEMO_DOCS = BACKEND_ROOT / "demo" / "documents"


def _login(c: TestClient, email: str, password: str) -> None:
    assert c.post("/api/v1/auth/login", json={"email": email, "password": password}).status_code == 200


def _upload(c: TestClient, fn: str, mime: str) -> str:
    r = c.post(
        "/api/v1/documents/upload",
        files=[("files", (fn, (DEMO_DOCS / fn).read_bytes(), mime))],
    )
    assert r.status_code == 200
    return r.json()["items"][0]["document_id"]


def _save_payload(detail: dict, **overrides) -> dict:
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
                k: li[k]
                for k in (
                    "line_position",
                    "description",
                    "hsn_sac",
                    "quantity_scaled",
                    "unit",
                    "unit_price_paise",
                    "discount_paise",
                    "taxable_amount_paise",
                    "tax_rate_bps",
                    "cgst_paise",
                    "sgst_paise",
                    "igst_paise",
                    "line_total_paise",
                )
            }
            for li in rev["line_items"]
        ],
    }
    payload.update(overrides)
    return payload


def _approve_doc(c: TestClient, doc_id: str, rev_num: int, ack_warnings: bool = True) -> str:
    c.post(f"/api/v1/documents/{doc_id}/validate", json={"expected_revision_number": rev_num})
    req = c.post(
        f"/api/v1/documents/{doc_id}/approval-requests",
        json={"expected_revision_number": rev_num, "destination": "csv"},
    )
    assert req.status_code == 200, req.text
    appr_id = req.json()["id"]
    warnings = req.json()["warnings"]
    codes = [w["code"] for w in warnings]
    ok = c.post(
        f"/api/v1/approvals/{appr_id}/approve",
        json={
            "expected_revision_number": rev_num,
            "acknowledge_warnings": bool(codes) and ack_warnings,
            "acknowledged_warning_codes": codes if ack_warnings else [],
        },
    )
    assert ok.status_code == 200, ok.text
    return appr_id


def test_exact_serialization_and_formula_injection_protection() -> None:
    assert format_paise_decimal(1_180_000) == "11800.00"
    assert format_paise_decimal(0) == "0.00"
    assert format_paise_decimal(None) == ""
    assert format_paise_decimal(-5000) == "-50.00"

    assert format_quantity_scaled(200_000) == "20"
    assert format_quantity_scaled(25_000) == "2.5"
    assert format_quantity_scaled(0) == "0"
    assert format_quantity_scaled(None) == ""

    assert format_tax_bps(1800) == "18.00"
    assert format_tax_bps(0) == "0.00"
    assert format_tax_bps(None) == ""

    assert sanitize_csv_text("=SUM(A1:A2)") == "'=SUM(A1:A2)"
    assert sanitize_csv_text("+1+1") == "'+1+1"
    assert sanitize_csv_text("-5") == "'-5"
    assert sanitize_csv_text("@cmd") == "'@cmd"
    assert sanitize_csv_text("ABC Industrial Supplies") == "ABC Industrial Supplies"
    assert sanitize_csv_text("Café & Sons, \"Pvt\" Ltd") == "Café & Sons, \"Pvt\" Ltd"
    assert sanitize_csv_text(None) == ""


def test_four_document_csv_export_idempotency_downloads_and_restart(demo_settings: Settings) -> None:
    app1 = create_app(demo_settings)
    with TestClient(app1) as c:
        _login(c, demo_settings.demo_user_email, demo_settings.demo_user_password)

        id1 = _upload(c, "ABC_Invoice_001.pdf", "application/pdf")
        id2 = _upload(c, "Metro_Invoice_002.pdf", "application/pdf")
        id3 = _upload(c, "ABC_Invoice_003.pdf", "application/pdf")
        id4 = _upload(c, "Office_Receipt.jpg", "image/jpeg")

        # Unapproved export rejected (all-or-nothing batch)
        assert (
            c.post(
                "/api/v1/deliveries/exports",
                json={
                    "destination": "csv",
                    "documents": [{"document_id": id1, "expected_revision_number": 1}],
                },
            ).status_code
            == 403
        )

        # Fix ABC 001 to rev 2 and approve all four
        d1 = c.get(f"/api/v1/documents/{id1}").json()
        assert (
            c.post(
                f"/api/v1/documents/{id1}/revisions",
                json=_save_payload(d1, grand_total_paise=1_180_000),
            ).status_code
            == 200
        )
        _approve_doc(c, id1, 2)
        _approve_doc(c, id2, 1)
        _approve_doc(c, id3, 1)
        _approve_doc(c, id4, 1, ack_warnings=False)

        # Unsupported destination rejected
        assert (
            c.post(
                "/api/v1/deliveries/exports",
                json={
                    "destination": "tally",
                    "documents": [{"document_id": id1, "expected_revision_number": 2}],
                },
            ).status_code
            == 400
        )

        # Batch export all 4
        payload = {
            "destination": "csv",
            "documents": [
                {"document_id": id1, "expected_revision_number": 2},
                {"document_id": id2, "expected_revision_number": 1},
                {"document_id": id3, "expected_revision_number": 1},
                {"document_id": id4, "expected_revision_number": 1},
            ],
        }
        exp = c.post("/api/v1/deliveries/exports", json=payload)
        assert exp.status_code == 200, exp.text
        exp_data = exp.json()
        assert exp_data["document_count"] == 4
        assert exp_data["reused_count"] == 0
        batch_id = exp_data["export_batch_id"]

        by_type = {a["artifact_type"]: a for a in exp_data["artifacts"]}
        assert set(by_type) == {
            "invoice_headers_csv",
            "invoice_line_items_csv",
            "receipts_csv",
            "manifest_json",
            "bundle_zip",
        }

        # Download & parse CSV artifacts
        def _dl(atype: str) -> bytes:
            art = by_type[atype]
            r = c.get(art["download_url"])
            assert r.status_code == 200
            assert r.headers["cache-control"] == "private, no-store"
            assert hashlib.sha256(r.content).hexdigest() == art["sha256"]
            return r.content

        inv_headers = list(csv.DictReader(io.StringIO(_dl("invoice_headers_csv").decode("utf-8"))))
        inv_lines = list(csv.DictReader(io.StringIO(_dl("invoice_line_items_csv").decode("utf-8"))))
        receipts = list(csv.DictReader(io.StringIO(_dl("receipts_csv").decode("utf-8"))))
        manifest = json.loads(_dl("manifest_json").decode("utf-8"))
        zip_bytes = _dl("bundle_zip")

        assert len(inv_headers) == 3
        assert len(inv_lines) == 6
        assert len(receipts) == 1
        assert len(manifest["documents"]) == 4

        # Verify exact totals (no floating-point)
        abc1_row = [r for r in inv_headers if r["invoice_number"] == "ABC/2026/001"][0]
        assert abc1_row["revision_number"] == "2"
        assert abc1_row["grand_total"] == "11800.00"

        inv_total = sum(int(round(float(r["grand_total"]) * 100)) for r in inv_headers)
        rec_total = sum(int(round(float(r["total_paid"]) * 100)) for r in receipts)
        assert inv_total == 2_124_000
        assert rec_total == 145_000
        assert inv_total + rec_total == 2_269_000

        # Unstated receipt GST remains blank
        assert receipts[0]["taxable_amount"] == ""
        assert receipts[0]["cgst"] == ""
        assert receipts[0]["sgst"] == ""
        assert receipts[0]["igst"] == ""

        # ZIP opens cleanly and contains expected entries
        with zipfile.ZipFile(io.BytesIO(zip_bytes), "r") as zf:
            assert "purchase_invoice_headers.csv" in zf.namelist()
            assert "purchase_invoice_line_items.csv" in zf.namelist()
            assert "receipts.csv" in zf.namelist()
            assert "manifest.json" in zf.namelist()

        # Idempotent repeat export does not create duplicate deliveries
        exp2 = c.post("/api/v1/deliveries/exports", json=payload)
        assert exp2.status_code == 200
        assert exp2.json()["export_batch_id"] == batch_id
        assert exp2.json()["reused_count"] == 4
        assert c.get("/api/v1/deliveries").json()["total"] == 4

        # Workspace counts accurate
        summary = c.get("/api/v1/workspace/summary").json()
        assert summary["exported_documents"] == 4
        assert summary["deliveries"] == 4

        token = c.cookies.get(demo_settings.session_cookie_name)

    # Restart persistence check
    app2 = create_app(demo_settings)
    with TestClient(app2) as c2:
        c2.cookies.set(demo_settings.session_cookie_name, token)
        listed = c2.get("/api/v1/deliveries").json()
        assert listed["total"] == 4
        zip_art = by_type["bundle_zip"]
        r_after = c2.get(zip_art["download_url"])
        assert r_after.status_code == 200
        assert hashlib.sha256(r_after.content).hexdigest() == zip_art["sha256"]


def test_stale_approval_historical_export_isolation_and_failure_cleanup(
    demo_settings: Settings,
) -> None:
    app = create_app(demo_settings)
    with TestClient(app) as c:
        _login(c, demo_settings.demo_user_email, demo_settings.demo_user_password)
        doc_id = _upload(c, "Office_Receipt.jpg", "image/jpeg")
        _approve_doc(c, doc_id, 1, ack_warnings=False)

        # Controlled generation failure does NOT mark document exported
        with c.app.state.db_manager.session_factory() as db:
            doc = db.get(Document, doc_id)
            user = db.execute(select(User)).scalar_one()

            def _boom(_storage, _key, _data):
                raise RuntimeError("disk full simulated")

            with pytest.raises(ExportError) as exc_info:
                create_csv_export(
                    db=db,
                    storage=c.app.state.storage,
                    company_id=doc.company_id,
                    actor=user,
                    destination="csv",
                    targets_in=[(doc_id, 1)],
                    _writer_override=_boom,
                )
            assert exc_info.value.code == "EXPORT_GENERATION_FAILED"
            db.refresh(doc)
            assert doc.lifecycle_status.value == "approved"
            assert db.execute(select(func.count(Delivery.id))).scalar_one() == 0

        # Succeed now
        ok_exp = c.post(
            "/api/v1/deliveries/exports",
            json={
                "destination": "csv",
                "documents": [{"document_id": doc_id, "expected_revision_number": 1}],
            },
        )
        assert ok_exp.status_code == 200
        deliv_id = ok_exp.json()["deliveries"][0]["delivery_id"]
        art = ok_exp.json()["artifacts"][0]

        # Edit document -> creates rev 2; historical delivery stays accessible, new rev rejected
        d = c.get(f"/api/v1/documents/{doc_id}").json()
        assert (
            c.post(
                f"/api/v1/documents/{doc_id}/revisions",
                json=_save_payload(d, supplier_name="Office Mart Revised"),
            ).status_code
            == 200
        )
        assert (
            c.post(
                "/api/v1/deliveries/exports",
                json={
                    "destination": "csv",
                    "documents": [{"document_id": doc_id, "expected_revision_number": 2}],
                },
            ).status_code
            == 403
        )
        hist = c.get(f"/api/v1/deliveries/{deliv_id}").json()
        assert hist["revision_number"] == 1
        assert hist["is_current_revision"] is False
        assert c.get(art["download_url"]).status_code == 200

        # Cross-company isolation on deliveries and artifact downloads
        with c.app.state.db_manager.session_factory() as db:
            other_co = Company(name="Export Isolated Co")
            db.add(other_co)
            db.flush()
            db.add(
                User(
                    company_id=other_co.id,
                    name="Other",
                    email="other-exp@example.com",
                    password_hash=hash_password("pw123456"),
                    role="administrator",
                )
            )
            db.commit()
        c2 = TestClient(app)
        _login(c2, "other-exp@example.com", "pw123456")
        assert c2.get("/api/v1/deliveries").json()["total"] == 0
        assert c2.get(f"/api/v1/deliveries/{deliv_id}").status_code == 404
        assert c2.get(art["download_url"]).status_code == 404


def test_concurrent_export_idempotency(demo_settings: Settings) -> None:
    app = create_app(demo_settings)
    with TestClient(app) as c:
        _login(c, demo_settings.demo_user_email, demo_settings.demo_user_password)
        doc_id = _upload(c, "Office_Receipt.jpg", "image/jpeg")
        _approve_doc(c, doc_id, 1, ack_warnings=False)

        def _exp(_: int):
            with TestClient(app) as cl:
                _login(cl, demo_settings.demo_user_email, demo_settings.demo_user_password)
                return cl.post(
                    "/api/v1/deliveries/exports",
                    json={
                        "destination": "csv",
                        "documents": [{"document_id": doc_id, "expected_revision_number": 1}],
                    },
                )

        with ThreadPoolExecutor(max_workers=2) as pool:
            responses = list(pool.map(_exp, [0, 1]))
        # Either both return 200 (one reused) or one wins 200 and one gets 409 conflict
        assert any(r.status_code == 200 for r in responses)
        assert all(r.status_code in (200, 409) for r in responses)
        with c.app.state.db_manager.session_factory() as db:
            assert db.execute(select(func.count(Delivery.id))).scalar_one() == 1
