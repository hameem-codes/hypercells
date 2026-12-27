from __future__ import annotations

import hashlib
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import inspect, select, text
from sqlalchemy.exc import IntegrityError

from app.core.config import Settings
from app.db.init_db import init_db
from app.db.session import DatabaseManager
from app.main import create_app
from app.models import (
    Approval,
    ApprovalStatus,
    AuditEvent,
    Company,
    Delivery,
    DeliveryDestination,
    DeliveryStatus,
    Document,
    DocumentLifecycleStatus,
    DocumentRevision,
    DocumentType,
    LearnedMapping,
    LineItem,
    MappingType,
    User,
    UserSession,
    ValidationResult,
    WorkspaceSettings,
)
from app.services.storage import LocalStorageService, StorageError

EXPECTED_TABLES = {
    "companies",
    "users",
    "user_sessions",
    "workspace_settings",
    "documents",
    "document_revisions",
    "line_items",
    "validation_results",
    "approvals",
    "deliveries",
    "learned_mappings",
    "audit_events",
}


def _create_company_and_user(session, name: str = "Acme Pvt Ltd", email: str = "user@example.com"):
    company = Company(name=name)
    session.add(company)
    session.flush()
    user = User(
        company_id=company.id,
        name="Test User",
        email=email,
        password_hash="not-a-real-hash",
        role="reviewer",
    )
    session.add(user)
    session.flush()
    return company, user


def _create_document(session, company: Company, user: User, ref: str = "INV-001", sha: str = "a" * 64):
    doc = Document(
        document_ref=ref,
        company_id=company.id,
        uploaded_by_user_id=user.id,
        original_filename="invoice.pdf",
        storage_key=f"{company.id}/{ref}.pdf",
        mime_type="application/pdf",
        file_size_bytes=1234,
        file_sha256=sha,
        document_type=DocumentType.INVOICE,
        lifecycle_status=DocumentLifecycleStatus.UPLOADED,
        current_revision=1,
    )
    session.add(doc)
    session.flush()
    return doc


def test_health_endpoint(client: TestClient) -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {
        "app_name": "Hypercells",
        "version": "0.1.0",
        "status": "ok",
    }


def test_ready_endpoint_healthy(client: TestClient) -> None:
    response = client.get("/api/v1/ready")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ready",
        "checks": {"database": "ok", "storage": "ok"},
    }


def test_ready_endpoint_returns_503_when_dependency_unavailable(client: TestClient) -> None:
    class FailingStorage:
        def check_available(self) -> bool:
            return False

    original_storage = client.app.state.storage
    client.app.state.storage = FailingStorage()
    try:
        response = client.get("/api/v1/ready")
    finally:
        client.app.state.storage = original_storage

    assert response.status_code == 503
    assert response.json() == {
        "status": "unavailable",
        "checks": {"database": "ok", "storage": "unavailable"},
    }


def test_meta_endpoint_accuracy_and_no_secrets(client: TestClient, isolated_settings: Settings) -> None:
    response = client.get("/api/v1/meta")
    assert response.status_code == 200
    body = response.json()
    assert body["version"] == "0.1.0"
    assert body["environment"] == "testing"
    assert body["demo_mode"] is False
    assert body["extraction_mode"] == "simulated"
    assert body["supported_document_types"] == ["invoice", "receipt"]
    assert body["features"] == {
        "authentication": True,
        "document_upload": False,
        "mock_extraction": False,
        "validation": False,
        "approvals": False,
        "csv_export": False,
        "learned_mappings": False,
        "tally_integration": False,
        "mcp_integration": False,
    }

    # Must not expose filesystem paths, DB URLs, or credentials
    raw = response.text
    assert str(isolated_settings.resolved_data_dir) not in raw
    assert "sqlite://" not in raw
    assert "password" not in raw.lower()
    assert "secret" not in raw.lower()


def test_database_initialization_and_empty_tables(isolated_settings: Settings) -> None:
    manager = DatabaseManager(isolated_settings)
    try:
        init_db(manager.engine)
        # Repeated initialization must be safe/idempotent
        init_db(manager.engine)

        table_names = set(inspect(manager.engine).get_table_names())
        assert EXPECTED_TABLES.issubset(table_names)

        with manager.session_factory() as session:
            for model in (
                Company,
                User,
                UserSession,
                WorkspaceSettings,
                Document,
                DocumentRevision,
                LineItem,
                ValidationResult,
                Approval,
                Delivery,
                LearnedMapping,
                AuditEvent,
            ):
                assert session.execute(select(model)).all() == []
    finally:
        manager.dispose()


