from __future__ import annotations

from datetime import timedelta
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.core.config import Settings
from app.core.security import digest_session_token, hash_password, verify_password
from app.db.base import utc_now
from app.db.init_db import init_db
from app.db.session import DatabaseManager
from app.main import create_app
from app.models import (
    Approval,
    Company,
    Delivery,
    Document,
    DocumentLifecycleStatus,
    DocumentType,
    LearnedMapping,
    User,
    UserSession,
    WorkspaceSettings,
)
from app.services.demo_init import initialize_demo_workspace


def test_demo_workspace_initialization_and_idempotency(demo_settings: Settings) -> None:
    manager = DatabaseManager(demo_settings)
    try:
        init_db(manager.engine)
        with manager.session_factory() as session:
            first = initialize_demo_workspace(session, demo_settings)
            assert first is not None
            company1, user1 = first
            company_id, user_id = company1.id, user1.id
            pw_hash_1 = user1.password_hash

            # Change settings to prove repeated init does not overwrite preferences
            ws = session.execute(
                select(WorkspaceSettings).where(WorkspaceSettings.company_id == company_id)
            ).scalar_one()
            ws.date_format = "YYYY-MM-DD"
            session.commit()

        with manager.session_factory() as session:
            second = initialize_demo_workspace(session, demo_settings)
            assert second is not None
            company2, user2 = second
            assert company2.id == company_id
            assert user2.id == user_id
            assert user2.password_hash == pw_hash_1
            assert user2.password_hash != demo_settings.demo_user_password
            assert user2.password_hash.startswith("scrypt$")
            assert user2.role == "administrator"

            assert session.execute(select(func.count(Company.id))).scalar_one() == 1
            assert session.execute(select(func.count(User.id))).scalar_one() == 1
            assert session.execute(select(func.count(WorkspaceSettings.id))).scalar_one() == 1
            ws_reloaded = session.execute(
                select(WorkspaceSettings).where(WorkspaceSettings.company_id == company_id)
            ).scalar_one()
            assert ws_reloaded.date_format == "YYYY-MM-DD"
            assert ws_reloaded.timezone == "Asia/Kolkata"
            assert ws_reloaded.currency == "INR"
    finally:
        manager.dispose()


def test_demo_disabled_in_production(tmp_path: Path) -> None:
    prod_settings = Settings(
        app_env="production",
        demo_mode=True,
        data_dir=tmp_path / "prod",
        upload_dir=tmp_path / "prod/uploads",
        export_dir=tmp_path / "prod/exports",
        database_url=f"sqlite:///{(tmp_path / 'prod/prod.db').as_posix()}",
    )
    assert prod_settings.demo_enabled is False
    manager = DatabaseManager(prod_settings)
    try:
        init_db(manager.engine)
        with manager.session_factory() as session:
            assert initialize_demo_workspace(session, prod_settings) is None
            assert session.execute(select(func.count(Company.id))).scalar_one() == 0
            assert session.execute(select(func.count(User.id))).scalar_one() == 0
    finally:
        manager.dispose()


def test_scrypt_password_hashing_and_verification() -> None:
    pw_hash = hash_password("demo1234")
    assert pw_hash.startswith("scrypt$")
    assert "demo1234" not in pw_hash
    assert verify_password("demo1234", pw_hash) is True
    assert verify_password("wrong", pw_hash) is False
    assert verify_password("", pw_hash) is False
    assert verify_password("demo1234", "invalid-format") is False


