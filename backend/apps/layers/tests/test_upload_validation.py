import pytest

from apps.layers.services.upload_validation import (
    MAX_UPLOAD_BYTES,
    UploadValidationError,
    validate_upload,
)


# ---------- Success ----------


def test_accepts_geojson_with_safe_name():
    v = validate_upload(
        filename="abuja_roads.geojson",
        content_type="application/geo+json",
        size_bytes=1024,
    )
    assert v.original_filename == "abuja_roads.geojson"
    assert v.extension == ".geojson"
    assert v.detected_format == "geojson"
    assert v.size_bytes == 1024


def test_accepts_json_extension():
    v = validate_upload(
        filename="data.json",
        content_type="application/json",
        size_bytes=512,
    )
    assert v.detected_format == "geojson"


def test_case_insensitive_extension():
    v = validate_upload(
        filename="DATA.GeoJSON",
        content_type="application/json",
        size_bytes=512,
    )
    assert v.detected_format == "geojson"


def test_allows_missing_content_type():
    # Some clients do not send a content type. We accept that and rely
    # on the extension plus the importer's own validation.
    v = validate_upload(filename="x.geojson", content_type=None, size_bytes=10)
    assert v.detected_format == "geojson"


def test_accepts_at_exact_max_size():
    v = validate_upload(
        filename="big.geojson",
        content_type="application/json",
        size_bytes=MAX_UPLOAD_BYTES,
    )
    assert v.size_bytes == MAX_UPLOAD_BYTES


# ---------- Failure ----------


def test_rejects_missing_filename():
    with pytest.raises(UploadValidationError, match="No filename"):
        validate_upload(filename=None, content_type="application/json", size_bytes=10)


def test_rejects_null_byte_in_filename():
    with pytest.raises(UploadValidationError, match="null byte"):
        validate_upload(
            filename="evil\x00.geojson",
            content_type="application/json",
            size_bytes=10,
        )


def test_rejects_path_separator_in_filename():
    with pytest.raises(UploadValidationError, match="invalid characters"):
        validate_upload(
            filename="../../etc/passwd.geojson",
            content_type="application/json",
            size_bytes=10,
        )


def test_rejects_shell_metacharacters():
    with pytest.raises(UploadValidationError, match="invalid characters"):
        validate_upload(
            filename="evil;rm -rf.geojson",
            content_type="application/json",
            size_bytes=10,
        )


def test_rejects_unsupported_extension():
    with pytest.raises(UploadValidationError, match="Unsupported file extension"):
        validate_upload(
            filename="data.shp",
            content_type="application/json",
            size_bytes=10,
        )


def test_rejects_file_without_extension():
    with pytest.raises(UploadValidationError, match="Unsupported file extension"):
        validate_upload(filename="noext", content_type="application/json", size_bytes=10)


def test_rejects_bad_content_type():
    with pytest.raises(UploadValidationError, match="Unsupported content type"):
        validate_upload(
            filename="data.geojson",
            content_type="application/x-sh",
            size_bytes=10,
        )


def test_rejects_empty_file():
    with pytest.raises(UploadValidationError, match="File is empty"):
        validate_upload(
            filename="data.geojson",
            content_type="application/json",
            size_bytes=0,
        )


def test_rejects_oversize_file():
    with pytest.raises(UploadValidationError, match="exceeds"):
        validate_upload(
            filename="data.geojson",
            content_type="application/json",
            size_bytes=MAX_UPLOAD_BYTES + 1,
        )
