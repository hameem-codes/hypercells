from __future__ import annotations

from typing import Literal

from pydantic import BaseModel


class HealthResponse(BaseModel):
    app_name: str
    version: str
    status: Literal["ok"]


class ReadinessChecks(BaseModel):
    database: Literal["ok", "unavailable"]
    storage: Literal["ok", "unavailable"]


class ReadinessResponse(BaseModel):
    status: Literal["ready", "unavailable"]
    checks: ReadinessChecks


class FeatureAvailability(BaseModel):
    authentication: bool
    document_upload: bool
    mock_extraction: bool
    validation: bool
    approvals: bool
    csv_export: bool
    learned_mappings: bool
    tally_integration: bool
    mcp_integration: bool


class MetaResponse(BaseModel):
    version: str
    environment: str
    demo_mode: bool
    extraction_mode: Literal["simulated"]
    mock_provider_ready: bool
    supported_document_types: list[str]
    features: FeatureAvailability
