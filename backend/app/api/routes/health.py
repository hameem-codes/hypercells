from __future__ import annotations

from fastapi import APIRouter, Request, Response, status
from sqlalchemy import text

from app.core.config import Settings
from app.db.session import DatabaseManager
from app.schemas.health import (
    FeatureAvailability,
    HealthResponse,
    MetaResponse,
    ReadinessChecks,
    ReadinessResponse,
    UploadLimits,
)
from app.services.extraction.registry import get_extraction_provider
from app.services.storage import LocalStorageService

router = APIRouter(tags=["system"])


@router.get("/health", response_model=HealthResponse)
def health(request: Request) -> HealthResponse:
    settings: Settings = request.app.state.settings
    return HealthResponse(
        app_name=settings.app_name,
        version=settings.app_version,
        status="ok",
    )


@router.get(
    "/ready",
    response_model=ReadinessResponse,
    responses={503: {"model": ReadinessResponse}},
)
def ready(request: Request, response: Response) -> ReadinessResponse:
    db_manager: DatabaseManager = request.app.state.db_manager
    storage: LocalStorageService = request.app.state.storage

    db_ok = False
    try:
        with db_manager.engine.connect() as conn:
            conn.execute(text("SELECT 1"))
            db_ok = True
    except Exception:
        db_ok = False

    storage_ok = False
    try:
        storage_ok = storage.check_available()
    except Exception:
        storage_ok = False

    is_ready = db_ok and storage_ok
    if not is_ready:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return ReadinessResponse(
        status="ready" if is_ready else "unavailable",
        checks=ReadinessChecks(
            database="ok" if db_ok else "unavailable",
            storage="ok" if storage_ok else "unavailable",
        ),
    )


@router.get("/meta", response_model=MetaResponse)
def meta(request: Request) -> MetaResponse:
    settings: Settings = request.app.state.settings
    provider = get_extraction_provider(settings)
    provider_ready = provider.is_available()
    return MetaResponse(
        version=settings.app_version,
        environment=settings.app_env,
        demo_mode=settings.demo_enabled,
        extraction_mode="simulated",
        mock_provider_ready=provider_ready,
        supported_document_types=["invoice", "receipt"],
        upload_limits=UploadLimits(
            max_file_size_bytes=settings.max_upload_size_bytes,
            max_files_per_batch=settings.max_files_per_batch,
            max_batch_size_bytes=settings.max_batch_size_bytes,
            supported_extensions=settings.supported_upload_extensions,
        ),
        features=FeatureAvailability(
            authentication=True,
            document_upload=True,
            mock_extraction=provider_ready,
            validation=False,
            approvals=False,
            csv_export=False,
            learned_mappings=False,
            tally_integration=False,
            mcp_integration=False,
        ),
    )
