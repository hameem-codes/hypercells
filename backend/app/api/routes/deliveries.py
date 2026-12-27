from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_company, get_current_user, get_db, verify_same_origin
from app.models import (
    AuditOutcome,
    Company,
    Delivery,
    DeliveryStatus,
    Document,
    DocumentRevision,
    ExportArtifact,
    User,
)
from app.schemas.delivery import (
    DeliveryDetailResponse,
    DeliveryDocumentSummary,
    DeliveryListItemResponse,
    DeliveryListResponse,
    ExportArtifactResponse,
    ExportBatchResponse,
    ExportRequestCreate,
)
from app.services.auth import record_audit_event
from app.services.export_service import ExportError, create_csv_export
from app.services.storage import LocalStorageService, StorageError

router = APIRouter(tags=["deliveries"])


def _serialize_artifact(art: ExportArtifact, api_prefix: str) -> ExportArtifactResponse:
    return ExportArtifactResponse(
        id=art.id,
        export_batch_id=art.export_batch_id,
        artifact_type=art.artifact_type,
        filename=art.filename,
        content_type=art.content_type,
        sha256=art.sha256,
        size_bytes=int(art.size_bytes),
        record_count=int(art.record_count),
        download_url=f"{api_prefix}/exports/{art.export_batch_id}/artifacts/{art.id}/download",
        created_at=art.created_at,
    )


def _get_batch_artifacts(
    db: Session, batch_id: str | None, company_id: str, api_prefix: str
) -> list[ExportArtifactResponse]:
    if not batch_id:
        return []
    rows = (
        db.execute(
            select(ExportArtifact)
            .where(
                ExportArtifact.export_batch_id == batch_id,
                ExportArtifact.company_id == company_id,
            )
            .order_by(ExportArtifact.created_at.asc())
        )
        .scalars()
        .all()
    )
    return [_serialize_artifact(a, api_prefix) for a in rows]


