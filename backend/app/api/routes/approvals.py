from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_company, get_current_user, get_db, verify_same_origin
from app.core.config import Settings
from app.models import (
    Approval,
    ApprovalStatus,
    Company,
    Document,
    DocumentRevision,
    User,
    ValidationOutcome,
)
from app.schemas.approval import (
    ApprovalDetailResponse,
    ApprovalListItemResponse,
    ApprovalListResponse,
    ApprovalRequestCreate,
    ApprovalWarningItem,
    ApproveDecisionRequest,
    ReturnDecisionRequest,
)
from app.services.approval_service import (
    ApprovalError,
    approve_request,
    assert_export_authorized,
    request_approval,
    return_request,
)
from app.services.validation.engine import get_latest_validation_for_revision

router = APIRouter(tags=["approvals"])


def _build_detail_response(db: Session, approval: Approval) -> ApprovalDetailResponse:
    doc = db.get(Document, approval.document_id)
    rev = db.get(DocumentRevision, approval.document_revision_id)
    if doc is None or rev is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Approval record incomplete.")

    requester = db.get(User, approval.requested_by_user_id)
    decider = db.get(User, approval.decided_by_user_id) if approval.decided_by_user_id else None

    _run_id, ruleset_version, _validated_at, rows = get_latest_validation_for_revision(db, rev.id)
    warnings = [
        ApprovalWarningItem(
            code=r.validation_code,
            message=r.message,
            related_field=r.related_field,
        )
        for r in rows
        if not bool(r.blocking) and r.outcome == ValidationOutcome.WARNING
    ]

    is_current = doc.current_revision == rev.revision_number
    is_export_ok = False
    if approval.approval_status == ApprovalStatus.APPROVED and approval.invalidated_at is None and is_current:
        try:
            assert_export_authorized(
                db=db,
                company_id=approval.company_id,
                document_id=doc.id,
                revision_id=rev.id,
                destination=approval.authorized_destination.value,
            )
            is_export_ok = True
        except ApprovalError:
            is_export_ok = False

    is_pending_active = (
        approval.approval_status == ApprovalStatus.PENDING
        and approval.invalidated_at is None
        and is_current
    )

    return ApprovalDetailResponse(
        id=approval.id,
        company_id=approval.company_id,
        document_id=doc.id,
        document_ref=doc.document_ref,
        original_filename=doc.original_filename,
        document_type=doc.document_type.value,
        document_lifecycle_status=doc.lifecycle_status.value,
        document_revision_id=rev.id,
        revision_number=rev.revision_number,
        is_current_revision=is_current,
        destination=approval.authorized_destination.value,
        approval_status=approval.approval_status.value,
        validation_run_id=approval.validation_run_id,
        ruleset_version=approval.ruleset_version or ruleset_version,
        warning_count=len(warnings),
        warnings=warnings,
        warnings_acknowledged=bool(approval.warnings_acknowledged),
        acknowledged_warning_codes=list(approval.acknowledged_warning_codes or []),
        acknowledged_at=approval.acknowledged_at,
        requested_by_name=requester.name if requester else None,
        requested_at=approval.requested_at,
        decided_by_name=decider.name if decider else None,
        decided_at=approval.decided_at,
        decision_reason=approval.decision_reason,
        invalidated_at=approval.invalidated_at,
        invalidation_reason=approval.invalidation_reason,
        is_export_authorized=is_export_ok,
        can_approve=is_pending_active,
        can_return=is_pending_active,
        revision={
            "id": rev.id,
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
            "extraction_source": rev.extraction_source,
        },
    )


