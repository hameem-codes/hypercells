from __future__ import annotations

from urllib.parse import quote

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import Response
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_company, get_current_user, get_db, verify_same_origin
from app.core.config import Settings
from app.models import (
    Company,
    Document,
    DocumentLifecycleStatus,
    DocumentRevision,
    DocumentType,
    LineItem,
    User,
    ValidationOutcome,
)
from app.schemas.review import (
    CalculatedTotalsResponse,
    RevisionHistoryItemResponse,
    SaveRevisionRequest,
    ValidateDocumentRequest,
    ValidateDocumentResponse,
    ValidationFindingResponse,
    ValidationSummaryResponse,
)
from app.schemas.workspace import (
    DocumentDetailResponse,
    DocumentLineItemResponse,
    DocumentListItem,
    DocumentListResponse,
    DocumentRevisionResponse,
    UploadBatchResponse,
    UploadFileOutcomeResponse,
    UploadSummaryResponse,
)
from app.services.document_ingestion import ingest_single_upload
from app.services.extraction.registry import get_extraction_provider
from app.services.revision_service import RevisionConflictError, save_human_revision
from app.services.storage import LocalStorageService, StorageError
from app.services.validation.engine import (
    get_latest_validation_for_revision,
    run_validation_for_revision,
)

router = APIRouter(prefix="/documents", tags=["documents"])


async def _read_bounded(upload: UploadFile, max_bytes: int) -> tuple[bytes, bool]:
    chunks: list[bytes] = []
    total = 0
    limit = max_bytes + 1
    while True:
        chunk = await upload.read(min(65536, limit - total))
        if not chunk:
            break
        chunks.append(chunk)
        total += len(chunk)
        if total > max_bytes:
            return b"", True
    return b"".join(chunks), False


def _serialize_revision(db: Session, rev: DocumentRevision) -> DocumentRevisionResponse:
    line_rows = (
        db.execute(
            select(LineItem)
            .where(LineItem.document_revision_id == rev.id)
            .order_by(LineItem.line_position.asc())
        )
        .scalars()
        .all()
    )
    supplier_state = None
    if isinstance(rev.extraction_metadata, dict):
        raw = rev.extraction_metadata.get("supplier_state")
        if isinstance(raw, str) and raw.strip():
            supplier_state = raw.strip()
    return DocumentRevisionResponse(
        id=rev.id,
        revision_number=rev.revision_number,
        parent_revision_id=rev.parent_revision_id,
        revision_origin=rev.revision_origin,
        change_note=rev.change_note,
        supplier_name=rev.supplier_name,
        supplier_gstin=rev.supplier_gstin,
        supplier_state=supplier_state,
        reference_number=rev.reference_number,
        document_date=rev.document_date,
        place_of_supply=rev.place_of_supply,
        currency=rev.currency,
        taxable_amount_paise=rev.taxable_amount_paise,
        cgst_paise=rev.cgst_paise,
        sgst_paise=rev.sgst_paise,
        igst_paise=rev.igst_paise,
        other_charges_paise=rev.other_charges_paise,
        grand_total_paise=rev.grand_total_paise,
        extraction_source=rev.extraction_source,
        created_at=rev.created_at,
        line_items=[
            DocumentLineItemResponse(
                id=li.id,
                line_position=li.line_position,
                description=li.description,
                hsn_sac=li.hsn_sac,
                quantity_scaled=li.quantity_scaled,
                unit=li.unit,
                unit_price_paise=li.unit_price_paise,
                discount_paise=li.discount_paise,
                taxable_amount_paise=li.taxable_amount_paise,
                tax_rate_bps=li.tax_rate_bps,
                cgst_paise=li.cgst_paise,
                sgst_paise=li.sgst_paise,
                igst_paise=li.igst_paise,
                line_total_paise=li.line_total_paise,
            )
            for li in line_rows
        ],
    )


