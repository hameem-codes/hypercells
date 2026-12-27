from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field


class ExportDocumentTarget(BaseModel):
    document_id: str = Field(min_length=1, max_length=64)
    expected_revision_number: int = Field(ge=1)


class ExportRequestCreate(BaseModel):
    destination: str = Field(default="csv", min_length=1, max_length=32)
    documents: list[ExportDocumentTarget] = Field(min_length=1, max_length=100)


class ExportArtifactResponse(BaseModel):
    id: str
    export_batch_id: str
    artifact_type: str
    filename: str
    content_type: str
    sha256: str
    size_bytes: int
    record_count: int
    download_url: str
    created_at: datetime


class DeliveryDocumentSummary(BaseModel):
    delivery_id: str
    document_id: str
    document_ref: str
    document_type: str
    supplier_name: str | None
    revision_id: str
    revision_number: int
    approval_id: str
    destination: str
    exported_amount_paise: int | None
    currency: str | None
    delivery_status: str
    reused: bool


class ExportBatchResponse(BaseModel):
    export_batch_id: str
    destination: str
    status: str
    document_count: int
    reused_count: int
    deliveries: list[DeliveryDocumentSummary]
    artifacts: list[ExportArtifactResponse]
    created_at: datetime
    completed_at: datetime | None


class DeliveryListItemResponse(BaseModel):
    id: str
    export_batch_id: str | None
    document_id: str
    document_ref: str
    original_filename: str
    document_type: str
    supplier_name: str | None
    reference_number: str | None
    document_revision_id: str
    revision_number: int
    is_current_revision: bool
    approval_id: str
    destination: str
    delivery_status: str
    exported_amount_paise: int | None
    currency: str | None
    export_sha256: str | None
    export_size_bytes: int | None
    attempt_count: int
    created_at: datetime
    completed_at: datetime | None
    error_details: str | None
    artifacts: list[ExportArtifactResponse]


class DeliveryListResponse(BaseModel):
    items: list[DeliveryListItemResponse]
    total: int
    page: int
    page_size: int
    status_counts: dict[str, int]


class DeliveryDetailResponse(DeliveryListItemResponse):
    requested_by_name: str | None
    can_retry: bool
    revision_snapshot: dict
