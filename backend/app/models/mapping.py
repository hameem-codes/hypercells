from __future__ import annotations

from datetime import datetime
from uuid import uuid4

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Enum as SAEnum,
    ForeignKey,
    ForeignKeyConstraint,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, UTCDateTime, utc_now
from app.models.enums import MappingType


def _new_id() -> str:
    return str(uuid4())


class LearnedMapping(Base):
    __tablename__ = "learned_mappings"
    __table_args__ = (
        UniqueConstraint(
            "company_id",
            "mapping_type",
            "normalized_source_identity",
            name="uq_learned_mappings_company_type_source",
        ),
        CheckConstraint("usage_count >= 0", name="usage_count_non_negative"),
        ForeignKeyConstraint(
            ["confirmed_by_user_id", "company_id"],
            ["users.id", "users.company_id"],
            name="fk_learned_mappings_confirmer_same_company",
            ondelete="RESTRICT",
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_id)
    company_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("companies.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    mapping_type: Mapped[MappingType] = mapped_column(
        SAEnum(MappingType, native_enum=False, length=32), nullable=False
    )
    normalized_source_identity: Mapped[str] = mapped_column(String(255), nullable=False)
    extracted_source_name: Mapped[str] = mapped_column(String(255), nullable=False)
    target_name: Mapped[str] = mapped_column(String(255), nullable=False)
    confirmation_source: Mapped[str] = mapped_column(
        String(64), nullable=False, default="human_confirmed"
    )
    confirmed_by_user_id: Mapped[str] = mapped_column(String(36), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    usage_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    created_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(
        UTCDateTime, nullable=False, default=utc_now, onupdate=utc_now
    )