@router.post(
    "/deliveries/exports",
    response_model=ExportBatchResponse,
    dependencies=[Depends(verify_same_origin)],
)
def generate_export(
    payload: ExportRequestCreate,
    request: Request,
    company: Company = Depends(get_current_company),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ExportBatchResponse:
    storage: LocalStorageService = request.app.state.storage
    api_prefix: str = request.app.state.settings.api_prefix
    targets = [(d.document_id, d.expected_revision_number) for d in payload.documents]

    try:
        batch, delivery_tuples, artifacts = create_csv_export(
            db=db,
            storage=storage,
            company_id=company.id,
            actor=user,
            destination=payload.destination,
            targets_in=targets,
        )
    except ExportError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    return ExportBatchResponse(
        export_batch_id=batch.id,
        destination=batch.destination.value,
        status=batch.status.value,
        document_count=batch.document_count,
        reused_count=sum(1 for _deliv, _doc, _rev, reused in delivery_tuples if reused),
        deliveries=[
            DeliveryDocumentSummary(
                delivery_id=deliv.id,
                document_id=doc.id,
                document_ref=doc.document_ref,
                document_type=doc.document_type.value,
                supplier_name=rev.supplier_name,
                revision_id=rev.id,
                revision_number=rev.revision_number,
                approval_id=deliv.approval_id,
                destination=deliv.destination.value,
                exported_amount_paise=deliv.exported_amount_paise,
                currency=deliv.currency,
                delivery_status=deliv.delivery_status.value,
                reused=reused,
            )
            for deliv, doc, rev, reused in delivery_tuples
        ],
        artifacts=[_serialize_artifact(a, api_prefix) for a in artifacts],
        created_at=batch.created_at,
        completed_at=batch.completed_at,
    )


@router.get("/deliveries", response_model=DeliveryListResponse)
def list_deliveries(
    request: Request,
    search: str | None = Query(default=None, max_length=200),
    delivery_status: DeliveryStatus | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> DeliveryListResponse:
    api_prefix: str = request.app.state.settings.api_prefix

    count_rows = db.execute(
        select(Delivery.delivery_status, func.count(Delivery.id))
        .where(Delivery.company_id == company.id)
        .group_by(Delivery.delivery_status)
    ).all()
    status_counts = {st.value: 0 for st in DeliveryStatus}
    total_all = 0
    for st, cnt in count_rows:
        status_counts[st.value] = int(cnt)
        total_all += int(cnt)
    status_counts["all"] = total_all

    base = (
        select(Delivery, Document, DocumentRevision)
        .join(Document, Document.id == Delivery.document_id)
        .join(DocumentRevision, DocumentRevision.id == Delivery.document_revision_id)
        .where(Delivery.company_id == company.id)
    )
    if delivery_status is not None:
        base = base.where(Delivery.delivery_status == delivery_status)
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        base = base.where(
            or_(
                Document.document_ref.ilike(pattern),
                Document.original_filename.ilike(pattern),
                DocumentRevision.supplier_name.ilike(pattern),
                DocumentRevision.reference_number.ilike(pattern),
                Delivery.id.ilike(pattern),
            )
        )

    filtered_total = int(
        db.execute(select(func.count()).select_from(base.subquery())).scalar_one()
    )
    rows = db.execute(
        base.order_by(Delivery.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    items: list[DeliveryListItemResponse] = []
    for deliv, doc, rev in rows:
        items.append(
            DeliveryListItemResponse(
                id=deliv.id,
                export_batch_id=deliv.export_batch_id,
                document_id=doc.id,
                document_ref=doc.document_ref,
                original_filename=doc.original_filename,
                document_type=doc.document_type.value,
                supplier_name=rev.supplier_name,
                reference_number=rev.reference_number,
                document_revision_id=rev.id,
                revision_number=deliv.revision_number or rev.revision_number,
                is_current_revision=doc.current_revision == rev.revision_number,
                approval_id=deliv.approval_id,
                destination=deliv.destination.value,
                delivery_status=deliv.delivery_status.value,
                exported_amount_paise=(
                    deliv.exported_amount_paise
                    if deliv.exported_amount_paise is not None
                    else rev.grand_total_paise
                ),
                currency=deliv.currency or rev.currency,
                export_sha256=deliv.export_sha256,
                export_size_bytes=deliv.export_size_bytes,
                attempt_count=int(deliv.attempt_count or 1),
                created_at=deliv.created_at,
                completed_at=deliv.completed_at,
                error_details=deliv.error_details,
                artifacts=_get_batch_artifacts(db, deliv.export_batch_id, company.id, api_prefix),
            )
        )

    return DeliveryListResponse(
        items=items,
        total=filtered_total,
        page=page,
        page_size=page_size,
        status_counts=status_counts,
    )


@router.get("/deliveries/{delivery_id}", response_model=DeliveryDetailResponse)
def get_delivery_detail(
    delivery_id: str,
    request: Request,
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> DeliveryDetailResponse:
    api_prefix: str = request.app.state.settings.api_prefix
    row = db.execute(
        select(Delivery, Document, DocumentRevision)
        .join(Document, Document.id == Delivery.document_id)
        .join(DocumentRevision, DocumentRevision.id == Delivery.document_revision_id)
        .where(Delivery.id == delivery_id, Delivery.company_id == company.id)
    ).one_or_none()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Delivery not found.")

    deliv, doc, rev = row
    requester = db.get(User, deliv.requested_by_user_id) if deliv.requested_by_user_id else None

    return DeliveryDetailResponse(
        id=deliv.id,
        export_batch_id=deliv.export_batch_id,
        document_id=doc.id,
        document_ref=doc.document_ref,
        original_filename=doc.original_filename,
        document_type=doc.document_type.value,
        supplier_name=rev.supplier_name,
        reference_number=rev.reference_number,
        document_revision_id=rev.id,
        revision_number=deliv.revision_number or rev.revision_number,
        is_current_revision=doc.current_revision == rev.revision_number,
        approval_id=deliv.approval_id,
        destination=deliv.destination.value,
        delivery_status=deliv.delivery_status.value,
        exported_amount_paise=(
            deliv.exported_amount_paise
            if deliv.exported_amount_paise is not None
            else rev.grand_total_paise
        ),
        currency=deliv.currency or rev.currency,
        export_sha256=deliv.export_sha256,
        export_size_bytes=deliv.export_size_bytes,
        attempt_count=int(deliv.attempt_count or 1),
        created_at=deliv.created_at,
        completed_at=deliv.completed_at,
        error_details=deliv.error_details,
        artifacts=_get_batch_artifacts(db, deliv.export_batch_id, company.id, api_prefix),
        requested_by_name=requester.name if requester else None,
        can_retry=deliv.delivery_status == DeliveryStatus.FAILED,
        revision_snapshot={
            "revision_number": rev.revision_number,
            "supplier_name": rev.supplier_name,
            "supplier_gstin": rev.supplier_gstin,
            "reference_number": rev.reference_number,
            "document_date": rev.document_date.isoformat() if rev.document_date else None,
            "place_of_supply": rev.place_of_supply,
            "currency": rev.currency,
            "taxable_amount_paise": rev.taxable_amount_paise,
            "cgst_paise": rev.cgst_paise,
            "sgst_paise": rev.sgst_paise,
            "igst_paise": rev.igst_paise,
            "other_charges_paise": rev.other_charges_paise,
            "grand_total_paise": rev.grand_total_paise,
        },
    )


@router.post(
    "/deliveries/{delivery_id}/retry",
    response_model=ExportBatchResponse,
    dependencies=[Depends(verify_same_origin)],
)
def retry_delivery(
    delivery_id: str,
    request: Request,
    company: Company = Depends(get_current_company),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ExportBatchResponse:
    deliv = db.execute(
        select(Delivery).where(Delivery.id == delivery_id, Delivery.company_id == company.id)
    ).scalar_one_or_none()
    if deliv is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Delivery not found.")
    if deliv.delivery_status != DeliveryStatus.FAILED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only failed deliveries can be retried.",
        )

    rev = db.get(DocumentRevision, deliv.document_revision_id)
    if rev is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Revision not found.")

    storage: LocalStorageService = request.app.state.storage
    api_prefix: str = request.app.state.settings.api_prefix
    try:
        batch, delivery_tuples, artifacts = create_csv_export(
            db=db,
            storage=storage,
            company_id=company.id,
            actor=user,
            destination=deliv.destination.value,
            targets_in=[(deliv.document_id, rev.revision_number)],
        )
    except ExportError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    return ExportBatchResponse(
        export_batch_id=batch.id,
        destination=batch.destination.value,
        status=batch.status.value,
        document_count=batch.document_count,
        reused_count=sum(1 for _deliv, _doc, _rev, reused in delivery_tuples if reused),
        deliveries=[
            DeliveryDocumentSummary(
                delivery_id=d.id,
                document_id=doc.id,
                document_ref=doc.document_ref,
                document_type=doc.document_type.value,
                supplier_name=r.supplier_name,
                revision_id=r.id,
                revision_number=r.revision_number,
                approval_id=d.approval_id,
                destination=d.destination.value,
                exported_amount_paise=d.exported_amount_paise,
                currency=d.currency,
                delivery_status=d.delivery_status.value,
                reused=reused,
            )
            for d, doc, r, reused in delivery_tuples
        ],
        artifacts=[_serialize_artifact(a, api_prefix) for a in artifacts],
        created_at=batch.created_at,
        completed_at=batch.completed_at,
    )


@router.get("/exports/{export_id}/artifacts/{artifact_id}/download")
def download_export_artifact(
    export_id: str,
    artifact_id: str,
    request: Request,
    company: Company = Depends(get_current_company),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    art = db.execute(
        select(ExportArtifact).where(
            ExportArtifact.id == artifact_id,
            ExportArtifact.export_batch_id == export_id,
            ExportArtifact.company_id == company.id,
        )
    ).scalar_one_or_none()
    if art is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Export artifact not found.")

    storage: LocalStorageService = request.app.state.storage
    try:
        data = storage.read_bytes("exports", art.storage_key)
    except (StorageError, FileNotFoundError):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Stored export artifact is missing or unavailable.",
        )

    record_audit_event(
        db,
        company_id=company.id,
        actor_user_id=user.id,
        action="export.download_requested",
        entity_type="export_artifact",
        entity_id=art.id,
        outcome=AuditOutcome.SUCCESS,
        metadata={
            "export_batch_id": export_id,
            "filename": art.filename,
            "size_bytes": len(data),
        },
    )
    db.commit()

    safe_name = art.filename.replace('"', "").replace("\r", "").replace("\n", "")
    return Response(
        content=data,
        media_type=art.content_type,
        headers={
            "Content-Disposition": f'attachment; filename="{safe_name}"',
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )
