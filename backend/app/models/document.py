from __future__ import annotations

from datetime import date, datetime
from typing import Any
from uuid import uuid4

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Date,
    Enum as SAEnum,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, UTCDateTime, utc_now
from app.models.enums import (
    DocumentLifecycleStatus,
    DocumentType,
    ValidationOutcome,
    ValidationSeverity,
)


def _new_id() -> str:
    return str(uuid4())


class Document(Base):
    __tablename__ = "documents"
    __table_args__ = (
        UniqueConstraint("id", "company_id", name="uq_documents_id_company"),
        UniqueConstraint("company_id", "document_ref", name="uq_documents_company_ref"),
        UniqueConstraint("company_id", "file_sha256", name="uq_documents_company_sha256"),
        CheckConstraint("file_size_bytes >= 0", name="file_size_non_negative"),
        CheckConstraint("current_revision >= 0", name="current_revision_non_negative"),
        ForeignKeyConstraint(
            ["uploaded_by_user_id", "company_id"],
            ["users.id", "users.company_id"],
            name="fk_documents_uploader_same_company",
            ondelete="RESTRICT",
        ),
        Index("ix_documents_company_status", "company_id", "lifecycle_status"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_id)
    document_ref: Mapped[str] = mapped_column(String(64), nullable=False)
    company_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("companies.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    uploaded_by_user_id: Mapped[str] = mapped_column(String(36), nullable=False, index=True)

    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    storage_key: Mapped[str] = mapped_column(String(512), nullable=False, unique=True)
    mime_type: Mapped[str] = mapped_column(String(120), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False)
    file_sha256: Mapped[str] = mapped_column(String(64), nullable=False)

    document_type: Mapped[DocumentType] = mapped_column(
        SAEnum(DocumentType, native_enum=False, length=32),
        nullable=False,
        default=DocumentType.UNKNOWN,
    )
    lifecycle_status: Mapped[DocumentLifecycleStatus] = mapped_column(
        SAEnum(DocumentLifecycleStatus, native_enum=False, length=32),
        nullable=False,
        default=DocumentLifecycleStatus.UPLOADED,
    )
    current_revision: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    extraction_outcome: Mapped[str | None] = mapped_column(String(48), nullable=True)
    extraction_source: Mapped[str | None] = mapped_column(String(64), nullable=True)
    failure_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    failure_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(
        UTCDateTime, nullable=False, default=utc_now, onupdate=utc_now
    )

    revisions: Mapped[list["DocumentRevision"]] = relationship(
        back_populates="document", order_by="DocumentRevision.revision_number"
    )


class DocumentRevision(Base):
    """Immutable-intended financial snapshot of a document's extracted/edited values.

    All monetary columns are stored as exact integer paise (INR * 100) to avoid
    binary floating-point rounding errors.
    """

    __tablename__ = "document_revisions"
    __table_args__ = (
        UniqueConstraint("document_id", "revision_number", name="uq_doc_revisions_doc_num"),
        UniqueConstraint(
            "id", "document_id", "company_id", name="uq_doc_revisions_id_doc_company"
        ),
        CheckConstraint("revision_number >= 1", name="revision_number_positive"),
        ForeignKeyConstraint(
            ["document_id", "company_id"],
            ["documents.id", "documents.company_id"],
            name="fk_doc_revisions_doc_same_company",
            ondelete="RESTRICT",
        ),
        ForeignKeyConstraint(
            ["created_by_user_id", "company_id"],
            ["users.id", "users.company_id"],
            name="fk_doc_revisions_creator_same_company",
            ondelete="RESTRICT",
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_id)
    company_id: Mapped[str] = mapped_column(String(36), nullable=False, index=True)
    document_id: Mapped[str] = mapped_column(String(36), nullable=False, index=True)
    revision_number: Mapped[int] = mapped_column(Integer, nullable=False)

    supplier_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    supplier_gstin: Mapped[str | None] = mapped_column(String(32), nullable=True)
    reference_number: Mapped[str | None] = mapped_column(String(100), nullable=True)
    document_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    place_of_supply: Mapped[str | None] = mapped_column(String(120), nullable=True)
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="INR")

    # Exact integer minor units (paise: 1 INR = 100 paise)
    taxable_amount_paise: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    cgst_paise: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    sgst_paise: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    igst_paise: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    other_charges_paise: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    grand_total_paise: Mapped[int | None] = mapped_column(BigInteger, nullable=True)

    extraction_source: Mapped[str] = mapped_column(String(64), nullable=False, default="simulated")
    extraction_metadata: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)

    # Phase 1.5 revision provenance
    parent_revision_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    revision_origin: Mapped[str | None] = mapped_column(String(32), nullable=True)
    change_note: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_by_user_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, default=utc_now)

    document: Mapped["Document"] = relationship(
        back_populates="revisions",
        foreign_keys=[document_id, company_id],
        overlaps="document",
    )
    line_items: Mapped[list["LineItem"]] = relationship(
        back_populates="revision", order_by="LineItem.line_position"
    )
    validation_results: Mapped[list["ValidationResult"]] = relationship(
        back_populates="revision"
    )


