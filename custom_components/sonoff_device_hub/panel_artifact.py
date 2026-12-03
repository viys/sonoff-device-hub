"""Verify the fixed C4 local test package before any extension code is imported."""

from hashlib import sha256
from hmac import compare_digest
from io import BytesIO
import json
import re
from stat import S_IFREG, S_IFMT
from zipfile import BadZipFile, ZIP_STORED, ZipFile


MAX_PANEL_PACKAGE_BYTES = 256 * 1024
_FILES = frozenset({
    "LICENSE", "controller.py", "ha_mount.py", "ha_panel.py", "mount.js",
    "panel.js", "schedule.py", "wire.py", "zha_transport.py",
})
_MANIFEST = "panel-manifest.json"
_VERSION = re.compile(r"(?:0|[1-9][0-9]{0,5})\.(?:0|[1-9][0-9]{0,5})\.(?:0|[1-9][0-9]{0,5})")


class PanelArtifactError(ValueError):
    """A fixed error that can be shown without archive contents or local paths."""


def verify_panel_package(raw: bytes, version: str, reviewed_sha256: str) -> dict[str, bytes]:
    """Return verified file bytes only, with the package identity pinned outside the ZIP."""
    if (not isinstance(raw, bytes) or not 0 < len(raw) <= MAX_PANEL_PACKAGE_BYTES
            or not isinstance(version, str) or not _VERSION.fullmatch(version)
            or not isinstance(reviewed_sha256, str) or not re.fullmatch(r"[0-9a-f]{64}", reviewed_sha256)
            or not compare_digest(sha256(raw).hexdigest(), reviewed_sha256)):
        raise PanelArtifactError("unverified_panel")
    try:
        with ZipFile(BytesIO(raw)) as archive:
            entries = archive.infolist()
            names = {entry.filename for entry in entries}
            if len(entries) != len(names) or names != _FILES | {_MANIFEST} or any(
                entry.orig_filename != entry.filename or entry.create_system != 3
                or S_IFMT(entry.external_attr >> 16) != S_IFREG or entry.flag_bits
                or entry.compress_type != ZIP_STORED or entry.compress_size != entry.file_size
                or not 0 < entry.file_size <= 128 * 1024
                for entry in entries
            ):
                raise PanelArtifactError("unverified_panel")
            files = {name: archive.read(name) for name in _FILES}
            # Comparing canonical bytes also disallows duplicate keys and extra manifest fields.
            manifest = json.dumps({
                "schema": 1, "id": "sonoff.zbl-weekly-schedule", "version": version,
                "test_only": True, "license": "Apache-2.0",
                "files": {name: sha256(data).hexdigest() for name, data in files.items()},
            }, sort_keys=True, separators=(",", ":")).encode("ascii")
            if not compare_digest(archive.read(_MANIFEST), manifest):
                raise PanelArtifactError("unverified_panel")
    except (BadZipFile, RuntimeError, OSError, UnicodeError, EOFError):
        raise PanelArtifactError("unverified_panel") from None
    return files
