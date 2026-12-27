from __future__ import annotations

from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


@pytest.fixture()
def isolated_settings(tmp_path: Path) -> Settings:
    """Isolated settings with demo mode disabled to preserve Phase 1.1 empty-DB tests."""
    data_dir = tmp_path / "data"
    return Settings(
        app_name="Hypercells",
        app_version="0.1.0",
        app_env="testing",
        api_prefix="/api/v1",
        demo_mode=False,
        data_dir=data_dir,
        upload_dir=data_dir / "uploads",
        export_dir=data_dir / "exports",
        database_url=f"sqlite:///{(data_dir / 'test_hypercells.db').as_posix()}",
        allowed_origins=["http://127.0.0.1:5173"],
    )


@pytest.fixture()
def demo_settings(tmp_path: Path) -> Settings:
    """Isolated settings with demo mode enabled for Phase 1.2 authentication tests."""
    data_dir = tmp_path / "demo_data"
    return Settings(
        app_name="Hypercells",
        app_version="0.1.0",
        app_env="testing",
        api_prefix="/api/v1",
        demo_mode=True,
        data_dir=data_dir,
        upload_dir=data_dir / "uploads",
        export_dir=data_dir / "exports",
        database_url=f"sqlite:///{(data_dir / 'test_demo.db').as_posix()}",
        allowed_origins=["http://127.0.0.1:5173", "http://localhost:5173"],
        session_cookie_name="hc_session",
        session_lifetime_hours=24,
        session_cookie_secure=False,
        session_cookie_samesite="lax",
    )


@pytest.fixture()
def client(isolated_settings: Settings) -> Generator[TestClient, None, None]:
    app = create_app(isolated_settings)
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def demo_client(demo_settings: Settings) -> Generator[TestClient, None, None]:
    app = create_app(demo_settings)
    with TestClient(app) as test_client:
        yield test_client
