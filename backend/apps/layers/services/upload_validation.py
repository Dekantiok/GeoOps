"""
Upload validation helpers for spatial data imports.

Spec 60: uploaded GIS files are untrusted. Validate extension, MIME type,
file size, filename, and supported format. Never execute uploaded files.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from django.conf import settings


# Maximum upload size in bytes. 50 MiB is a safe default for Phase 8;
# the value will grow when we introduce Celery and stream-based processing.
MAX_UPLOAD_BYTES = getattr(settings, "GEOOPS_MAX_UPLOAD_BYTES", 50 * 1024 * 1024)

# Accepted extensions for Phase 8. Raster and archive formats come later.
ALLOWED_EXTENSIONS = {
    ".geojson": "geojson",
    ".json": "geojson",
}

# A conservative MIME whitelist. Browsers send different values for the
# same content; we accept the common variations.
ALLOWED_MIME_TYPES = {
    "application/geo+json",
    "application/json",
    "application/vnd.geo+json",
    "text/json",
    "text/plain",
}

# Filenames must be simple. We reject anything with path separators,
# parent-directory references, null bytes, or shell metacharacters.
_SAFE_FILENAME_RE = re.compile(r"^[A-Za-z0-9._-]{1,200}$")


class UploadValidationError(Exception):
    """Raised when an uploaded file fails validation. Message is user-facing."""


@dataclass
class ValidatedUpload:
    original_filename: str
    extension: str
    detected_format: str
    size_bytes: int


def validate_upload(
    *,
    filename: str | None,
    content_type: str | None,
    size_bytes: int,
) -> ValidatedUpload:
    """
    Validate an uploaded file's metadata before it is written to disk.

    Does not read the file's contents; callers are responsible for
    ensuring the actual bytes match the claimed type if they need that.
    """
    if not filename:
        raise UploadValidationError("No filename provided.")

    if "\x00" in filename:
        raise UploadValidationError("Filename contains a null byte.")

    if not _SAFE_FILENAME_RE.match(filename):
        raise UploadValidationError(
            "Filename contains invalid characters. Use letters, numbers, "
            "dots, underscores, and hyphens."
        )

    extension = _extension_of(filename)
    if extension not in ALLOWED_EXTENSIONS:
        raise UploadValidationError(
            f"Unsupported file extension `{extension}`. "
            f"Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}."
        )

    if content_type and content_type.lower() not in ALLOWED_MIME_TYPES:
        raise UploadValidationError(
            f"Unsupported content type `{content_type}`."
        )

    if size_bytes <= 0:
        raise UploadValidationError("File is empty.")

    if size_bytes > MAX_UPLOAD_BYTES:
        max_mb = MAX_UPLOAD_BYTES // (1024 * 1024)
        raise UploadValidationError(f"File exceeds the {max_mb} MiB limit.")

    return ValidatedUpload(
        original_filename=filename,
        extension=extension,
        detected_format=ALLOWED_EXTENSIONS[extension],
        size_bytes=size_bytes,
    )


def _extension_of(filename: str) -> str:
    idx = filename.rfind(".")
    if idx < 0:
        return ""
    return filename[idx:].lower()
