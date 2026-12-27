from __future__ import annotations

import hashlib
import io
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import func, select

from app.core.config import BACKEND_ROOT, Settings
from app.core.security import hash_password
from app.main import create_app
from app.models import (
    Approval,
    AuditEvent,
    Company,
    Delivery,
    Document,
    DocumentLifecycleStatus,
    DocumentRevision,
    LearnedMapping,
    LineItem,
    User,
    ValidationResult,
)
from app.services.document_ingestion import process_document_extraction
from app.services.extraction.base import ExtractionProvider
from app.services.storage import LocalStorageService

DEMO_DOCS = BACKEND_ROOT / "demo" / "documents"


def _login_demo(client: TestClient, settings: Settings) -> None:
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": settings.demo_user_email, "password": settings.demo_user_password},
    )
    assert resp.status_code == 200


def _make_valid_png_bytes() -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (40, 40), color=(240, 245, 242))
    img.save(buf, format="PNG")
    return buf.getvalue()


def _make_valid_pdf_bytes(marker: bytes = b"unknown-demo-doc") -> bytes:
    return (
        b"%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n"
        + marker
        + b"\n%%EOF\n"
    )


def test_upload_auth_and_csrf_guards(demo_client: TestClient, demo_settings: Settings) -> None:
    sample1 = (DEMO_DOCS / "ABC_Invoice_001.pdf").read_bytes()
    assert (
        demo_client.post(
            "/api/v1/documents/upload",
            files=[("files", ("ABC_Invoice_001.pdf", sample1, "application/pdf"))],
        ).status_code
        == 401
    )
    assert demo_client.get("/api/v1/documents").status_code == 401
    assert demo_client.get("/api/v1/documents/missing").status_code == 401
    assert demo_client.get("/api/v1/documents/missing/content").status_code == 401

    _login_demo(demo_client, demo_settings)
    bad_origin = demo_client.post(
        "/api/v1/documents/upload",
        files=[("files", ("ABC_Invoice_001.pdf", sample1, "application/pdf"))],
        headers={"Origin": "https://evil.example"},
    )
    assert bad_origin.status_code == 403


