from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.db.base import utc_now
from app.models import (
    Approval,
    ApprovalStatus,
    AuditOutcome,
    DeliveryDestination,
    Document,
    DocumentLifecycleStatus,
    DocumentRevision,
    DocumentType,
    User,
    ValidationOutcome,
    ValidationResult,
)
from app.services.auth import record_audit_event
from app.services.validation.engine import (
    _find_semantic_duplicate_invoices,
    get_latest_validation_for_revision,
)


class ApprovalError(RuntimeError):
    """Structured error raised by approval/authorization guards."""

    def __init__(self, code: str, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


@dataclass(frozen=True)
class ExportAuthorizationResult:
    approval: Approval
    revision: DocumentRevision


def _parse_destination(destination: str) -> DeliveryDestination:
    cleaned = destination.strip().lower()
    if cleaned == DeliveryDestination.CSV.value:
        return DeliveryDestination.CSV
    raise ApprovalError(
        "UNSUPPORTED_DESTINATION",
        f"Destination '{destination}' is not supported. Only 'csv' is available in Phase 1.",
        status_code=400,
    )


def _get_revision_warnings(
    db: Session, revision_id: str
) -> tuple[str | None, str | None, int, list[ValidationResult]]:
    run_id, ruleset_version, _validated_at, rows = get_latest_validation_for_revision(
        db, revision_id
    )
    blocking = sum(1 for r in rows if bool(r.blocking))
    warnings = [r for r in rows if not bool(r.blocking) and r.outcome == ValidationOutcome.WARNING]
    return run_id, ruleset_version, blocking, warnings


def _assert_no_new_semantic_duplicate(
    db: Session, document: Document, revision: DocumentRevision
) -> None:
    if document.document_type != DocumentType.INVOICE:
        return
    dup_refs = _find_semantic_duplicate_invoices(
        db,
        company_id=document.company_id,
        exclude_document_id=document.id,
        supplier_name=revision.supplier_name,
        supplier_gstin=revision.supplier_gstin,
        reference_number=revision.reference_number,
        document_date=revision.document_date,
    )
    if dup_refs:
        raise ApprovalError(
            "DUPLICATE_INVOICE_DETECTED",
            f"Validation context changed: duplicate invoice detected ({', '.join(dup_refs)}).",
            status_code=409,
        )


def _check_approval_permission(settings: Settings, actor: User, approval_requester_id: str | None) -> None:
    if actor.role.lower() != "administrator" and not settings.demo_enabled:
        raise ApprovalError(
            "APPROVAL_PERMISSION_DENIED",
            "User is not authorized to approve financial documents.",
            status_code=403,
        )
    if approval_requester_id is not None and actor.id == approval_requester_id:
        if not settings.demo_enabled:
            raise ApprovalError(
                "SELF_APPROVAL_FORBIDDEN",
                "Self-approval is disabled outside authorized local demonstration mode.",
                status_code=403,
            )


def request_approval(
    *,
    db: Session,
    settings: Settings,
    document: Document,
    actor: User,
    expected_revision_number: int,
    destination: str,
    expected_validation_run_id: str | None = None,
) -> tuple[Approval, bool]:
    """Create (or return existing active pending) approval request bound to exact revision."""
    dest = _parse_destination(destination)

    if document.current_revision != expected_revision_number:
        raise ApprovalError(
            "STALE_REVISION",
            f"Document is at revision {document.current_revision}; expected {expected_revision_number}.",
            status_code=409,
        )

    revision = db.execute(
        select(DocumentRevision).where(
            DocumentRevision.document_id == document.id,
            DocumentRevision.company_id == document.company_id,
            DocumentRevision.revision_number == document.current_revision,
        )
    ).scalar_one_or_none()
    if revision is None:
        raise ApprovalError("REVISION_NOT_FOUND", "Current revision not found.", status_code=404)

    # Idempotent return if identical pending request already exists
    existing_pending = db.execute(
        select(Approval).where(
            Approval.company_id == document.company_id,
            Approval.document_id == document.id,
            Approval.document_revision_id == revision.id,
            Approval.authorized_destination == dest,
            Approval.approval_status == ApprovalStatus.PENDING,
            Approval.invalidated_at.is_(None),
        )
    ).scalar_one_or_none()
    if existing_pending is not None:
        return existing_pending, False

    existing_approved = db.execute(
        select(Approval).where(
            Approval.company_id == document.company_id,
            Approval.document_id == document.id,
            Approval.document_revision_id == revision.id,
            Approval.authorized_destination == dest,
            Approval.approval_status == ApprovalStatus.APPROVED,
            Approval.invalidated_at.is_(None),
        )
    ).scalar_one_or_none()
    if existing_approved is not None:
        raise ApprovalError(
            "ALREADY_APPROVED",
            "This revision is already approved for the requested destination.",
            status_code=409,
        )

    if document.lifecycle_status != DocumentLifecycleStatus.VALIDATED:
        raise ApprovalError(
            "DOCUMENT_NOT_VALIDATED",
            "Only validated documents can request approval.",
            status_code=409,
        )

    run_id, ruleset_version, blocking, warnings = _get_revision_warnings(db, revision.id)
    if run_id is None:
        raise ApprovalError(
            "VALIDATION_REQUIRED",
            "Run deterministic financial validation before requesting approval.",
            status_code=409,
        )
    if expected_validation_run_id and expected_validation_run_id != run_id:
        raise ApprovalError(
            "STALE_VALIDATION_RUN",
            "Validation run has changed. Refresh and try again.",
            status_code=409,
        )
    if blocking > 0:
        raise ApprovalError(
            "BLOCKING_VALIDATION_ERRORS",
            "Resolve all blocking validation errors before requesting approval.",
            status_code=409,
        )

    _assert_no_new_semantic_duplicate(db, document, revision)

    # Atomically reserve document lifecycle so concurrent duplicate requests cannot
    # both insert a pending approval for the same revision and destination.
    transition = db.execute(
        update(Document)
        .where(
            Document.id == document.id,
            Document.company_id == document.company_id,
            Document.current_revision == revision.revision_number,
            Document.lifecycle_status == DocumentLifecycleStatus.VALIDATED,
        )
        .values(lifecycle_status=DocumentLifecycleStatus.AWAITING_APPROVAL)
    )
    if transition.rowcount != 1:
        db.rollback()
        existing_race = db.execute(
            select(Approval).where(
                Approval.company_id == document.company_id,
                Approval.document_id == document.id,
                Approval.document_revision_id == revision.id,
                Approval.authorized_destination == dest,
                Approval.approval_status == ApprovalStatus.PENDING,
                Approval.invalidated_at.is_(None),
            )
        ).scalar_one_or_none()
        if existing_race is not None:
            return existing_race, False
        raise ApprovalError(
            "APPROVAL_CONFLICT",
            "Approval request could not be created due to a concurrent state change.",
            status_code=409,
        )

    approval = Approval(
        company_id=document.company_id,
        document_id=document.id,
        document_revision_id=revision.id,
        revision_number=revision.revision_number,
        requested_by_user_id=actor.id,
        requested_at=utc_now(),
        approval_status=ApprovalStatus.PENDING,
        authorized_destination=dest,
        validation_run_id=run_id,
        ruleset_version=ruleset_version,
        warning_count=len(warnings),
        warnings_acknowledged=False,
    )
    db.add(approval)
    db.flush()
    record_audit_event(
        db,
        company_id=document.company_id,
        actor_user_id=actor.id,
        action="approval.requested",
        entity_type="approval",
        entity_id=approval.id,
        outcome=AuditOutcome.SUCCESS,
        metadata={
            "document_ref": document.document_ref,
            "revision_number": revision.revision_number,
            "destination": dest.value,
            "warning_count": len(warnings),
        },
    )
    db.commit()
    return approval, True


def approve_request(
    *,
    db: Session,
    settings: Settings,
    approval: Approval,
    actor: User,
    expected_revision_number: int,
    expected_validation_run_id: str | None = None,
    acknowledge_warnings: bool = False,
    acknowledged_warning_codes: list[str] | None = None,
) -> Approval:
    """Explicitly approve a pending request bound to the current validated revision."""
    if approval.approval_status != ApprovalStatus.PENDING or approval.invalidated_at is not None:
        raise ApprovalError(
            "APPROVAL_NOT_PENDING",
            f"Approval request cannot be approved (status: {approval.approval_status.value}).",
            status_code=409,
        )

    _check_approval_permission(settings, actor, approval.requested_by_user_id)

    document = db.get(Document, approval.document_id)
    revision = db.get(DocumentRevision, approval.document_revision_id)
    if document is None or revision is None or document.company_id != approval.company_id:
        raise ApprovalError("DOCUMENT_NOT_FOUND", "Bound document or revision not found.", status_code=404)

    if (
        document.current_revision != expected_revision_number
        or revision.revision_number != document.current_revision
    ):
        raise ApprovalError(
            "STALE_REVISION",
            "Approval request is bound to a superseded revision.",
            status_code=409,
        )

    run_id, _ruleset_version, blocking, warnings = _get_revision_warnings(db, revision.id)
    if run_id is None or blocking > 0:
        raise ApprovalError(
            "VALIDATION_INVALID",
            "Current revision no longer passes blocking financial validation.",
            status_code=409,
        )
    if expected_validation_run_id and expected_validation_run_id != run_id:
        raise ApprovalError(
            "STALE_VALIDATION_RUN",
            "Validation run changed since request was loaded. Refresh and review again.",
            status_code=409,
        )
    if approval.validation_run_id and approval.validation_run_id != run_id:
        raise ApprovalError(
            "VALIDATION_RUN_CHANGED",
            "Document was revalidated after approval was requested. Request fresh approval.",
            status_code=409,
        )

    _assert_no_new_semantic_duplicate(db, document, revision)

    warning_codes = sorted({w.validation_code for w in warnings})
    if warning_codes:
        if not acknowledge_warnings:
            raise ApprovalError(
                "WARNING_ACKNOWLEDGEMENT_REQUIRED",
                "Explicit acknowledgement of active validation warnings is required before approval.",
                status_code=400,
            )
        if acknowledged_warning_codes:
            provided = set(acknowledged_warning_codes)
            if not set(warning_codes).issubset(provided):
                raise ApprovalError(
                    "WARNING_ACKNOWLEDGEMENT_MISMATCH",
                    "Acknowledged warning codes do not cover all current warnings.",
                    status_code=400,
                )

    now = utc_now()
    # Conditional atomic update prevents approve/return race double-writes
    result = db.execute(
        update(Approval)
        .where(
            Approval.id == approval.id,
            Approval.approval_status == ApprovalStatus.PENDING,
            Approval.invalidated_at.is_(None),
        )
        .values(
            approval_status=ApprovalStatus.APPROVED,
            decided_by_user_id=actor.id,
            decided_at=now,
            warnings_acknowledged=bool(warning_codes and acknowledge_warnings),
            acknowledged_warning_codes=warning_codes if warning_codes else None,
            acknowledged_at=now if warning_codes else None,
        )
    )
    if result.rowcount != 1:
        db.rollback()
        raise ApprovalError(
            "APPROVAL_CONFLICT",
            "Approval request was already decided or superseded.",
            status_code=409,
        )

    document.lifecycle_status = DocumentLifecycleStatus.APPROVED
    record_audit_event(
        db,
        company_id=document.company_id,
        actor_user_id=actor.id,
        action="approval.approved",
        entity_type="approval",
        entity_id=approval.id,
        outcome=AuditOutcome.SUCCESS,
        metadata={
            "document_ref": document.document_ref,
            "revision_number": revision.revision_number,
            "destination": approval.authorized_destination.value,
            "warnings_acknowledged": bool(warning_codes),
        },
    )
    db.commit()
    db.refresh(approval)
    return approval


def return_request(
    *,
    db: Session,
    approval: Approval,
    actor: User,
    expected_revision_number: int,
    reason: str,
) -> Approval:
    """Return a pending approval request for correction with a mandatory reason."""
    cleaned_reason = (reason or "").strip()
    if not cleaned_reason:
        raise ApprovalError(
            "RETURN_REASON_REQUIRED",
            "A non-empty reason is required when returning a document.",
            status_code=400,
        )
    if len(cleaned_reason) > 500:
        raise ApprovalError(
            "RETURN_REASON_TOO_LONG",
            "Return reason must be 500 characters or fewer.",
            status_code=400,
        )
    if approval.approval_status != ApprovalStatus.PENDING or approval.invalidated_at is not None:
        raise ApprovalError(
            "APPROVAL_NOT_PENDING",
            f"Approval request cannot be returned (status: {approval.approval_status.value}).",
            status_code=409,
        )

    document = db.get(Document, approval.document_id)
    if document is None or document.company_id != approval.company_id:
        raise ApprovalError("DOCUMENT_NOT_FOUND", "Bound document not found.", status_code=404)
    if document.current_revision != expected_revision_number:
        raise ApprovalError(
            "STALE_REVISION",
            "Document revision has changed. Refresh before returning.",
            status_code=409,
        )

    now = utc_now()
    result = db.execute(
        update(Approval)
        .where(
            Approval.id == approval.id,
            Approval.approval_status == ApprovalStatus.PENDING,
            Approval.invalidated_at.is_(None),
        )
        .values(
            approval_status=ApprovalStatus.RETURNED,
            decided_by_user_id=actor.id,
            decided_at=now,
            decision_reason=cleaned_reason,
        )
    )
    if result.rowcount != 1:
        db.rollback()
        raise ApprovalError(
            "APPROVAL_CONFLICT",
            "Approval request was already decided or superseded.",
            status_code=409,
        )

    document.lifecycle_status = DocumentLifecycleStatus.NEEDS_REVIEW
    record_audit_event(
        db,
        company_id=document.company_id,
        actor_user_id=actor.id,
        action="approval.returned",
        entity_type="approval",
        entity_id=approval.id,
        outcome=AuditOutcome.ATTENTION,
        metadata={
            "document_ref": document.document_ref,
            "revision_number": approval.revision_number,
            "reason": cleaned_reason,
        },
    )
    db.commit()
    db.refresh(approval)
    return approval


def invalidate_approvals_for_new_revision(
    *,
    db: Session,
    document: Document,
    new_revision_id: str,
    actor_user_id: str,
) -> None:
    """Called transactionally when a new financial revision is saved.

    - Pending requests for earlier revisions become INVALIDATED (superseded).
    - Approved requests for earlier revisions preserve their immutable decision
      (`approval_status='approved'`, `decided_by_user_id`, `decided_at`) while
      recording `invalidated_at` so they are no longer export-authorized.
    """
    now = utc_now()
    active_approvals = (
        db.execute(
            select(Approval).where(
                Approval.company_id == document.company_id,
                Approval.document_id == document.id,
                Approval.document_revision_id != new_revision_id,
                Approval.invalidated_at.is_(None),
                Approval.approval_status.in_(
                    (ApprovalStatus.PENDING, ApprovalStatus.APPROVED)
                ),
            )
        )
        .scalars()
        .all()
    )
    for appr in active_approvals:
        appr.invalidated_at = now
        appr.superseded_by_revision_id = new_revision_id
        if appr.approval_status == ApprovalStatus.PENDING:
            appr.approval_status = ApprovalStatus.INVALIDATED
            appr.invalidation_reason = "Superseded by a new financial revision."
            action = "approval.superseded"
        else:
            appr.invalidation_reason = "Authorization invalidated by a newer financial revision."
            action = "approval.authorization.invalidated"
        record_audit_event(
            db,
            company_id=document.company_id,
            actor_user_id=actor_user_id,
            action=action,
            entity_type="approval",
            entity_id=appr.id,
            outcome=AuditOutcome.ATTENTION,
            metadata={
                "document_ref": document.document_ref,
                "previous_revision_id": appr.document_revision_id,
                "new_revision_id": new_revision_id,
            },
        )


def assert_export_authorized(
    *,
    db: Session,
    company_id: str,
    document_id: str,
    revision_id: str,
    destination: str,
) -> ExportAuthorizationResult:
    """Reusable Phase 1.7 authorization guard verifying exact approved revision & destination."""
    dest = _parse_destination(destination)

    document = db.execute(
        select(Document).where(
            Document.id == document_id,
            Document.company_id == company_id,
        )
    ).scalar_one_or_none()
    if document is None:
        raise ApprovalError("DOCUMENT_NOT_FOUND", "Document not found for company.", status_code=404)

    revision = db.execute(
        select(DocumentRevision).where(
            DocumentRevision.id == revision_id,
            DocumentRevision.document_id == document.id,
            DocumentRevision.company_id == company_id,
        )
    ).scalar_one_or_none()
    if revision is None:
        raise ApprovalError("REVISION_NOT_FOUND", "Revision not found for document.", status_code=404)

    if document.current_revision != revision.revision_number:
        raise ApprovalError(
            "STALE_REVISION_NOT_AUTHORIZED",
            "Only the current revision of a document can be exported.",
            status_code=403,
        )

    approval = db.execute(
        select(Approval).where(
            Approval.company_id == company_id,
            Approval.document_id == document.id,
            Approval.document_revision_id == revision.id,
            Approval.authorized_destination == dest,
            Approval.approval_status == ApprovalStatus.APPROVED,
            Approval.invalidated_at.is_(None),
        )
    ).scalar_one_or_none()
    if approval is None:
        raise ApprovalError(
            "EXPORT_NOT_AUTHORIZED",
            "No valid active approval exists for this revision and destination.",
            status_code=403,
        )

    run_id, _ruleset_version, blocking, warnings = _get_revision_warnings(db, revision.id)
    if run_id is None or blocking > 0:
        raise ApprovalError(
            "VALIDATION_FAILED",
            "Current revision no longer passes financial validation.",
            status_code=403,
        )
    if warnings and not approval.warnings_acknowledged:
        raise ApprovalError(
            "WARNING_ACKNOWLEDGEMENT_MISSING",
            "Required validation warnings were not acknowledged.",
            status_code=403,
        )
    _assert_no_new_semantic_duplicate(db, document, revision)

    return ExportAuthorizationResult(approval=approval, revision=revision)