def _validation_payload_for_revision(
    db: Session, revision_id: str
) -> tuple[dict[str, object], list[dict[str, object]]]:
    run_id, ruleset_version, validated_at, rows = get_latest_validation_for_revision(
        db, revision_id
    )
    if run_id is None and not rows:
        return (
            {
                "run_id": None,
                "ruleset_version": None,
                "outcome": "not_validated",
                "blocking_error_count": 0,
                "warning_count": 0,
                "validated_at": None,
            },
            [],
        )
    blocking = sum(1 for r in rows if bool(r.blocking))
    warnings = sum(1 for r in rows if not bool(r.blocking) and r.outcome == ValidationOutcome.WARNING)
    outcome = (
        "failed"
        if blocking > 0
        else "passed_with_warnings"
        if warnings > 0
        else "passed"
    )
    findings = [
        {
            "code": r.validation_code,
            "severity": r.severity.value,
            "outcome": r.outcome.value,
            "message": r.message,
            "related_field": r.related_field,
            "line_item_position": r.line_item_position,
            "expected_value": r.expected_value,
            "actual_value": r.actual_value,
            "difference_value": r.difference_value,
            "blocking": bool(r.blocking),
        }
        for r in rows
    ]
    return (
        {
            "run_id": run_id,
            "ruleset_version": ruleset_version,
            "outcome": outcome,
            "blocking_error_count": blocking,
            "warning_count": warnings,
            "validated_at": validated_at.isoformat() if validated_at else None,
        },
        findings,
    )


def _get_company_document(db: Session, company_id: str, document_id: str) -> Document:
    doc = db.execute(
        select(Document).where(
            Document.id == document_id,
            Document.company_id == company_id,
        )
    ).scalar_one_or_none()
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    return doc


@router.post(
    "/upload",
    response_model=UploadBatchResponse,
    dependencies=[Depends(verify_same_origin)],
)
async def upload_documents(
    request: Request,
    files: list[UploadFile] = File(...),
    company: Company = Depends(get_current_company),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UploadBatchResponse:
    settings: Settings = request.app.state.settings
    storage: LocalStorageService = request.app.state.storage
    provider = get_extraction_provider(settings)

    if not files:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one file must be provided.",
        )
    if len(files) > settings.max_files_per_batch:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"A maximum of {settings.max_files_per_batch} files may be uploaded per batch.",
        )

    outcomes: list[UploadFileOutcomeResponse] = []
    aggregate_bytes = 0
    accepted = duplicates = rejected = failed = 0

    for upload in files:
        raw_bytes, too_large = await _read_bounded(upload, settings.max_upload_size_bytes)
        await upload.close()

        if too_large:
            max_mb = max(1, settings.max_upload_size_bytes // (1024 * 1024))
            outcomes.append(
                UploadFileOutcomeResponse(
                    filename=upload.filename or "document",
                    outcome="rejected",
                    error_code="file_too_large",
                    message=f"File exceeds the maximum allowed size of {max_mb} MB.",
                )
            )
            rejected += 1
            continue

        aggregate_bytes += len(raw_bytes)
        if aggregate_bytes > settings.max_batch_size_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="Total batch upload size exceeds the configured limit.",
            )

        res = ingest_single_upload(
            db=db,
            storage=storage,
            provider=provider,
            settings=settings,
            company=company,
            user=user,
            filename=upload.filename,
            declared_mime=upload.content_type,
            content=raw_bytes,
        )
        outcomes.append(
            UploadFileOutcomeResponse(
                filename=res.filename,
                outcome=res.outcome,
                document_id=res.document_id,
                document_reference=res.document_reference,
                status=res.status,
                extraction_outcome=res.extraction_outcome,
                error_code=res.error_code,
                message=res.message,
            )
        )
        if res.outcome == "accepted":
            accepted += 1
        elif res.outcome == "duplicate":
            duplicates += 1
        elif res.outcome == "rejected":
            rejected += 1
        else:
            failed += 1

    return UploadBatchResponse(
        items=outcomes,
        summary=UploadSummaryResponse(
            accepted=accepted,
            duplicates=duplicates,
            rejected=rejected,
            failed=failed,
        ),
    )


