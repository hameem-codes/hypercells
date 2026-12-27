from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]
DEMO_PERMITTED_ENVS = frozenset({"development", "testing"})


class Settings(BaseSettings):
    """Centralized non-secret prototype configuration loaded from environment/.env."""

    model_config = SettingsConfigDict(
        env_file=BACKEND_ROOT / ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "Hypercells"
    app_version: str = "0.1.0"
    app_env: str = "development"
    api_prefix: str = "/api/v1"
    demo_mode: bool = True

    data_dir: Path = Path("data")
    upload_dir: Path = Path("data/uploads")
    export_dir: Path = Path("data/exports")
    database_url: str = "sqlite:///./data/hypercells.db"

    allowed_origins: list[str] = [
        "http://127.0.0.1:5173",
        "http://localhost:5173",
    ]
    max_upload_size_bytes: int = 20 * 1024 * 1024  # 20 MiB per file
    max_files_per_batch: int = 10
    max_batch_size_bytes: int = 100 * 1024 * 1024  # 100 MiB aggregate
    max_image_pixels: int = 40_000_000
    supported_upload_extensions: list[str] = [".pdf", ".jpg", ".jpeg", ".png"]
    supported_upload_mime_types: list[str] = [
        "application/pdf",
        "image/jpeg",
        "image/png",
    ]

    # Local prototype session cookie settings
    session_cookie_name: str = "hc_session"
    session_lifetime_hours: int = 24
    session_cookie_secure: bool = False
    session_cookie_samesite: str = "lax"

    # Demonstration account (initialized ONLY when demo_mode=True and non-production)
    demo_company_name: str = "ABC Enterprises"
    demo_user_name: str = "Syed Mateen"
    demo_user_email: str = "demo@hypercells.app"
    demo_user_password: str = "demo1234"
    demo_user_role: str = "administrator"

    # Simulated extraction provider settings (Phase 1.3)
    extraction_mode: str = "simulated"
    demo_dataset_dir: Path = Path("demo")
    mock_extraction_enabled: bool = True

    @field_validator("api_prefix")
    @classmethod
    def validate_api_prefix(cls, value: str) -> str:
        cleaned = value.strip().rstrip("/")
        if not cleaned.startswith("/"):
            raise ValueError("API_PREFIX must start with '/'.")
        return cleaned

    @field_validator("app_env")
    @classmethod
    def validate_app_env(cls, value: str) -> str:
        return value.strip().lower()

    @field_validator("allowed_origins", mode="before")
    @classmethod
    def parse_allowed_origins(cls, value: object) -> list[str]:
        if isinstance(value, str):
            stripped = value.strip()
            if not stripped:
                return []
            if stripped.startswith("["):
                import json

                parsed = json.loads(stripped)
                if isinstance(parsed, list):
                    return [str(item).strip() for item in parsed if str(item).strip()]
            return [item.strip() for item in stripped.split(",") if item.strip()]
        if isinstance(value, list):
            return [str(item).strip() for item in value if str(item).strip()]
        raise ValueError("ALLOWED_ORIGINS must be a comma-separated string or list.")

    @field_validator("max_upload_size_bytes")
    @classmethod
    def validate_max_upload_size(cls, value: int) -> int:
        if value <= 0:
            raise ValueError("MAX_UPLOAD_SIZE_BYTES must be positive.")
        return value

    @field_validator("session_lifetime_hours")
    @classmethod
    def validate_session_lifetime_hours(cls, value: int) -> int:
        if value <= 0 or value > 720:
            raise ValueError("SESSION_LIFETIME_HOURS must be between 1 and 720.")
        return value

    @field_validator("session_cookie_samesite")
    @classmethod
    def validate_samesite(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if cleaned not in ("lax", "strict"):
            raise ValueError("SESSION_COOKIE_SAMESITE must be 'lax' or 'strict'.")
        return cleaned

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"

    @property
    def demo_enabled(self) -> bool:
        """Demo initialization is strictly restricted to explicit local dev/test envs."""
        return bool(self.demo_mode and self.app_env in DEMO_PERMITTED_ENVS)

    @property
    def mock_extraction_active(self) -> bool:
        """Mock extraction is permitted only in explicit local dev/test envs."""
        return bool(
            self.mock_extraction_enabled
            and self.demo_enabled
            and self.extraction_mode.strip().lower() == "simulated"
        )

    @property
    def resolved_demo_dataset_dir(self) -> Path:
        return self.resolve_path(self.demo_dataset_dir)

    def resolve_path(self, raw_path: Path) -> Path:
        """Resolve a configured path relative to the backend project root."""
        return raw_path if raw_path.is_absolute() else (BACKEND_ROOT / raw_path).resolve()

    @property
    def resolved_data_dir(self) -> Path:
        return self.resolve_path(self.data_dir)

    @property
    def resolved_upload_dir(self) -> Path:
        return self.resolve_path(self.upload_dir)

    @property
    def resolved_export_dir(self) -> Path:
        return self.resolve_path(self.export_dir)

    @property
    def resolved_database_url(self) -> str:
        """Resolve relative SQLite paths relative to BACKEND_ROOT instead of CWD."""
        prefix = "sqlite:///"
        if not self.database_url.startswith(prefix):
            return self.database_url

        db_target = self.database_url[len(prefix):]
        if db_target in (":memory:", "") or db_target.startswith("file:"):
            return self.database_url

        candidate = Path(db_target)
        if not candidate.is_absolute():
            candidate = (BACKEND_ROOT / candidate).resolve()
        return f"sqlite:///{candidate.as_posix()}"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
