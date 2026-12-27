from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.db.base import utc_now
from app.models import (
    AuditOutcome,
    Document,
    DocumentLifecycleStatus,
    DocumentRevision,
    DocumentType,
    LineItem,
    User,
    ValidationOutcome,
    ValidationResult,
    ValidationSeverity,
)
from app.services.auth import record_audit_event
from app.services.validation.calculations import CalculatedTotals, RULESET_VERSION
from app.services.validation.rules import (
    Finding,
    normalize_identity,
    validate_invoice_revision,
    validate_receipt_revision,
    validate_unknown_document,
)


@dataclass(frozen=True)
class ValidationRunSummary:
    run_id: str
    revision_id: str
    revision_number: int
    ruleset_version: str
    outcome: str  # passed | passed_with_warnings | failed
    blocking_error_count: int
    warning_count: int
    validated_at: datetime
    findings: list[Finding]
    calculated_totals: CalculatedTotals
    lifecycle_status: str


def _indian_financial_year(doc_date: object | None) -> int | None:
    """Return Indian FY start year (Apr 1 - Mar 31), e.g. 2026-12-10 -> 2026, 2027-02-01 -> 2026."""
    if doc_date is None:
        return None
    year = getattr(doc_date, "year", None)
    month = getattr(doc_date, "month", None)
    if not isinstance(year, int) or not isinstance(month, int):
        return None
    return year if month >= 4 else year - 1


def _find_semantic_duplicate_invoices(
    db: Session,
    *,
    company_id: str,
    exclude_document_id: str,
    supplier_name: str | None,
    supplier_gstin: str | None,
    reference_number: str | None,
    document_date: object | None = None,
) -> list[str]:
    norm_ref = normalize_identity(reference_number)
    norm_gstin = normalize_identity(supplier_gstin)
    norm_sup = normalize_identity(supplier_name)
    if not norm_ref or (not norm_gstin and not norm_sup):
        return []
    target_fy = _indian_financial_year(document_date)

    rows = db.execute(
        select(Document, DocumentRevision)
        .join(
            DocumentRevision,
            (DocumentRevision.document_id == Document.id)
            & (DocumentRevision.revision_number == Document.current_revision),
        )
        .where(
            Document.company_id == company_id,
            Document.id != exclude_document_id,
            Document.document_type == DocumentType.INVOICE,
        )
    ).all()

    matches: list[str] = []
    for doc, rev in rows:
        if normalize_identity(rev.reference_number) != norm_ref:
            continue
        other_fy = _indian_financial_year(rev.document_date)
        if target_fy is not None and other_fy is not None and target_fy != other_fy:
            continue
        other_gstin = normalize_identity(rev.supplier_gstin)
        other_sup = normalize_identity(rev.supplier_name)
        if norm_gstin and other_gstin and norm_gstin == other_gstin:
            matches.append(doc.document_ref)
        elif not norm_gstin or not other_gstin:
            if norm_sup and other_sup and norm_sup == other_sup:
                matches.append(doc.document_ref)
    return matches