@router.post(
    "/documents/{document_id}/approval-requests",
    response_model=ApprovalDetailResponse,
    dependencies=[Depends(verify_same_origin)],
)
def create_approval_request(
    document_id: str,
    payload: ApprovalRequestCreate,
    request: Request,
    company: Company = Depends(get_current_company),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApprovalDetailResponse:
    doc = db.execute(
        select(Document).where(Document.id == document_id, Document.company_id == company.id)
    ).scalar_one_or_none()
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")

    settings: Settings = request.app.state.settings
    try:
        approval, _created = request_approval(
            db=db,
            settings=settings,
            document=doc,
            actor=user,
            expected_revision_number=payload.expected_revision_number,
            destination=payload.destination,
            expected_validation_run_id=payload.expected_validation_run_id,
        )
    except ApprovalError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    return _build_detail_response(db, approval)


@router.get("/approvals", response_model=ApprovalListResponse)
def list_approvals(
    search: str | None = Query(default=None, max_length=200),
    approval_status: ApprovalStatus | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> ApprovalListResponse:
    count_rows = db.execute(
        select(Approval.approval_status, func.count(Approval.id))
        .where(Approval.company_id == company.id)
        .group_by(Approval.approval_status)
    ).all()
    status_counts = {st.value: 0 for st in ApprovalStatus}
    total_all = 0
    for st, cnt in count_rows:
        status_counts[st.value] = int(cnt)
        total_all += int(cnt)
    status_counts["all"] = total_all

    base = (
        select(Approval, Document, DocumentRevision)
        .join(Document, Document.id == Approval.document_id)
        .join(DocumentRevision, DocumentRevision.id == Approval.document_revision_id)
        .where(Approval.company_id == company.id)
    )
    if approval_status is not None:
        base = base.where(Approval.approval_status == approval_status)
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        base = base.where(
            or_(
                Document.document_ref.ilike(pattern),
                Document.original_filename.ilike(pattern),
                DocumentRevision.supplier_name.ilike(pattern),
                DocumentRevision.reference_number.ilike(pattern),
            )
        )

    filtered_total = int(
        db.execute(select(func.count()).select_from(base.subquery())).scalar_one()
    )
    rows = db.execute(
        base.order_by(Approval.requested_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    items: list[ApprovalListItemResponse] = []
    for appr, doc, rev in rows:
        requester = db.get(User, appr.requested_by_user_id)
        decider = db.get(User, appr.decided_by_user_id) if appr.decided_by_user_id else None
        is_current = doc.current_revision == rev.revision_number
        is_export_ok = (
            appr.approval_status == ApprovalStatus.APPROVED
            and appr.invalidated_at is None
            and is_current
        )
        items.append(
            ApprovalListItemResponse(
                id=appr.id,
                document_id=doc.id,
                document_ref=doc.document_ref,
                original_filename=doc.original_filename,
                document_type=doc.document_type.value,
                supplier_name=rev.supplier_name,
                reference_number=rev.reference_number,
                document_revision_id=rev.id,
                revision_number=rev.revision_number,
                grand_total_paise=rev.grand_total_paise,
                currency=rev.currency,
                destination=appr.authorized_destination.value,
                approval_status=appr.approval_status.value,
                is_current_revision=is_current,
                is_export_authorized=is_export_ok,
                warning_count=int(appr.warning_count or 0),
                warnings_acknowledged=bool(appr.warnings_acknowledged),
                requested_by_name=requester.name if requester else None,
                requested_at=appr.requested_at,
                decided_by_name=decider.name if decider else None,
                decided_at=appr.decided_at,
                decision_reason=appr.decision_reason,
                invalidated_at=appr.invalidated_at,
                invalidation_reason=appr.invalidation_reason,
            )
        )

    return ApprovalListResponse(
        items=items,
        total=filtered_total,
        page=page,
        page_size=page_size,
        status_counts=status_counts,
    )


@router.get("/approvals/{approval_id}", response_model=ApprovalDetailResponse)
def get_approval_detail(
    approval_id: str,
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> ApprovalDetailResponse:
    approval = db.execute(
        select(Approval).where(Approval.id == approval_id, Approval.company_id == company.id)
    ).scalar_one_or_none()
    if approval is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Approval not found.")
    return _build_detail_response(db, approval)


@router.post(
    "/approvals/{approval_id}/approve",
    response_model=ApprovalDetailResponse,
    dependencies=[Depends(verify_same_origin)],
)
def approve_approval_request(
    approval_id: str,
    payload: ApproveDecisionRequest,
    request: Request,
    company: Company = Depends(get_current_company),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApprovalDetailResponse:
    approval = db.execute(
        select(Approval).where(Approval.id == approval_id, Approval.company_id == company.id)
    ).scalar_one_or_none()
    if approval is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Approval not found.")

    settings: Settings = request.app.state.settings
    try:
        updated = approve_request(
            db=db,
            settings=settings,
            approval=approval,
            actor=user,
            expected_revision_number=payload.expected_revision_number,
            expected_validation_run_id=payload.expected_validation_run_id,
            acknowledge_warnings=payload.acknowledge_warnings,
            acknowledged_warning_codes=payload.acknowledged_warning_codes,
        )
    except ApprovalError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    return _build_detail_response(db, updated)


@router.post(
    "/approvals/{approval_id}/return",
    response_model=ApprovalDetailResponse,
    dependencies=[Depends(verify_same_origin)],
)
def return_approval_request(
    approval_id: str,
    payload: ReturnDecisionRequest,
    company: Company = Depends(get_current_company),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApprovalDetailResponse:
    approval = db.execute(
        select(Approval).where(Approval.id == approval_id, Approval.company_id == company.id)
    ).scalar_one_or_none()
    if approval is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Approval not found.")

    try:
        updated = return_request(
            db=db,
            approval=approval,
            actor=user,
            expected_revision_number=payload.expected_revision_number,
            reason=payload.reason,
        )
    except ApprovalError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    return _build_detail_response(db, updated)
