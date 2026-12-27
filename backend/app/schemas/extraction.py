from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, Field

from app.models.enums import DocumentType

ExtractionOutcome = Literal[
    "recognized_sample",
    "manual_entry_required",
    "extraction_failed",
]


class ExtractionInput(BaseModel):
    """Metadata passed alongside raw bytes to an extraction provider."""

    original_filename: str = Field(min_length=1, max_length=255)
    mime_type: str = Field(min_length=1, max_length=120)
    company_id: str | None = None


class ExtractedLineItem(BaseModel):
    """Exact extracted line item aligned with LineItem database contracts.

    - Monetary fields: integer paise (scale 10^2).
    - quantity_scaled: integer scaled by 10,000 (4 decimal places).
    - tax_rate_bps: integer basis points (18.00% = 1800 bps).
    """

    line_position: int = Field(ge=1)
    description: str = Field(min_length=1, max_length=500)
    quantity_scaled: int = Field(ge=0)
    unit: str | None = None
    unit_price_paise: int = Field(ge=0)
    taxable_amount_paise: int = Field(ge=0)
    tax_rate_bps: int | None = Field(default=None, ge=0)
    cgst_paise: int | None = Field(default=None, ge=0)
    sgst_paise: int | None = Field(default=None, ge=0)
    igst_paise: int | None = Field(default=None, ge=0)
    line_total_paise: int = Field(ge=0)


class ExtractedDocumentData(BaseModel):
    """Extracted document header and totals. Missing values stay None (never zeroed)."""

    supplier_name: str | None = None
    supplier_gstin: str | None = None
    supplier_state: str | None = None
    reference_number: str | None = None
    document_date: date | None = None
    place_of_supply: str | None = None
    currency: str | None = None

    taxable_amount_paise: int | None = Field(default=None, ge=0)
    cgst_paise: int | None = Field(default=None, ge=0)
    sgst_paise: int | None = Field(default=None, ge=0)
    igst_paise: int | None = Field(default=None, ge=0)
    other_charges_paise: int | None = Field(default=None, ge=0)
    grand_total_paise: int | None = Field(default=None, ge=0)

    line_items: list[ExtractedLineItem] = Field(default_factory=list)


class ExtractionResult(BaseModel):
    """Provider output returned to internal callers (never exposes ground truth)."""

    outcome: ExtractionOutcome
    document_type: DocumentType = DocumentType.UNKNOWN
    extraction_source: Literal["mock_fixture", "none"] = "none"
    sample_id: str | None = None
    message: str | None = None
    extracted_data: ExtractedDocumentData | None = None


class SampleDiscrepancy(BaseModel):
    field: str
    ground_truth_value: int | str | None
    extracted_value: int | str | None
    reason: str


class SampleFixture(BaseModel):
    """Validated structure of backend/demo/fixtures/*.json."""

    fixture_version: int = Field(ge=1)
    sample_id: str = Field(min_length=1)
    filename: str = Field(min_length=1)
    document_type: DocumentType
    ground_truth: ExtractedDocumentData
    extracted_result: ExtractedDocumentData
    intentional_discrepancies: list[SampleDiscrepancy] = Field(default_factory=list)


class ManifestEntry(BaseModel):
    sample_id: str = Field(min_length=1)
    document_path: str = Field(min_length=1)
    fixture_path: str = Field(min_length=1)
    sha256: str = Field(min_length=64, max_length=64)
    mime_type: str = Field(min_length=1)
    file_size_bytes: int = Field(ge=0)
    document_type: DocumentType
    fixture_version: int = Field(ge=1)


class SampleManifest(BaseModel):
    manifest_version: int = Field(ge=1)
    samples: list[ManifestEntry]
