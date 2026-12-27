from __future__ import annotations

from collections.abc import Generator
from urllib.parse import urlparse

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.db.session import DatabaseManager
from app.models import Company, User, UserSession
from app.services.auth import AuthenticatedContext, resolve_session


def get_db(request: Request) -> Generator[Session, None, None]:
    """Yield a request-scoped DB session bound to the current app's DatabaseManager."""
    manager: DatabaseManager = request.app.state.db_manager
    session = manager.session_factory()
    try:
        yield session
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def _origin_matches_allowed(origin: str, request: Request, settings: Settings) -> bool:
    normalized = origin.strip().rstrip("/")
    allowed = {o.strip().rstrip("/") for o in settings.allowed_origins}
    if normalized in allowed:
        return True
    parsed_req = urlparse(str(request.base_url))
    req_origin = f"{parsed_req.scheme}://{parsed_req.netloc}".rstrip("/")
    return normalized == req_origin


def verify_same_origin(request: Request) -> None:
    """Reject cross-origin state-changing requests (CSRF protection for cookie auth).

    - When an Origin header is present, it must match configured allowed origins or request origin.
    - Otherwise, when a Referer header is present, its origin must match.
    - Non-browser CLI clients that send neither Origin nor Referer are permitted for local dev/testing.
    """
    settings: Settings = request.app.state.settings
    origin = request.headers.get("origin")
    if origin is not None:
        if not _origin_matches_allowed(origin, request, settings):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cross-origin request rejected.",
            )
        return

    referer = request.headers.get("referer")
    if referer is not None:
        parsed = urlparse(referer)
        if not parsed.scheme or not parsed.netloc:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Invalid request origin.",
            )
        ref_origin = f"{parsed.scheme}://{parsed.netloc}"
        if not _origin_matches_allowed(ref_origin, request, settings):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cross-origin request rejected.",
            )


def get_auth_context(
    request: Request,
    db: Session = Depends(get_db),
) -> AuthenticatedContext:
    settings: Settings = request.app.state.settings
    raw_token = request.cookies.get(settings.session_cookie_name)
    ctx = resolve_session(db, raw_token)
    if ctx is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )
    return ctx


def get_current_session(
    ctx: AuthenticatedContext = Depends(get_auth_context),
) -> UserSession:
    return ctx.session


def get_current_user(
    ctx: AuthenticatedContext = Depends(get_auth_context),
) -> User:
    return ctx.user


def get_current_company(
    ctx: AuthenticatedContext = Depends(get_auth_context),
) -> Company:
    return ctx.company


def require_admin(
    user: User = Depends(get_current_user),
) -> User:
    if user.role.lower() != "administrator":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access required.",
        )
    return user