def test_login_me_logout_and_replay_rejection(demo_client: TestClient, demo_settings: Settings) -> None:
    # Unauthenticated /me and protected endpoints return 401
    assert demo_client.get("/api/v1/auth/me").status_code == 401
    assert demo_client.get("/api/v1/workspace/summary").status_code == 401
    for path in (
        "/api/v1/documents",
        "/api/v1/approvals",
        "/api/v1/deliveries",
        "/api/v1/mappings",
        "/api/v1/audit-events",
    ):
        assert demo_client.get(path).status_code == 401

    # Invalid email & invalid password return identical generic 401
    bad_email = demo_client.post(
        "/api/v1/auth/login",
        json={"email": "missing@example.com", "password": "wrong"},
    )
    bad_pw = demo_client.post(
        "/api/v1/auth/login",
        json={"email": demo_settings.demo_user_email, "password": "wrong"},
    )
    assert bad_email.status_code == 401
    assert bad_pw.status_code == 401
    assert bad_email.json() == bad_pw.json()

    # Valid login sets HttpOnly cookie and stores only SHA-256 digest in DB
    login_resp = demo_client.post(
        "/api/v1/auth/login",
        json={
            "email": demo_settings.demo_user_email.upper(),
            "password": demo_settings.demo_user_password,
        },
    )
    assert login_resp.status_code == 200
    body = login_resp.json()
    assert body["user"]["email"] == demo_settings.demo_user_email
    assert body["user"]["role"] == "administrator"
    assert body["company"]["name"] == demo_settings.demo_company_name
    assert "password" not in login_resp.text.lower()
    assert "token" not in login_resp.text.lower()

    set_cookie = login_resp.headers.get("set-cookie", "").lower()
    assert "httponly" in set_cookie
    assert "samesite=lax" in set_cookie
    assert "path=/" in set_cookie

    raw_token = demo_client.cookies.get(demo_settings.session_cookie_name)
    assert raw_token is not None

    with demo_client.app.state.db_manager.session_factory() as db:
        row = db.execute(select(UserSession)).scalar_one()
        assert row.token_digest != raw_token
        assert row.token_digest == digest_session_token(raw_token)

    # /auth/me succeeds with cookie
    me_resp = demo_client.get("/api/v1/auth/me")
    assert me_resp.status_code == 200
    assert me_resp.json() == body

    # Empty workspace summary and collections
    summary_resp = demo_client.get("/api/v1/workspace/summary")
    assert summary_resp.status_code == 200
    summary = summary_resp.json()
    assert all(val == 0 for val in summary.values())

    for path in (
        "/api/v1/documents",
        "/api/v1/approvals",
        "/api/v1/deliveries",
        "/api/v1/mappings",
    ):
        resp = demo_client.get(path)
        assert resp.status_code == 200
        payload = resp.json()
        assert payload["items"] == []
        assert payload["total"] == 0
        if path == "/api/v1/documents":
            assert payload["page"] == 1
            assert payload["status_counts"]["all"] == 0

    # Audit events contain the genuine login event only (no secrets/tokens)
    audit_resp = demo_client.get("/api/v1/audit-events")
    assert audit_resp.status_code == 200
    assert raw_token not in audit_resp.text
    assert audit_resp.json()["total"] == 1
    assert audit_resp.json()["items"][0]["action"] == "auth.login.succeeded"

    # Logout revokes session and clears cookie; repeated logout is safe
    logout1 = demo_client.post("/api/v1/auth/logout")
    assert logout1.status_code == 200
    logout2 = demo_client.post("/api/v1/auth/logout")
    assert logout2.status_code == 200

    # Replaying revoked token must return 401
    replay = demo_client.get(
        "/api/v1/auth/me",
        cookies={demo_settings.session_cookie_name: raw_token},
    )
    assert replay.status_code == 401


def test_expired_session_and_disabled_user_rejected(
    demo_client: TestClient, demo_settings: Settings
) -> None:
    login_resp = demo_client.post(
        "/api/v1/auth/login",
        json={
            "email": demo_settings.demo_user_email,
            "password": demo_settings.demo_user_password,
        },
    )
    assert login_resp.status_code == 200

    with demo_client.app.state.db_manager.session_factory() as db:
        sess = db.execute(select(UserSession)).scalar_one()
        sess.expires_at = utc_now() - timedelta(minutes=1)
        db.commit()
    assert demo_client.get("/api/v1/auth/me").status_code == 401

    # Restore expiry, disable user -> still rejected
    with demo_client.app.state.db_manager.session_factory() as db:
        sess = db.execute(select(UserSession)).scalar_one()
        sess.expires_at = utc_now() + timedelta(hours=1)
        user = db.get(User, sess.user_id)
        assert user is not None
        user.is_active = False
        db.commit()
    assert demo_client.get("/api/v1/auth/me").status_code == 401


