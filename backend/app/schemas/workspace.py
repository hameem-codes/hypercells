from __future__ import annotations

from datetime import date, datetime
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
    supplier_name: str | None = None
    reference_number: str | None = None
    document_date: date | None = None
    lifecycle_status: str
    extraction_outcome: str | None = None
    extraction_source: str | None = None
    grand_total_paise: int | None = None
    currency: str | None = None
    current_revision: int
    failure_code: str | None = None
    failure_message: str | None = None
    created_at: datetime
    updated_at: datetime


class DocumentLineItemResponse(BaseModel):
    id: str
    line_position: int
    description: str
    hsn_sac: str | None = None
    quantity_scaled: int
    unit: str | None = None
    unit_price_paise: int
    discount_paise: int | None = None
    taxable_amount_paise: int
    tax_rate_bps: int | None = None
    cgst_paise: int | None = None
    sgst_paise: int | None = None
    igst_paise: int | None = None
    line_total_paise: int


class DocumentRevisionResponse(BaseModel):
    id: str
    revision_number: int
    parent_revision_id: str | None = None
    revision_origin: str | None = None
    change_note: str | None = None
    supplier_name: str | None = None
    supplier_gstin: str | None = None
    supplier_state: str | None = None
    reference_number: str | None = None
    document_date: date | None = None
    place_of_supply: str | None = None
    currency: str
    taxable_amount_paise: int | None = None
    cgst_paise: int | None = None
    sgst_paise: int | None = None
    igst_paise: int | None = None
    other_charges_paise: int | None = None
    grand_total_paise: int | None = None
    extraction_source: str
    created_at: datetime
    line_items: list[DocumentLineItemResponse]


class DocumentDetailResponse(BaseModel):
    id: str
    document_ref: str
    original_filename: str
    mime_type: str
    file_size_bytes: int
    document_type: str
    lifecycle_status: str
    extraction_outcome: str | None = None
    extraction_source: str | None = None
    current_revision: int
    failure_code: str | None = None
    failure_message: str | None = None
    created_at: datetime
    updated_at: datetime
    revision: DocumentRevisionResponse | None = None
    validation_summary: dict[str, object] | None = None
    validation_findings: list[dict[str, object]] = []


class DocumentListResponse(BaseModel):
    items: list[DocumentListItem]
    total: int
    page: int
    page_size: int
    status_counts: dict[str, int]


class UploadFileOutcomeResponse(BaseModel):
    filename: str
    outcome: str
    document_id: str | None = None
    document_reference: str | None = None
    status: str | None = None
    extraction_outcome: str | None = None
    error_code: str | None = None
    message: str | None = None


class UploadSummaryResponse(BaseModel):
    accepted: int
    duplicates: int
    rejected: int
    failed: int


class UploadBatchResponse(BaseModel):
    items: list[UploadFileOutcomeResponse]
    summary: UploadSummaryResponse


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
