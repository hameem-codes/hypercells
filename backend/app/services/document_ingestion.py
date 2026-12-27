from __future__ import annotations

import re
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.db.base import utc_now
from app.models import (
    AuditOutcome,
    Company,
    Document,
    DocumentLifecycleStatus,
    DocumentRevision,
    DocumentType,
    LineItem,
    User,
)
from app.schemas.extraction import ExtractionInput
from app.services.auth import record_audit_event
from app.services.extraction.base import ExtractionProvider
from app.services.storage import LocalStorageService, StorageError
from app.services.upload_validation import UploadValidationError, validate_upload_file

DOC_REF_SEQ_RE = re.compile(r"^DOC-(\d{4})-(\d+)$")


@dataclass(frozen=True)
class UploadFileOutcome:
    filename: str
    outcome: str  # accepted | duplicate | rejected | failed
    document_id: str | None = None
    document_reference: str | None = None
    status: str | None = None
    extraction_outcome: str | None = None
    error_code: str | None = None
    message: str | None = None


def _next_document_reference(db: Session, company_id: str, year: int) -> str:
    prefix = f"DOC-{year}-"
    existing_refs = (
        db.execute(
            select(Document.document_ref).where(
                Document.company_id == company_id,
                Document.document_ref.like(f"{prefix}%"),
            )
        )
        .scalars()
        .all()
    )
    max_seq = 0
    for ref in existing_refs:
        match = DOC_REF_SEQ_RE.match(ref)
        if match and int(match.group(1)) == year:
            max_seq = max(max_seq, int(match.group(2)))
    return f"{prefix}{max_seq + 1:04d}"


def _find_duplicate_by_hash(db: Session, company_id: str, file_sha256: str) -> Document | None:
    return db.execute(
        select(Document).where(
            Document.company_id == company_id,
            Document.file_sha256 == file_sha256,
        )
    ).scalar_one_or_none()


def _safe_remove_orphan(storage: LocalStorageService, storage_key: str) -> None:
    try:
        target = storage.resolve_path("uploads", storage_key)
        if target.is_file():
            target.unlink()
    except (OSError, StorageError):
        pass


