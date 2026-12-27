from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import (
    get_current_company,
    get_current_user,
    get_db,
    require_admin,
    verify_same_origin,
)
from app.db.base import utc_now
from app.models import AuditOutcome, Company, User, WorkspaceSettings
from app.schemas.workspace import WorkspaceSettingsResponse, WorkspaceSummaryResponse
from app.services.auth import record_audit_event
from app.services.dashboard_service import compute_dashboard_payload, compute_workspace_summary

router = APIRouter(tags=["workspace"])

ALLOWED_TIMEZONES = frozenset(
    {
        "Asia/Kolkata",
        "UTC",
        "Asia/Dubai",
        "Asia/Singapore",
        "Europe/London",
        "America/New_York",
        "America/Los_Angeles",
    }
)
ALLOWED_DATE_FORMATS = frozenset(
    {
        "DD/MM/YYYY",
        "DD MMM YYYY",
        "YYYY-MM-DD",
        "MM/DD/YYYY",
    }
)


class UpdateWorkspaceSettingsRequest(BaseModel):
    company_name: str | None = Field(default=None, max_length=160)
    timezone: str | None = Field(default=None, max_length=64)
    date_format: str | None = Field(default=None, max_length=32)
    currency: str | None = Field(default=None, max_length=8)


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


@router.patch(
    "/workspace/settings",
    response_model=WorkspaceSettingsResponse,
    dependencies=[Depends(verify_same_origin)],
)
def update_workspace_settings(
    payload: UpdateWorkspaceSettingsRequest,
    company: Company = Depends(get_current_company),
    admin: User = Depends(require_admin),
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

    changes: dict[str, dict[str, str]] = {}

    if payload.company_name is not None:
        cleaned_name = payload.company_name.strip()
        if not cleaned_name:
            raise HTTPException(status_code=400, detail="Workspace name cannot be empty.")
        if any(ord(ch) < 32 for ch in cleaned_name):
            raise HTTPException(
                status_code=400, detail="Workspace name contains invalid control characters."
            )
        if cleaned_name != company.name:
            # Ensure uniqueness across companies
            conflict = db.execute(
                select(Company).where(Company.name == cleaned_name, Company.id != company.id)
            ).scalar_one_or_none()
            if conflict is not None:
                raise HTTPException(
                    status_code=409, detail="Another workspace already uses this name."
                )
            changes["company_name"] = {"from": company.name, "to": cleaned_name}
            company.name = cleaned_name
            company.updated_at = utc_now()

    if payload.timezone is not None:
        tz = payload.timezone.strip()
        if tz not in ALLOWED_TIMEZONES:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported timezone '{tz}'.",
            )
        if tz != row.timezone:
            changes["timezone"] = {"from": row.timezone, "to": tz}
            row.timezone = tz

    if payload.date_format is not None:
        df = payload.date_format.strip()
        if df not in ALLOWED_DATE_FORMATS:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported date format '{df}'.",
            )
        if df != row.date_format:
            changes["date_format"] = {"from": row.date_format, "to": df}
            row.date_format = df

    if payload.currency is not None:
        cur = payload.currency.strip().upper()
        if cur != "INR":
            raise HTTPException(
                status_code=400,
                detail="Only INR is supported in the Phase 1 prototype.",
            )

    if changes:
        row.updated_at = utc_now()
        record_audit_event(
            db,
            company_id=company.id,
            actor_user_id=admin.id,
            action="settings.updated",
            entity_type="workspace_settings",
            entity_id=row.id,
            outcome=AuditOutcome.SUCCESS,
            metadata={"changed_fields": changes},
        )
        db.commit()
        db.refresh(row)
        db.refresh(company)

    return WorkspaceSettingsResponse(
        company_id=company.id,
        company_name=company.name,
        timezone=row.timezone,
        date_format=row.date_format,
        currency=row.currency,
        updated_at=row.updated_at,
    )


@router.get("/workspace/members")
def list_workspace_members(
    company: Company = Depends(get_current_company),
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    rows = (
        db.execute(
            select(User)
            .where(User.company_id == company.id)
            .order_by(User.created_at.asc())
        )
        .scalars()
        .all()
    )
    items = [
        {
            "id": u.id,
            "name": u.name,
            "email": u.email,
            "role": u.role,
            "is_active": bool(u.is_active),
            "created_at": u.created_at.isoformat(),
        }
        for u in rows
    ]
    return {
        "company_id": company.id,
        "company_name": company.name,
        "items": items,
        "total": len(items),
        "pending_invitations": 0,
    }
