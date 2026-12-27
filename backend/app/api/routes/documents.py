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
from app.services.storage import LocalStorageService, StorageError

router = APIRouter(prefix="/documents", tags=["documents"])


async def _read_bounded(upload: UploadFile, max_bytes: int) -> tuple[bytes, bool]:
    """Read up to max_bytes + 1 to detect oversized uploads without unbounded memory use."""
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
    # Workspace-wide lifecycle counts (independent of active filters/pagination)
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

    # Filtered query joining current revision when present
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
    doc = db.execute(
        select(Document).where(
            Document.id == document_id,
            Document.company_id == company.id,
        )
    ).scalar_one_or_none()
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")

    revision_payload: DocumentRevisionResponse | None = None
    if doc.current_revision >= 1:
        rev = db.execute(
            select(DocumentRevision).where(
                DocumentRevision.document_id == doc.id,
                DocumentRevision.company_id == company.id,
                DocumentRevision.revision_number == doc.current_revision,
            )
        ).scalar_one_or_none()
        if rev is not None:
            line_rows = (
                db.execute(
                    select(LineItem)
                    .where(LineItem.document_revision_id == rev.id)
                    .order_by(LineItem.line_position.asc())
                )
                .scalars()
                .all()
            )
            revision_payload = DocumentRevisionResponse(
                id=rev.id,
                revision_number=rev.revision_number,
                supplier_name=rev.supplier_name,
                supplier_gstin=rev.supplier_gstin,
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
                        quantity_scaled=li.quantity_scaled,
                        unit=li.unit,
                        unit_price_paise=li.unit_price_paise,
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
    )


@router.get("/{document_id}/content")
def get_document_content(
    document_id: str,
    request: Request,
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> Response:
    doc = db.execute(
        select(Document).where(
            Document.id == document_id,
            Document.company_id == company.id,
        )
    ).scalar_one_or_none()
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")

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
