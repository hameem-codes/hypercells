from __future__ import annotations

from dataclasses import dataclass
from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import (
    digest_session_token,
    generate_session_token,
    verify_password,
)
from app.db.base import utc_now
from app.models import AuditEvent, AuditOutcome, Company, User, UserSession
from app.services.demo_init import normalize_email


@dataclass(frozen=True)
class AuthenticatedContext:
    session: UserSession
    user: User
    company: Company


def record_audit_event(
    db: Session,
    *,
    company_id: str,
    action: str,
    entity_type: str,
    outcome: AuditOutcome,
    actor_user_id: str | None = None,
    entity_id: str | None = None,
    metadata: dict[str, object] | None = None,
) -> AuditEvent:
    """Append an immutable audit event without storing secrets or raw tokens."""
    event = AuditEvent(
        company_id=company_id,
        actor_user_id=actor_user_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        outcome=outcome,
        event_metadata=metadata,
    )
    db.add(event)
    return event


def authenticate_credentials(
    db: Session,
    *,
    email: str,
    password: str,
) -> tuple[User, Company] | None:
    """Verify email and password for an active user without leaking account existence."""
    normalized = normalize_email(email)
    user = db.execute(select(User).where(User.email == normalized)).scalar_one_or_none()
    if user is None or not user.is_active:
        return None
    if not verify_password(password, user.password_hash):
        return None
    company = db.get(Company, user.company_id)
    if company is None:
        return None
    return user, company


def create_user_session(
    db: Session,
    *,
    user: User,
    lifetime_hours: int,
) -> tuple[UserSession, str]:
    """Create a persistent session record storing only the SHA-256 digest of the token."""
    raw_token = generate_session_token()
    now = utc_now()
    user_session = UserSession(
        user_id=user.id,
        token_digest=digest_session_token(raw_token),
        created_at=now,
        expires_at=now + timedelta(hours=lifetime_hours),
        revoked_at=None,
    )
    db.add(user_session)
    db.flush()
    record_audit_event(
        db,
        company_id=user.company_id,
        actor_user_id=user.id,
        action="auth.login.succeeded",
        entity_type="session",
        entity_id=user_session.id,
        outcome=AuditOutcome.SUCCESS,
        metadata={"source": "web"},
    )
    db.commit()
    return user_session, raw_token


def resolve_session(db: Session, raw_token: str | None) -> AuthenticatedContext | None:
    """Resolve an active, non-expired, non-revoked session for an active user."""
    if not raw_token or not raw_token.strip():
        return None

    digest = digest_session_token(raw_token.strip())
    user_session = db.execute(
        select(UserSession).where(UserSession.token_digest == digest)
    ).scalar_one_or_none()
    if user_session is None:
        return None

    now = utc_now()
    if user_session.revoked_at is not None or user_session.expires_at <= now:
        return None

    user = db.get(User, user_session.user_id)
    if user is None or not user.is_active:
        return None

    company = db.get(Company, user.company_id)
    if company is None:
        return None

    return AuthenticatedContext(session=user_session, user=user, company=company)


def revoke_session(db: Session, raw_token: str | None) -> bool:
    """Idempotently revoke a session by raw token. Returns True if a session was newly revoked."""
    if not raw_token or not raw_token.strip():
        return False

    digest = digest_session_token(raw_token.strip())
    user_session = db.execute(
        select(UserSession).where(UserSession.token_digest == digest)
    ).scalar_one_or_none()
    if user_session is None or user_session.revoked_at is not None:
        return False

    user_session.revoked_at = utc_now()
    user = db.get(User, user_session.user_id)
    if user is not None:
        record_audit_event(
            db,
            company_id=user.company_id,
            actor_user_id=user.id,
            action="auth.logout",
            entity_type="session",
            entity_id=user_session.id,
            outcome=AuditOutcome.SUCCESS,
            metadata={"source": "web"},
        )
    db.commit()
    return True
