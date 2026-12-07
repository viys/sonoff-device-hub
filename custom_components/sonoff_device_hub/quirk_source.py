"""Fetch quirk SOURCE.json pins from the configured extensions repository."""

from __future__ import annotations

import json
import re

from aiohttp import ClientError, ClientSession, ClientTimeout, DummyCookieJar

from .extensions_source import ExtensionsSource, SourceError

MAX_SOURCE_BYTES = 64 * 1024
SOURCE_TIMEOUT = 20
_EXTENSION_ID = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*$")
_COMMIT = re.compile(r"^[a-f0-9]{40}$")
_DIGEST = re.compile(r"^[a-f0-9]{64}$")


class QuirkSourceError(ValueError):
    """Safe failure while resolving a quirk pin."""


def quirk_dirs_in_catalog(catalog: dict) -> set[str]:
    """Unique quirk directory paths listed on catalog devices."""
    return {
        path
        for device in catalog.get("devices", [])
        for path in device.get("quirks", [])
    }


async def fetch_quirk_source(source: ExtensionsSource, quirk_dir: str) -> dict:
    """Download and minimally validate quirks/<dir>/SOURCE.json."""
    try:
        url = source.quirk_source_url(quirk_dir)
    except SourceError as error:
        raise QuirkSourceError(str(error) or "invalid_source_path") from error

    headers = {"Accept": "application/json", "Accept-Encoding": "identity"}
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
                if response.content_length is not None and response.content_length > MAX_SOURCE_BYTES:
                    raise QuirkSourceError("too_large")
                body = bytearray()
                async for chunk in response.content.iter_chunked(8 * 1024):
                    if len(body) + len(chunk) > MAX_SOURCE_BYTES:
                        raise QuirkSourceError("too_large")
                    body.extend(chunk)
    except (TimeoutError, ClientError, OSError) as error:
        raise QuirkSourceError("artifact_unavailable") from error

    try:
        data = json.loads(bytes(body).decode("utf-8"))
    except (UnicodeError, json.JSONDecodeError) as error:
        raise QuirkSourceError("invalid_source") from error

    if not isinstance(data, dict):
        raise QuirkSourceError("invalid_source")
    extension_id = data.get("extension_id")
    commit = data.get("source_commit")
    digest = data.get("sha256")
    size = data.get("size_bytes")
    path = data.get("source_path")
    head = data.get("head_repository")
    sequence = data.get("publication_sequence", 1)
    if (
        not isinstance(extension_id, str) or not _EXTENSION_ID.fullmatch(extension_id)
        or not isinstance(commit, str) or not _COMMIT.fullmatch(commit)
        or not isinstance(digest, str) or not _DIGEST.fullmatch(digest)
        or not isinstance(path, str) or not path or ".." in path.split("/")
        or not isinstance(head, str) or not head.startswith("https://github.com/")
        or type(size) is not int or not 0 < size <= 2 * 1024 * 1024
        or type(sequence) is not int or sequence < 1
    ):
        raise QuirkSourceError("invalid_source")
    return data
