from __future__ import annotations

from fastapi import APIRouter

from app.api.routes.approvals import router as approvals_router
from app.api.routes.audit import router as audit_router
from app.api.routes.auth import router as auth_router
from app.api.routes.deliveries import router as deliveries_router
from app.api.routes.documents import router as documents_router
from app.api.routes.evaluation import router as evaluation_router
from app.api.routes.integrations import router as integrations_router
from app.api.routes.mappings import router as mappings_router
from app.api.routes.health import router as health_router
from app.api.routes.workspace import router as workspace_router

api_router = APIRouter()
api_router.include_router(health_router)
api_router.include_router(auth_router)
api_router.include_router(documents_router)
api_router.include_router(approvals_router)
api_router.include_router(audit_router)
api_router.include_router(deliveries_router)
api_router.include_router(evaluation_router)
api_router.include_router(integrations_router)
api_router.include_router(mappings_router)
api_router.include_router(workspace_router)
