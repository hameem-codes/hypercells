from __future__ import annotations

from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.core.config import BACKEND_ROOT, Settings
from app.core.security import hash_password
from app.main import create_app
from app.models import (
    Approval,
    ApprovalStatus,
    Company,
    Delivery,
    Document,
    DocumentRevision,
    User,
)
from app.services.approval_service import (
    ApprovalError,
    approve_request,
    assert_export_authorized,
)
from app.services.validation.engine import _indian_financial_year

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


def test_indian_financial_year_helper() -> None:
    assert _indian_financial_year(date(2026, 4, 1)) == 2026
    assert _indian_financial_year(date(2027, 3, 31)) == 2026
    assert _indian_financial_year(date(2027, 4, 1)) == 2027
    assert _indian_financial_year(None) is None


def test_full_four_document_approval_return_resubmit_and_guard(demo_settings: Settings) -> None:
    app1 = create_app(demo_settings)
    with TestClient(app1) as c:
        _login(c, demo_settings.demo_user_email, demo_settings.demo_user_password)

        id1 = _upload(c, "ABC_Invoice_001.pdf", "application/pdf")
        id2 = _upload(c, "Metro_Invoice_002.pdf", "application/pdf")
        id3 = _upload(c, "ABC_Invoice_003.pdf", "application/pdf")
        id4 = _upload(c, "Office_Receipt.jpg", "image/jpeg")

        # Validate ABC 001 rev 1 -> fails -> approval request rejected
        v1 = c.post(f"/api/v1/documents/{id1}/validate", json={"expected_revision_number": 1}).json()
        assert v1["validation"]["outcome"] == "failed"
        assert (
            c.post(
                f"/api/v1/documents/{id1}/approval-requests",
                json={"expected_revision_number": 1, "destination": "csv"},
            ).status_code
            == 409
        )

        # Unsupported destination (tally) rejected
        d1 = c.get(f"/api/v1/documents/{id1}").json()
        c.post(f"/api/v1/documents/{id1}/revisions", json=_save_payload(d1, grand_total_paise=1_180_000))
        v2 = c.post(f"/api/v1/documents/{id1}/validate", json={"expected_revision_number": 2}).json()
        assert (
            c.post(
                f"/api/v1/documents/{id1}/approval-requests",
                json={"expected_revision_number": 2, "destination": "tally"},
            ).status_code
            == 400
        )

        # Request CSV approval for ABC 001 rev 2 (idempotent repeat returns same ID)
        req1 = c.post(
            f"/api/v1/documents/{id1}/approval-requests",
            json={
                "expected_revision_number": 2,
                "destination": "csv",
                "expected_validation_run_id": v2["validation"]["run_id"],
            },
        )
        assert req1.status_code == 200
        appr1_id = req1.json()["id"]
        req1_dup = c.post(
            f"/api/v1/documents/{id1}/approval-requests",
            json={"expected_revision_number": 2, "destination": "csv"},
        )
        assert req1_dup.status_code == 200
        assert req1_dup.json()["id"] == appr1_id

        # Approve WITHOUT acknowledging warning -> rejected (400)
        assert (
            c.post(
                f"/api/v1/approvals/{appr1_id}/approve",
                json={"expected_revision_number": 2, "acknowledge_warnings": False},
            ).status_code
            == 400
        )

        # Approve WITH acknowledgement -> succeeds
        ok1 = c.post(
            f"/api/v1/approvals/{appr1_id}/approve",
            json={
                "expected_revision_number": 2,
                "expected_validation_run_id": v2["validation"]["run_id"],
                "acknowledge_warnings": True,
                "acknowledged_warning_codes": ["DEMO_GSTIN_UNVERIFIED"],
            },
        )
        assert ok1.status_code == 200
        assert ok1.json()["approval_status"] == "approved"
        assert ok1.json()["document_lifecycle_status"] == "approved"
        assert ok1.json()["is_export_authorized"] is True

        # Metro: validate -> request -> return (blank rejected, valid accepted) -> revalidate -> resubmit -> approve
        mv = c.post(f"/api/v1/documents/{id2}/validate", json={"expected_revision_number": 1}).json()
        mr = c.post(
            f"/api/v1/documents/{id2}/approval-requests",
            json={"expected_revision_number": 1, "destination": "csv"},
        ).json()
        assert (
            c.post(
                f"/api/v1/approvals/{mr['id']}/return",
                json={"expected_revision_number": 1, "reason": "   "},
            ).status_code
            == 400
        )
        m_ret = c.post(
            f"/api/v1/approvals/{mr['id']}/return",
            json={"expected_revision_number": 1, "reason": "Verify interstate invoice date."},
        )
        assert m_ret.status_code == 200
        assert m_ret.json()["approval_status"] == "returned"
        assert m_ret.json()["document_lifecycle_status"] == "needs_review"

        # Returned request cannot be approved
        assert (
            c.post(
                f"/api/v1/approvals/{mr['id']}/approve",
                json={"expected_revision_number": 1, "acknowledge_warnings": True},
            ).status_code
            == 409
        )

        # Revalidate and resubmit -> new approval ID -> approve
        mv2 = c.post(f"/api/v1/documents/{id2}/validate", json={"expected_revision_number": 1}).json()
        mr2 = c.post(
            f"/api/v1/documents/{id2}/approval-requests",
            json={
                "expected_revision_number": 1,
                "destination": "csv",
                "expected_validation_run_id": mv2["validation"]["run_id"],
            },
        ).json()
        assert mr2["id"] != mr["id"]
        assert (
            c.post(
                f"/api/v1/approvals/{mr2['id']}/approve",
                json={
                    "expected_revision_number": 1,
                    "acknowledge_warnings": True,
                    "acknowledged_warning_codes": ["DEMO_GSTIN_UNVERIFIED"],
                },
            ).status_code
            == 200
        )

        # ABC 003: validate -> request -> approve (with warning ack)
        c.post(f"/api/v1/documents/{id3}/validate", json={"expected_revision_number": 1})
        ar3 = c.post(
            f"/api/v1/documents/{id3}/approval-requests",
            json={"expected_revision_number": 1, "destination": "csv"},
        ).json()
        assert (
            c.post(
                f"/api/v1/approvals/{ar3['id']}/approve",
                json={
                    "expected_revision_number": 1,
                    "acknowledge_warnings": True,
                    "acknowledged_warning_codes": ["DEMO_GSTIN_UNVERIFIED"],
                },
            ).status_code
            == 200
        )

        # Office Receipt: validate -> request -> approve WITHOUT warning ack!
        c.post(f"/api/v1/documents/{id4}/validate", json={"expected_revision_number": 1})
        ar4 = c.post(
            f"/api/v1/documents/{id4}/approval-requests",
            json={"expected_revision_number": 1, "destination": "csv"},
        ).json()
        ok4 = c.post(
            f"/api/v1/approvals/{ar4['id']}/approve",
            json={"expected_revision_number": 1, "acknowledge_warnings": False},
        )
        assert ok4.status_code == 200
        assert ok4.json()["is_export_authorized"] is True

        # Export authorization guard verification
        with c.app.state.db_manager.session_factory() as db:
            assert db.execute(select(func.count(Approval.id))).scalar_one() == 5
            assert db.execute(select(func.count(Delivery.id))).scalar_one() == 0

            company_id = db.execute(select(Company.id)).scalar_one()
            for doc_id in (id1, id2, id3, id4):
                doc = db.get(Document, doc_id)
                assert doc is not None
                rev = db.execute(
                    select(DocumentRevision).where(
                        DocumentRevision.document_id == doc_id,
                        DocumentRevision.revision_number == doc.current_revision,
                    )
                ).scalar_one()
                auth_res = assert_export_authorized(
                    db=db,
                    company_id=company_id,
                    document_id=doc_id,
                    revision_id=rev.id,
                    destination="csv",
                )
                assert auth_res.approval.approval_status == ApprovalStatus.APPROVED

                # Reject Tally
                with pytest.raises(ApprovalError):
                    assert_export_authorized(
                        db=db,
                        company_id=company_id,
                        document_id=doc_id,
                        revision_id=rev.id,
                        destination="tally",
                    )

        token = c.cookies.get(demo_settings.session_cookie_name)

    # Restart persistence check
    app2 = create_app(demo_settings)
    with TestClient(app2) as c2:
        c2.cookies.set(demo_settings.session_cookie_name, token)
        listed = c2.get("/api/v1/approvals?approval_status=approved").json()
        assert listed["total"] == 4
        assert c2.get("/api/v1/approvals?approval_status=returned").json()["total"] == 1
        assert c2.get("/api/v1/approvals?approval_status=pending").json()["total"] == 0