def test_database_persistence_after_reconnect(isolated_settings: Settings) -> None:
    manager1 = DatabaseManager(isolated_settings)
    init_db(manager1.engine)
    with manager1.session_factory() as session:
        company = Company(name="Persisted Co")
        session.add(company)
        session.commit()
        company_id = company.id
    manager1.dispose()

    manager2 = DatabaseManager(isolated_settings)
    try:
        init_db(manager2.engine)
        with manager2.session_factory() as session:
            loaded = session.get(Company, company_id)
            assert loaded is not None
            assert loaded.name == "Persisted Co"
            assert loaded.created_at.tzinfo is not None
    finally:
        manager2.dispose()


def test_sqlite_foreign_keys_enforced(isolated_settings: Settings) -> None:
    manager = DatabaseManager(isolated_settings)
    try:
        init_db(manager.engine)
        with manager.session_factory() as session:
            pragma = session.execute(text("PRAGMA foreign_keys")).scalar_one()
            assert pragma == 1

            bad_user = User(
                company_id="non-existent-company",
                name="Orphan",
                email="orphan@example.com",
                password_hash="x",
                role="reviewer",
            )
            session.add(bad_user)
            with pytest.raises(IntegrityError):
                session.flush()
            session.rollback()
    finally:
        manager.dispose()


def test_duplicate_document_hash_constraint(isolated_settings: Settings) -> None:
    manager = DatabaseManager(isolated_settings)
    try:
        init_db(manager.engine)
        with manager.session_factory() as session:
            company, user = _create_company_and_user(session)
            _create_document(session, company, user, ref="INV-001", sha="f" * 64)
            dup = Document(
                document_ref="INV-002",
                company_id=company.id,
                uploaded_by_user_id=user.id,
                original_filename="dup.pdf",
                storage_key="dup.pdf",
                mime_type="application/pdf",
                file_size_bytes=500,
                file_sha256="f" * 64,
                document_type=DocumentType.INVOICE,
                lifecycle_status=DocumentLifecycleStatus.UPLOADED,
                current_revision=0,
            )
            session.add(dup)
            with pytest.raises(IntegrityError):
                session.flush()
            session.rollback()
    finally:
        manager.dispose()


def test_unique_document_revision_constraint(isolated_settings: Settings) -> None:
    manager = DatabaseManager(isolated_settings)
    try:
        init_db(manager.engine)
        with manager.session_factory() as session:
            company, user = _create_company_and_user(session)
            doc = _create_document(session, company, user)
            rev1 = DocumentRevision(
                company_id=company.id,
                document_id=doc.id,
                revision_number=1,
                created_by_user_id=user.id,
            )
            rev1_dup = DocumentRevision(
                company_id=company.id,
                document_id=doc.id,
                revision_number=1,
                created_by_user_id=user.id,
            )
            session.add(rev1)
            session.flush()
            session.add(rev1_dup)
            with pytest.raises(IntegrityError):
                session.flush()
            session.rollback()
    finally:
        manager.dispose()


def test_delivery_idempotency_and_exact_monetary_round_trip(isolated_settings: Settings) -> None:
    manager = DatabaseManager(isolated_settings)
    try:
        init_db(manager.engine)
        with manager.session_factory() as session:
            company, user = _create_company_and_user(session)
            doc = _create_document(session, company, user)
            rev = DocumentRevision(
                company_id=company.id,
                document_id=doc.id,
                revision_number=1,
                currency="INR",
                taxable_amount_paise=1_000_033,  # ₹10,000.33
                cgst_paise=90_003,
                sgst_paise=90_003,
                igst_paise=0,
                other_charges_paise=0,
                grand_total_paise=1_180_039,  # ₹11,800.39
                created_by_user_id=user.id,
            )
            session.add(rev)
            session.flush()

            item = LineItem(
                document_revision_id=rev.id,
                line_position=1,
                description="Precision item",
                quantity_scaled=25_000,  # 2.5000 units
                unit="pcs",
                unit_price_paise=400_013,
                taxable_amount_paise=1_000_033,
                tax_rate_bps=1800,  # 18.00%
                cgst_paise=90_003,
                sgst_paise=90_003,
                igst_paise=0,
                line_total_paise=1_180_039,
            )
            session.add(item)

            approval = Approval(
                company_id=company.id,
                document_id=doc.id,
                document_revision_id=rev.id,
                requested_by_user_id=user.id,
                approval_status=ApprovalStatus.APPROVED,
                decided_by_user_id=user.id,
                authorized_destination=DeliveryDestination.CSV,
            )
            session.add(approval)
            session.flush()

            d1 = Delivery(
                company_id=company.id,
                document_id=doc.id,
                document_revision_id=rev.id,
                approval_id=approval.id,
                destination=DeliveryDestination.CSV,
                delivery_status=DeliveryStatus.EXPORTED,
                idempotency_key="idem-rev1-csv",
            )
            session.add(d1)
            session.commit()

            reloaded_rev = session.get(DocumentRevision, rev.id)
            assert reloaded_rev is not None
            assert isinstance(reloaded_rev.taxable_amount_paise, int)
            assert reloaded_rev.taxable_amount_paise == 1_000_033
            assert reloaded_rev.grand_total_paise == 1_180_039

            d_dup = Delivery(
                company_id=company.id,
                document_id=doc.id,
                document_revision_id=rev.id,
                approval_id=approval.id,
                destination=DeliveryDestination.CSV,
                delivery_status=DeliveryStatus.PENDING,
                idempotency_key="idem-rev1-csv",
            )
            session.add(d_dup)
            with pytest.raises(IntegrityError):
                session.flush()
            session.rollback()
    finally:
        manager.dispose()