def ingest_single_upload(
    *,
    db: Session,
    storage: LocalStorageService,
    provider: ExtractionProvider,
    settings: Settings,
    company: Company,
    user: User,
    filename: str | None,
    declared_mime: str | None,
    content: bytes,
) -> UploadFileOutcome:
    """Validate, deduplicate, store, persist, and deterministically extract a single file."""
    display_name = (filename or "document").strip() or "document"
    try:
        validated = validate_upload_file(
            filename=filename,
            declared_mime=declared_mime,
            content=content,
            settings=settings,
        )
        display_name = validated.display_filename
    except UploadValidationError as exc:
        return UploadFileOutcome(
            filename=display_name,
            outcome="rejected",
            error_code=exc.code,
            message=exc.message,
        )

    file_sha256 = storage.calculate_sha256(content)
    existing = _find_duplicate_by_hash(db, company.id, file_sha256)
    if existing is not None:
        record_audit_event(
            db,
            company_id=company.id,
            actor_user_id=user.id,
            action="document.upload.duplicate",
            entity_type="document",
            entity_id=existing.id,
            outcome=AuditOutcome.ATTENTION,
            metadata={"document_ref": existing.document_ref, "filename": validated.display_filename},
        )
        db.commit()
        return UploadFileOutcome(
            filename=validated.display_filename,
            outcome="duplicate",
            document_id=existing.id,
            document_reference=existing.document_ref,
            status=existing.lifecycle_status.value,
            extraction_outcome=existing.extraction_outcome,
            message="This document has already been uploaded.",
        )

    storage_key = storage.generate_storage_key(validated.display_filename, prefix=company.id)
    try:
        storage.write_bytes("uploads", storage_key, content, overwrite=False)
    except (OSError, StorageError):
        return UploadFileOutcome(
            filename=validated.display_filename,
            outcome="failed",
            error_code="storage_error",
            message="Unable to store the uploaded file safely.",
        )

    year = utc_now().year
    document: Document | None = None
    for _attempt in range(5):
        doc_ref = _next_document_reference(db, company.id, year)
        candidate = Document(
            document_ref=doc_ref,
            company_id=company.id,
            uploaded_by_user_id=user.id,
            original_filename=validated.display_filename,
            storage_key=storage_key,
            mime_type=validated.mime_type,
            file_size_bytes=validated.file_size_bytes,
            file_sha256=file_sha256,
            document_type=DocumentType.UNKNOWN,
            lifecycle_status=DocumentLifecycleStatus.UPLOADED,
            current_revision=0,
        )
        try:
            db.add(candidate)
            db.flush()
            record_audit_event(
                db,
                company_id=company.id,
                actor_user_id=user.id,
                action="document.uploaded",
                entity_type="document",
                entity_id=candidate.id,
                outcome=AuditOutcome.SUCCESS,
                metadata={
                    "document_ref": candidate.document_ref,
                    "filename": validated.display_filename,
                    "mime_type": validated.mime_type,
                    "file_size_bytes": validated.file_size_bytes,
                },
            )
            db.commit()
            document = candidate
            break
        except IntegrityError:
            db.rollback()
            dup = _find_duplicate_by_hash(db, company.id, file_sha256)
            if dup is not None:
                _safe_remove_orphan(storage, storage_key)
                record_audit_event(
                    db,
                    company_id=company.id,
                    actor_user_id=user.id,
                    action="document.upload.duplicate",
                    entity_type="document",
                    entity_id=dup.id,
                    outcome=AuditOutcome.ATTENTION,
                    metadata={"document_ref": dup.document_ref, "filename": validated.display_filename},
                )
                db.commit()
                return UploadFileOutcome(
                    filename=validated.display_filename,
                    outcome="duplicate",
                    document_id=dup.id,
                    document_reference=dup.document_ref,
                    status=dup.lifecycle_status.value,
                    extraction_outcome=dup.extraction_outcome,
                    message="This document has already been uploaded.",
                )
            continue

    if document is None:
        _safe_remove_orphan(storage, storage_key)
        return UploadFileOutcome(
            filename=validated.display_filename,
            outcome="failed",
            error_code="persistence_error",
            message="Unable to persist document metadata.",
        )

    process_document_extraction(
        db=db,
        storage=storage,
        provider=provider,
        document=document,
        actor_user_id=user.id,
    )

    return UploadFileOutcome(
        filename=validated.display_filename,
        outcome="accepted" if document.lifecycle_status != DocumentLifecycleStatus.FAILED else "failed",
        document_id=document.id,
        document_reference=document.document_ref,
        status=document.lifecycle_status.value,
        extraction_outcome=document.extraction_outcome,
        error_code=document.failure_code,
        message=document.failure_message,
    )


