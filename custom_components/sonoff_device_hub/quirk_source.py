"""Resolve vendored quirk scripts from the configured extensions repository."""

from __future__ import annotations

from hashlib import sha256
import json
import re
from urllib.parse import urlsplit

from aiohttp import ClientError, ClientSession, ClientTimeout, DummyCookieJar

from .const import PAGES_BASE_URL
from .extensions_source import ExtensionsSource, SourceError
from .registry_schema import SHA256, is_semver

MAX_SOURCE_BYTES = 64 * 1024
MAX_ARTIFACT_BYTES = 2 * 1024 * 1024
SOURCE_TIMEOUT = 60
_EXTENSION_ID = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*$")


class QuirkSourceError(ValueError):
    """Safe failure while resolving a quirk script."""


def quirk_extension_id(quirk_dir: str) -> str:
    """Derive the durable install id from a catalog quirks/<dir> path.

    Catalog paths may use underscores (``sonoff/tp_wgzba``); Hub and SOURCE.json
    use hyphenated extension ids (``sonoff.tp-wgzba``) that match QuirkFile rules.
    """
    normalized = quirk_dir.replace("\\", "/").strip("/")
    if not normalized or ".." in normalized.split("/"):
        raise QuirkSourceError("invalid_source_path")
    identity = normalized.replace("/", ".").replace("_", "-")
    if not _EXTENSION_ID.fullmatch(identity):
        raise QuirkSourceError("invalid_source_path")
    return identity


def assert_source_matches_path(quirk_dir: str, source: dict) -> str:
    """Require SOURCE.json extension_id to equal the id derived from quirk_dir."""
    expected = quirk_extension_id(quirk_dir)
    actual = source.get("extension_id")
    if actual != expected:
        raise QuirkSourceError("identity_mismatch")
    return expected


def quirk_dirs_in_catalog(catalog: dict) -> set[str]:
    """Unique quirk directory paths listed on catalog devices."""
    return {
        path
        for device in catalog.get("devices", [])
        for path in device.get("quirks", [])
    }


async def _fetch_raw(
    url: str, *, max_bytes: int, json_body: bool, host: str = "raw.githubusercontent.com",
) -> bytes:
    """Read an artifact from the caller's fixed host without following redirects."""
    parsed = urlsplit(url)
    if parsed.scheme != "https" or parsed.netloc != host or parsed.query or parsed.fragment:
        raise QuirkSourceError("unsafe_artifact_source")
    headers = {
        "Accept": "application/json" if json_body else "application/octet-stream",
        "Accept-Encoding": "identity",
    }
    try:
        async with ClientSession(
            timeout=ClientTimeout(total=SOURCE_TIMEOUT), trust_env=False,
            cookie_jar=DummyCookieJar(), auto_decompress=False,
        ) as session:
            async with session.get(url, headers=headers, allow_redirects=False) as response:
                if response.status != 200:
                    raise QuirkSourceError("artifact_unavailable")
                if response.headers.get("Content-Encoding", "identity").lower() != "identity":
                    raise QuirkSourceError("artifact_unavailable")
                if response.content_length is not None and response.content_length > max_bytes:
                    raise QuirkSourceError("too_large")
                body = bytearray()
                async for chunk in response.content.iter_chunked(64 * 1024):
                    if len(body) + len(chunk) > max_bytes:
                        raise QuirkSourceError("too_large")
                    body.extend(chunk)
    except (TimeoutError, ClientError, OSError) as error:
        raise QuirkSourceError("artifact_unavailable") from error
    raw = bytes(body)
    if not raw:
        raise QuirkSourceError("artifact_unavailable")
    return raw


async def fetch_quirk_source(source: ExtensionsSource, quirk_dir: str) -> dict:
    """Download SOURCE.json for identity checks (upstream metadata is CLI-only)."""
    try:
        url = source.quirk_source_url(quirk_dir)
    except SourceError as error:
        raise QuirkSourceError(str(error) or "invalid_source_path") from error

    raw = await _fetch_raw(url, max_bytes=MAX_SOURCE_BYTES, json_body=True)
    try:
        data = json.loads(raw.decode("utf-8"))
    except (UnicodeError, json.JSONDecodeError) as error:
        raise QuirkSourceError("invalid_source") from error
    if not isinstance(data, dict):
        raise QuirkSourceError("invalid_source")
    extension_id = data.get("extension_id")
    if not isinstance(extension_id, str) or not _EXTENSION_ID.fullmatch(extension_id):
        raise QuirkSourceError("invalid_source")
    assert_source_matches_path(quirk_dir, data)
    return data


async def fetch_quirk_script(source: ExtensionsSource, quirk_dir: str) -> tuple[str, bytes, str]:
    """Fetch quirks/<dir>/quirk.py from extensions and return id, bytes, sha256."""
    extension_id = quirk_extension_id(quirk_dir)
    try:
        meta = await fetch_quirk_source(source, quirk_dir)
        extension_id = assert_source_matches_path(quirk_dir, meta)
    except QuirkSourceError as error:
        # SOURCE is optional for Hub download; path-derived id remains valid.
        if str(error) in {"identity_mismatch", "invalid_source"}:
            raise
        # Missing or unreachable SOURCE.json: still install from quirk.py.
    try:
        url = source.quirk_script_url(quirk_dir)
    except SourceError as error:
        raise QuirkSourceError(str(error) or "invalid_source_path") from error
    raw = await _fetch_raw(url, max_bytes=MAX_ARTIFACT_BYTES, json_body=False)
    return extension_id, raw, sha256(raw).hexdigest()


async def fetch_published_quirk(extension_id: str, entry: dict) -> tuple[str, bytes, str]:
    """Fetch the immutable Pages asset and verify exactly the announced bytes."""
    version, digest = entry["version"], entry["sha256"]
    if not _EXTENSION_ID.fullmatch(extension_id) or not is_semver(version) or not SHA256.fullmatch(digest):
        raise QuirkSourceError("invalid_source_path")
    url = f"{PAGES_BASE_URL}/quirks/{extension_id}/{version}/quirk.py"
    raw = await _fetch_raw(url, max_bytes=MAX_ARTIFACT_BYTES, json_body=False, host=urlsplit(PAGES_BASE_URL).netloc)
    if sha256(raw).hexdigest() != digest:
        raise QuirkSourceError("artifact_digest_mismatch")
    return extension_id, raw, digest