def test_cross_company_and_revision_integrity_constraints(isolated_settings: Settings) -> None:
    manager = DatabaseManager(isolated_settings)
    try:
        init_db(manager.engine)
        with manager.session_factory() as session:
            company_a, user_a = _create_company_and_user(session, name="Company A", email="a@example.com")
            company_b, user_b = _create_company_and_user(session, name="Company B", email="b@example.com")
            doc_a = _create_document(session, company_a, user_a, ref="INV-A1", sha="1" * 64)
            doc_b = _create_document(session, company_b, user_b, ref="INV-B1", sha="2" * 64)

            rev_b = DocumentRevision(
                company_id=company_b.id,
                document_id=doc_b.id,
                revision_number=1,
                created_by_user_id=user_b.id,
            )
            session.add(rev_b)
            session.flush()

            # Approval for doc_a must NOT point to doc_b's revision
            bad_approval = Approval(
                company_id=company_a.id,
                document_id=doc_a.id,
                document_revision_id=rev_b.id,
                requested_by_user_id=user_a.id,
                authorized_destination=DeliveryDestination.CSV,
            )
            session.add(bad_approval)
            with pytest.raises(IntegrityError):
                session.flush()
            session.rollback()

            # LearnedMapping must NOT reference a confirmer from another company
            company_a, user_a = _create_company_and_user(session, name="Company A2", email="a2@example.com")
            company_b, user_b = _create_company_and_user(session, name="Company B2", email="b2@example.com")
            bad_mapping = LearnedMapping(
                company_id=company_a.id,
                mapping_type=MappingType.VENDOR,
                normalized_source_identity="acme",
                extracted_source_name="Acme",
                target_name="Acme Ledger",
                confirmed_by_user_id=user_b.id,
            )
            session.add(bad_mapping)
            with pytest.raises(IntegrityError):
                session.flush()
            session.rollback()
    finally:
        manager.dispose()


def test_storage_service_safety_and_hashing(isolated_settings: Settings) -> None:
    storage = LocalStorageService(isolated_settings)
    storage.init_directories()
    assert storage.upload_root.is_dir()
    assert storage.export_root.is_dir()

    payload = b"hypercells-test-invoice-bytes"
    assert storage.calculate_sha256(payload) == hashlib.sha256(payload).hexdigest()

    key = storage.generate_storage_key("invoice.pdf", prefix="company1")
    written = storage.write_bytes("uploads", key, payload)
    assert written.is_file()
    assert storage.exists("uploads", key)
    assert storage.read_bytes("uploads", key) == payload

    # Prevent accidental overwrite
    with pytest.raises(StorageError):
        storage.write_bytes("uploads", key, b"new-content")
    assert storage.read_bytes("uploads", key) == payload

    # Reject traversal & absolute paths
    for bad_key in (
        "../secret.txt",
        "company1/../../secret.txt",
        "/etc/passwd",
        "C:/Windows/win.ini",
        "folder\\file.pdf",
        "",
        "   ",
        "a/../b.pdf",
    ):
        with pytest.raises(StorageError):
            storage.resolve_path("uploads", bad_key)


def test_production_env_hides_openapi_docs(tmp_path: Path) -> None:
    prod_settings = Settings(
        app_env="production",
        demo_mode=False,
        data_dir=tmp_path / "prod_data",
        upload_dir=tmp_path / "prod_data" / "uploads",
        export_dir=tmp_path / "prod_data" / "exports",
        database_url=f"sqlite:///{(tmp_path / 'prod_data' / 'prod.db').as_posix()}",
    )
    app = create_app(prod_settings)
    with TestClient(app) as prod_client:
        assert prod_client.get("/openapi.json").status_code == 404
        assert prod_client.get("/docs").status_code == 404
