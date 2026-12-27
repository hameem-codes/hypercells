from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_company, get_db
from app.models import (
    Approval,
    ApprovalStatus,
    AuditEvent,
    Company,
    Delivery,
    Document,
    DocumentLifecycleStatus,
    LearnedMapping,
    User,
    WorkspaceSettings,
)
from app.schemas.workspace import (
    ApprovalListItem,
    AuditEventListItem,
    CollectionResponse,
    DeliveryListItem,
    DocumentListItem,
    MappingListItem,
    WorkspaceSettingsResponse,
    WorkspaceSummaryResponse,
)

router = APIRouter(tags=["workspace"])


def _count_docs_by_status(
    db: Session, company_id: str, doc_status: DocumentLifecycleStatus
) -> int:
    return int(
        db.execute(
            select(func.count(Document.id)).where(
                Document.company_id == company_id,
                Document.lifecycle_status == doc_status,
            )
        ).scalar_one()
    )


@router.get("/workspace/summary", response_model=WorkspaceSummaryResponse)
def workspace_summary(
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> WorkspaceSummaryResponse:
    total_documents = int(
        db.execute(
            select(func.count(Document.id)).where(Document.company_id == company.id)
        ).scalar_one()
    )
    pending_approvals = int(
        db.execute(
            select(func.count(Approval.id)).where(
                Approval.company_id == company.id,
                Approval.approval_status == ApprovalStatus.PENDING,
            )
        ).scalar_one()
    )
    deliveries = int(
        db.execute(
            select(func.count(Delivery.id)).where(Delivery.company_id == company.id)
        ).scalar_one()
    )
    learned_mappings = int(
        db.execute(
            select(func.count(LearnedMapping.id)).where(LearnedMapping.company_id == company.id)
        ).scalar_one()
    )

    return WorkspaceSummaryResponse(
        total_documents=total_documents,
        uploaded_documents=_count_docs_by_status(db, company.id, DocumentLifecycleStatus.UPLOADED),
        processing_documents=_count_docs_by_status(
            db, company.id, DocumentLifecycleStatus.PROCESSING
        ),
        needs_review_documents=_count_docs_by_status(
            db, company.id, DocumentLifecycleStatus.NEEDS_REVIEW
        ),
        validated_documents=_count_docs_by_status(
            db, company.id, DocumentLifecycleStatus.VALIDATED
        ),
        pending_approvals=pending_approvals,
        approved_documents=_count_docs_by_status(db, company.id, DocumentLifecycleStatus.APPROVED),
        exported_documents=_count_docs_by_status(db, company.id, DocumentLifecycleStatus.EXPORTED),
        failed_documents=_count_docs_by_status(db, company.id, DocumentLifecycleStatus.FAILED),
        deliveries=deliveries,
        learned_mappings=learned_mappings,
    )


@router.get("/workspace/settings", response_model=WorkspaceSettingsResponse)
def workspace_settings(
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> WorkspaceSettingsResponse:
    row = db.execute(
        select(WorkspaceSettings).where(WorkspaceSettings.company_id == company.id)
    ).scalar_one_or_none()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace settings not found.",
        )
    return WorkspaceSettingsResponse(
        company_id=company.id,
        company_name=company.name,
        timezone=row.timezone,
        date_format=row.date_format,
        currency=row.currency,
        updated_at=row.updated_at,
    )


@router.get("/documents", response_model=CollectionResponse[DocumentListItem])
def list_documents(
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> CollectionResponse[DocumentListItem]:
    rows = (
        db.execute(
            select(Document)
            .where(Document.company_id == company.id)
            .order_by(Document.created_at.desc())
        )
        .scalars()
        .all()
    )
    items = [
        DocumentListItem(
            id=row.id,
            document_ref=row.document_ref,
            original_filename=row.original_filename,
            document_type=row.document_type.value,
            lifecycle_status=row.lifecycle_status.value,
            current_revision=row.current_revision,
            created_at=row.created_at,
            updated_at=row.updated_at,
        )
        for row in rows
    ]
    return CollectionResponse(items=items, total=len(items))


@router.get("/approvals", response_model=CollectionResponse[ApprovalListItem])
def list_approvals(
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> CollectionResponse[ApprovalListItem]:
    rows = (
        db.execute(
            select(Approval)
            .where(Approval.company_id == company.id)
            .order_by(Approval.requested_at.desc())
        )
        .scalars()
        .all()
    )
    items = [
        ApprovalListItem(
            id=row.id,
            document_id=row.document_id,
            document_revision_id=row.document_revision_id,
            approval_status=row.approval_status.value,
            authorized_destination=row.authorized_destination.value,
            requested_at=row.requested_at,
            decided_at=row.decided_at,
            decision_reason=row.decision_reason,
        )
        for row in rows
    ]
    return CollectionResponse(items=items, total=len(items))


@router.get("/deliveries", response_model=CollectionResponse[DeliveryListItem])
def list_deliveries(
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> CollectionResponse[DeliveryListItem]:
    rows = (
        db.execute(
            select(Delivery)
            .where(Delivery.company_id == company.id)
            .order_by(Delivery.created_at.desc())
        )
        .scalars()
        .all()
    )
    items = [
        DeliveryListItem(
            id=row.id,
            document_id=row.document_id,
            document_revision_id=row.document_revision_id,
            approval_id=row.approval_id,
            destination=row.destination.value,
            delivery_status=row.delivery_status.value,
            created_at=row.created_at,
            completed_at=row.completed_at,
        )
        for row in rows
    ]
    return CollectionResponse(items=items, total=len(items))


@router.get("/mappings", response_model=CollectionResponse[MappingListItem])
def list_mappings(
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> CollectionResponse[MappingListItem]:
    rows = (
        db.execute(
            select(LearnedMapping)
            .where(LearnedMapping.company_id == company.id)
            .order_by(LearnedMapping.updated_at.desc())
        )
        .scalars()
        .all()
    )
    items = [
        MappingListItem(
            id=row.id,
            mapping_type=row.mapping_type.value,
            extracted_source_name=row.extracted_source_name,
            target_name=row.target_name,
            confirmation_source=row.confirmation_source,
            is_active=row.is_active,
            usage_count=row.usage_count,
            updated_at=row.updated_at,
        )
        for row in rows
    ]
    return CollectionResponse(items=items, total=len(items))


@router.get("/audit-events", response_model=CollectionResponse[AuditEventListItem])
def list_audit_events(
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> CollectionResponse[AuditEventListItem]:
    rows = (
        db.execute(
            select(AuditEvent, User.name)
            .outerjoin(User, AuditEvent.actor_user_id == User.id)
            .where(AuditEvent.company_id == company.id)
            .order_by(AuditEvent.created_at.desc())
        )
        .all()
    )
    items = [
        AuditEventListItem(
            id=ev.id,
            action=ev.action,
            entity_type=ev.entity_type,
            entity_id=ev.entity_id,
            actor_user_id=ev.actor_user_id,
            actor_name=actor_name,
            outcome=ev.outcome.value,
            event_metadata=ev.event_metadata,
            created_at=ev.created_at,
        )
        for ev, actor_name in rows
    ]
    return CollectionResponse(items=items, total=len(items))
