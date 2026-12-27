from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_company, get_db
from app.models import AuditEvent, AuditOutcome, Company, User
from app.schemas.workspace import AuditEventListItem

router = APIRouter(tags=["audit"])


@router.get("/audit-events")
def list_audit_events(
    search: str | None = Query(default=None, max_length=200),
    action: str | None = Query(default=None, max_length=120),
    entity_type: str | None = Query(default=None, max_length=64),
    outcome: AuditOutcome | None = Query(default=None),
    date_from: str | None = Query(default=None, max_length=32),
    date_to: str | None = Query(default=None, max_length=32),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> dict:
    outcome_rows = db.execute(
        select(AuditEvent.outcome, func.count(AuditEvent.id))
        .where(AuditEvent.company_id == company.id)
        .group_by(AuditEvent.outcome)
    ).all()
    outcome_counts = {o.value: 0 for o in AuditOutcome}
    total_all = 0
    for oc, cnt in outcome_rows:
        outcome_counts[oc.value] = int(cnt)
        total_all += int(cnt)
    outcome_counts["all"] = total_all

    base = (
        select(AuditEvent, User.name)
        .outerjoin(User, AuditEvent.actor_user_id == User.id)
        .where(AuditEvent.company_id == company.id)
    )
    if action and action.strip():
        base = base.where(AuditEvent.action == action.strip())
    if entity_type and entity_type.strip():
        base = base.where(AuditEvent.entity_type == entity_type.strip())
    if outcome is not None:
        base = base.where(AuditEvent.outcome == outcome)
    if date_from and date_from.strip():
        try:
            dt_from = datetime.fromisoformat(date_from.strip()).replace(tzinfo=timezone.utc)
            base = base.where(AuditEvent.created_at >= dt_from)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid date_from format.")
    if date_to and date_to.strip():
        try:
            dt_to = datetime.fromisoformat(date_to.strip()).replace(tzinfo=timezone.utc)
            base = base.where(AuditEvent.created_at <= dt_to)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid date_to format.")
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        base = base.where(
            or_(
                AuditEvent.action.ilike(pattern),
                AuditEvent.entity_type.ilike(pattern),
                AuditEvent.entity_id.ilike(pattern),
                User.name.ilike(pattern),
            )
        )

    total = int(db.execute(select(func.count()).select_from(base.subquery())).scalar_one())
    rows = db.execute(
        base.order_by(AuditEvent.created_at.desc(), AuditEvent.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    items = [
        AuditEventListItem(
            id=ev.id,
            action=ev.action,
            entity_type=ev.entity_type,
            entity_id=ev.entity_id,
            actor_user_id=ev.actor_user_id,
            actor_name=actor_name,
            outcome=ev.outcome.value,
            event_metadata=ev.event_metadata,
            created_at=ev.created_at,
        ).model_dump(mode="json")
        for ev, actor_name in rows
    ]

    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "outcome_counts": outcome_counts,
    }


@router.get("/audit-events/{event_id}")
def get_audit_event_detail(
    event_id: str,
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
) -> dict:
    row = db.execute(
        select(AuditEvent, User.name)
        .outerjoin(User, AuditEvent.actor_user_id == User.id)
        .where(AuditEvent.id == event_id, AuditEvent.company_id == company.id)
    ).one_or_none()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Audit event not found.")
    ev, actor_name = row
    return AuditEventListItem(
        id=ev.id,
        action=ev.action,
        entity_type=ev.entity_type,
        entity_id=ev.entity_id,
        actor_user_id=ev.actor_user_id,
        actor_name=actor_name,
        outcome=ev.outcome.value,
        event_metadata=ev.event_metadata,
        created_at=ev.created_at,
    ).model_dump(mode="json")