def test_four_sample_upload_duplicates_content_audit_and_restart(demo_settings: Settings) -> None:
    sample_files = [
        ("ABC_Invoice_001.pdf", "application/pdf"),
        ("Metro_Invoice_002.pdf", "application/pdf"),
        ("ABC_Invoice_003.pdf", "application/pdf"),
        ("Office_Receipt.jpg", "image/jpeg"),
    ]
    app1 = create_app(demo_settings)
    with TestClient(app1) as c:
        _login_demo(c, demo_settings)

        # Upload all 4 samples in one batch
        multipart = [
            ("files", (name, (DEMO_DOCS / name).read_bytes(), mime))
            for name, mime in sample_files
        ]
        up = c.post("/api/v1/documents/upload", files=multipart)
        assert up.status_code == 200
        body = up.json()
        assert body["summary"] == {"accepted": 4, "duplicates": 0, "rejected": 0, "failed": 0}
        assert all(i["status"] == "needs_review" for i in body["items"])
        assert all(i["extraction_outcome"] == "recognized_sample" for i in body["items"])

        # Duplicate upload (exact same filename + bytes) and renamed duplicate
        s1_bytes = (DEMO_DOCS / "ABC_Invoice_001.pdf").read_bytes()
        dup = c.post(
            "/api/v1/documents/upload",
            files=[
                ("files", ("ABC_Invoice_001.pdf", s1_bytes, "application/pdf")),
                ("files", ("RENAMED_COPY.pdf", s1_bytes, "application/pdf")),
            ],
        )
        assert dup.status_code == 200
        assert dup.json()["summary"] == {"accepted": 0, "duplicates": 2, "rejected": 0, "failed": 0}

        # Verify workspace summary and combined extracted value (2219000 paise; Sample 1 stays 1130000!)
        summary = c.get("/api/v1/workspace/summary").json()
        assert summary["total_documents"] == 4
        assert summary["needs_review_documents"] == 4
        assert summary["processing_documents"] == 0
        assert summary["validated_documents"] == 0
        assert summary["pending_approvals"] == 0
        assert summary["deliveries"] == 0

        list_resp = c.get("/api/v1/documents")
        assert list_resp.status_code == 200
        listed = list_resp.json()
        assert listed["total"] == 4
        assert sum(item["grand_total_paise"] or 0 for item in listed["items"]) == 2_219_000
        assert "storage_key" not in list_resp.text
        assert "ground_truth" not in list_resp.text

        # Search, filter, pagination
        assert c.get("/api/v1/documents?search=Metro").json()["total"] == 1
        assert c.get("/api/v1/documents?document_type=receipt").json()["total"] == 1
        assert c.get("/api/v1/documents?lifecycle_status=needs_review").json()["total"] == 4
        paged = c.get("/api/v1/documents?page=1&page_size=2").json()
        assert paged["total"] == 4
        assert len(paged["items"]) == 2

        # Verify Sample 1 keeps ₹11,300 (1130000 paise) and Office Receipt keeps null tax fields
        by_name = {item["original_filename"]: item for item in listed["items"]}
        s1_detail = c.get(f"/api/v1/documents/{by_name['ABC_Invoice_001.pdf']['id']}").json()
        assert s1_detail["revision"]["revision_number"] == 1
        assert s1_detail["revision"]["grand_total_paise"] == 1_130_000
        assert s1_detail["extraction_source"] == "mock_fixture"
        assert len(s1_detail["revision"]["line_items"]) == 2

        rec_detail = c.get(f"/api/v1/documents/{by_name['Office_Receipt.jpg']['id']}").json()
        assert rec_detail["document_type"] == "receipt"
        assert rec_detail["revision"]["grand_total_paise"] == 145_000
        assert rec_detail["revision"]["taxable_amount_paise"] is None
        assert rec_detail["revision"]["cgst_paise"] is None
        assert rec_detail["revision"]["line_items"][0]["tax_rate_bps"] is None

        # Original content bytes & security headers
        content_resp = c.get(f"/api/v1/documents/{by_name['ABC_Invoice_001.pdf']['id']}/content")
        assert content_resp.status_code == 200
        assert hashlib.sha256(content_resp.content).hexdigest() == hashlib.sha256(s1_bytes).hexdigest()
        assert content_resp.headers["x-content-type-options"] == "nosniff"
        assert "private" in content_resp.headers["cache-control"].lower()

        # Verify exact DB row counts
        with c.app.state.db_manager.session_factory() as db:
            assert db.execute(select(func.count(Document.id))).scalar_one() == 4
            assert db.execute(select(func.count(DocumentRevision.id))).scalar_one() == 4
            assert db.execute(select(func.count(LineItem.id))).scalar_one() == 9
            assert db.execute(select(func.count(ValidationResult.id))).scalar_one() == 0
            assert db.execute(select(func.count(Approval.id))).scalar_one() == 0
            assert db.execute(select(func.count(Delivery.id))).scalar_one() == 0
            assert db.execute(select(func.count(LearnedMapping.id))).scalar_one() == 0

            # Idempotent re-processing does not create duplicate revisions
            doc_obj = db.get(Document, by_name["ABC_Invoice_001.pdf"]["id"])
            assert doc_obj is not None
            process_document_extraction(
                db=db,
                storage=c.app.state.storage,
                provider=c.app.state.settings and __import__(
                    "app.services.extraction.registry", fromlist=["get_extraction_provider"]
                ).get_extraction_provider(demo_settings),
                document=doc_obj,
            )
            assert db.execute(select(func.count(DocumentRevision.id))).scalar_one() == 4

        # Genuine audit events recorded
        actions = {e["action"] for e in c.get("/api/v1/audit-events").json()["items"]}
        assert "document.uploaded" in actions
        assert "document.upload.duplicate" in actions
        assert "document.processing.started" in actions
        assert "document.extraction.completed" in actions

        token = c.cookies.get(demo_settings.session_cookie_name)

    # Restart persistence check
    app2 = create_app(demo_settings)
    with TestClient(app2) as c2:
        c2.cookies.set(demo_settings.session_cookie_name, token)
        assert c2.get("/api/v1/documents").json()["total"] == 4


