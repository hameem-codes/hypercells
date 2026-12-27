from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_company, get_current_user, get_db, verify_same_origin
from app.models import (
    Company,
    Document,
    DocumentRevision,
    LearnedMapping,
    MappingType,
    MappingUsage,
    User,
)
from app.schemas.mapping import (
    DocumentMappingSuggestionResponse,
    MappingConfirmationRequest,
    MappingConfirmationResponse,
    MappingDeactivateRequest,
    MappingDetailResponse,
    MappingListItemResponse,
    MappingListResponse,
    MappingUpdateRequest,
    MappingUsageItemResponse,
)
from app.services.mapping_service import (
    MappingError,
    VendorSuggestion,
    confirm_vendor_mapping,
    deactivate_mapping,
    get_vendor_suggestion,
    update_mapping_ledger,
)

router = APIRouter(tags=["mappings"])


def _serialize_mapping(db: Session, m: LearnedMapping) -> MappingListItemResponse:
    confirmer = db.get(User, m.confirmed_by_user_id)
    return MappingListItemResponse(
        id=m.id,
        mapping_type=m.mapping_type.value,
        normalized_source_identity=m.normalized_source_identity,
        extracted_source_name=m.extracted_source_name,
        supplier_gstin=m.supplier_gstin,
        target_name=m.target_name,
        confirmation_source=m.confirmation_source,
        confirmed_by_name=confirmer.name if confirmer else None,
        source_document_id=m.source_document_id,
        source_revision_id=m.source_revision_id,
        is_active=bool(m.is_active),
        usage_count=int(m.usage_count or 0),
        last_used_at=m.last_used_at,
        version=int(m.version or 1),
        created_at=m.created_at,
        updated_at=m.updated_at,
    )


def _serialize_suggestion(s: VendorSuggestion) -> DocumentMappingSuggestionResponse:
    return DocumentMappingSuggestionResponse(
        document_id=s.document_id,
        document_revision_id=s.document_revision_id,
        revision_number=s.revision_number,
        supplier_name=s.supplier_name,
        supplier_gstin=s.supplier_gstin,
        normalized_source_identity=s.normalized_source_identity,
        mapping_status=s.mapping_status,
        match_method=s.match_method,
        match_label=s.match_label,
        existing_mapping_id=s.existing_mapping_id,
        suggested_ledger=s.suggested_ledger,
        confirmed_ledger_for_document=s.confirmed_ledger_for_document,
        confirmation_required=s.confirmation_required,
        usage_count=s.usage_count,
        is_synthetic_gstin=s.is_synthetic_gstin,
    )


