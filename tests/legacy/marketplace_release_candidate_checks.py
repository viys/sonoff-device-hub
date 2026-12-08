"""Check local candidates using ZIP and manifest checks from the pinned HA image."""

import json
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from homeassistant.components.marketplace.exceptions import MarketplaceError
from homeassistant.components.marketplace.repositories.base import (
    RepositoryManifest,
    _check_archive_size,
)
from homeassistant.components.marketplace.repositories.integration import (
    _check_loadable_manifest,
)
from homeassistant.components.marketplace.utils.path import resolve_in_directory
from homeassistant.components.marketplace.utils.url import github_release_asset
from homeassistant.components.marketplace.utils.validate import is_valid_ref

DOMAIN = "sonoff_device_hub"
REPOSITORY = "viys/sonoff-device-hub"


def main() -> None:
    """Exercise the pinned validations for both candidates and the old layout."""
    root = Path("/evidence")
    hacs = RepositoryManifest.from_dict(json.loads((root / "hacs.json").read_text()))
    assert hacs.name == "SONOFF Device Hub"
    assert hacs.zip_release and hacs.filename == f"{DOMAIN}.zip"
    assert hacs.homeassistant == "2026.11.0"

    # Use the same archive limits, path checks and installed manifest check as HA.
    for version in ("0.1.0", "0.1.1"):
        assert is_valid_ref(version)
        asset = github_release_asset(
            repository=REPOSITORY, version=version, filename=hacs.filename
        )
        assert asset.path == f"{REPOSITORY}/releases/download/{version}/{hacs.filename}"
        with (
            TemporaryDirectory() as directory,
            ZipFile(root / version / hacs.filename) as archive,
        ):
            _check_archive_size(archive)
            for name in archive.namelist():
                resolve_in_directory(directory, name)
            archive.extractall(directory)
            _check_loadable_manifest(Path(directory), DOMAIN)
            manifest = json.loads((Path(directory) / "manifest.json").read_text())
            assert manifest["version"] == version
            assert manifest["config_flow"] is True
            assert (Path(directory) / "frontend" / "panel.js").stat().st_size > 0
        print(f"PASS {version} pinned Marketplace checks and release asset URL")

    # B-local wrapped the integration under custom_components/ for manual copy.
    with TemporaryDirectory() as directory, ZipFile(root / "b-local-wrapper.zip") as archive:
        for name in archive.namelist():
            resolve_in_directory(directory, name)
        archive.extractall(directory)
        try:
            _check_loadable_manifest(Path(directory), DOMAIN)
        except MarketplaceError as error:
            assert error.translation_key == "installed_manifest_unusable"
        else:
            raise AssertionError("The old manual-copy layout passed the Marketplace check")
    print("PASS negative case: B-local wrapper has no installed root manifest")


if __name__ == "__main__":
    main()
