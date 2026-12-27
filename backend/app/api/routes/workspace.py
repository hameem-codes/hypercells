from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_company, get_db
from app.models import Company, WorkspaceSettings
from app.schemas.workspace import WorkspaceSettingsResponse, WorkspaceSummaryResponse
from app.services.dashboard_service import compute_dashboard_payload, compute_workspace_summary

router = APIRouter(tags=["workspace"])


@router.get("/workspace/summary", response_model=WorkspaceSummaryResponse)
def workspace_summary(
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> WorkspaceSummaryResponse:
    summary = compute_workspace_summary(db, company.id)
    summary.pop("awaiting_approval_documents", None)
    return WorkspaceSummaryResponse(**summary)


@router.get("/workspace/dashboard")
def workspace_dashboard(
    days: int = Query(default=14, ge=1, le=90),
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> dict:
    return compute_dashboard_payload(db, company.id, days=days)


@router.get("/workspace/settings", response_model=WorkspaceSettingsResponse)
def workspace_settings(
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> WorkspaceSettingsResponse:
    row = db.execute(
        select(WorkspaceSettings).where(WorkspaceSettings.company_id == company.id)
    ).scalar_one_or_none()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace settings not found.",
        )
    return WorkspaceSettingsResponse(
        company_id=company.id,
        company_name=company.name,
        timezone=row.timezone,
        date_format=row.date_format,
        currency=row.currency,
        updated_at=row.updated_at,
    )
