from __future__ import annotations

import hashlib
from concurrent.futures import ThreadPoolExecutor

from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.core.config import BACKEND_ROOT, Settings
from app.core.security import hash_password
from app.main import create_app
from app.models import Company, LearnedMapping, MappingUsage, User
from app.services.mapping_service import (
    is_synthetic_demo_gstin,
    normalize_gstin,
    normalize_supplier_name,
    resolve_vendor_identity,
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
    p = {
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
    p.update(overrides)
    return p


def _approve(c: TestClient, doc_id: str, rev_num: int, ack: bool = True) -> None:
    c.post(f"/api/v1/documents/{doc_id}/validate", json={"expected_revision_number": rev_num})
    req = c.post(
        f"/api/v1/documents/{doc_id}/approval-requests",
        json={"expected_revision_number": rev_num, "destination": "csv"},
    )
    assert req.status_code == 200
    codes = [w["code"] for w in req.json()["warnings"]]
    ok = c.post(
        f"/api/v1/approvals/{req.json()['id']}/approve",
        json={
            "expected_revision_number": rev_num,
            "acknowledge_warnings": bool(codes) and ack,
            "acknowledged_warning_codes": codes if ack else [],
        },
    )
    assert ok.status_code == 200


def test_deterministic_vendor_identity_normalization() -> None:
    assert normalize_gstin("  29demo 1111b1z1 ") == "29DEMO1111B1Z1"
    assert normalize_gstin("   ") is None
    assert normalize_supplier_name("  abc   industrial   supplies ") == "ABC INDUSTRIAL SUPPLIES"
    assert is_synthetic_demo_gstin("29DEMO1111B1Z1") is True
    assert is_synthetic_demo_gstin("29ABCDE1234F1Z5") is False

    assert resolve_vendor_identity("ABC Industrial Supplies", "29DEMO1111B1Z1") == (
        "gstin:29DEMO1111B1Z1",
        "exact_gstin",
    )
    assert resolve_vendor_identity("Office Mart", None) == (
        "name:OFFICE MART",
        "normalized_name",
    )
    assert resolve_vendor_identity(None, None) == (None, "none")


def test_full_vendor_mapping_workflow_reuse_and_restart(demo_settings: Settings) -> None:
    app1 = create_app(demo_settings)
    with TestClient(app1) as c:
        _login(c, demo_settings.demo_user_email, demo_settings.demo_user_password)
        assert c.get("/api/v1/mappings").json()["total"] == 0

        # 1. ABC Invoice 001: upload & suggestion lookup creates NO mapping
        id1 = _upload(c, "ABC_Invoice_001.pdf", "application/pdf")
        s1 = c.get(f"/api/v1/documents/{id1}/mapping-suggestions").json()
        assert s1["mapping_status"] == "no_mapping"
        assert s1["is_synthetic_gstin"] is True
        assert c.get("/api/v1/mappings").json()["total"] == 0

        # Fix ₹500 mismatch -> rev 2
        d1 = c.get(f"/api/v1/documents/{id1}").json()
        c.post(
            f"/api/v1/documents/{id1}/revisions",
            json=_save_payload(d1, grand_total_paise=1_180_000),
        )

        # Reject invalid ledger & stale revision & stock_item type
        assert (
            c.post(
                f"/api/v1/documents/{id1}/mapping-confirmations",
                json={"expected_revision_number": 1, "mapping_type": "vendor", "target_ledger": "Safety Purchases"},
            ).status_code
            == 409
        )
        assert (
            c.post(
                f"/api/v1/documents/{id1}/mapping-confirmations",
                json={"expected_revision_number": 2, "mapping_type": "stock_item", "target_ledger": "Gloves"},
            ).status_code
            == 400
        )
        assert (
            c.post(
                f"/api/v1/documents/{id1}/mapping-confirmations",
                json={"expected_revision_number": 2, "mapping_type": "vendor", "target_ledger": "   "},
            ).status_code
            == 400
        )

        # Explicit human confirmation on rev 2 -> mapping created, usage = 1
        conf1 = c.post(
            f"/api/v1/documents/{id1}/mapping-confirmations",
            json={
                "expected_revision_number": 2,
                "mapping_type": "vendor",
                "target_ledger": "Safety Supplies Purchases",
            },
        )
        assert conf1.status_code == 200, conf1.text
        m_id = conf1.json()["mapping"]["id"]
        assert conf1.json()["created_mapping"] is True
        assert conf1.json()["recorded_new_usage"] is True
        assert conf1.json()["mapping"]["usage_count"] == 1

        # Repeat confirmation on SAME document does NOT inflate usage_count
        conf1_rep = c.post(
            f"/api/v1/documents/{id1}/mapping-confirmations",
            json={
                "expected_revision_number": 2,
                "mapping_type": "vendor",
                "target_ledger": "Safety Supplies Purchases",
            },
        ).json()
        assert conf1_rep["recorded_new_usage"] is False
        assert conf1_rep["mapping"]["usage_count"] == 1

        # 2. ABC Invoice 003 (same supplier GSTIN 29DEMO1111B1Z1) receives suggestion
        id3 = _upload(c, "ABC_Invoice_003.pdf", "application/pdf")
        s3 = c.get(f"/api/v1/documents/{id3}/mapping-suggestions").json()
        assert s3["mapping_status"] == "suggested"
        assert s3["match_method"] == "exact_gstin"
        assert s3["existing_mapping_id"] == m_id
        assert s3["suggested_ledger"] == "Safety Supplies Purchases"
        assert s3["confirmation_required"] is True
        # Suggestion retrieval alone does NOT increase usage
        assert s3["usage_count"] == 1

        # Confirm on ABC 003 -> usage = 2, no duplicate mapping
        conf3 = c.post(
            f"/api/v1/documents/{id3}/mapping-confirmations",
            json={
                "expected_revision_number": 1,
                "mapping_type": "vendor",
                "target_ledger": "Safety Supplies Purchases",
                "existing_mapping_id": m_id,
            },
        ).json()
        assert conf3["created_mapping"] is False
        assert conf3["recorded_new_usage"] is True
        assert conf3["mapping"]["usage_count"] == 2
        assert c.get("/api/v1/mappings").json()["total"] == 1

        # 3. Different supplier (Metro) & Receipt do NOT receive ABC mapping
        id2 = _upload(c, "Metro_Invoice_002.pdf", "application/pdf")
        id4 = _upload(c, "Office_Receipt.jpg", "image/jpeg")
        assert c.get(f"/api/v1/documents/{id2}/mapping-suggestions").json()["mapping_status"] == "no_mapping"
        assert c.get(f"/api/v1/documents/{id4}/mapping-suggestions").json()["mapping_status"] == "no_mapping"

        # Approve & export all four (total 2269000 paise)
        _approve(c, id1, 2)
        _approve(c, id2, 1)
        _approve(c, id3, 1)
        _approve(c, id4, 1, ack=False)
        exp = c.post(
            "/api/v1/deliveries/exports",
            json={
                "destination": "csv",
                "documents": [
                    {"document_id": id1, "expected_revision_number": 2},
                    {"document_id": id2, "expected_revision_number": 1},
                    {"document_id": id3, "expected_revision_number": 1},
                    {"document_id": id4, "expected_revision_number": 1},
                ],
            },
        )
        assert exp.status_code == 200
        zip_art = [a for a in exp.json()["artifacts"] if a["artifact_type"] == "bundle_zip"][0]
        zip_sha = hashlib.sha256(c.get(zip_art["download_url"]).content).hexdigest()

        # Mapping correction does NOT alter historical export artifact or stale-check bypass
        assert (
            c.patch(
                f"/api/v1/mappings/{m_id}",
                json={"expected_version": 99, "target_ledger": "Bad Version"},
            ).status_code
            == 409
        )
        patched = c.patch(
            f"/api/v1/mappings/{m_id}",
            json={"expected_version": 1, "target_ledger": "Industrial Safety Expenses"},
        )
        assert patched.status_code == 200
        assert patched.json()["version"] == 2
        assert hashlib.sha256(c.get(zip_art["download_url"]).content).hexdigest() == zip_sha

        token = c.cookies.get(demo_settings.session_cookie_name)

    # Restart persistence check
    app2 = create_app(demo_settings)
    with TestClient(app2) as c2:
        c2.cookies.set(demo_settings.session_cookie_name, token)
        det = c2.get(f"/api/v1/mappings/{m_id}").json()
        assert det["target_name"] == "Industrial Safety Expenses"
        assert det["usage_count"] == 2
        assert len(det["usages"]) == 2
        assert c2.get("/api/v1/workspace/summary").json()["learned_mappings"] == 1


def test_mapping_deactivation_company_isolation_and_concurrency(demo_settings: Settings) -> None:
    app = create_app(demo_settings)
    with TestClient(app) as c:
        _login(c, demo_settings.demo_user_email, demo_settings.demo_user_password)
        id1 = _upload(c, "ABC_Invoice_001.pdf", "application/pdf")

        # Concurrent duplicate confirmations -> 1 mapping, usage = 1
        def _confirm(_: int):
            with TestClient(app) as cl:
                _login(cl, demo_settings.demo_user_email, demo_settings.demo_user_password)
                return cl.post(
                    f"/api/v1/documents/{id1}/mapping-confirmations",
                    json={
                        "expected_revision_number": 1,
                        "mapping_type": "vendor",
                        "target_ledger": "Safety Purchases",
                    },
                )

        with ThreadPoolExecutor(max_workers=2) as pool:
            responses = list(pool.map(_confirm, [0, 1]))
        assert all(r.status_code == 200 for r in responses)
        with c.app.state.db_manager.session_factory() as db:
            assert db.execute(select(func.count(LearnedMapping.id))).scalar_one() == 1
            assert db.execute(select(func.count(MappingUsage.id))).scalar_one() == 1
            m_row = db.execute(select(LearnedMapping)).scalar_one()
            m_id, m_ver = m_row.id, m_row.version
            assert m_row.usage_count == 1

        # Cross-company isolation
        with c.app.state.db_manager.session_factory() as db:
            other_co = Company(name="Mapping Isolated Co")
            db.add(other_co)
            db.flush()
            db.add(
                User(
                    company_id=other_co.id,
                    name="Other",
                    email="other-map@example.com",
                    password_hash=hash_password("pw123456"),
                    role="administrator",
                )
            )
            db.commit()
        c2 = TestClient(app)
        _login(c2, "other-map@example.com", "pw123456")
        assert c2.get("/api/v1/mappings").json()["total"] == 0
        assert c2.get(f"/api/v1/mappings/{m_id}").status_code == 404
        assert (
            c2.patch(
                f"/api/v1/mappings/{m_id}",
                json={"expected_version": m_ver, "target_ledger": "Hack"},
            ).status_code
            == 404
        )
        # Company B uploading same PDF gets NO mapping from Company A
        id_b = _upload(c2, "ABC_Invoice_001.pdf", "application/pdf")
        assert c2.get(f"/api/v1/documents/{id_b}/mapping-suggestions").json()["mapping_status"] == "no_mapping"

        # Deactivation hides mapping from future suggestions while preserving history
        deact = c.post(f"/api/v1/mappings/{m_id}/deactivate", json={"expected_version": m_ver})
        assert deact.status_code == 200
        assert deact.json()["is_active"] is False
        id3 = _upload(c, "ABC_Invoice_003.pdf", "application/pdf")
        assert c.get(f"/api/v1/documents/{id3}/mapping-suggestions").json()["mapping_status"] == "no_mapping"