class LineItem(Base):
    """Exact line item belonging to a document revision.

    - Monetary fields: integer paise (scale 10^2).
    - quantity_scaled: integer scaled by 10,000 (4 decimal places).
    - tax_rate_bps: integer basis points (18.00% = 1800 bps).
    """

    __tablename__ = "line_items"
    __table_args__ = (
        UniqueConstraint("document_revision_id", "line_position", name="uq_line_items_rev_pos"),
        CheckConstraint("line_position >= 1", name="line_position_positive"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_id)
    document_revision_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("document_revisions.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    line_position: Mapped[int] = mapped_column(Integer, nullable=False)
    description: Mapped[str] = mapped_column(String(500), nullable=False)
    hsn_sac: Mapped[str | None] = mapped_column(String(32), nullable=True)

    quantity_scaled: Mapped[int] = mapped_column(BigInteger, nullable=False)
    unit: Mapped[str | None] = mapped_column(String(32), nullable=True)
    unit_price_paise: Mapped[int] = mapped_column(BigInteger, nullable=False)
    discount_paise: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    taxable_amount_paise: Mapped[int] = mapped_column(BigInteger, nullable=False)
    tax_rate_bps: Mapped[int | None] = mapped_column(Integer, nullable=True)
    cgst_paise: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    sgst_paise: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    igst_paise: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    line_total_paise: Mapped[int] = mapped_column(BigInteger, nullable=False)

    revision: Mapped["DocumentRevision"] = relationship(back_populates="line_items")


class ValidationResult(Base):
    __tablename__ = "validation_results"
    __table_args__ = (
        Index("ix_validation_results_rev_outcome", "document_revision_id", "outcome"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_id)
    document_revision_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("document_revisions.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    validation_code: Mapped[str] = mapped_column(String(80), nullable=False)
    severity: Mapped[ValidationSeverity] = mapped_column(
        SAEnum(ValidationSeverity, native_enum=False, length=24), nullable=False
    )
    outcome: Mapped[ValidationOutcome] = mapped_column(
        SAEnum(ValidationOutcome, native_enum=False, length=24), nullable=False
    )
    message: Mapped[str] = mapped_column(Text, nullable=False)
    related_field: Mapped[str | None] = mapped_column(String(120), nullable=True)
    # Phase 1.5 deterministic validation run metadata
    run_id: Mapped[str | None] = mapped_column(String(36), nullable=True, index=True)
    ruleset_version: Mapped[str | None] = mapped_column(String(32), nullable=True)
    expected_value: Mapped[str | None] = mapped_column(String(120), nullable=True)
    actual_value: Mapped[str | None] = mapped_column(String(120), nullable=True)
    difference_value: Mapped[str | None] = mapped_column(String(120), nullable=True)
    blocking: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    line_item_position: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, default=utc_now)

    revision: Mapped["DocumentRevision"] = relationship(back_populates="validation_results")
