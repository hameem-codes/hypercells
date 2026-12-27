from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, Field

from app.models.enums import DocumentType


class EditableLineItemInput(BaseModel):
    line_position: int = Field(ge=1)
    description: str = Field(min_length=0, max_length=500)
    hsn_sac: str | None = Field(default=None, max_length=32)
    quantity_scaled: int = Field(ge=0)
    unit: str | None = Field(default=None, max_length=32)
    unit_price_paise: int = Field(ge=0)
    discount_paise: int | None = Field(default=None, ge=0)
    taxable_amount_paise: int = Field(ge=0)
    tax_rate_bps: int | None = Field(default=None, ge=0, le=10000)
    cgst_paise: int | None = Field(default=None, ge=0)
    sgst_paise: int | None = Field(default=None, ge=0)
    igst_paise: int | None = Field(default=None, ge=0)
    line_total_paise: int = Field(ge=0)


class SaveRevisionRequest(BaseModel):
    expected_revision_number: int = Field(ge=1)
    document_type: DocumentType | None = None
    supplier_name: str | None = Field(default=None, max_length=255)
    supplier_gstin: str | None = Field(default=None, max_length=32)
    supplier_state: str | None = Field(default=None, max_length=120)
    reference_number: str | None = Field(default=None, max_length=100)
    document_date: date | None = None
    place_of_supply: str | None = Field(default=None, max_length=120)
    currency: str | None = Field(default="INR", max_length=3)
    taxable_amount_paise: int | None = Field(default=None, ge=0)
    cgst_paise: int | None = Field(default=None, ge=0)
    sgst_paise: int | None = Field(default=None, ge=0)
    igst_paise: int | None = Field(default=None, ge=0)
    other_charges_paise: int | None = Field(default=None, ge=0)
    grand_total_paise: int | None = Field(default=None, ge=0)
    line_items: list[EditableLineItemInput] = Field(default_factory=list)
    change_note: str | None = Field(default=None, max_length=500)


class ValidateDocumentRequest(BaseModel):
    expected_revision_number: int = Field(ge=1)


class ValidationFindingResponse(BaseModel):
    code: str
    severity: str
    outcome: str
    message: str
    related_field: str | None = None
    line_item_position: int | None = None
    expected_value: str | None = None
    actual_value: str | None = None
    difference_value: str | None = None
    blocking: bool


class ValidationSummaryResponse(BaseModel):
    run_id: str | None = None
    ruleset_version: str | None = None
    outcome: Literal["passed", "passed_with_warnings", "failed", "not_validated"]
    blocking_error_count: int
    warning_count: int
    validated_at: str | None = None


class CalculatedTotalsResponse(BaseModel):
    line_taxable_sum_paise: int
    line_cgst_sum_paise: int
    line_sgst_sum_paise: int
    line_igst_sum_paise: int
    line_total_sum_paise: int
    expected_grand_total_paise: int
    gst_treatment: str


class ValidateDocumentResponse(BaseModel):
    document_id: str
    revision_id: str
    revision_number: int
    lifecycle_status: str
    validation: ValidationSummaryResponse
    calculated_totals: CalculatedTotalsResponse
    findings: list[ValidationFindingResponse]


class RevisionHistoryItemResponse(BaseModel):
    id: str
    revision_number: int
    parent_revision_id: str | None = None
    revision_origin: str | None = None
    extraction_source: str
    change_note: str | None = None
    created_by_name: str | None = None
    created_at: str
    supplier_name: str | None = None
    reference_number: str | None = None
    grand_total_paise: int | None = None
    validation_outcome: str | None = None
    blocking_error_count: int = 0
    warning_count: int = 0
