from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import (
    AuditOutcome,
    Document,
    DocumentLifecycleStatus,
    DocumentRevision,
    LineItem,
    User,
)
from app.schemas.review import SaveRevisionRequest
from app.services.auth import record_audit_event


class RevisionConflictError(RuntimeError):
    """Raised when optimistic concurrency detects a stale expected revision number."""


@dataclass(frozen=True)
class SaveRevisionOutcome:
    revision: DocumentRevision
    created_new: bool
    changed_fields: list[str]


def _normalize_optional_str(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    return stripped if stripped else None


def _snapshot_lines(db: Session, revision_id: str) -> list[tuple[object, ...]]:
    rows = (
        db.execute(
            select(LineItem)
            .where(LineItem.document_revision_id == revision_id)
            .order_by(LineItem.line_position.asc())
        )
        .scalars()
        .all()
    )
    return [
        (
            li.line_position,
            li.description.strip(),
            _normalize_optional_str(li.hsn_sac),
            li.quantity_scaled,
            _normalize_optional_str(li.unit),
            li.unit_price_paise,
            li.discount_paise,
            li.taxable_amount_paise,
            li.tax_rate_bps,
            li.cgst_paise,
            li.sgst_paise,
            li.igst_paise,
            li.line_total_paise,
        )
        for li in rows
    ]


def save_human_revision(
    *,
    db: Session,
    document: Document,
    actor: User,
    payload: SaveRevisionRequest,
) -> SaveRevisionOutcome:
    """Create a new immutable DocumentRevision snapshot if any field or line item changed.

    - Enforces optimistic concurrency against `document.current_revision`.
    - Returns the existing revision (created_new=False) for a no-op save.
    - Never modifies historical revision rows or their line items.
    - Moves `validated` documents back to `needs_review` so revalidation is required.
    """
    if document.current_revision != payload.expected_revision_number:
        raise RevisionConflictError(
            f"Document is currently at revision {document.current_revision}; "
            f"expected revision {payload.expected_revision_number}. Refresh and retry."
        )

    current_rev = db.execute(
        select(DocumentRevision).where(
            DocumentRevision.document_id == document.id,
            DocumentRevision.company_id == document.company_id,
            DocumentRevision.revision_number == document.current_revision,
        )
    ).scalar_one_or_none()
    if current_rev is None:
        raise RevisionConflictError("Current document revision could not be loaded.")

    # Compute normalized header values
    new_doc_type = payload.document_type if payload.document_type is not None else document.document_type
    new_supplier_name = _normalize_optional_str(payload.supplier_name)
    new_supplier_gstin = _normalize_optional_str(payload.supplier_gstin)
    new_ref_no = _normalize_optional_str(payload.reference_number)
    new_place = _normalize_optional_str(payload.place_of_supply)
    new_currency = (_normalize_optional_str(payload.currency) or "INR").upper()

    prev_supplier_state = None
    if isinstance(current_rev.extraction_metadata, dict):
        raw = current_rev.extraction_metadata.get("supplier_state")
        if isinstance(raw, str):
            prev_supplier_state = _normalize_optional_str(raw)
    new_supplier_state = (
        _normalize_optional_str(payload.supplier_state)
        if payload.supplier_state is not None
        else prev_supplier_state
    )

    changed_fields: list[str] = []
    header_pairs = [
        ("document_type", document.document_type, new_doc_type),
        ("supplier_name", _normalize_optional_str(current_rev.supplier_name), new_supplier_name),
        ("supplier_gstin", _normalize_optional_str(current_rev.supplier_gstin), new_supplier_gstin),
        ("supplier_state", prev_supplier_state, new_supplier_state),
        ("reference_number", _normalize_optional_str(current_rev.reference_number), new_ref_no),
        ("document_date", current_rev.document_date, payload.document_date),
        ("place_of_supply", _normalize_optional_str(current_rev.place_of_supply), new_place),
        ("currency", (_normalize_optional_str(current_rev.currency) or "INR").upper(), new_currency),
        ("taxable_amount_paise", current_rev.taxable_amount_paise, payload.taxable_amount_paise),
        ("cgst_paise", current_rev.cgst_paise, payload.cgst_paise),
        ("sgst_paise", current_rev.sgst_paise, payload.sgst_paise),
        ("igst_paise", current_rev.igst_paise, payload.igst_paise),
        ("other_charges_paise", current_rev.other_charges_paise, payload.other_charges_paise),
        ("grand_total_paise", current_rev.grand_total_paise, payload.grand_total_paise),
    ]
    for name, old_val, new_val in header_pairs:
        if old_val != new_val:
            changed_fields.append(name)

    existing_lines = _snapshot_lines(db, current_rev.id)
    incoming_lines = [
        (
            idx + 1,
            li.description.strip(),
            _normalize_optional_str(li.hsn_sac),
            li.quantity_scaled,
            _normalize_optional_str(li.unit),
            li.unit_price_paise,
            li.discount_paise,
            li.taxable_amount_paise,
            li.tax_rate_bps,
            li.cgst_paise,
            li.sgst_paise,
            li.igst_paise,
            li.line_total_paise,
        )
        for idx, li in enumerate(payload.line_items)
    ]
    if existing_lines != incoming_lines:
        changed_fields.append("line_items")

    if not changed_fields:
        return SaveRevisionOutcome(
            revision=current_rev,
            created_new=False,
            changed_fields=[],
        )

    metadata = dict(current_rev.extraction_metadata or {})
    if new_supplier_state is not None:
        metadata["supplier_state"] = new_supplier_state
    else:
        metadata.pop("supplier_state", None)
    metadata["changed_fields"] = changed_fields

    next_number = current_rev.revision_number + 1
    new_rev = DocumentRevision(
        company_id=document.company_id,
        document_id=document.id,
        revision_number=next_number,
        parent_revision_id=current_rev.id,
        revision_origin="human_review",
        change_note=_normalize_optional_str(payload.change_note),
        supplier_name=new_supplier_name,
        supplier_gstin=new_supplier_gstin,
        reference_number=new_ref_no,
        document_date=payload.document_date,
        place_of_supply=new_place,
        currency=new_currency,
        taxable_amount_paise=payload.taxable_amount_paise,
        cgst_paise=payload.cgst_paise,
        sgst_paise=payload.sgst_paise,
        igst_paise=payload.igst_paise,
        other_charges_paise=payload.other_charges_paise,
        grand_total_paise=payload.grand_total_paise,
        extraction_source="human_review",
        extraction_metadata=metadata,
        created_by_user_id=actor.id,
    )

    try:
        db.add(new_rev)
        db.flush()

        for idx, li in enumerate(payload.line_items):
            db.add(
                LineItem(
                    document_revision_id=new_rev.id,
                    line_position=idx + 1,
                    description=li.description.strip(),
                    hsn_sac=_normalize_optional_str(li.hsn_sac),
                    quantity_scaled=li.quantity_scaled,
                    unit=_normalize_optional_str(li.unit),
                    unit_price_paise=li.unit_price_paise,
                    discount_paise=li.discount_paise,
                    taxable_amount_paise=li.taxable_amount_paise,
                    tax_rate_bps=li.tax_rate_bps,
                    cgst_paise=li.cgst_paise,
                    sgst_paise=li.sgst_paise,
                    igst_paise=li.igst_paise,
                    line_total_paise=li.line_total_paise,
                )
            )

        document.document_type = new_doc_type
        document.current_revision = next_number
        # Any edit invalidates prior validated status until revalidation passes
        document.lifecycle_status = DocumentLifecycleStatus.NEEDS_REVIEW
        from app.services.approval_service import invalidate_approvals_for_new_revision

        invalidate_approvals_for_new_revision(
            db=db,
            document=document,
            new_revision_id=new_rev.id,
            actor_user_id=actor.id,
        )
        record_audit_event(
            db,
            company_id=document.company_id,
            actor_user_id=actor.id,
            action="document.revision.created",
            entity_type="document",
            entity_id=document.id,
            outcome=AuditOutcome.SUCCESS,
            metadata={
                "document_ref": document.document_ref,
                "revision_number": next_number,
                "changed_fields": changed_fields,
            },
        )
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise RevisionConflictError("Concurrent revision update detected. Refresh and retry.") from exc

    return SaveRevisionOutcome(
        revision=new_rev,
        created_new=True,
        changed_fields=changed_fields,
    )
