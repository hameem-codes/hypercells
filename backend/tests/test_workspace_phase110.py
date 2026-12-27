from __future__ import annotations

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.security import hash_password
from app.main import create_app
from app.models import Company, User


def _login(c: TestClient, email: str, password: str) -> None:
    assert c.post("/api/v1/auth/login", json={"email": email, "password": password}).status_code == 200


def test_integrations_settings_account_and_evaluation_phase110(demo_settings: Settings) -> None:
    app1 = create_app(demo_settings)
    with TestClient(app1) as c:
        _login(c, demo_settings.demo_user_email, demo_settings.demo_user_password)

        # 1. Integrations capability status
        integ = c.get("/api/v1/integrations")
        assert integ.status_code == 200
        by_id = {i["id"]: i for i in integ.json()["integrations"]}
        assert by_id["csv_export"]["available"] is True
        assert by_id["csv_export"]["status"] == "available"
        assert by_id["rest_api"]["available"] is True
        assert by_id["tally"]["available"] is False
        assert by_id["tally"]["status"] == "disconnected"
        assert by_id["mcp"]["available"] is False
        assert by_id["extraction_provider"]["status"] == "simulated"

        # 2. Settings validation & persistence
        s0 = c.get("/api/v1/workspace/settings").json()
        assert s0["currency"] == "INR"
        assert c.patch("/api/v1/workspace/settings", json={"company_name": "   "}).status_code == 400
        assert c.patch("/api/v1/workspace/settings", json={"timezone": "Mars/Olympus"}).status_code == 400
        assert c.patch("/api/v1/workspace/settings", json={"date_format": "BAD"}).status_code == 400
        assert c.patch("/api/v1/workspace/settings", json={"currency": "USD"}).status_code == 400

        upd = c.patch(
            "/api/v1/workspace/settings",
            json={
                "company_name": "ABC Enterprises Updated",
                "timezone": "UTC",
                "date_format": "YYYY-MM-DD",
                "currency": "INR",
            },
        )
        assert upd.status_code == 200, upd.text
        assert upd.json()["company_name"] == "ABC Enterprises Updated"
        assert upd.json()["timezone"] == "UTC"
        assert upd.json()["date_format"] == "YYYY-MM-DD"

        # Settings audit event recorded
        aud_set = c.get("/api/v1/audit-events?action=settings.updated").json()
        assert aud_set["total"] == 1

        # 3. Account membership (real demo admin only, zero fake members)
        mem = c.get("/api/v1/workspace/members")
        assert mem.status_code == 200
        assert mem.json()["total"] == 1
        assert mem.json()["pending_invitations"] == 0
        assert mem.json()["items"][0]["email"] == demo_settings.demo_user_email
        assert "password_hash" not in mem.text

        # 4. Evaluation dataset & deterministic read-only verification
        ds = c.get("/api/v1/evaluation/dataset")
        assert ds.status_code == 200
        assert ds.json()["total_samples"] == 4
        assert ds.json()["invoice_count"] == 3
        assert ds.json()["receipt_count"] == 1
        assert ds.json()["ai_metrics"]["ocr_accuracy"] is None

        ev = c.post("/api/v1/evaluation/verify")
        assert ev.status_code == 200, ev.text
        ev_data = ev.json()
        assert ev_data["overall_result"] == "passed"
        assert ev_data["failed_count"] == 0
        assert ev_data["passed_count"] >= 7
        assert ev_data["ai_metrics"]["ocr_accuracy"] is None

        # Evaluation does NOT create any operational financial records
        summ = c.get("/api/v1/workspace/summary").json()
        assert summ["total_documents"] == 0
        assert summ["deliveries"] == 0
        assert summ["learned_mappings"] == 0

        token = c.cookies.get(demo_settings.session_cookie_name)

    # Restart persistence of settings
    app2 = create_app(demo_settings)
    with TestClient(app2) as c2:
        c2.cookies.set(demo_settings.session_cookie_name, token)
        s_after = c2.get("/api/v1/workspace/settings").json()
        assert s_after["company_name"] == "ABC Enterprises Updated"
        assert s_after["timezone"] == "UTC"
        assert s_after["date_format"] == "YYYY-MM-DD"


def test_settings_admin_authorization_and_company_isolation(demo_settings: Settings) -> None:
    app = create_app(demo_settings)
    with TestClient(app) as c:
        _login(c, demo_settings.demo_user_email, demo_settings.demo_user_password)
        with c.app.state.db_manager.session_factory() as db:
            other_co = Company(name="Settings Isolated Co")
            db.add(other_co)
            db.flush()
            db.add(
                User(
                    company_id=other_co.id,
                    name="Viewer User",
                    email="viewer@example.com",
                    password_hash=hash_password("pw123456"),
                    role="viewer",
                )
            )
            db.commit()

        c2 = TestClient(app)
        _login(c2, "viewer@example.com", "pw123456")
        assert c2.get("/api/v1/workspace/members").json()["total"] == 1
        assert c2.get("/api/v1/workspace/members").json()["items"][0]["email"] == "viewer@example.com"
        # Non-admin viewer cannot patch settings
        assert (
            c2.patch("/api/v1/workspace/settings", json={"company_name": "Hack"}).status_code
            == 403
        )
