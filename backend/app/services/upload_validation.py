from __future__ import annotations

import io
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, UnidentifiedImageError

from app.core.config import Settings

PDF_SIGNATURE = b"%PDF-"
JPEG_SIGNATURE = b"\xff\xd8\xff"
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"

EXT_TO_CANONICAL_MIME = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
}


class UploadValidationError(ValueError):
    """Raised with a safe, user-facing message when an uploaded file is invalid."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True)
class ValidatedUpload:
    display_filename: str
    extension: str
    mime_type: str
    file_size_bytes: int


def sanitize_display_filename(raw_name: str | None) -> str:
    """Strip any directory components and control chars while keeping a readable display name."""
    if not raw_name:
        return "document"
    cleaned = raw_name.replace("\\", "/").split("/")[-1].strip()
    cleaned = "".join(ch for ch in cleaned if ord(ch) >= 32 and ch not in ('"', "\x7f"))
    if not cleaned:
        return "document"
    return cleaned[:255]


def _detect_signature_mime(content: bytes) -> str | None:
    if content.startswith(PDF_SIGNATURE):
        return "application/pdf"
    if content.startswith(JPEG_SIGNATURE):
        return "image/jpeg"
    if content.startswith(PNG_SIGNATURE):
        return "image/png"
    return None


def _validate_pdf_bytes(content: bytes) -> None:
    if b"%%EOF" not in content[-2048:]:
        raise UploadValidationError(
            "malformed_pdf", "The PDF file appears incomplete or malformed."
        )
    if b"/Encrypt" in content:
        raise UploadValidationError(
            "encrypted_pdf", "Encrypted or password-protected PDFs are not supported."
        )


def _validate_image_bytes(content: bytes, expected_mime: str, max_pixels: int) -> None:
    Image.MAX_IMAGE_PIXELS = max_pixels
    try:
        with Image.open(io.BytesIO(content)) as img:
            img_format = (img.format or "").upper()
            width, height = img.size
            if width <= 0 or height <= 0 or width * height > max_pixels:
                raise UploadValidationError(
                    "invalid_image_dimensions", "Image dimensions exceed supported limits."
                )
            img.verify()
    except UploadValidationError:
        raise
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError) as exc:
        raise UploadValidationError(
            "malformed_image", "The image file could not be verified as a valid JPEG or PNG."
        ) from exc

    if expected_mime == "image/jpeg" and img_format != "JPEG":
        raise UploadValidationError(
            "mime_mismatch", "File contents do not match the declared JPEG format."
        )
    if expected_mime == "image/png" and img_format != "PNG":
        raise UploadValidationError(
            "mime_mismatch", "File contents do not match the declared PNG format."
        )


def validate_upload_file(
    *,
    filename: str | None,
    declared_mime: str | None,
    content: bytes,
    settings: Settings,
) -> ValidatedUpload:
    """Validate an uploaded file's size, extension, signature, and basic structure."""
    display_name = sanitize_display_filename(filename)
    size = len(content)

    if size == 0:
        raise UploadValidationError("empty_file", "File is empty.")
    if size > settings.max_upload_size_bytes:
        max_mb = max(1, settings.max_upload_size_bytes // (1024 * 1024))
        raise UploadValidationError(
            "file_too_large", f"File exceeds the maximum allowed size of {max_mb} MB."
        )

    ext = Path(display_name).suffix.lower()
    allowed_exts = {e.lower() for e in settings.supported_upload_extensions}
    if ext not in allowed_exts:
        raise UploadValidationError(
            "unsupported_extension", "Unsupported file type. Use PDF, JPG, JPEG, or PNG."
        )

    expected_mime = EXT_TO_CANONICAL_MIME.get(ext)
    if expected_mime is None:
        raise UploadValidationError(
            "unsupported_extension", "Unsupported file type. Use PDF, JPG, JPEG, or PNG."
        )

    if declared_mime:
        normalized_declared = declared_mime.split(";")[0].strip().lower()
        if normalized_declared and normalized_declared != "application/octet-stream":
            if normalized_declared not in {m.lower() for m in settings.supported_upload_mime_types}:
                raise UploadValidationError(
                    "unsupported_mime", "Declared file MIME type is not supported."
                )

    detected_mime = _detect_signature_mime(content)
    if detected_mime is None:
        raise UploadValidationError(
            "invalid_signature", "File contents do not match a supported PDF, JPEG, or PNG file."
        )
    if detected_mime != expected_mime:
        raise UploadValidationError(
            "signature_mismatch", "File extension does not match the actual file format."
        )

    if detected_mime == "application/pdf":
        _validate_pdf_bytes(content)
    else:
        _validate_image_bytes(content, detected_mime, settings.max_image_pixels)

    return ValidatedUpload(
        display_filename=display_name,
        extension=ext,
        mime_type=detected_mime,
        file_size_bytes=size,
    )