def run_validation_for_revision(
    *,
    db: Session,
    settings: Settings,
    document: Document,
    revision: DocumentRevision,
    actor: User,
) -> ValidationRunSummary:
    """Deterministically validate an exact current DocumentRevision and persist findings."""
    line_rows = (
        db.execute(
            select(LineItem)
            .where(LineItem.document_revision_id == revision.id)
            .order_by(LineItem.line_position.asc())
        )
        .scalars()
        .all()
    )
    line_dicts: list[dict[str, object]] = [
        {
            "line_position": li.line_position,
            "description": li.description,
            "quantity_scaled": li.quantity_scaled,
            "unit_price_paise": li.unit_price_paise,
            "discount_paise": li.discount_paise,
            "taxable_amount_paise": li.taxable_amount_paise,
            "tax_rate_bps": li.tax_rate_bps,
            "cgst_paise": li.cgst_paise,
            "sgst_paise": li.sgst_paise,
            "igst_paise": li.igst_paise,
            "line_total_paise": li.line_total_paise,
        }
        for li in line_rows
    ]

    supplier_state = None
    if isinstance(revision.extraction_metadata, dict):
        raw_state = revision.extraction_metadata.get("supplier_state")
        if isinstance(raw_state, str) and raw_state.strip():
            supplier_state = raw_state.strip()

    record_audit_event(
        db,
        company_id=document.company_id,
        actor_user_id=actor.id,
        action="document.validation.started",
        entity_type="document",
        entity_id=document.id,
        outcome=AuditOutcome.SUCCESS,
        metadata={
            "document_ref": document.document_ref,
            "revision_number": revision.revision_number,
        },
    )

    if document.document_type == DocumentType.INVOICE:
        dup_refs = _find_semantic_duplicate_invoices(
            db,
            company_id=document.company_id,
            exclude_document_id=document.id,
            supplier_name=revision.supplier_name,
            supplier_gstin=revision.supplier_gstin,
            reference_number=revision.reference_number,
            document_date=revision.document_date,
        )
        findings, totals = validate_invoice_revision(
            supplier_name=revision.supplier_name,
            supplier_gstin=revision.supplier_gstin,
            supplier_state=supplier_state,
            reference_number=revision.reference_number,
            document_date=revision.document_date,
            place_of_supply=revision.place_of_supply,
            currency=revision.currency,
            taxable_amount_paise=revision.taxable_amount_paise,
            cgst_paise=revision.cgst_paise,
            sgst_paise=revision.sgst_paise,
            igst_paise=revision.igst_paise,
            other_charges_paise=revision.other_charges_paise,
            grand_total_paise=revision.grand_total_paise,
            line_items=line_dicts,
            demo_enabled=settings.demo_enabled,
            duplicate_refs=dup_refs,
        )
    elif document.document_type == DocumentType.RECEIPT:
        findings, totals = validate_receipt_revision(
            supplier_name=revision.supplier_name,
            document_date=revision.document_date,
            currency=revision.currency,
            grand_total_paise=revision.grand_total_paise,
            line_items=line_dicts,
        )
    else:
        findings, totals = validate_unknown_document()

    blocking_count = sum(1 for f in findings if f.blocking)
    warning_count = sum(1 for f in findings if not f.blocking and f.outcome == ValidationOutcome.WARNING)

    if blocking_count > 0:
        outcome = "failed"
        next_status = DocumentLifecycleStatus.NEEDS_REVIEW
        audit_action = "document.validation.failed"
        audit_outcome = AuditOutcome.ATTENTION
    elif warning_count > 0:
        outcome = "passed_with_warnings"
        next_status = DocumentLifecycleStatus.VALIDATED
        audit_action = "document.validation.passed_with_warnings"
        audit_outcome = AuditOutcome.SUCCESS
    else:
        outcome = "passed"
        next_status = DocumentLifecycleStatus.VALIDATED
        audit_action = "document.validation.passed"
        audit_outcome = AuditOutcome.SUCCESS

    run_id = str(uuid4())
    now = utc_now()
    if not findings:
        db.add(
            ValidationResult(
                document_revision_id=revision.id,
                validation_code="VALIDATION_PASSED",
                severity=ValidationSeverity.INFO,
                outcome=ValidationOutcome.PASS,
                message="All deterministic financial checks passed.",
                related_field=None,
                run_id=run_id,
                ruleset_version=RULESET_VERSION,
                expected_value=None,
                actual_value=None,
                difference_value=None,
                blocking=False,
                line_item_position=None,
                created_at=now,
            )
        )
    else:
        for finding in findings:
            db.add(
                ValidationResult(
                    document_revision_id=revision.id,
                    validation_code=finding.code,
                    severity=finding.severity,
                    outcome=finding.outcome,
                    message=finding.message,
                    related_field=finding.related_field,
                    run_id=run_id,
                    ruleset_version=RULESET_VERSION,
                    expected_value=finding.expected_value,
                    actual_value=finding.actual_value,
                    difference_value=finding.difference_value,
                    blocking=finding.blocking,
                    line_item_position=finding.line_item_position,
                    created_at=now,
                )
            )

    # Update lifecycle ONLY if this revision is still current
    if document.current_revision == revision.revision_number:
        document.lifecycle_status = next_status

    record_audit_event(
        db,
        company_id=document.company_id,
        actor_user_id=actor.id,
        action=audit_action,
        entity_type="document",
        entity_id=document.id,
        outcome=audit_outcome,
        metadata={
            "document_ref": document.document_ref,
            "revision_number": revision.revision_number,
            "blocking_error_count": blocking_count,
            "warning_count": warning_count,
            "ruleset_version": RULESET_VERSION,
        },
    )
    db.commit()

    return ValidationRunSummary(
        run_id=run_id,
        revision_id=revision.id,
        revision_number=revision.revision_number,
        ruleset_version=RULESET_VERSION,
        outcome=outcome,
        blocking_error_count=blocking_count,
        warning_count=warning_count,
        validated_at=now,
        findings=findings,
        calculated_totals=totals,
        lifecycle_status=document.lifecycle_status.value,
    )


def get_latest_validation_for_revision(
    db: Session,
    revision_id: str,
) -> tuple[str | None, str | None, datetime | None, list[ValidationResult]]:
    """Return the latest validation run's rows for a specific revision (preserves history)."""
    latest_row = db.execute(
        select(ValidationResult)
        .where(ValidationResult.document_revision_id == revision_id)
        .order_by(ValidationResult.created_at.desc())
        .limit(1)
    ).scalar_one_or_none()
    if latest_row is None:
        return None, None, None, []

    if latest_row.run_id:
        rows = (
            db.execute(
                select(ValidationResult)
                .where(
                    ValidationResult.document_revision_id == revision_id,
                    ValidationResult.run_id == latest_row.run_id,
                )
                .order_by(ValidationResult.blocking.desc(), ValidationResult.validation_code.asc())
            )
            .scalars()
            .all()
        )
    else:
        rows = [latest_row]

    return latest_row.run_id, latest_row.ruleset_version, latest_row.created_at, list(rows)
