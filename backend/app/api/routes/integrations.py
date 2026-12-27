from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from app.api.deps import get_current_company, get_db
from app.core.config import Settings
from app.models import Company
from sqlalchemy.orm import Session

router = APIRouter(tags=["integrations"])


@router.get("/integrations")
def list_integrations(
    request: Request,
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> dict:
    settings: Settings = request.app.state.settings
    db_ok = True
    try:
        from sqlalchemy import text
        db.execute(text("SELECT 1"))
    except Exception:
        db_ok = False

    storage_ok = request.app.state.storage.check_available()
    api_docs_enabled = settings.app_env != "production"

    items = [
        {
            "id": "csv_export",
            "name": "CSV export",
            "category": "accounting_destination",
            "status": "available",
            "connection_status": "local",
            "description": "Generates UTF-8 CSV bundles (purchase_invoice_headers.csv, purchase_invoice_line_items.csv, receipts.csv, manifest.json, ZIP). Does not post to Tally.",
            "available": True,
            "supported_operations": ["export_batch", "download_artifact", "retry_failed"],
            "meta": "UTF-8 · Formula-injection protected · INR",
        },
        {
            "id": "tally",
            "name": "Tally",
            "category": "accounting_destination",
            "status": "disconnected",
            "connection_status": "not_connected",
            "description": "Deferred to Phase 2 production integration. No live Tally voucher posting is available.",
            "available": False,
            "supported_operations": [],
            "meta": company.name,
        },
        {
            "id": "extraction_provider",
            "name": "Extraction mode",
            "category": "extraction",
            "status": "simulated",
            "connection_status": "local",
            "description": "Deterministic SHA-256 fixture provider for demonstration documents. Unknown documents require manual entry.",
            "available": True,
            "supported_operations": ["mock_extraction"],
            "meta": "Simulated mode (no OCR / no vision AI)",
        },
        {
            "id": "validation_engine",
            "name": "Financial validation",
            "category": "workflow",
            "status": "available",
            "connection_status": "local",
            "description": "Exact integer-paise line-item, header, GST split, and Indian financial-year duplicate invoice checks.",
            "available": True,
            "supported_operations": ["validate_revision"],
            "meta": "Deterministic ruleset v1.0.0",
        },
        {
            "id": "approvals",
            "name": "Human approvals",
            "category": "workflow",
            "status": "available",
            "connection_status": "local",
            "description": "Revision-bound CSV export authorization with warning acknowledgement and return-for-correction workflow.",
            "available": True,
            "supported_operations": ["request_approval", "approve", "return"],
            "meta": "Revision-bound authorization",
        },
        {
            "id": "learned_mappings",
            "name": "Learned vendor mappings",
            "category": "workflow",
            "status": "available",
            "connection_status": "local",
            "description": "Company-scoped, human-confirmed vendor-to-ledger suggestions with deduplicated usage tracking.",
            "available": True,
            "supported_operations": ["suggest_vendor", "confirm_vendor", "update", "deactivate"],
            "meta": "Vendor mappings only (stock items deferred)",
        },
        {
            "id": "mcp",
            "name": "Model Context Protocol (MCP)",
            "category": "developer",
            "status": "unavailable",
            "connection_status": "unavailable",
            "description": "Deferred to Phase 2 production integration.",
            "available": False,
            "supported_operations": [],
            "meta": "Unavailable in local prototype",
        },
        {
            "id": "rest_api",
            "name": "REST API",
            "category": "developer",
            "status": "available" if (db_ok and storage_ok) else "degraded",
            "connection_status": "local",
            "description": "Local FastAPI backend powering authentication, documents, validation, approvals, exports, mappings, dashboard, audit, settings, and evaluation verification.",
            "available": db_ok and storage_ok,
            "supported_operations": ["health", "auth", "documents", "approvals", "deliveries", "mappings", "audit", "settings"],
            "meta": f"FastAPI · {settings.api_prefix} · v{settings.app_version}",
            "api_prefix": settings.api_prefix,
            "api_docs_url": "/docs" if api_docs_enabled else None,
        },
    ]

    return {
        "company_id": company.id,
        "company_name": company.name,
        "extraction_mode": settings.extraction_mode,
        "database_available": db_ok,
        "storage_available": storage_ok,
        "integrations": items,
        "unavailable_capabilities": [
            "live_tally_integration",
            "mcp_server",
            "real_ocr",
            "vision_ai_extraction",
            "stock_item_mappings",
            "xlsx_export",
        ],
    }
