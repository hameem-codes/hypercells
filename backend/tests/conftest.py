from __future__ import annotations

from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


@pytest.fixture()
def isolated_settings(tmp_path: Path) -> Settings:
    data_dir = tmp_path / "data"
    return Settings(
        app_name="Hypercells",
        app_version="0.1.0",
        app_env="testing",
        api_prefix="/api/v1",
        demo_mode=True,
        data_dir=data_dir,
        upload_dir=data_dir / "uploads",
        export_dir=data_dir / "exports",
        database_url=f"sqlite:///{(data_dir / 'test_hypercells.db').as_posix()}",
        allowed_origins=["http://127.0.0.1:5173"],
    )


@pytest.fixture()
def client(isolated_settings: Settings) -> Generator[TestClient, None, None]:
    app = create_app(isolated_settings)
    with TestClient(app) as test_client:
        yield test_client