def test_editing_pending_and_approved_revisions_invalidates_authorization(demo_settings: Settings) -> None:
    app = create_app(demo_settings)
    with TestClient(app) as c:
        _login(c, demo_settings.demo_user_email, demo_settings.demo_user_password)

        # Scenario A: Pending request superseded by edit
        doc_id = _upload(c, "Office_Receipt.jpg", "image/jpeg")
        c.post(f"/api/v1/documents/{doc_id}/validate", json={"expected_revision_number": 1})
        req = c.post(
            f"/api/v1/documents/{doc_id}/approval-requests",
            json={"expected_revision_number": 1, "destination": "csv"},
        ).json()
        detail = c.get(f"/api/v1/documents/{doc_id}").json()
        c.post(
            f"/api/v1/documents/{doc_id}/revisions",
            json=_save_payload(detail, place_of_supply="Karnataka"),
        )
        sup = c.get(f"/api/v1/approvals/{req['id']}").json()
        assert sup["approval_status"] == "invalidated"
        assert (
            c.post(
                f"/api/v1/approvals/{req['id']}/approve",
                json={"expected_revision_number": 2},
            ).status_code
            == 409
        )

        # Scenario B: Approved request invalidated by edit while preserving historical approved decision
        c.post(f"/api/v1/documents/{doc_id}/validate", json={"expected_revision_number": 2})
        req2 = c.post(
            f"/api/v1/documents/{doc_id}/approval-requests",
            json={"expected_revision_number": 2, "destination": "csv"},
        ).json()
        c.post(
            f"/api/v1/approvals/{req2['id']}/approve",
            json={"expected_revision_number": 2},
        )
        detail2 = c.get(f"/api/v1/documents/{doc_id}").json()
        c.post(
            f"/api/v1/documents/{doc_id}/revisions",
            json=_save_payload(detail2, change_note="Post-approval edit", supplier_name="Office Mart Updated"),
        )
        hist = c.get(f"/api/v1/approvals/{req2['id']}").json()
        assert hist["approval_status"] == "approved"  # historical decision preserved!
        assert hist["invalidated_at"] is not None
        assert hist["is_export_authorized"] is False

        with c.app.state.db_manager.session_factory() as db:
            with pytest.raises(ApprovalError):
                assert_export_authorized(
                    db=db,
                    company_id=hist["company_id"],
                    document_id=doc_id,
                    revision_id=hist["document_revision_id"],
                    destination="csv",
                )


