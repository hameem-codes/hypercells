from __future__ import annotations

from datetime import datetime
from uuid import uuid4

from sqlalchemy import (
    Boolean,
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
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, UTCDateTime, utc_now
from app.models.enums import ApprovalStatus, DeliveryDestination


def _new_id() -> str:
    return str(uuid4())


class Approval(Base):
    """Authorization request/decision bound to a specific revision and destination."""

    __tablename__ = "approvals"
    __table_args__ = (
        UniqueConstraint(
            "id",
            "company_id",
            "document_id",
            "document_revision_id",
            "authorized_destination",
            name="uq_approvals_delivery_binding",
        ),
        ForeignKeyConstraint(
            ["document_id", "company_id"],
            ["documents.id", "documents.company_id"],
            name="fk_approvals_doc_same_company",
            ondelete="RESTRICT",
        ),
        ForeignKeyConstraint(
            ["document_revision_id", "document_id", "company_id"],
            [
                "document_revisions.id",
                "document_revisions.document_id",
                "document_revisions.company_id",
            ],
            name="fk_approvals_revision_matches_doc_company",
            ondelete="RESTRICT",
        ),
        ForeignKeyConstraint(
            ["requested_by_user_id", "company_id"],
            ["users.id", "users.company_id"],
            name="fk_approvals_requester_same_company",
            ondelete="RESTRICT",
        ),
        ForeignKeyConstraint(
            ["decided_by_user_id", "company_id"],
            ["users.id", "users.company_id"],
            name="fk_approvals_decider_same_company",
            ondelete="RESTRICT",
        ),
        Index("ix_approvals_company_status", "company_id", "approval_status"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_id)
    company_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("companies.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    document_id: Mapped[str] = mapped_column(String(36), nullable=False, index=True)
    document_revision_id: Mapped[str] = mapped_column(String(36), nullable=False, index=True)

    requested_by_user_id: Mapped[str] = mapped_column(String(36), nullable=False)
    requested_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, default=utc_now)

    approval_status: Mapped[ApprovalStatus] = mapped_column(
        SAEnum(ApprovalStatus, native_enum=False, length=32),
        nullable=False,
        default=ApprovalStatus.PENDING,
    )
    decided_by_user_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    decided_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    decision_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    authorized_destination: Mapped[DeliveryDestination] = mapped_column(
        SAEnum(DeliveryDestination, native_enum=False, length=32),
        nullable=False,
        default=DeliveryDestination.CSV,
    )

    # Phase 1.6 revision/validation binding & supersession metadata
    revision_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    validation_run_id: Mapped[str | None] = mapped_column(String(36), nullable=True, index=True)
    ruleset_version: Mapped[str | None] = mapped_column(String(32), nullable=True)
    warning_count: Mapped[int | None] = mapped_column(Integer, nullable=True, default=0)
    warnings_acknowledged: Mapped[bool | None] = mapped_column(Boolean, nullable=True, default=False)
    acknowledged_warning_codes: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    acknowledged_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    invalidated_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    invalidation_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    superseded_by_revision_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
