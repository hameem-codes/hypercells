from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import hash_password
from app.models import Company, User, WorkspaceSettings


def normalize_email(email: str) -> str:
    return email.strip().lower()


def initialize_demo_workspace(session: Session, settings: Settings) -> tuple[Company, User] | None:
    """Idempotently initialize the single demonstration company, user, and settings.

    Does NOT create sample invoices, approvals, deliveries, mappings, or audit events.
    Does NOT overwrite existing settings or password hashes on repeated startups.
    Returns None when demo mode is disabled or in production.
    """
    if not settings.demo_enabled:
        return None

    company = session.execute(
        select(Company).where(Company.name == settings.demo_company_name)
    ).scalar_one_or_none()
    if company is None:
        company = Company(name=settings.demo_company_name)
        session.add(company)
        session.flush()

    ws_settings = session.execute(
        select(WorkspaceSettings).where(WorkspaceSettings.company_id == company.id)
    ).scalar_one_or_none()
    if ws_settings is None:
        ws_settings = WorkspaceSettings(
            company_id=company.id,
            timezone="Asia/Kolkata",
            date_format="DD/MM/YYYY",
            currency="INR",
        )
        session.add(ws_settings)
        session.flush()

    email = normalize_email(settings.demo_user_email)
    user = session.execute(
        select(User).where(User.company_id == company.id, User.email == email)
    ).scalar_one_or_none()
    if user is None:
        user = User(
            company_id=company.id,
            name=settings.demo_user_name,
            email=email,
            password_hash=hash_password(settings.demo_user_password),
            role=settings.demo_user_role.strip().lower(),
            is_active=True,
        )
        session.add(user)
        session.flush()

    session.commit()
    return company, user