@router.get("", response_model=DocumentListResponse)
def list_documents(
    search: str | None = Query(default=None, max_length=200),
    lifecycle_status: DocumentLifecycleStatus | None = Query(default=None),
    document_type: DocumentType | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> DocumentListResponse:
    status_rows = db.execute(
        select(Document.lifecycle_status, func.count(Document.id))
        .where(Document.company_id == company.id)
        .group_by(Document.lifecycle_status)
    ).all()
    status_counts = {st.value: 0 for st in DocumentLifecycleStatus}
    total_all = 0
    for st, cnt in status_rows:
        status_counts[st.value] = int(cnt)
        total_all += int(cnt)
    status_counts["all"] = total_all

    base_query = (
        select(Document, DocumentRevision)
        .outerjoin(
            DocumentRevision,
            (DocumentRevision.document_id == Document.id)
            & (DocumentRevision.revision_number == Document.current_revision),
        )
        .where(Document.company_id == company.id)
    )

    if lifecycle_status is not None:
        base_query = base_query.where(Document.lifecycle_status == lifecycle_status)
    if document_type is not None:
        base_query = base_query.where(Document.document_type == document_type)
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        base_query = base_query.where(
            or_(
                Document.document_ref.ilike(pattern),
                Document.original_filename.ilike(pattern),
                DocumentRevision.supplier_name.ilike(pattern),
                DocumentRevision.reference_number.ilike(pattern),
            )
        )

    filtered_total = int(
        db.execute(select(func.count()).select_from(base_query.subquery())).scalar_one()
    )

    offset = (page - 1) * page_size
    rows = db.execute(
        base_query.order_by(Document.created_at.desc(), Document.document_ref.desc())
        .offset(offset)
        .limit(page_size)
    ).all()

    items = [
        DocumentListItem(
            id=doc.id,
            document_ref=doc.document_ref,
            original_filename=doc.original_filename,
            document_type=doc.document_type.value,
            supplier_name=rev.supplier_name if rev else None,
            reference_number=rev.reference_number if rev else None,
            document_date=rev.document_date if rev else None,
            lifecycle_status=doc.lifecycle_status.value,
            extraction_outcome=doc.extraction_outcome,
            extraction_source=doc.extraction_source,
            grand_total_paise=rev.grand_total_paise if rev else None,
            currency=rev.currency if rev else None,
            current_revision=doc.current_revision,
            failure_code=doc.failure_code,
            failure_message=doc.failure_message,
            created_at=doc.created_at,
            updated_at=doc.updated_at,
        )
        for doc, rev in rows
    ]

    return DocumentListResponse(
        items=items,
        total=filtered_total,
        page=page,
        page_size=page_size,
        status_counts=status_counts,
    )


@router.get("/{document_id}", response_model=DocumentDetailResponse)
def get_document_detail(
    document_id: str,
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> DocumentDetailResponse:
    doc = _get_company_document(db, company.id, document_id)

    revision_payload: DocumentRevisionResponse | None = None
    val_summary: dict[str, object] | None = None
    val_findings: list[dict[str, object]] = []
    if doc.current_revision >= 1:
        rev = db.execute(
            select(DocumentRevision).where(
                DocumentRevision.document_id == doc.id,
                DocumentRevision.company_id == company.id,
                DocumentRevision.revision_number == doc.current_revision,
            )
        ).scalar_one_or_none()
        if rev is not None:
            revision_payload = _serialize_revision(db, rev)
            val_summary, val_findings = _validation_payload_for_revision(db, rev.id)

    return DocumentDetailResponse(
        id=doc.id,
        document_ref=doc.document_ref,
        original_filename=doc.original_filename,
        mime_type=doc.mime_type,
        file_size_bytes=doc.file_size_bytes,
        document_type=doc.document_type.value,
        lifecycle_status=doc.lifecycle_status.value,
        extraction_outcome=doc.extraction_outcome,
        extraction_source=doc.extraction_source,
        current_revision=doc.current_revision,
        failure_code=doc.failure_code,
        failure_message=doc.failure_message,
        created_at=doc.created_at,
        updated_at=doc.updated_at,
        revision=revision_payload,
        validation_summary=val_summary,
        validation_findings=val_findings,
    )


@router.post(
    "/{document_id}/revisions",
    response_model=DocumentDetailResponse,
    dependencies=[Depends(verify_same_origin)],
)
def save_document_revision(
    document_id: str,
    payload: SaveRevisionRequest,
    company: Company = Depends(get_current_company),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentDetailResponse:
    doc = _get_company_document(db, company.id, document_id)
    try:
        save_human_revision(db=db, document=doc, actor=user, payload=payload)
    except RevisionConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
    return get_document_detail(document_id=document_id, company=company, db=db)


@router.post(
    "/{document_id}/validate",
    response_model=ValidateDocumentResponse,
    dependencies=[Depends(verify_same_origin)],
)
def validate_document(
    document_id: str,
    payload: ValidateDocumentRequest,
    request: Request,
    company: Company = Depends(get_current_company),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ValidateDocumentResponse:
    doc = _get_company_document(db, company.id, document_id)
    if doc.current_revision != payload.expected_revision_number:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Document is currently at revision {doc.current_revision}; "
                f"expected revision {payload.expected_revision_number}. Refresh before validating."
            ),
        )
    rev = db.execute(
        select(DocumentRevision).where(
            DocumentRevision.document_id == doc.id,
            DocumentRevision.company_id == company.id,
            DocumentRevision.revision_number == doc.current_revision,
        )
    ).scalar_one_or_none()
    if rev is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Current document revision not found.",
        )

    settings: Settings = request.app.state.settings
    run = run_validation_for_revision(
        db=db,
        settings=settings,
        document=doc,
        revision=rev,
        actor=user,
    )
    return ValidateDocumentResponse(
        document_id=doc.id,
        revision_id=run.revision_id,
        revision_number=run.revision_number,
        lifecycle_status=run.lifecycle_status,
        validation=ValidationSummaryResponse(
            run_id=run.run_id,
            ruleset_version=run.ruleset_version,
            outcome=run.outcome,  # type: ignore[arg-type]
            blocking_error_count=run.blocking_error_count,
            warning_count=run.warning_count,
            validated_at=run.validated_at.isoformat(),
        ),
        calculated_totals=CalculatedTotalsResponse(
            line_taxable_sum_paise=run.calculated_totals.line_taxable_sum_paise,
            line_cgst_sum_paise=run.calculated_totals.line_cgst_sum_paise,
            line_sgst_sum_paise=run.calculated_totals.line_sgst_sum_paise,
            line_igst_sum_paise=run.calculated_totals.line_igst_sum_paise,
            line_total_sum_paise=run.calculated_totals.line_total_sum_paise,
            expected_grand_total_paise=run.calculated_totals.expected_grand_total_paise,
            gst_treatment=run.calculated_totals.gst_treatment,
        ),
        findings=[
            ValidationFindingResponse(
                code=f.code,
                severity=f.severity.value,
                outcome=f.outcome.value,
                message=f.message,
                related_field=f.related_field,
                line_item_position=f.line_item_position,
                expected_value=f.expected_value,
                actual_value=f.actual_value,
                difference_value=f.difference_value,
                blocking=f.blocking,
            )
            for f in run.findings
        ],
    )


@router.get("/{document_id}/revisions", response_model=list[RevisionHistoryItemResponse])
def list_document_revisions(
    document_id: str,
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> list[RevisionHistoryItemResponse]:
    doc = _get_company_document(db, company.id, document_id)
    rows = db.execute(
        select(DocumentRevision, User.name)
        .outerjoin(User, DocumentRevision.created_by_user_id == User.id)
        .where(
            DocumentRevision.document_id == doc.id,
            DocumentRevision.company_id == company.id,
        )
        .order_by(DocumentRevision.revision_number.desc())
    ).all()

    items: list[RevisionHistoryItemResponse] = []
    for rev, creator_name in rows:
        summary, _ = _validation_payload_for_revision(db, rev.id)
        items.append(
            RevisionHistoryItemResponse(
                id=rev.id,
                revision_number=rev.revision_number,
                parent_revision_id=rev.parent_revision_id,
                revision_origin=rev.revision_origin or (
                    "extraction" if rev.revision_number == 1 else "human_review"
                ),
                extraction_source=rev.extraction_source,
                change_note=rev.change_note,
                created_by_name=creator_name,
                created_at=rev.created_at.isoformat(),
                supplier_name=rev.supplier_name,
                reference_number=rev.reference_number,
                grand_total_paise=rev.grand_total_paise,
                validation_outcome=str(summary["outcome"]),
                blocking_error_count=int(summary["blocking_error_count"]),  # type: ignore[arg-type]
                warning_count=int(summary["warning_count"]),  # type: ignore[arg-type]
            )
        )
    return items


@router.get("/{document_id}/revisions/{revision_id}", response_model=DocumentRevisionResponse)
def get_document_revision(
    document_id: str,
    revision_id: str,
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> DocumentRevisionResponse:
    doc = _get_company_document(db, company.id, document_id)
    rev = db.execute(
        select(DocumentRevision).where(
            DocumentRevision.id == revision_id,
            DocumentRevision.document_id == doc.id,
            DocumentRevision.company_id == company.id,
        )
    ).scalar_one_or_none()
    if rev is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Revision not found.")
    return _serialize_revision(db, rev)


@router.get("/{document_id}/content")
def get_document_content(
    document_id: str,
    request: Request,
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> Response:
    doc = _get_company_document(db, company.id, document_id)

    storage: LocalStorageService = request.app.state.storage
    try:
        content = storage.read_bytes("uploads", doc.storage_key)
    except (FileNotFoundError, StorageError):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Stored document content is unavailable.",
        )

    safe_ascii_name = doc.original_filename.encode("ascii", "ignore").decode("ascii") or "document"
    safe_ascii_name = safe_ascii_name.replace('"', "").replace("\r", "").replace("\n", "")
    quoted_utf8 = quote(doc.original_filename)

    return Response(
        content=content,
        media_type=doc.mime_type,
        headers={
            "Content-Disposition": f"inline; filename=\"{safe_ascii_name}\"; filename*=UTF-8''{quoted_utf8}",
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )
