from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field


class MappingConfirmationRequest(BaseModel):
    expected_revision_number: int = Field(ge=1)
    mapping_type: str = Field(default="vendor", min_length=1, max_length=32)
    target_ledger: str = Field(min_length=1, max_length=255)
    existing_mapping_id: str | None = Field(default=None, max_length=64)


class MappingUpdateRequest(BaseModel):
    expected_version: int = Field(ge=1)
    target_ledger: str = Field(min_length=1, max_length=255)


class MappingDeactivateRequest(BaseModel):
    expected_version: int = Field(ge=1)


class MappingUsageItemResponse(BaseModel):
    id: str
    document_id: str
    document_revision_id: str
    applied_target_name: str
    confirmed_by_name: str | None
    confirmed_at: datetime


class MappingListItemResponse(BaseModel):
    id: str
    mapping_type: str
    normalized_source_identity: str
    extracted_source_name: str
    supplier_gstin: str | None
    target_name: str
    confirmation_source: str
    confirmed_by_name: str | None
    source_document_id: str | None
    source_revision_id: str | None
    is_active: bool
    usage_count: int
    last_used_at: datetime | None
    version: int
    created_at: datetime
    updated_at: datetime


class MappingDetailResponse(MappingListItemResponse):
    usages: list[MappingUsageItemResponse]


class MappingListResponse(BaseModel):
    items: list[MappingListItemResponse]
    total: int
    page: int
    page_size: int
    counts: dict[str, int]


class DocumentMappingSuggestionResponse(BaseModel):
    document_id: str
    document_revision_id: str
    revision_number: int
    supplier_name: str | None
    supplier_gstin: str | None
    normalized_source_identity: str | None
    mapping_status: str  # no_mapping | suggested | confirmed_for_document | identity_missing
    match_method: str  # exact_gstin | normalized_name | none
    match_label: str
    existing_mapping_id: str | None
    suggested_ledger: str | None
    confirmed_ledger_for_document: str | None
    confirmation_required: bool
    usage_count: int
    is_synthetic_gstin: bool


class MappingConfirmationResponse(BaseModel):
    mapping: MappingListItemResponse
    suggestion: DocumentMappingSuggestionResponse
    created_mapping: bool
    recorded_new_usage: bool
