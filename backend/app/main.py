from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.router import api_router
from app.core.config import Settings, get_settings
from app.core.security import LoginAttemptLimiter
from app.db.init_db import init_db
from app.db.session import DatabaseManager
from app.services.demo_init import initialize_demo_workspace
from app.services.storage import LocalStorageService


def create_app(settings: Settings | None = None) -> FastAPI:
    app_settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        db_manager = DatabaseManager(app_settings)
        storage = LocalStorageService(app_settings)
        init_db(db_manager.engine)
        storage.init_directories()
        if app_settings.demo_enabled:
            with db_manager.session_factory() as session:
                initialize_demo_workspace(session, app_settings)
        app.state.settings = app_settings
        app.state.db_manager = db_manager
        app.state.storage = storage
        app.state.login_limiter = LoginAttemptLimiter()
        try:
            yield
        finally:
            db_manager.dispose()

    docs_url = None if app_settings.is_production else "/docs"
    redoc_url = None if app_settings.is_production else "/redoc"
    openapi_url = None if app_settings.is_production else "/openapi.json"

    app = FastAPI(
        title=app_settings.app_name,
        version=app_settings.app_version,
        docs_url=docs_url,
        redoc_url=redoc_url,
        openapi_url=openapi_url,
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=app_settings.allowed_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["*"],
    )

    @app.exception_handler(HTTPException)
    async def http_exception_handler(_request: Request, exc: HTTPException) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error": {
                    "code": f"http_{exc.status_code}",
                    "message": str(exc.detail),
                }
            },
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        _request: Request, _exc: RequestValidationError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content={
                "error": {
                    "code": "validation_error",
                    "message": "Request validation failed.",
                }
            },
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_request: Request, _exc: Exception) -> JSONResponse:
        return JSONResponse(
            status_code=500,
            content={
                "error": {
                    "code": "internal_error",
                    "message": "An unexpected server error occurred.",
                }
            },
        )

    app.include_router(api_router, prefix=app_settings.api_prefix)
    return app


app = create_app()
