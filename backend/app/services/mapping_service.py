from __future__ import annotations

import re
from dataclasses import dataclass

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.base import utc_now
from app.models import (
    AuditOutcome,
    Document,
    DocumentRevision,
    LearnedMapping,
    MappingType,
    MappingUsage,
    User,
)
from app.services.auth import record_audit_event

_MULTI_SPACE_RE = re.compile(r"\s+")


class MappingError(RuntimeError):
    """Structured error raised by learned mapping operations."""

    def __init__(self, code: str, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


def normalize_gstin(raw: str | None) -> str | None:
    if not raw:
        return None
    cleaned = _MULTI_SPACE_RE.sub("", raw.strip()).upper()
    return cleaned or None


def normalize_supplier_name(raw: str | None) -> str | None:
    if not raw:
        return None
    cleaned = _MULTI_SPACE_RE.sub(" ", raw.strip()).upper()
    return cleaned or None


def is_synthetic_demo_gstin(gstin: str | None) -> bool:
    norm = normalize_gstin(gstin)
    return bool(norm and "DEMO" in norm)


def resolve_vendor_identity(
    supplier_name: str | None, supplier_gstin: str | None
) -> tuple[str | None, str]:
    """Return (normalized_source_identity, match_method).

    Prefers exact normalized supplier GSTIN when present. Falls back conservatively
    to exact normalized supplier name without stripping legal suffixes.
    """
    norm_gstin = normalize_gstin(supplier_gstin)
    if norm_gstin:
        return f"gstin:{norm_gstin}", "exact_gstin"
    norm_name = normalize_supplier_name(supplier_name)
    if norm_name:
        return f"name:{norm_name}", "normalized_name"
    return None, "none"


def _validate_target_ledger(raw: str) -> str:
    cleaned = _MULTI_SPACE_RE.sub(" ", (raw or "").strip())
    if not cleaned:
        raise MappingError("INVALID_LEDGER", "Target accounting ledger name is required.", 400)
    if len(cleaned) > 255:
        raise MappingError("INVALID_LEDGER", "Target accounting ledger must be 255 chars or fewer.", 400)
    return cleaned


@dataclass(frozen=True)
class VendorSuggestion:
    document_id: str
    document_revision_id: str
    revision_number: int
    supplier_name: str | None
    supplier_gstin: str | None
    normalized_source_identity: str | None
    mapping_status: str
    match_method: str
    match_label: str
    existing_mapping_id: str | None
    suggested_ledger: str | None
    confirmed_ledger_for_document: str | None
    confirmation_required: bool
    usage_count: int
    is_synthetic_gstin: bool


def get_vendor_suggestion(
    db: Session,
    *,
    company_id: str,
    document: Document,
    revision: DocumentRevision,
) -> VendorSuggestion:
    """Read-only deterministic lookup. Never creates mappings or increments usage."""
    norm_id, match_method = resolve_vendor_identity(revision.supplier_name, revision.supplier_gstin)
    synth = is_synthetic_demo_gstin(revision.supplier_gstin)

    if not norm_id:
        return VendorSuggestion(
            document_id=document.id,
            document_revision_id=revision.id,
            revision_number=revision.revision_number,
            supplier_name=revision.supplier_name,
            supplier_gstin=revision.supplier_gstin,
            normalized_source_identity=None,
            mapping_status="identity_missing",
            match_method="none",
            match_label="No supplier identity available",
            existing_mapping_id=None,
            suggested_ledger=None,
            confirmed_ledger_for_document=None,
            confirmation_required=True,
            usage_count=0,
            is_synthetic_gstin=False,
        )

    mapping = db.execute(
        select(LearnedMapping).where(
            LearnedMapping.company_id == company_id,
            LearnedMapping.mapping_type == MappingType.VENDOR,
            LearnedMapping.normalized_source_identity == norm_id,
            LearnedMapping.is_active.is_(True),
        )
    ).scalar_one_or_none()

    if mapping is None:
        return VendorSuggestion(
            document_id=document.id,
            document_revision_id=revision.id,
            revision_number=revision.revision_number,
            supplier_name=revision.supplier_name,
            supplier_gstin=revision.supplier_gstin,
            normalized_source_identity=norm_id,
            mapping_status="no_mapping",
            match_method=match_method,
            match_label="No mapping found — confirmation required",
            existing_mapping_id=None,
            suggested_ledger=None,
            confirmed_ledger_for_document=None,
            confirmation_required=True,
            usage_count=0,
            is_synthetic_gstin=synth,
        )

    usage = db.execute(
        select(MappingUsage).where(
            MappingUsage.company_id == company_id,
            MappingUsage.mapping_id == mapping.id,
            MappingUsage.document_id == document.id,
        )
    ).scalar_one_or_none()

    if usage is not None:
        label = (
            "Confirmed for this document (exact supplier identifier match)"
            if match_method == "exact_gstin"
            else "Confirmed for this document (supplier name match)"
        )
        return VendorSuggestion(
            document_id=document.id,
            document_revision_id=revision.id,
            revision_number=revision.revision_number,
            supplier_name=revision.supplier_name,
            supplier_gstin=revision.supplier_gstin,
            normalized_source_identity=norm_id,
            mapping_status="confirmed_for_document",
            match_method=match_method,
            match_label=label,
            existing_mapping_id=mapping.id,
            suggested_ledger=mapping.target_name,
            confirmed_ledger_for_document=usage.applied_target_name,
            confirmation_required=False,
            usage_count=int(mapping.usage_count),
            is_synthetic_gstin=synth,
        )

    label = (
        "Previously confirmed mapping (exact supplier identifier match)"
        if match_method == "exact_gstin"
        else "Previously confirmed mapping (supplier name match)"
    )
    return VendorSuggestion(
        document_id=document.id,
        document_revision_id=revision.id,
        revision_number=revision.revision_number,
        supplier_name=revision.supplier_name,
        supplier_gstin=revision.supplier_gstin,
        normalized_source_identity=norm_id,
        mapping_status="suggested",
        match_method=match_method,
        match_label=label,
        existing_mapping_id=mapping.id,
        suggested_ledger=mapping.target_name,
        confirmed_ledger_for_document=None,
        confirmation_required=True,
        usage_count=int(mapping.usage_count),
        is_synthetic_gstin=synth,
    )


def confirm_vendor_mapping(
    db: Session,
    *,
    company_id: str,
    actor: User,
    document: Document,
    expected_revision_number: int,
    mapping_type: str,
    target_ledger: str,
    existing_mapping_id: str | None = None,
) -> tuple[LearnedMapping, VendorSuggestion, bool, bool]:
    """Explicitly confirm (create or update) a company-scoped vendor mapping and record usage.

    Guarantees:
    - Does not modify financial totals, approvals, or historical exports.
    - Deduplicates usage per (mapping_id, document_id) so repeats never inflate usage_count.
    - Handles concurrent inserts safely via DB unique constraint + retry lookup.
    """
    mtype = mapping_type.strip().lower()
    if mtype != MappingType.VENDOR.value:
        raise MappingError(
            "UNSUPPORTED_MAPPING_TYPE",
            "Only 'vendor' mappings are supported in Phase 1.8. Stock-item mappings are deferred.",
            400,
        )

    ledger = _validate_target_ledger(target_ledger)

    if document.current_revision != expected_revision_number:
        raise MappingError(
            "STALE_REVISION",
            f"Document is at revision {document.current_revision}; expected {expected_revision_number}.",
            409,
        )

    revision = db.execute(
        select(DocumentRevision).where(
            DocumentRevision.document_id == document.id,
            DocumentRevision.company_id == company_id,
            DocumentRevision.revision_number == document.current_revision,
        )
    ).scalar_one_or_none()
    if revision is None:
        raise MappingError("REVISION_NOT_FOUND", "Current document revision not found.", 404)

    norm_id, _match_method = resolve_vendor_identity(revision.supplier_name, revision.supplier_gstin)
    if not norm_id:
        raise MappingError(
            "IDENTITY_MISSING",
            "Supplier name or GSTIN is required before confirming a vendor mapping.",
            400,
        )

    # Validate client-supplied existing_mapping_id belongs to this company if provided
    if existing_mapping_id:
        supplied = db.execute(
            select(LearnedMapping).where(
                LearnedMapping.id == existing_mapping_id,
                LearnedMapping.company_id == company_id,
            )
        ).scalar_one_or_none()
        if supplied is None:
            raise MappingError("MAPPING_NOT_FOUND", "Referenced mapping not found for company.", 404)

    now = utc_now()
    created_mapping = False
    mapping = db.execute(
        select(LearnedMapping).where(
            LearnedMapping.company_id == company_id,
            LearnedMapping.mapping_type == MappingType.VENDOR,
            LearnedMapping.normalized_source_identity == norm_id,
        )
    ).scalar_one_or_none()

    if mapping is None:
        mapping = LearnedMapping(
            company_id=company_id,
            mapping_type=MappingType.VENDOR,
            normalized_source_identity=norm_id,
            extracted_source_name=revision.supplier_name or norm_id,
            supplier_gstin=normalize_gstin(revision.supplier_gstin),
            target_name=ledger,
            confirmation_source="human_confirmed",
            confirmed_by_user_id=actor.id,
            source_document_id=document.id,
            source_revision_id=revision.id,
            is_active=True,
            usage_count=0,
            last_used_at=None,
            version=1,
            created_at=now,
            updated_at=now,
        )
        db.add(mapping)
        try:
            db.flush()
            created_mapping = True
            record_audit_event(
                db,
                company_id=company_id,
                actor_user_id=actor.id,
                action="mapping.created",
                entity_type="learned_mapping",
                entity_id=mapping.id,
                outcome=AuditOutcome.SUCCESS,
                metadata={
                    "mapping_type": MappingType.VENDOR.value,
                    "normalized_source_identity": norm_id,
                    "target_ledger": ledger,
                    "document_ref": document.document_ref,
                    "revision_number": revision.revision_number,
                },
            )
        except IntegrityError:
            db.rollback()
            mapping = db.execute(
                select(LearnedMapping).where(
                    LearnedMapping.company_id == company_id,
                    LearnedMapping.mapping_type == MappingType.VENDOR,
                    LearnedMapping.normalized_source_identity == norm_id,
                )
            ).scalar_one_or_none()
            if mapping is None:
                raise MappingError("MAPPING_CONFLICT", "Concurrent mapping confirmation conflict.", 409)
    else:
        prev_ledger = mapping.target_name
        was_inactive = not bool(mapping.is_active)
        if prev_ledger != ledger or was_inactive:
            mapping.target_name = ledger
            mapping.is_active = True
            mapping.confirmed_by_user_id = actor.id
            mapping.updated_at = now
            mapping.version = int(mapping.version or 1) + 1
            record_audit_event(
                db,
                company_id=company_id,
                actor_user_id=actor.id,
                action="mapping.updated",
                entity_type="learned_mapping",
                entity_id=mapping.id,
                outcome=AuditOutcome.SUCCESS,
                metadata={
                    "mapping_type": MappingType.VENDOR.value,
                    "previous_target_ledger": prev_ledger,
                    "new_target_ledger": ledger,
                    "reactivated": was_inactive,
                    "document_ref": document.document_ref,
                },
            )

    # Deduplicated usage per (mapping_id, document_id)
    existing_usage = db.execute(
        select(MappingUsage).where(
            MappingUsage.mapping_id == mapping.id,
            MappingUsage.document_id == document.id,
        )
    ).scalar_one_or_none()

    recorded_new_usage = False
    if existing_usage is None:
        usage = MappingUsage(
            company_id=company_id,
            mapping_id=mapping.id,
            document_id=document.id,
            document_revision_id=revision.id,
            applied_target_name=ledger,
            confirmed_by_user_id=actor.id,
            confirmed_at=now,
        )
        db.add(usage)
        try:
            db.flush()
            recorded_new_usage = True
            mapping.usage_count = int(mapping.usage_count or 0) + 1
            mapping.last_used_at = now
            record_audit_event(
                db,
                company_id=company_id,
                actor_user_id=actor.id,
                action="mapping.applied",
                entity_type="learned_mapping",
                entity_id=mapping.id,
                outcome=AuditOutcome.SUCCESS,
                metadata={
                    "document_ref": document.document_ref,
                    "revision_number": revision.revision_number,
                    "target_ledger": ledger,
                    "usage_count": mapping.usage_count,
                },
            )
        except IntegrityError:
            # Another concurrent request already recorded usage for this (mapping, document)
            db.rollback()
            mapping = db.execute(
                select(LearnedMapping).where(
                    LearnedMapping.company_id == company_id,
                    LearnedMapping.mapping_type == MappingType.VENDOR,
                    LearnedMapping.normalized_source_identity == norm_id,
                )
            ).scalar_one()
    else:
        existing_usage.applied_target_name = ledger
        existing_usage.document_revision_id = revision.id
        record_audit_event(
            db,
            company_id=company_id,
            actor_user_id=actor.id,
            action="mapping.confirmed",
            entity_type="learned_mapping",
            entity_id=mapping.id,
            outcome=AuditOutcome.SUCCESS,
            metadata={
                "document_ref": document.document_ref,
                "revision_number": revision.revision_number,
                "target_ledger": ledger,
                "repeat_confirmation": True,
            },
        )

    db.commit()
    db.refresh(mapping)
    suggestion = get_vendor_suggestion(db, company_id=company_id, document=document, revision=revision)
    return mapping, suggestion, created_mapping, recorded_new_usage


def update_mapping_ledger(
    db: Session,
    *,
    mapping: LearnedMapping,
    actor: User,
    expected_version: int,
    target_ledger: str,
) -> LearnedMapping:
    ledger = _validate_target_ledger(target_ledger)
    prev = mapping.target_name
    now = utc_now()
    res = db.execute(
        update(LearnedMapping)
        .where(
            LearnedMapping.id == mapping.id,
            LearnedMapping.company_id == mapping.company_id,
            LearnedMapping.version == expected_version,
        )
        .values(
            target_name=ledger,
            confirmed_by_user_id=actor.id,
            version=expected_version + 1,
            updated_at=now,
        )
    )
    if res.rowcount != 1:
        db.rollback()
        raise MappingError(
            "MAPPING_VERSION_CONFLICT",
            "Mapping was updated by another request. Refresh and try again.",
            409,
        )
    record_audit_event(
        db,
        company_id=mapping.company_id,
        actor_user_id=actor.id,
        action="mapping.updated",
        entity_type="learned_mapping",
        entity_id=mapping.id,
        outcome=AuditOutcome.SUCCESS,
        metadata={
            "previous_target_ledger": prev,
            "new_target_ledger": ledger,
            "version": expected_version + 1,
        },
    )
    db.commit()
    db.refresh(mapping)
    return mapping


def deactivate_mapping(
    db: Session,
    *,
    mapping: LearnedMapping,
    actor: User,
    expected_version: int,
) -> LearnedMapping:
    now = utc_now()
    res = db.execute(
        update(LearnedMapping)
        .where(
            LearnedMapping.id == mapping.id,
            LearnedMapping.company_id == mapping.company_id,
            LearnedMapping.version == expected_version,
        )
        .values(
            is_active=False,
            version=expected_version + 1,
            updated_at=now,
        )
    )
    if res.rowcount != 1:
        db.rollback()
        raise MappingError(
            "MAPPING_VERSION_CONFLICT",
            "Mapping was updated by another request. Refresh and try again.",
            409,
        )
    record_audit_event(
        db,
        company_id=mapping.company_id,
        actor_user_id=actor.id,
        action="mapping.deactivated",
        entity_type="learned_mapping",
        entity_id=mapping.id,
        outcome=AuditOutcome.ATTENTION,
        metadata={
            "target_ledger": mapping.target_name,
            "version": expected_version + 1,
        },
    )
    db.commit()
    db.refresh(mapping)
    return mapping
