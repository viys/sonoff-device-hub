"""Resolve curated extensions repository + git ref for catalog and blueprint downloads."""

from __future__ import annotations

from dataclasses import dataclass
import re
from typing import Any
from urllib.parse import urlsplit

from .const import (
    CONF_EXTENSIONS_REF,
    CONF_EXTENSIONS_REPOSITORY,
    DEFAULT_EXTENSIONS_REF,
    DEFAULT_EXTENSIONS_REPOSITORY,
)

_OWNER_REPO = re.compile(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")
_REF = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._/-]{0,127}$")
_PATH = re.compile(r"^[A-Za-z0-9_]+(?:/[A-Za-z0-9._-]+)+\.ya?ml$")
_QUIRK_DIR = re.compile(r"^[a-z0-9]+(?:/[a-z0-9_-]+)+$")
_DEVICE_ID = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
_JSON_PATH = re.compile(r"^[A-Za-z0-9_]+(?:/[A-Za-z0-9._-]+)+\.json$")
_CARD_REF = re.compile(r"^(upstream|local)/([a-z0-9]+(?:-[a-z0-9]+)*)$")


class SourceError(ValueError):
    """Invalid configured extensions repository or ref."""


def normalize_repository(value: str) -> str:
    """Accept owner/repo or a github.com URL and return owner/repo."""
    text = value.strip().rstrip("/")
    if _OWNER_REPO.fullmatch(text):
        return text
    parsed = urlsplit(text if "://" in text else f"https://{text}")
    if parsed.netloc not in {"github.com", "www.github.com"}:
        raise SourceError("invalid_extensions_repository")
    parts = [part for part in parsed.path.split("/") if part]
    if len(parts) < 2:
        raise SourceError("invalid_extensions_repository")
    repo = f"{parts[0]}/{parts[1].removesuffix('.git')}"
    if not _OWNER_REPO.fullmatch(repo):
        raise SourceError("invalid_extensions_repository")
    return repo


def normalize_ref(value: str) -> str:
    """Accept a branch, tag, or commit-ish ref for raw.githubusercontent.com."""
    text = value.strip().lstrip("/")
    if not text or not _REF.fullmatch(text) or ".." in text.split("/"):
        raise SourceError("invalid_extensions_ref")
    return text


@dataclass(frozen=True)
class ExtensionsSource:
    """Where Hub reads catalog JSON and blueprint/quirk artifacts.

    Retarget production defaults in ``const.DEFAULT_EXTENSIONS_REPOSITORY`` /
    ``DEFAULT_EXTENSIONS_REF`` (see comments there). All URL builders and the
    native blueprint folder name (``blueprint_owner``) follow ``repository``+``ref``.
    """

    repository: str
    ref: str

    @classmethod
    def from_entry(cls, entry: Any | None = None) -> ExtensionsSource:
        """Read options with production defaults from ``const``."""
        options = getattr(entry, "options", None) or {}
        repository = normalize_repository(
            str(options.get(CONF_EXTENSIONS_REPOSITORY, DEFAULT_EXTENSIONS_REPOSITORY))
        )
        ref = normalize_ref(str(options.get(CONF_EXTENSIONS_REF, DEFAULT_EXTENSIONS_REF)))
        return cls(repository, ref)

    @property
    def catalog_url(self) -> str:
        """Raw URL for registry/index.json on the configured tree."""
        return (
            f"https://raw.githubusercontent.com/{self.repository}/"
            f"{self.ref}/registry/index.json"
        )

    def blueprint_url(self, source_path: str) -> str:
        """Raw URL for one blueprint path on the configured tree."""
        if not _PATH.fullmatch(source_path) or any(part in {".", ".."} for part in source_path.split("/")):
            raise SourceError("invalid_source_path")
        return f"https://raw.githubusercontent.com/{self.repository}/{self.ref}/{source_path}"

    def blueprint_import_url(self, source_path: str) -> str:
        """GitHub blob URL used as HA blueprint ``source_url`` (代导入 / Re-import).

        Built only from ``self.repository`` + ``self.ref``. Changing the defaults
        in ``const`` (or config-entry options) changes this link automatically;
        Hub does not keep a separate digest journal for blueprint updates.
        """
        if not _PATH.fullmatch(source_path) or any(part in {".", ".."} for part in source_path.split("/")):
            raise SourceError("invalid_source_path")
        return f"https://github.com/{self.repository}/blob/{self.ref}/{source_path}"

    @property
    def blueprint_owner(self) -> str:
        """HA folder under ``blueprints/automation/<owner>/`` for native imports.

        Always the GitHub owner of ``repository``. With production defaults that
        equals ``DEFAULT_EXTENSIONS_OWNER`` (from ``DEFAULT_EXTENSIONS_REPOSITORY``).
        Not the Hub domain ``sonoff_device_hub``.
        """
        return self.repository.split("/", 1)[0]

    @property
    def repository_name(self) -> str:
        """Repo name segment of ``owner/repo`` (UI display; not a download URL)."""
        return self.repository.split("/", 1)[1]

    def device_url(self, device_id: str) -> str:
        """Raw URL for devices/<id>.json on the configured tree."""
        if not _DEVICE_ID.fullmatch(device_id):
            raise SourceError("invalid_source_path")
        path = f"devices/{device_id}.json"
        if not _JSON_PATH.fullmatch(path):
            raise SourceError("invalid_source_path")
        return f"https://raw.githubusercontent.com/{self.repository}/{self.ref}/{path}"

    def card_record_url(self, ref: str) -> str:
        """Raw URL for a device dashboard path: upstream|local/<card-id>."""
        match = _CARD_REF.fullmatch(ref)
        if match is None:
            raise SourceError("invalid_source_path")
        kind, card_id = match.group(1), match.group(2)
        path = (
            f"dashboard/upstream/{card_id}.json"
            if kind == "upstream"
            else f"dashboard/local/{card_id}/card.json"
        )
        if not _JSON_PATH.fullmatch(path):
            raise SourceError("invalid_source_path")
        return f"https://raw.githubusercontent.com/{self.repository}/{self.ref}/{path}"

    def quirk_source_url(self, quirk_dir: str) -> str:
        """Raw URL for quirks/<dir>/SOURCE.json on the configured tree."""
        normalized = quirk_dir.replace("\\", "/").strip("/")
        if not _QUIRK_DIR.fullmatch(normalized) or ".." in normalized.split("/"):
            raise SourceError("invalid_source_path")
        path = f"quirks/{normalized}/SOURCE.json"
        if not _JSON_PATH.fullmatch(path):
            raise SourceError("invalid_source_path")
        return f"https://raw.githubusercontent.com/{self.repository}/{self.ref}/{path}"

    def quirk_script_url(self, quirk_dir: str) -> str:
        """Raw URL for the vendored quirks/<dir>/quirk.py script."""
        normalized = quirk_dir.replace("\\", "/").strip("/")
        if not _QUIRK_DIR.fullmatch(normalized) or ".." in normalized.split("/"):
            raise SourceError("invalid_source_path")
        path = f"quirks/{normalized}/quirk.py"
        return f"https://raw.githubusercontent.com/{self.repository}/{self.ref}/{path}"
