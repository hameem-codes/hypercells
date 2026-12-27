from __future__ import annotations

from app.core.config import Settings
from app.services.extraction.base import ExtractionProvider
from app.services.extraction.mock_provider import MockExtractionProvider


def get_extraction_provider(settings: Settings) -> ExtractionProvider:
    """Return the configured extraction provider (mock provider only in dev/test)."""
    return MockExtractionProvider(
        dataset_root=settings.resolved_demo_dataset_dir,
        enabled=settings.mock_extraction_active,
    )
