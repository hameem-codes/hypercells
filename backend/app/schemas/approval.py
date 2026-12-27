from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class ApprovalRequestCreate(BaseModel):
    expected_revision_number: int = Field(ge=1)
    destination: str = Field(min_length=1, max_length=32)
    expected_validation_run_id: str | None = Field(default=None, max_length=64)


class ApproveDecisionRequest(BaseModel):
    expected_revision_number: int = Field(ge=1)
    expected_validation_run_id: str | None = Field(default=None, max_length=64)
    acknowledge_warnings: bool = False
    acknowledged_warning_codes: list[str] = Field(default_factory=list)


class ReturnDecisionRequest(BaseModel):
    expected_revision_number: int = Field(ge=1)
    reason: str = Field(min_length=1, max_length=500)


class ApprovalListItemResponse(BaseModel):
    id: str
    document_id: str
    document_ref: str
    original_filename: str
    document_type: str
    supplier_name: str | None = None
    reference_number: str | None = None
    document_revision_id: str
    revision_number: int
    grand_total_paise: int | None = None
    currency: str
    destination: str
    approval_status: str
    is_current_revision: bool
    is_export_authorized: bool
    warning_count: int
    warnings_acknowledged: bool
    requested_by_name: str | None = None
    requested_at: datetime
    decided_by_name: str | None = None
    decided_at: datetime | None = None
    decision_reason: str | None = None
    invalidated_at: datetime | None = None
    invalidation_reason: str | None = None


class ApprovalListResponse(BaseModel):
    items: list[ApprovalListItemResponse]
    total: int
    page: int
    page_size: int
    status_counts: dict[str, int]


class ApprovalWarningItem(BaseModel):
    code: str
    message: str
    related_field: str | None = None


class ApprovalDetailResponse(BaseModel):
    id: str
    company_id: str
    document_id: str
    document_ref: str
    original_filename: str
    document_type: str
    document_lifecycle_status: str
    document_revision_id: str
    revision_number: int
    is_current_revision: bool
    destination: str
    approval_status: str
    validation_run_id: str | None = None
    ruleset_version: str | None = None
    warning_count: int
    warnings: list[ApprovalWarningItem]
    warnings_acknowledged: bool
    acknowledged_warning_codes: list[str]
    acknowledged_at: datetime | None = None
    requested_by_name: str | None = None
    requested_at: datetime
    decided_by_name: str | None = None
    decided_at: datetime | None = None
    decision_reason: str | None = None
    invalidated_at: datetime | None = None
    invalidation_reason: str | None = None
    is_export_authorized: bool
    can_approve: bool
    can_return: bool
    revision: dict[str, object]