def test_self_approval_blocked_in_production_and_cross_company_isolation(demo_settings: Settings) -> None:
    app = create_app(demo_settings)
    with TestClient(app) as c:
        _login(c, demo_settings.demo_user_email, demo_settings.demo_user_password)
        doc_id = _upload(c, "Office_Receipt.jpg", "image/jpeg")
        c.post(f"/api/v1/documents/{doc_id}/validate", json={"expected_revision_number": 1})
        req = c.post(
            f"/api/v1/documents/{doc_id}/approval-requests",
            json={"expected_revision_number": 1, "destination": "csv"},
        ).json()

        # Production settings fail closed on self-approval
        prod_settings = demo_settings.model_copy(update={"app_env": "production", "demo_mode": False})
        with c.app.state.db_manager.session_factory() as db:
            appr = db.get(Approval, req["id"])
            user = db.execute(select(User)).scalar_one()
            assert appr is not None
            with pytest.raises(ApprovalError) as exc_info:
                approve_request(
                    db=db,
                    settings=prod_settings,
                    approval=appr,
                    actor=user,
                    expected_revision_number=1,
                )
            assert exc_info.value.code == "SELF_APPROVAL_FORBIDDEN"

        # Cross-company isolation
        with c.app.state.db_manager.session_factory() as db:
            other_co = Company(name="Isolated Co")
            db.add(other_co)
            db.flush()
            db.add(
                User(
                    company_id=other_co.id,
                    name="Other",
                    email="iso@example.com",
                    password_hash=hash_password("pw123456"),
                    role="administrator",
                )
            )
            db.commit()
        c2 = TestClient(app)
        _login(c2, "iso@example.com", "pw123456")
        assert c2.get("/api/v1/approvals").json()["total"] == 0
        assert c2.get(f"/api/v1/approvals/{req['id']}").status_code == 404
        assert (
            c2.post(
                f"/api/v1/approvals/{req['id']}/approve",
                json={"expected_revision_number": 1},
            ).status_code
            == 404
        )


def test_concurrent_approval_requests_and_approve_vs_return(demo_settings: Settings) -> None:
    """Actual multi-threaded concurrency tests for Phase 1.6 approval races."""
    from concurrent.futures import ThreadPoolExecutor

    app = create_app(demo_settings)
    with TestClient(app) as c:
        _login(c, demo_settings.demo_user_email, demo_settings.demo_user_password)
        doc_id = _upload(c, "Office_Receipt.jpg", "image/jpeg")
        v = c.post(f"/api/v1/documents/{doc_id}/validate", json={"expected_revision_number": 1}).json()
        assert v["validation"]["blocking_error_count"] == 0
        assert v["validation"]["warning_count"] == 0

        # Concurrent duplicate approval requests on the same validated revision
        def _req(_: int):
            with TestClient(app) as cl:
                _login(cl, demo_settings.demo_user_email, demo_settings.demo_user_password)
                return cl.post(
                    f"/api/v1/documents/{doc_id}/approval-requests",
                    json={"expected_revision_number": 1, "destination": "csv"},
                )

        with ThreadPoolExecutor(max_workers=2) as pool:
            res = list(pool.map(_req, [0, 1]))
        assert all(r.status_code == 200 for r in res)
        appr_id = res[0].json()["id"]
        assert all(r.json()["id"] == appr_id for r in res)

        # Concurrent approve vs return on the same pending request
        def _decide(action: str):
            with TestClient(app) as cl:
                _login(cl, demo_settings.demo_user_email, demo_settings.demo_user_password)
                if action == "approve":
                    return cl.post(
                        f"/api/v1/approvals/{appr_id}/approve",
                        json={"expected_revision_number": 1},
                    )
                return cl.post(
                    f"/api/v1/approvals/{appr_id}/return",
                    json={"expected_revision_number": 1, "reason": "Concurrent return check."},
                )

        with ThreadPoolExecutor(max_workers=2) as pool:
            decisions = list(pool.map(_decide, ["approve", "return"]))
        codes = sorted(r.status_code for r in decisions)
        assert codes == [200, 409], f"Expected [200, 409], got {codes}"
