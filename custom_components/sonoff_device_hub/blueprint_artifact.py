"""Validate one C2 automation blueprint before it can reach the HA loader."""

import asyncio
from hashlib import sha256
from hmac import compare_digest
import re
from typing import Any
from urllib.parse import urlsplit

from aiohttp import ClientError, ClientResponse, ClientSession, ClientTimeout, DummyCookieJar
from homeassistant.components.automation.config import AUTOMATION_BLUEPRINT_SCHEMA
from homeassistant.components.blueprint import Blueprint
from homeassistant.components.blueprint.errors import BlueprintException
from homeassistant.util import yaml as ha_yaml
import yaml


MAX_ARTIFACT_BYTES = 1024 * 1024
MAX_YAML_DEPTH = 40
MAX_YAML_NODES = 20_000
ARTIFACT_TIMEOUT = 20
_REPOSITORY = "/viys/sonoff-device-hub-extensions"
_ASSET_REDIRECT_HOSTS = {"release-assets.githubusercontent.com", "objects.githubusercontent.com"}
_ASSET_FILE = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9_.-]{0,126}\.ya?ml")
_TAG_COMPONENT = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,63}")


class ArtifactError(ValueError):
    """A fixed error code safe to return without blueprint content."""


def check_blueprint_source(url: str, tag: str) -> None:
    """Permit only version-specific release assets in the curated repository."""
    try:
        parsed = urlsplit(url)
        expected_prefix = f"{_REPOSITORY}/releases/download/{tag}/"
        filename = parsed.path.removeprefix(expected_prefix)
        if (
            len(tag) > 128 or any(not _TAG_COMPONENT.fullmatch(part) for part in tag.split("/"))
            or parsed.scheme != "https" or parsed.netloc != "github.com"
            or not parsed.path.startswith(expected_prefix) or not _ASSET_FILE.fullmatch(filename)
            or parsed.query or parsed.fragment
        ):
            raise ArtifactError("unsafe_artifact_source")
    except ValueError:
        raise ArtifactError("unsafe_artifact_source") from None


async def download_blueprint(url: str, tag: str, size: int) -> bytes:
    """Download a bounded verified-origin asset without credentials or cookies."""
    check_blueprint_source(url, tag)
    if not 0 < size <= MAX_ARTIFACT_BYTES:
        raise ArtifactError("size_mismatch")
    headers = {"Accept": "application/octet-stream", "Accept-Encoding": "identity"}
    try:
        async with asyncio.timeout(ARTIFACT_TIMEOUT), ClientSession(
            timeout=ClientTimeout(total=ARTIFACT_TIMEOUT), trust_env=False,
            cookie_jar=DummyCookieJar(), auto_decompress=False,
        ) as session:
            async with session.get(url, headers=headers, allow_redirects=False) as response:
                if response.status == 200:
                    return await _read_body(response, size)
                if response.status not in {302, 303, 307, 308}:
                    raise ArtifactError("artifact_unavailable")
                location = response.headers.get("Location", "")
                parsed = urlsplit(location)
                # GitHub signs asset redirects. Accept one HTTPS hop to its asset service.
                if (
                    parsed.scheme != "https" or parsed.netloc not in _ASSET_REDIRECT_HOSTS
                    or not parsed.path.startswith("/") or parsed.fragment
                ):
                    raise ArtifactError("unsafe_artifact_source")
            async with session.get(location, headers=headers, allow_redirects=False) as response:
                return await _read_body(response, size)
    except (TimeoutError, ClientError, OSError):
        raise ArtifactError("artifact_unavailable") from None
    except ValueError as error:
        if isinstance(error, ArtifactError):
            raise
        raise ArtifactError("unsafe_artifact_source") from None


async def _read_body(response: ClientResponse, expected_size: int) -> bytes:
    """Read at most the declared byte count and reject encodings and short data."""
    if response.status != 200 or response.headers.get("Content-Encoding", "identity").lower() != "identity":
        raise ArtifactError("artifact_unavailable")
    if response.content_length is not None and response.content_length != expected_size:
        raise ArtifactError("size_mismatch")
    raw = bytearray()
    async for chunk in response.content.iter_chunked(64 * 1024):
        if len(raw) + len(chunk) > expected_size:
            raise ArtifactError("size_mismatch")
        raw.extend(chunk)
    if len(raw) != expected_size:
        raise ArtifactError("size_mismatch")
    return bytes(raw)


class _BlueprintLoader(yaml.SafeLoader):
    """Parse ordinary YAML and allow only Home Assistant's local input tag."""

    def __init__(self, text: str) -> None:
        """Initialize per-document parsing limits."""
        super().__init__(text)
        self.depth = 0
        self.nodes = 0

    def compose_node(self, parent: Any, index: Any) -> yaml.Node:
        """Reject aliases and bound the number and depth of YAML nodes."""
        if self.check_event(yaml.AliasEvent):
            raise ArtifactError("unsafe_artifact")
        self.nodes += 1
        self.depth += 1
        try:
            if self.depth > MAX_YAML_DEPTH or self.nodes > MAX_YAML_NODES:
                raise ArtifactError("unsafe_artifact")
            return super().compose_node(parent, index)
        finally:
            self.depth -= 1

    def construct_mapping(self, node: yaml.MappingNode, deep: bool = False) -> dict:
        """Accept only unique string keys before the document reaches HA."""
        items = {}
        for key_node, value_node in node.value:
            key = self.construct_object(key_node, deep=deep)
            if not isinstance(key, str) or key in items:
                raise ArtifactError("unsafe_artifact")
            items[key] = self.construct_object(value_node, deep=deep)
        return items


def _construct_input(loader: _BlueprintLoader, node: yaml.ScalarNode) -> Any:
    """Use HA's own input value so native blueprint validation can resolve it."""
    return ha_yaml.Input(loader.construct_scalar(node))


# File includes, HA secrets and Python object tags are deliberately absent.
_BlueprintLoader.add_constructor("!input", _construct_input)


def verify_blueprint(raw: bytes, *, size: int, digest: str) -> Blueprint:
    """Match the catalog's original bytes, then apply Home Assistant validation."""
    if len(raw) != size or not 0 < size <= MAX_ARTIFACT_BYTES:
        raise ArtifactError("size_mismatch")
    if not compare_digest(sha256(raw).hexdigest(), digest):
        raise ArtifactError("hash_mismatch")
    try:
        content = yaml.load(raw.decode("utf-8"), Loader=_BlueprintLoader)
        if not isinstance(content, dict):
            raise ArtifactError("unsafe_artifact")
        blueprint = Blueprint(content, expected_domain="automation", schema=AUTOMATION_BLUEPRINT_SCHEMA)
    except (UnicodeError, yaml.YAMLError, BlueprintException, RecursionError):
        raise ArtifactError("unsafe_artifact") from None
    return blueprint
