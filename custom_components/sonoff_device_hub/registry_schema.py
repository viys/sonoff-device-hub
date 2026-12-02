"""Validate C1 wire records without retaining or logging untrusted errors."""

from datetime import datetime
import json
from pathlib import Path
import re
from urllib.parse import unquote, urlsplit

from jsonschema import Draft202012Validator, ValidationError

MAX_BODY = 1024 * 1024
MAX_DEPTH = 20
SHA256 = re.compile(r"[a-f0-9]{64}")
RELEASE_ID = re.compile(
    r"[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*"
    r"@(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})"
)


class CatalogError(ValueError):
    """A registry rejection carrying only a predefined error code."""


def _object(pairs: list[tuple[str, object]]) -> dict:
    """Reject duplicate keys at every decoded object."""
    result = {}
    for key, value in pairs:
        if key in result:
            raise CatalogError("duplicate_key")
        result[key] = value
    return result


def _reject_number(_value: str) -> None:
    """Reject floats and nonfinite constants in this integer-only wire schema."""
    raise CatalogError("invalid_json")


def _check_depth(text: str) -> None:
    """Bound JSON nesting before the standard decoder allocates objects."""
    depth = 0
    quoted = escaped = False
    for char in text:
        if quoted:
            # Count only structural characters outside quoted strings.
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == '"':
                quoted = False
        elif char == '"':
            quoted = True
        elif char in "[{":
            depth += 1
            if depth > MAX_DEPTH:
                raise CatalogError("too_deep")
        elif char in "]}":
            depth -= 1
            if depth < 0:
                raise CatalogError("invalid_json")


def load_validator(path: Path | None = None) -> Draft202012Validator:
    """Load the packaged draft 2020-12 schema on the caller's worker thread."""
    schema_path = path or Path(__file__).with_name("registry-v1.schema.json")
    schema = json.loads(schema_path.read_bytes())
    Draft202012Validator.check_schema(schema)
    return Draft202012Validator(schema, format_checker=Draft202012Validator.FORMAT_CHECKER)


def numeric_version(value: str) -> tuple[int, int, int]:
    """Compare previously validated three-component versions numerically."""
    major, minor, patch = value.split(".")
    return int(major), int(minor), int(patch)


def _unique(records: list[dict], *keys: str) -> dict:
    """Index a validated record list and reject repeated identities."""
    result = {}
    for item in records:
        values = tuple(item[key] for key in keys)
        identity = values[0] if len(values) == 1 else values
        if identity in result:
            raise CatalogError("duplicate_id")
        result[identity] = item
    return result


def release_identity(release: dict) -> str:
    """Create a stable identity for the version/digest history."""
    return f"{release['extension_id']}@{release['version']}"


def _validate_links(release: dict) -> None:
    """Validate metadata URLs and bind an artifact path to its release version."""
    try:
        url = urlsplit(release["artifact"]["url"])
        host = url.hostname
        port = url.port
    except ValueError:
        raise CatalogError("invalid_artifact_url") from None

    segments = unquote(url.path, errors="strict").split("/")[1:]
    tag = release["release_tag"].split("/")
    if (
        url.scheme != "https"
        or not host
        or url.netloc != host
        or port is not None
        or url.query
        or url.fragment
        or not re.fullmatch(r"[a-z0-9]+(?:[.-][a-z0-9]+)*", host)
        or any(not part or part in {".", ".."} or "\\" in part for part in segments)
        or any(not part or part in {".", ".."} for part in tag)
        or not set(segments[:-1]).intersection({release["version"], "v" + release["version"]})
        or not segments[-1].lower().endswith((".yaml", ".yml"))
    ):
        raise CatalogError("invalid_artifact_url")


def validate_snapshot(raw: bytes, validator: Draft202012Validator) -> dict:
    """Validate wire shape, relationship constraints and release identities."""
    if len(raw) > MAX_BODY:
        raise CatalogError("too_large")
    try:
        text = raw.decode("utf-8")
        _check_depth(text)
        data = json.loads(text, object_pairs_hook=_object, parse_float=_reject_number,
                          parse_constant=_reject_number)
        # Escaped lone surrogates must not reach HA's UTF-8 serializer.
        json.dumps(data, ensure_ascii=False).encode("utf-8")
    except (UnicodeError, json.JSONDecodeError, RecursionError):
        raise CatalogError("invalid_json") from None
    except ValueError as error:
        if isinstance(error, CatalogError):
            raise
        raise CatalogError("invalid_json") from None

    try:
        validator.validate(data)
    except ValidationError:
        raise CatalogError("invalid_schema") from None

    publishers = _unique(data["publishers"], "id")
    devices = _unique(data["devices"], "id")
    extensions = _unique(data["extensions"], "id")
    releases = _unique(data["releases"], "extension_id", "version")
    revocations = _unique(data["revocations"], "extension_id", "version")
    _unique([rule for device in devices.values() for rule in device["match_rules"]], "id")

    for item in (*publishers.values(), *extensions.values()):
        if urlsplit(item["repository"]).path.rsplit("/", 1)[-1] in {".", ".."}:
            raise CatalogError("invalid_repository")

    supported = {extension_id for extension_id, _ in releases}
    for extension_id, extension in extensions.items():
        publisher = extension["publisher_id"]
        prefix, slug = extension_id.split(".")
        if prefix != publisher or len(slug) > 64:
            raise CatalogError("publisher_mismatch")
        if publisher not in publishers or not set(extension["device_ids"]) <= devices.keys():
            raise CatalogError("dangling_reference")
        if extension_id not in supported:
            raise CatalogError("missing_release")

    for (extension_id, _), release in releases.items():
        if extension_id not in extensions:
            raise CatalogError("dangling_reference")
        limits = release["compatibility"]
        for target in ("ha", "hub"):
            low = limits.get(f"{target}_min")
            high = limits.get(f"{target}_max_exclusive")
            if low and high and numeric_version(low) >= numeric_version(high):
                raise CatalogError("inverted_bounds")
        try:
            _validate_links(release)
        except UnicodeError:
            raise CatalogError("invalid_artifact_url") from None

    for key, revocation in revocations.items():
        if key not in releases:
            raise CatalogError("dangling_reference")
        if "sha256" in revocation and revocation["sha256"] != releases[key]["artifact"]["sha256"]:
            raise CatalogError("revocation_digest")
    for timestamp in (data["generated_at"], *(item["revoked_at"] for item in revocations.values())):
        try:
            datetime.fromisoformat(timestamp)
        except ValueError:
            raise CatalogError("invalid_timestamp") from None

    return data
