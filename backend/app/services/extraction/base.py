from __future__ import annotations

from typing import Protocol

from app.schemas.extraction import ExtractionInput, ExtractionResult


class ExtractionError(RuntimeError):
    """Raised when an extraction provider encounters a controlled configuration or integrity error."""


class ExtractionProvider(Protocol):
    """Pure extraction interface replaceable by OCR/AI providers in Phase 2.

    Implementations MUST NOT mutate the database, approve documents, create
    deliveries, change lifecycle states, or expose ground-truth fixtures.
    """

    def is_available(self) -> bool:
        """Return True when the provider is enabled and ready to execute."""
        ...

    def extract(self, content: bytes, metadata: ExtractionInput) -> ExtractionResult:
        """Extract structured data from raw document bytes."""
        ...