def test_session_persists_across_app_restart(demo_settings: Settings) -> None:
    app1 = create_app(demo_settings)
    with TestClient(app1) as c1:
        r = c1.post(
            "/api/v1/auth/login",
            json={
                "email": demo_settings.demo_user_email,
                "password": demo_settings.demo_user_password,
            },
        )
        assert r.status_code == 200
        token = c1.cookies.get(demo_settings.session_cookie_name)
        assert token is not None

    app2 = create_app(demo_settings)
    with TestClient(app2) as c2:
        c2.cookies.set(demo_settings.session_cookie_name, token)
        r2 = c2.get("/api/v1/auth/me")
        assert r2.status_code == 200
        assert r2.json()["user"]["email"] == demo_settings.demo_user_email


def test_cross_origin_mutation_rejected(demo_client: TestClient, demo_settings: Settings) -> None:
    bad = demo_client.post(
        "/api/v1/auth/login",
        json={
            "email": demo_settings.demo_user_email,
            "password": demo_settings.demo_user_password,
        },
        headers={"Origin": "https://evil.example"},
    )
    assert bad.status_code == 403

    ok = demo_client.post(
        "/api/v1/auth/login",
        json={
            "email": demo_settings.demo_user_email,
            "password": demo_settings.demo_user_password,
        },
        headers={"Origin": "http://127.0.0.1:5173"},
    )
    assert ok.status_code == 200

    bad_logout = demo_client.post(
        "/api/v1/auth/logout",
        headers={"Origin": "https://evil.example"},
    )
    assert bad_logout.status_code == 403


def test_company_isolation_and_real_summary_counts(
    demo_client: TestClient, demo_settings: Settings
) -> None:
    login_resp = demo_client.post(
        "/api/v1/auth/login",
        json={
            "email": demo_settings.demo_user_email,
            "password": demo_settings.demo_user_password,
        },
    )
    assert login_resp.status_code == 200
    demo_company_id = login_resp.json()["company"]["id"]

    with demo_client.app.state.db_manager.session_factory() as db:
        other_co = Company(name="Other Corp")
        db.add(other_co)
        db.flush()
        other_user = User(
            company_id=other_co.id,
            name="Other",
            email="other@example.com",
            password_hash=hash_password("pass"),
            role="reviewer",
        )
        db.add(other_user)
        db.flush()
        # Add 1 doc for Other Corp
        db.add(
            Document(
                document_ref="INV-OTHER-1",
                company_id=other_co.id,
                uploaded_by_user_id=other_user.id,
                original_filename="other.pdf",
                storage_key="other/1.pdf",
                mime_type="application/pdf",
                file_size_bytes=100,
                file_sha256="9" * 64,
                document_type=DocumentType.INVOICE,
                lifecycle_status=DocumentLifecycleStatus.NEEDS_REVIEW,
                current_revision=0,
            )
        )
        # Add 1 doc for Demo Corp
        demo_user = db.execute(
            select(User).where(User.company_id == demo_company_id)
        ).scalar_one()
        db.add(
            Document(
                document_ref="INV-DEMO-1",
                company_id=demo_company_id,
                uploaded_by_user_id=demo_user.id,
                original_filename="demo.pdf",
                storage_key="demo/1.pdf",
                mime_type="application/pdf",
                file_size_bytes=200,
                file_sha256="8" * 64,
                document_type=DocumentType.INVOICE,
                lifecycle_status=DocumentLifecycleStatus.NEEDS_REVIEW,
                current_revision=0,
            )
        )
        db.commit()

    # Demo user sees ONLY Demo Corp's document
    docs_resp = demo_client.get("/api/v1/documents")
    assert docs_resp.status_code == 200
    assert docs_resp.json()["total"] == 1
    assert docs_resp.json()["items"][0]["document_ref"] == "INV-DEMO-1"

    summary_resp = demo_client.get("/api/v1/workspace/summary")
    assert summary_resp.status_code == 200
    assert summary_resp.json()["total_documents"] == 1
    assert summary_resp.json()["needs_review_documents"] == 1