def process_document_extraction(
    *,
    db: Session,
    storage: LocalStorageService,
    provider: ExtractionProvider,
    document: Document,
    actor_user_id: str | None = None,
) -> Document:
    """Execute deterministic extraction and atomically persist revision/line items/status.

    Idempotent: if revision 1 already exists, returns without creating duplicates.
    """
    existing_rev = db.execute(
        select(DocumentRevision).where(
            DocumentRevision.document_id == document.id,
            DocumentRevision.revision_number == 1,
        )
    ).scalar_one_or_none()
    if existing_rev is not None:
        return document

    document.lifecycle_status = DocumentLifecycleStatus.PROCESSING
    record_audit_event(
        db,
        company_id=document.company_id,
        actor_user_id=actor_user_id,
        action="document.processing.started",
        entity_type="document",
        entity_id=document.id,
        outcome=AuditOutcome.SUCCESS,
        metadata={"document_ref": document.document_ref},
    )
    db.commit()

    try:
        raw_bytes = storage.read_bytes("uploads", document.storage_key)
        result = provider.extract(
            raw_bytes,
            ExtractionInput(
                original_filename=document.original_filename,
                mime_type=document.mime_type,
                company_id=document.company_id,
            ),
        )
    except Exception:
        result = None

    if result is None or result.outcome == "extraction_failed":
        safe_msg = (
            result.message
            if result is not None and result.message
            else "Extraction provider failed while processing the document."
        )
        document.lifecycle_status = DocumentLifecycleStatus.FAILED
        document.extraction_outcome = "extraction_failed"
        document.extraction_source = "none"
        document.failure_code = "extraction_failed"
        document.failure_message = safe_msg
        record_audit_event(
            db,
            company_id=document.company_id,
            actor_user_id=actor_user_id,
            action="document.extraction.failed",
            entity_type="document",
            entity_id=document.id,
            outcome=AuditOutcome.FAILED,
            metadata={"document_ref": document.document_ref, "reason": safe_msg},
        )
        db.commit()
        return document

    try:
        if result.outcome == "recognized_sample" and result.extracted_data is not None:
            ext = result.extracted_data
            revision = DocumentRevision(
                company_id=document.company_id,
                document_id=document.id,
                revision_number=1,
                supplier_name=ext.supplier_name,
                supplier_gstin=ext.supplier_gstin,
                reference_number=ext.reference_number,
                document_date=ext.document_date,
                place_of_supply=ext.place_of_supply,
                currency=ext.currency or "INR",
                taxable_amount_paise=ext.taxable_amount_paise,
                cgst_paise=ext.cgst_paise,
                sgst_paise=ext.sgst_paise,
                igst_paise=ext.igst_paise,
                other_charges_paise=ext.other_charges_paise,
                grand_total_paise=ext.grand_total_paise,
                extraction_source=result.extraction_source,
                extraction_metadata={
                    "extraction_outcome": result.outcome,
                    "supplier_state": ext.supplier_state,
                    "simulated": True,
                },
                created_by_user_id=actor_user_id,
            )
            db.add(revision)
            db.flush()

            for item in ext.line_items:
                db.add(
                    LineItem(
                        document_revision_id=revision.id,
                        line_position=item.line_position,
                        description=item.description,
                        quantity_scaled=item.quantity_scaled,
                        unit=item.unit,
                        unit_price_paise=item.unit_price_paise,
                        taxable_amount_paise=item.taxable_amount_paise,
                        tax_rate_bps=item.tax_rate_bps,
                        cgst_paise=item.cgst_paise,
                        sgst_paise=item.sgst_paise,
                        igst_paise=item.igst_paise,
                        line_total_paise=item.line_total_paise,
                    )
                )

            document.document_type = result.document_type
            document.current_revision = 1
            document.extraction_outcome = "recognized_sample"
            document.extraction_source = result.extraction_source
            document.failure_code = None
            document.failure_message = None
            document.lifecycle_status = DocumentLifecycleStatus.NEEDS_REVIEW

            record_audit_event(
                db,
                company_id=document.company_id,
                actor_user_id=actor_user_id,
                action="document.extraction.completed",
                entity_type="document",
                entity_id=document.id,
                outcome=AuditOutcome.SUCCESS,
                metadata={
                    "document_ref": document.document_ref,
                    "document_type": result.document_type.value,
                    "extraction_source": result.extraction_source,
                    "revision_number": 1,
                },
            )
        else:
            # manual_entry_required: no fabricated financial values or line items
            revision = DocumentRevision(
                company_id=document.company_id,
                document_id=document.id,
                revision_number=1,
                currency="INR",
                extraction_source="none",
                extraction_metadata={
                    "extraction_outcome": "manual_entry_required",
                    "message": result.message,
                },
                created_by_user_id=actor_user_id,
            )
            db.add(revision)
            db.flush()

            document.document_type = DocumentType.UNKNOWN
            document.current_revision = 1
            document.extraction_outcome = "manual_entry_required"
            document.extraction_source = "none"
            document.failure_code = None
            document.failure_message = result.message
            document.lifecycle_status = DocumentLifecycleStatus.NEEDS_REVIEW

            record_audit_event(
                db,
                company_id=document.company_id,
                actor_user_id=actor_user_id,
                action="document.extraction.manual_entry_required",
                entity_type="document",
                entity_id=document.id,
                outcome=AuditOutcome.ATTENTION,
                metadata={"document_ref": document.document_ref},
            )

        db.commit()
    except Exception:
        db.rollback()
        document.lifecycle_status = DocumentLifecycleStatus.FAILED
        document.extraction_outcome = "extraction_failed"
        document.extraction_source = "none"
        document.failure_code = "persistence_error"
        document.failure_message = "Unable to persist extracted document data."
        record_audit_event(
            db,
            company_id=document.company_id,
            actor_user_id=actor_user_id,
            action="document.extraction.failed",
            entity_type="document",
            entity_id=document.id,
            outcome=AuditOutcome.FAILED,
            metadata={"document_ref": document.document_ref, "reason": "persistence_error"},
        )
        db.commit()

    return document
