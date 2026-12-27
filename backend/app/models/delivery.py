from __future__ import annotations

from datetime import datetime
from uuid import uuid4

from sqlalchemy import (
    BigInteger,
    Enum as SAEnum,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, UTCDateTime, utc_now
from app.models.enums import DeliveryDestination, DeliveryStatus


def _new_id() -> str:
    return str(uuid4())


class ExportBatch(Base):
    """Represents a single CSV export generation operation (1 or more authorized documents)."""

    __tablename__ = "export_batches"
    __table_args__ = (
        Index("ix_export_batches_company_created", "company_id", "created_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_id)
    company_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("companies.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    requested_by_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    destination: Mapped[DeliveryDestination] = mapped_column(
        SAEnum(DeliveryDestination, native_enum=False, length=32),
        nullable=False,
        default=DeliveryDestination.CSV,
    )
    status: Mapped[DeliveryStatus] = mapped_column(
        SAEnum(DeliveryStatus, native_enum=False, length=32),
        nullable=False,
        default=DeliveryStatus.PENDING,
    )
    document_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    reused_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, default=utc_now)
    completed_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    error_details: Mapped[str | None] = mapped_column(Text, nullable=True)


class ExportArtifact(Base):
    """Immutable generated file belonging to an ExportBatch."""

    __tablename__ = "export_artifacts"
    __table_args__ = (
        Index("ix_export_artifacts_batch", "export_batch_id"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_id)
    export_batch_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("export_batches.id", ondelete="RESTRICT"), nullable=False
    )
    company_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("companies.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    artifact_type: Mapped[str] = mapped_column(String(48), nullable=False)
    filename: Mapped[str] = mapped_column(String(200), nullable=False)
    content_type: Mapped[str] = mapped_column(String(120), nullable=False)
    storage_key: Mapped[str] = mapped_column(String(512), nullable=False, unique=True)
    sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False)
    record_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, default=utc_now)


class Delivery(Base):
    """Idempotent delivery record bound to an exact approved revision and destination."""

    __tablename__ = "deliveries"
    __table_args__ = (
        UniqueConstraint("idempotency_key", name="uq_deliveries_idempotency_key"),
        UniqueConstraint(
            "document_revision_id",
            "destination",
            name="uq_deliveries_revision_destination",
        ),
        UniqueConstraint("approval_id", "destination", name="uq_deliveries_approval_destination"),
        ForeignKeyConstraint(
            ["approval_id", "company_id", "document_id", "document_revision_id", "destination"],
            [
                "approvals.id",
                "approvals.company_id",
                "approvals.document_id",
                "approvals.document_revision_id",
                "approvals.authorized_destination",
            ],
            name="fk_deliveries_matches_approval_binding",
            ondelete="RESTRICT",
        ),
        Index("ix_deliveries_company_status", "company_id", "delivery_status"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_id)
    company_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("companies.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    document_id: Mapped[str] = mapped_column(String(36), nullable=False, index=True)
    document_revision_id: Mapped[str] = mapped_column(String(36), nullable=False, index=True)
    approval_id: Mapped[str] = mapped_column(String(36), nullable=False, index=True)

    destination: Mapped[DeliveryDestination] = mapped_column(
        SAEnum(DeliveryDestination, native_enum=False, length=32),
        nullable=False,
        default=DeliveryDestination.CSV,
    )
    delivery_status: Mapped[DeliveryStatus] = mapped_column(
        SAEnum(DeliveryStatus, native_enum=False, length=32),
        nullable=False,
        default=DeliveryStatus.PENDING,
    )
    idempotency_key: Mapped[str] = mapped_column(String(128), nullable=False)
    export_storage_key: Mapped[str | None] = mapped_column(String(512), nullable=True, unique=True)

    # Phase 1.7 metadata
    export_batch_id: Mapped[str | None] = mapped_column(String(36), nullable=True, index=True)
    revision_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    exported_amount_paise: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    currency: Mapped[str | None] = mapped_column(String(8), nullable=True)
    requested_by_user_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    export_sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    export_size_bytes: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    attempt_count: Mapped[int] = mapped_column(Integer, nullable=False, default=1)

    created_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, default=utc_now)
    completed_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    error_details: Mapped[str | None] = mapped_column(Text, nullable=True)
