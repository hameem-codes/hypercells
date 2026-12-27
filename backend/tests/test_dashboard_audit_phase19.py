from __future__ import annotations

from fastapi.testclient import TestClient

from app.core.config import BACKEND_ROOT, Settings
from app.core.security import hash_password
from app.main import create_app
from app.models import Company, User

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
    ).json()
    codes = [w["code"] for w in req["warnings"]]
    assert (
        c.post(
            f"/api/v1/approvals/{req['id']}/approve",
            json={
                "expected_revision_number": rev_num,
                "acknowledge_warnings": bool(codes) and ack,
                "acknowledged_warning_codes": codes if ack else [],
            },
        ).status_code
        == 200
    )


def test_dashboard_empty_lifecycle_financials_audit_and_restart(demo_settings: Settings) -> None:
    app1 = create_app(demo_settings)
    with TestClient(app1) as c:
        _login(c, demo_settings.demo_user_email, demo_settings.demo_user_password)

        # Empty baseline
        dash0 = c.get("/api/v1/workspace/dashboard?days=7").json()
        sum0 = c.get("/api/v1/workspace/summary").json()
        assert dash0["summary"] == sum0
        assert sum0["total_documents"] == 0
        assert sum(x["count"] for x in dash0["lifecycle_distribution"]) == 0
        assert dash0["financial_summary"]["exported_current_paise"] == 0
        assert dash0["needs_attention"] == []
        assert dash0["recent_documents"] == []
        assert len(dash0["activity_series"]) == 7
        assert dash0["available_processing_metrics"] is None

        # Full 4-doc workflow
        id1 = _upload(c, "ABC_Invoice_001.pdf", "application/pdf")
        c.post(f"/api/v1/documents/{id1}/validate", json={"expected_revision_number": 1})
        d1_attn = c.get("/api/v1/workspace/dashboard").json()
        assert d1_attn["summary"]["total_documents"] == 1
        assert d1_attn["summary"]["needs_review_documents"] == 1
        assert len(d1_attn["needs_attention"]) == 1
        assert d1_attn["needs_attention"][0]["document_id"] == id1

        d1 = c.get(f"/api/v1/documents/{id1}").json()
        c.post(
            f"/api/v1/documents/{id1}/revisions",
            json=_save_payload(d1, grand_total_paise=1_180_000),
        )
        c.post(
            f"/api/v1/documents/{id1}/mapping-confirmations",
            json={
                "expected_revision_number": 2,
                "mapping_type": "vendor",
                "target_ledger": "Safety Supplies Purchases",
            },
        )
        _approve(c, id1, 2)

        id3 = _upload(c, "ABC_Invoice_003.pdf", "application/pdf")
        c.post(
            f"/api/v1/documents/{id3}/mapping-confirmations",
            json={
                "expected_revision_number": 1,
                "mapping_type": "vendor",
                "target_ledger": "Safety Supplies Purchases",
            },
        )
        _approve(c, id3, 1)

        id2 = _upload(c, "Metro_Invoice_002.pdf", "application/pdf")
        id4 = _upload(c, "Office_Receipt.jpg", "image/jpeg")
        _approve(c, id2, 1)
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

        dash = c.get("/api/v1/workspace/dashboard?days=14").json()
        summ = c.get("/api/v1/workspace/summary").json()
        assert dash["summary"] == summ
        assert sum(x["count"] for x in dash["lifecycle_distribution"]) == 4
        assert summ["total_documents"] == 4
        assert summ["exported_documents"] == 4
        assert summ["approved_documents"] == 0
        assert summ["pending_approvals"] == 0
        assert summ["deliveries"] == 4
        assert summ["learned_mappings"] == 1
        assert dash["needs_attention"] == []

        fin = dash["financial_summary"]
        assert fin["currency"] == "INR"
        assert fin["exported_current_paise"] == 2_269_000
        assert fin["invoice_exported_current_paise"] == 2_124_000
        assert fin["receipt_exported_current_paise"] == 145_000
        assert fin["historical_delivered_paise"] == 2_269_000

        # Audit API filters, pagination, detail & sensitive metadata check
        ev_all = c.get("/api/v1/audit-events?page=1&page_size=5").json()
        assert ev_all["total"] >= 10
        assert len(ev_all["items"]) == 5
        ev_id = ev_all["items"][0]["id"]
        det = c.get(f"/api/v1/audit-events/{ev_id}")
        assert det.status_code == 200
        raw_text = str(ev_all)
        assert "password_hash" not in raw_text
        assert "demo1234" not in raw_text

        ev_exp = c.get("/api/v1/audit-events?entity_type=delivery&outcome=success").json()
        assert ev_exp["total"] == 4

        token = c.cookies.get(demo_settings.session_cookie_name)

    # Restart persistence
    app2 = create_app(demo_settings)
    with TestClient(app2) as c2:
        c2.cookies.set(demo_settings.session_cookie_name, token)
        dash_after = c2.get("/api/v1/workspace/dashboard").json()
        assert dash_after["financial_summary"]["exported_current_paise"] == 2_269_000
        assert dash_after["summary"]["learned_mappings"] == 1


def test_historical_vs_current_exported_and_company_isolation(demo_settings: Settings) -> None:
    app = create_app(demo_settings)
    with TestClient(app) as c:
        _login(c, demo_settings.demo_user_email, demo_settings.demo_user_password)
        doc_id = _upload(c, "Office_Receipt.jpg", "image/jpeg")
        _approve(c, doc_id, 1, ack=False)
        c.post(
            "/api/v1/deliveries/exports",
            json={
                "destination": "csv",
                "documents": [{"document_id": doc_id, "expected_revision_number": 1}],
            },
        )
        # Edit exported document -> rev 2 (needs_review); historical delivery remains 145000!
        d = c.get(f"/api/v1/documents/{doc_id}").json()
        c.post(
            f"/api/v1/documents/{doc_id}/revisions",
            json=_save_payload(d, supplier_name="Office Mart Updated"),
        )
        dash = c.get("/api/v1/workspace/dashboard").json()
        assert dash["summary"]["exported_documents"] == 0
        assert dash["summary"]["needs_review_documents"] == 1
        assert dash["summary"]["deliveries"] == 1
        assert dash["financial_summary"]["exported_current_paise"] == 0
        assert dash["financial_summary"]["historical_delivered_paise"] == 145_000

        ev_id = c.get("/api/v1/audit-events").json()["items"][0]["id"]

        # Cross-company isolation
        with c.app.state.db_manager.session_factory() as db:
            other_co = Company(name="Dashboard Isolated Co")
            db.add(other_co)
            db.flush()
            db.add(
                User(
                    company_id=other_co.id,
                    name="Other",
                    email="other-dash@example.com",
                    password_hash=hash_password("pw123456"),
                    role="administrator",
                )
            )
            db.commit()
        c2 = TestClient(app)
        _login(c2, "other-dash@example.com", "pw123456")
        d2 = c2.get("/api/v1/workspace/dashboard").json()
        assert d2["summary"]["total_documents"] == 0
        assert d2["financial_summary"]["historical_delivered_paise"] == 0
        assert c2.get(f"/api/v1/audit-events/{ev_id}").status_code == 404
