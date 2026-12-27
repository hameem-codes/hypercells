from __future__ import annotations

import hashlib
import re
from pathlib import Path, PurePosixPath
from uuid import uuid4

from app.core.config import Settings

SAFE_EXTENSION_RE = re.compile(r"^\.[a-z0-9]{1,10}$")
SAFE_KEY_SEGMENT_RE = re.compile(r"^[a-zA-Z0-9._-]+$")


class StorageError(ValueError):
    """Raised when a storage operation violates path safety or overwrite rules."""


class LocalStorageService:
    """Minimal safe local filesystem storage for uploads and exports.

    Guarantees:
    - Storage keys are strictly relative POSIX-style paths without traversal.
    - Absolute paths and escapes outside the configured storage root are rejected.
    - Existing files are never silently overwritten by write_bytes.
    """

    def __init__(self, settings: Settings) -> None:
        self.upload_root = settings.resolved_upload_dir.resolve()
        self.export_root = settings.resolved_export_dir.resolve()

    def init_directories(self) -> None:
        self.upload_root.mkdir(parents=True, exist_ok=True)
        self.export_root.mkdir(parents=True, exist_ok=True)

    def check_available(self) -> bool:
        try:
            self.init_directories()
            return (
                self.upload_root.is_dir()
                and self.export_root.is_dir()
            )
        except OSError:
            return False

    def _root_for(self, area: str) -> Path:
        if area == "uploads":
            return self.upload_root
        if area == "exports":
            return self.export_root
        raise StorageError(f"Unknown storage area: {area!r}")

    def generate_storage_key(self, original_filename: str, prefix: str | None = None) -> str:
        """Generate a collision-resistant, traversal-proof relative storage key."""
        ext = Path(original_filename).suffix.lower()
        safe_ext = ext if SAFE_EXTENSION_RE.match(ext) else ""
        filename = f"{uuid4().hex}{safe_ext}"
        if prefix:
            clean_prefix = prefix.strip("/").strip()
            if not clean_prefix or not SAFE_KEY_SEGMENT_RE.match(clean_prefix):
                raise StorageError("Invalid storage key prefix.")
            return f"{clean_prefix}/{filename}"
        return filename

    def resolve_path(self, area: str, storage_key: str) -> Path:
        """Validate a relative storage key and resolve it strictly inside the area root."""
        if not storage_key or not storage_key.strip():
            raise StorageError("Storage key must not be empty.")

        if "\x00" in storage_key or "\\" in storage_key:
            raise StorageError("Storage key contains invalid path characters.")

        if storage_key.startswith("/") or re.match(r"^[a-zA-Z]:", storage_key):
            raise StorageError("Absolute paths are not permitted as storage keys.")

        posix = PurePosixPath(storage_key)
        if posix.is_absolute():
            raise StorageError("Absolute paths are not permitted as storage keys.")

        parts = posix.parts
        if not parts or any(part in ("", ".", "..") for part in parts):
            raise StorageError("Path traversal segments are not permitted in storage keys.")

        for part in parts:
            if not SAFE_KEY_SEGMENT_RE.match(part):
                raise StorageError("Storage key contains unsupported characters.")

        root = self._root_for(area)
        candidate = (root / Path(*parts)).resolve()
        try:
            candidate.relative_to(root)
        except ValueError as exc:
            raise StorageError("Resolved storage path escapes the configured storage root.") from exc

        return candidate

    def calculate_sha256(self, data: bytes) -> str:
        return hashlib.sha256(data).hexdigest()

    def exists(self, area: str, storage_key: str) -> bool:
        return self.resolve_path(area, storage_key).exists()

    def write_bytes(self, area: str, storage_key: str, data: bytes, *, overwrite: bool = False) -> Path:
        """Write bytes safely inside the storage root without overwriting unrelated files."""
        self.init_directories()
        target = self.resolve_path(area, storage_key)
        if target.exists() and not overwrite:
            raise StorageError("Target storage key already exists; refusing to overwrite.")
        target.parent.mkdir(parents=True, exist_ok=True)
        # Exclusive creation when overwrite is False guards against race conditions.
        mode = "wb" if overwrite else "xb"
        try:
            with target.open(mode) as handle:
                handle.write(data)
        except FileExistsError as exc:
            raise StorageError("Target storage key already exists; refusing to overwrite.") from exc
        return target

    def read_bytes(self, area: str, storage_key: str) -> bytes:
        target = self.resolve_path(area, storage_key)
        if not target.is_file():
            raise FileNotFoundError("Stored file does not exist.")
        return target.read_bytes()
