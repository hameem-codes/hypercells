from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_auth_context, get_db, verify_same_origin
from app.core.config import Settings
from app.core.security import LoginAttemptLimiter
from app.schemas.auth import (
    AuthSessionResponse,
    CompanyPublic,
    LoginRequest,
    LogoutResponse,
    UserPublic,
)
from app.services.auth import (
    AuthenticatedContext,
    authenticate_credentials,
    create_user_session,
    revoke_session,
)
from app.services.demo_init import normalize_email

router = APIRouter(prefix="/auth", tags=["auth"])


def _to_auth_response(user, company) -> AuthSessionResponse:
    return AuthSessionResponse(
        user=UserPublic(
            id=user.id,
            name=user.name,
            email=user.email,
            role=user.role,
        ),
        company=CompanyPublic(
            id=company.id,
            name=company.name,
        ),
    )


def _clear_session_cookie(response: Response, settings: Settings) -> None:
    response.delete_cookie(
        key=settings.session_cookie_name,
        path="/",
        httponly=True,
        secure=settings.session_cookie_secure,
        samesite=settings.session_cookie_samesite,
    )


@router.post(
    "/login",
    response_model=AuthSessionResponse,
    dependencies=[Depends(verify_same_origin)],
)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthSessionResponse:
    settings: Settings = request.app.state.settings
    limiter: LoginAttemptLimiter = request.app.state.login_limiter

    client_host = request.client.host if request.client else "unknown"
    rate_key = f"{client_host}:{normalize_email(payload.email)}"
    if limiter.is_blocked(rate_key):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed login attempts. Please try again shortly.",
        )

    result = authenticate_credentials(db, email=payload.email, password=payload.password)
    if result is None:
        limiter.record_failure(rate_key)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    limiter.clear(rate_key)
    user, company = result
    _session, raw_token = create_user_session(
        db,
        user=user,
        lifetime_hours=settings.session_lifetime_hours,
    )

    max_age_seconds = settings.session_lifetime_hours * 3600
    response.set_cookie(
        key=settings.session_cookie_name,
        value=raw_token,
        max_age=max_age_seconds,
        path="/",
        httponly=True,
        secure=settings.session_cookie_secure,
        samesite=settings.session_cookie_samesite,
    )
    return _to_auth_response(user, company)


@router.get("/me", response_model=AuthSessionResponse)
def me(ctx: AuthenticatedContext = Depends(get_auth_context)) -> AuthSessionResponse:
    return _to_auth_response(ctx.user, ctx.company)


@router.post(
    "/logout",
    response_model=LogoutResponse,
    dependencies=[Depends(verify_same_origin)],
)
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> LogoutResponse:
    settings: Settings = request.app.state.settings
    raw_token = request.cookies.get(settings.session_cookie_name)
    revoke_session(db, raw_token)
    _clear_session_cookie(response, settings)
    return LogoutResponse()
