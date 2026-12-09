"""Verify a reviewed C3 quirk and require exact ZHA device evidence."""

import ast
from dataclasses import dataclass
from hashlib import sha256
from hmac import compare_digest
from importlib.metadata import PackageNotFoundError, version
import os
from pathlib import Path
import re


MAX_QUIRK_BYTES = 256 * 1024
_SHA256 = re.compile(r"[a-f0-9]{64}")
_ZHA_VERSIONS = {"zha": "2.4.3", "zha-quirks": "2.4.1", "zigpy": "2.4.1"}


class QuirkPreflightError(ValueError):
    """A fixed error without a local path or raw source."""


@dataclass(frozen=True)
class EndpointEvidence:
    """Retain the complete declared fingerprint of one non-ZDO endpoint."""

    id: int
    profile_id: int
    device_type: int
    input_clusters: frozenset[int]
    output_clusters: frozenset[int]


@dataclass(frozen=True)
class QuirkTarget:
    """Require a manufacturer, original model, firmware and endpoint signature."""

    manufacturer: str
    model: str
    firmware: frozenset[int]
    endpoints: tuple[EndpointEvidence, ...]

    def verify(self, observed: "QuirkTarget") -> None:
        """Block writes when any hardware or firmware evidence is missing or changed."""
        if not self.endpoints or not observed.endpoints or not self.firmware or len(observed.firmware) != 1:
            raise QuirkPreflightError("compatibility_unknown")
        if (self.manufacturer, self.model) != (observed.manufacturer, observed.model):
            raise QuirkPreflightError("incompatible_device")
        if observed.endpoints != self.endpoints or not observed.firmware <= self.firmware:
            raise QuirkPreflightError("incompatible_device")


def check_zha_versions() -> None:
    """Require the native APIs verified for this PoC prior to acting on a device."""
    try:
        if any(version(package) != expected for package, expected in _ZHA_VERSIONS.items()):
            raise QuirkPreflightError("unsupported_zha_version")
    except PackageNotFoundError:
        raise QuirkPreflightError("unsupported_zha_version") from None


def _same_directory(path: Path, resolved: Path) -> bool:
    """Compare paths without treating Windows 8.3 short names as redirects."""
    absolute = Path(os.path.abspath(str(path)))
    try:
        absolute = absolute.resolve(strict=False)
    except OSError:
        return False
    return resolved == absolute


def quirk_directory_path(value: str | None) -> Path:
    """Validate an absolute configured path; existence is optional at bind time."""
    if not value:
        raise QuirkPreflightError("quirks_not_configured")
    directory = Path(value)
    if not directory.is_absolute() or ".." in directory.parts:
        raise QuirkPreflightError("quirks_not_configured")
    try:
        if directory.exists():
            if not directory.is_dir():
                raise QuirkPreflightError("quirks_not_configured")
            resolved = directory.resolve(strict=True)
            if not _same_directory(directory, resolved):
                raise QuirkPreflightError("quirks_not_configured")
            return resolved
    except OSError:
        raise QuirkPreflightError("quirks_not_configured") from None
    return directory


def configured_directory(value: str | None) -> Path:
    """Use the operator-configured existing directory without following links."""
    directory = quirk_directory_path(value)
    try:
        if not directory.is_dir():
            raise QuirkPreflightError("quirks_not_configured")
        resolved = directory.resolve(strict=True)
        if not _same_directory(directory, resolved):
            raise QuirkPreflightError("quirks_not_configured")
    except OSError:
        raise QuirkPreflightError("quirks_not_configured") from None
    return resolved


def quirk_builder_identity(raw: bytes) -> tuple[str, str]:
    """Read manufacturer/model from the single QuirkBuilder call in reviewed source."""
    try:
        parsed = ast.parse(raw.decode("utf-8"))
    except (SyntaxError, UnicodeError, RecursionError, ValueError):
        raise QuirkPreflightError("unsafe_quirk") from None
    builders = [
        node for node in ast.walk(parsed)
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == "QuirkBuilder"
    ]
    if (
        len(builders) != 1 or len(builders[0].args) != 2
        or any(not isinstance(arg, ast.Constant) for arg in builders[0].args)
    ):
        raise QuirkPreflightError("unsafe_quirk")
    manufacturer, model = (arg.value for arg in builders[0].args)
    if not isinstance(manufacturer, str) or not isinstance(model, str) or not manufacturer or not model:
        raise QuirkPreflightError("unsafe_quirk")
    return manufacturer, model


def catalog_quirk_target(raw: bytes) -> QuirkTarget:
    """Model identity for global installs without live firmware/endpoint evidence."""
    manufacturer, model = quirk_builder_identity(raw)
    return QuirkTarget(manufacturer, model, frozenset(), ())


def verify_reviewed_quirk(raw: bytes, *, size: int, artifact_digest: str, reviewed_digest: str, target: QuirkTarget) -> None:
    """Check exact approved bytes and a single fixed QuirkBuilder declaration."""
    if (
        not _SHA256.fullmatch(artifact_digest) or not _SHA256.fullmatch(reviewed_digest)
        or not compare_digest(artifact_digest, reviewed_digest)
    ):
        raise QuirkPreflightError("unreviewed_code")
    if len(raw) != size or not 0 < size <= MAX_QUIRK_BYTES:
        raise QuirkPreflightError("size_mismatch")
    if not compare_digest(sha256(raw).hexdigest(), reviewed_digest):
        raise QuirkPreflightError("hash_mismatch")
    manufacturer, model = quirk_builder_identity(raw)
    if (manufacturer, model) != (target.manufacturer, target.model):
        raise QuirkPreflightError("incompatible_device")
