from __future__ import annotations

from datetime import datetime
from typing import Generic, TypeVar

from pydantic import BaseModel

T = TypeVar("T")


class WorkspaceSummaryResponse(BaseModel):
    total_documents: int
    uploaded_documents: int
    processing_documents: int
    needs_review_documents: int
    validated_documents: int
    pending_approvals: int
    approved_documents: int
    exported_documents: int
    failed_documents: int
    deliveries: int
    learned_mappings: int


class WorkspaceSettingsResponse(BaseModel):
    company_id: str
    company_name: str
    timezone: str
    date_format: str
    currency: str
    updated_at: datetime


class DocumentListItem(BaseModel):
    id: str
    document_ref: str
    original_filename: str
    document_type: str
    lifecycle_status: str
    current_revision: int
    created_at: datetime
    updated_at: datetime


class ApprovalListItem(BaseModel):
    id: str
    document_id: str
    document_revision_id: str
    approval_status: str
    authorized_destination: str
    requested_at: datetime
    decided_at: datetime | None = None
    decision_reason: str | None = None


class DeliveryListItem(BaseModel):
    id: str
    document_id: str
    document_revision_id: str
    approval_id: str
    destination: str
    delivery_status: str
    created_at: datetime
    completed_at: datetime | None = None


class MappingListItem(BaseModel):
    id: str
    mapping_type: str
    extracted_source_name: str
    target_name: str
    confirmation_source: str
    is_active: bool
    usage_count: int
    updated_at: datetime


class AuditEventListItem(BaseModel):
    id: str
    action: str
    entity_type: str
    entity_id: str | None = None
    actor_user_id: str | None = None
    actor_name: str | None = None
    outcome: str
    event_metadata: dict[str, object] | None = None
    created_at: datetime


class CollectionResponse(BaseModel, Generic[T]):
    items: list[T]
    total: int