@router.get("/mappings", response_model=MappingListResponse)
def list_mappings(
    search: str | None = Query(default=None, max_length=200),
    mapping_type: MappingType | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> MappingListResponse:
    type_counts = db.execute(
        select(LearnedMapping.mapping_type, func.count(LearnedMapping.id))
        .where(LearnedMapping.company_id == company.id)
        .group_by(LearnedMapping.mapping_type)
    ).all()
    counts = {"vendor": 0, "stock_item": 0, "all": 0}
    for mtype, cnt in type_counts:
        counts[mtype.value] = int(cnt)
        counts["all"] += int(cnt)

    base = select(LearnedMapping).where(LearnedMapping.company_id == company.id)
    if mapping_type is not None:
        base = base.where(LearnedMapping.mapping_type == mapping_type)
    if is_active is not None:
        base = base.where(LearnedMapping.is_active.is_(is_active))
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        base = base.where(
            or_(
                LearnedMapping.extracted_source_name.ilike(pattern),
                LearnedMapping.normalized_source_identity.ilike(pattern),
                LearnedMapping.target_name.ilike(pattern),
            )
        )

    total = int(db.execute(select(func.count()).select_from(base.subquery())).scalar_one())
    rows = (
        db.execute(
            base.order_by(LearnedMapping.updated_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .scalars()
        .all()
    )
    return MappingListResponse(
        items=[_serialize_mapping(db, m) for m in rows],
        total=total,
        page=page,
        page_size=page_size,
        counts=counts,
    )


@router.get("/mappings/{mapping_id}", response_model=MappingDetailResponse)
def get_mapping_detail(
    mapping_id: str,
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> MappingDetailResponse:
    m = db.execute(
        select(LearnedMapping).where(
            LearnedMapping.id == mapping_id,
            LearnedMapping.company_id == company.id,
        )
    ).scalar_one_or_none()
    if m is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mapping not found.")

    base = _serialize_mapping(db, m)
    usages_rows = (
        db.execute(
            select(MappingUsage)
            .where(MappingUsage.mapping_id == m.id, MappingUsage.company_id == company.id)
            .order_by(MappingUsage.confirmed_at.desc())
        )
        .scalars()
        .all()
    )
    usages = [
        MappingUsageItemResponse(
            id=u.id,
            document_id=u.document_id,
            document_revision_id=u.document_revision_id,
            applied_target_name=u.applied_target_name,
            confirmed_by_name=(db.get(User, u.confirmed_by_user_id).name if db.get(User, u.confirmed_by_user_id) else None),
            confirmed_at=u.confirmed_at,
        )
        for u in usages_rows
    ]
    return MappingDetailResponse(**base.model_dump(), usages=usages)


@router.patch(
    "/mappings/{mapping_id}",
    response_model=MappingListItemResponse,
    dependencies=[Depends(verify_same_origin)],
)
def patch_mapping(
    mapping_id: str,
    payload: MappingUpdateRequest,
    company: Company = Depends(get_current_company),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MappingListItemResponse:
    m = db.execute(
        select(LearnedMapping).where(
            LearnedMapping.id == mapping_id,
            LearnedMapping.company_id == company.id,
        )
    ).scalar_one_or_none()
    if m is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mapping not found.")
    try:
        updated = update_mapping_ledger(
            db,
            mapping=m,
            actor=user,
            expected_version=payload.expected_version,
            target_ledger=payload.target_ledger,
        )
    except MappingError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    return _serialize_mapping(db, updated)


@router.post(
    "/mappings/{mapping_id}/deactivate",
    response_model=MappingListItemResponse,
    dependencies=[Depends(verify_same_origin)],
)
def deactivate_mapping_route(
    mapping_id: str,
    payload: MappingDeactivateRequest,
    company: Company = Depends(get_current_company),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MappingListItemResponse:
    m = db.execute(
        select(LearnedMapping).where(
            LearnedMapping.id == mapping_id,
            LearnedMapping.company_id == company.id,
        )
    ).scalar_one_or_none()
    if m is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mapping not found.")
    try:
        updated = deactivate_mapping(
            db,
            mapping=m,
            actor=user,
            expected_version=payload.expected_version,
        )
    except MappingError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    return _serialize_mapping(db, updated)


@router.get(
    "/documents/{document_id}/mapping-suggestions",
    response_model=DocumentMappingSuggestionResponse,
)
def document_mapping_suggestions(
    document_id: str,
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> DocumentMappingSuggestionResponse:
    doc = db.execute(
        select(Document).where(Document.id == document_id, Document.company_id == company.id)
    ).scalar_one_or_none()
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    rev = db.execute(
        select(DocumentRevision).where(
            DocumentRevision.document_id == doc.id,
            DocumentRevision.company_id == company.id,
            DocumentRevision.revision_number == doc.current_revision,
        )
    ).scalar_one_or_none()
    if rev is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Revision not found.")
    suggestion = get_vendor_suggestion(db, company_id=company.id, document=doc, revision=rev)
    return _serialize_suggestion(suggestion)


@router.post(
    "/documents/{document_id}/mapping-confirmations",
    response_model=MappingConfirmationResponse,
    dependencies=[Depends(verify_same_origin)],
)
def document_mapping_confirmation(
    document_id: str,
    payload: MappingConfirmationRequest,
    company: Company = Depends(get_current_company),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MappingConfirmationResponse:
    doc = db.execute(
        select(Document).where(Document.id == document_id, Document.company_id == company.id)
    ).scalar_one_or_none()
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    try:
        mapping, suggestion, created, new_usage = confirm_vendor_mapping(
            db,
            company_id=company.id,
            actor=user,
            document=doc,
            expected_revision_number=payload.expected_revision_number,
            mapping_type=payload.mapping_type,
            target_ledger=payload.target_ledger,
            existing_mapping_id=payload.existing_mapping_id,
        )
    except MappingError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    return MappingConfirmationResponse(
        mapping=_serialize_mapping(db, mapping),
        suggestion=_serialize_suggestion(suggestion),
        created_mapping=created,
        recorded_new_usage=new_usage,
    )
