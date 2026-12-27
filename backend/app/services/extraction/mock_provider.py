from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path, PurePosixPath

from pydantic import ValidationError

from app.models.enums import DocumentType
from app.schemas.extraction import (
    ExtractionInput,
    ExtractionResult,
    ManifestEntry,
    SampleFixture,
    SampleManifest,
)
from app.services.extraction.base import ExtractionError

MANUAL_ENTRY_MESSAGE = (
    "Automatic extraction is unavailable for this document in demo mode. Manual entry is required."
)


def _sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _resolve_dataset_path(dataset_root: Path, relative_path: str) -> Path:
    if not relative_path or not relative_path.strip():
        raise ExtractionError("Dataset path must not be empty.")
    if "\x00" in relative_path or "\\" in relative_path:
        raise ExtractionError("Dataset path contains invalid characters.")
    if relative_path.startswith("/") or re.match(r"^[a-zA-Z]:", relative_path):
        raise ExtractionError("Absolute paths are not permitted in dataset manifest.")

    posix = PurePosixPath(relative_path)
    if posix.is_absolute():
        raise ExtractionError("Absolute paths are not permitted in dataset manifest.")

    parts = posix.parts
    if not parts or any(part in ("", ".", "..") for part in parts):
        raise ExtractionError("Path traversal segments are not permitted in dataset manifest.")

    resolved_root = dataset_root.resolve()
    candidate = (resolved_root / Path(*parts)).resolve()
    try:
        candidate.relative_to(resolved_root)
    except ValueError as exc:
        raise ExtractionError("Resolved dataset path escapes dataset root.") from exc
    return candidate


def load_manifest_and_verify(
    dataset_root: Path,
    *,
    verify_document_hashes: bool = True,
) -> tuple[SampleManifest, dict[str, ManifestEntry], dict[str, SampleFixture]]:
    """Safely load manifest.json, validate paths/uniqueness/fixtures, and optionally check hashes."""
    manifest_path = _resolve_dataset_path(dataset_root, "manifest.json")
    if not manifest_path.is_file():
        raise ExtractionError("Demo dataset manifest.json is missing.")

    try:
        raw_manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        manifest = SampleManifest.model_validate(raw_manifest)
    except (OSError, json.JSONDecodeError, ValidationError) as exc:
        raise ExtractionError(f"Malformed demo dataset manifest: {exc}") from exc

    seen_ids: set[str] = set()
    seen_hashes: set[str] = set()
    by_hash: dict[str, ManifestEntry] = {}
    fixtures_by_id: dict[str, SampleFixture] = {}

    for entry in manifest.samples:
        if entry.sample_id in seen_ids:
            raise ExtractionError(f"Duplicate sample_id in manifest: {entry.sample_id}")
        sha_lower = entry.sha256.lower()
        if sha_lower in seen_hashes:
            raise ExtractionError(f"Duplicate sha256 in manifest: {sha_lower}")
        seen_ids.add(entry.sample_id)
        seen_hashes.add(sha_lower)

        doc_path = _resolve_dataset_path(dataset_root, entry.document_path)
        fixture_path = _resolve_dataset_path(dataset_root, entry.fixture_path)

        if verify_document_hashes:
            if not doc_path.is_file():
                raise ExtractionError(f"Sample document missing: {entry.document_path}")
            doc_bytes = doc_path.read_bytes()
            actual_hash = _sha256_hex(doc_bytes)
            if actual_hash != sha_lower:
                raise ExtractionError(
                    f"SHA-256 mismatch for {entry.sample_id}: expected {sha_lower}, got {actual_hash}"
                )
            if len(doc_bytes) != entry.file_size_bytes:
                raise ExtractionError(f"File size mismatch for {entry.sample_id}")

        if not fixture_path.is_file():
            raise ExtractionError(f"Fixture file missing: {entry.fixture_path}")
        try:
            raw_fixture = json.loads(fixture_path.read_text(encoding="utf-8"))
            fixture = SampleFixture.model_validate(raw_fixture)
        except (OSError, json.JSONDecodeError, ValidationError) as exc:
            raise ExtractionError(f"Malformed fixture {entry.fixture_path}: {exc}") from exc

        if fixture.sample_id != entry.sample_id:
            raise ExtractionError(
                f"Fixture sample_id '{fixture.sample_id}' does not match manifest '{entry.sample_id}'"
            )
        if fixture.document_type != entry.document_type:
            raise ExtractionError(
                f"Fixture document_type mismatch for '{entry.sample_id}'"
            )
        if fixture.fixture_version != entry.fixture_version:
            raise ExtractionError(
                f"Fixture version mismatch for '{entry.sample_id}'"
            )

        by_hash[sha_lower] = entry
        fixtures_by_id[entry.sample_id] = fixture

    return manifest, by_hash, fixtures_by_id


class MockExtractionProvider:
    """Deterministic SHA-256 fixture extraction provider for local demo/test mode.

    - Recognizes known samples strictly by raw file SHA-256 digest (never filename).
    - Returns deep-copied ExtractionResult instances containing ONLY extracted_result
      (never ground_truth).
    - Unknown documents return manual_entry_required with no fabricated financial data.
    """

    def __init__(self, dataset_root: Path, *, enabled: bool = True) -> None:
        self.dataset_root = dataset_root.resolve()
        self.enabled = enabled

    def is_available(self) -> bool:
        if not self.enabled:
            return False
        try:
            load_manifest_and_verify(self.dataset_root, verify_document_hashes=True)
            return True
        except ExtractionError:
            return False

    def extract(self, content: bytes, metadata: ExtractionInput) -> ExtractionResult:
        del metadata  # Filename/MIME metadata must never drive sample recognition.
        if not self.enabled:
            return ExtractionResult(
                outcome="extraction_failed",
                document_type=DocumentType.UNKNOWN,
                extraction_source="none",
                message="Mock extraction provider is disabled in this environment.",
            )

        try:
            _manifest, by_hash, fixtures_by_id = load_manifest_and_verify(
                self.dataset_root,
                verify_document_hashes=False,
            )
        except ExtractionError as exc:
            return ExtractionResult(
                outcome="extraction_failed",
                document_type=DocumentType.UNKNOWN,
                extraction_source="none",
                message=str(exc),
            )

        digest = _sha256_hex(content)
        entry = by_hash.get(digest)
        if entry is None:
            return ExtractionResult(
                outcome="manual_entry_required",
                document_type=DocumentType.UNKNOWN,
                extraction_source="none",
                message=MANUAL_ENTRY_MESSAGE,
            )

        fixture = fixtures_by_id[entry.sample_id]
        # Deep copy ensures callers cannot mutate cached/shared data.
        return ExtractionResult(
            outcome="recognized_sample",
            document_type=fixture.document_type,
            extraction_source="mock_fixture",
            sample_id=fixture.sample_id,
            message=None,
            extracted_data=fixture.extracted_result.model_copy(deep=True),
        )