def test_validation_unknown_png_and_mixed_batch(tmp_path: Path) -> None:
    settings = Settings(
        app_env="testing",
        demo_mode=True,
        max_upload_size_bytes=500_000,
        max_files_per_batch=5,
        max_batch_size_bytes=1_000_000,
        data_dir=tmp_path / "data",
        upload_dir=tmp_path / "data/uploads",
        export_dir=tmp_path / "data/exports",
        database_url=f"sqlite:///{(tmp_path / 'data/test.db').as_posix()}",
    )
    app = create_app(settings)
    with TestClient(app) as c:
        _login_demo(c, settings)
        valid_png = _make_valid_png_bytes()
        unknown_pdf = _make_valid_pdf_bytes(b"custom-unknown-pdf-1")

        # Mixed batch: valid unknown PNG, valid unknown PDF with spoofed name, empty, bad ext, fake sig, malformed PDF, encrypted PDF
        resp = c.post(
            "/api/v1/documents/upload",
            files=[
                ("files", ("scan.png", valid_png, "image/png")),
                ("files", ("ABC_Invoice_001.pdf", unknown_pdf, "application/pdf")),
                ("files", ("empty.pdf", b"", "application/pdf")),
                ("files", ("script.exe", b"MZ1234", "application/octet-stream")),
                ("files", ("fake.pdf", b"not-a-pdf-at-all", "application/pdf")),
            ],
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["summary"] == {"accepted": 2, "duplicates": 0, "rejected": 3, "failed": 0}
        assert body["items"][0]["extraction_outcome"] == "manual_entry_required"
        assert body["items"][1]["extraction_outcome"] == "manual_entry_required"

        # Unknown document must have null financial amounts and zero line items
        doc_id = body["items"][1]["document_id"]
        detail = c.get(f"/api/v1/documents/{doc_id}").json()
        assert detail["document_type"] == "unknown"
        assert detail["revision"]["grand_total_paise"] is None
        assert detail["revision"]["supplier_name"] is None
        assert detail["revision"]["line_items"] == []

        # Batch count limit
        too_many = [("files", (f"u{i}.pdf", _make_valid_pdf_bytes(f"doc-{i}".encode()), "application/pdf")) for i in range(6)]
        assert c.post("/api/v1/documents/upload", files=too_many).status_code == 400

        # Encrypted PDF rejected
        enc = b"%PDF-1.4\n/Encrypt << /Filter /Standard >>\n%%EOF\n"
        r_enc = c.post("/api/v1/documents/upload", files=[("files", ("locked.pdf", enc, "application/pdf"))])
        assert r_enc.json()["items"][0]["error_code"] == "encrypted_pdf"


def test_cross_company_isolation_on_documents_and_content(demo_settings: Settings) -> None:
    app = create_app(demo_settings)
    with TestClient(app) as c:
        _login_demo(c, demo_settings)
        s1_bytes = (DEMO_DOCS / "ABC_Invoice_001.pdf").read_bytes()
        up = c.post(
            "/api/v1/documents/upload",
            files=[("files", ("ABC_Invoice_001.pdf", s1_bytes, "application/pdf"))],
        )
        demo_doc_id = up.json()["items"][0]["document_id"]

        # Create second company + user and sign in as second user
        with c.app.state.db_manager.session_factory() as db:
            other_co = Company(name="Other Isolation Co")
            db.add(other_co)
            db.flush()
            other_user = User(
                company_id=other_co.id,
                name="Other User",
                email="other@iso.example",
                password_hash=hash_password("otherpass"),
                role="reviewer",
            )
            db.add(other_user)
            db.commit()

        c2 = TestClient(app)
        assert c2.post(
            "/api/v1/auth/login",
            json={"email": "other@iso.example", "password": "otherpass"},
        ).status_code == 200
        assert c2.get(f"/api/v1/documents/{demo_doc_id}").status_code == 404
        assert c2.get(f"/api/v1/documents/{demo_doc_id}/content").status_code == 404
        assert c2.get("/api/v1/documents").json()["total"] == 0


def test_provider_failure_sets_failed_status_and_preserves_file(demo_settings: Settings) -> None:
    class BrokenProvider:
        def is_available(self) -> bool:
            return False

        def extract(self, content, metadata):
            raise RuntimeError("boom")

    app = create_app(demo_settings)
    with TestClient(app) as c:
        _login_demo(c, demo_settings)
        s1_bytes = (DEMO_DOCS / "ABC_Invoice_001.pdf").read_bytes()
        storage: LocalStorageService = c.app.state.storage
        with c.app.state.db_manager.session_factory() as db:
            company = db.execute(select(Company)).scalar_one()
            user = db.execute(select(User)).scalar_one()
            from app.services.document_ingestion import ingest_single_upload

            res = ingest_single_upload(
                db=db,
                storage=storage,
                provider=BrokenProvider(),  # type: ignore[arg-type]
                settings=demo_settings,
                company=company,
                user=user,
                filename="ABC_Invoice_001.pdf",
                declared_mime="application/pdf",
                content=s1_bytes,
            )
            assert res.outcome == "failed"
            assert res.status == DocumentLifecycleStatus.FAILED.value
            assert res.document_id is not None
            assert c.get(f"/api/v1/documents/{res.document_id}/content").status_code == 200


def test_meta_reports_upload_and_mock_extraction_true(demo_client: TestClient) -> None:
    body = demo_client.get("/api/v1/meta").json()
    assert body["features"]["authentication"] is True
    assert body["features"]["document_upload"] is True
    assert body["features"]["mock_extraction"] is True
    assert body["features"]["validation"] is False
    assert body["features"]["approvals"] is False
    assert body["features"]["csv_export"] is False
    assert body["upload_limits"]["max_files_per_batch"] == 10
