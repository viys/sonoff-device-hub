"""Build and verify a local Marketplace ZIP from the compiled integration."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
DOMAIN = "sonoff_device_hub"
COMPONENT = ROOT / "custom_components" / DOMAIN
RUNTIME_FILES = (
    "__init__.py",
    "blueprint_artifact.py",
    "blueprint_ha.py",
    "blueprint_journal.py",
    "blueprint_lifecycle.py",
    "blueprint_target.py",
    "card_asset.py",
    "catalog-v2.schema.json",
    "catalog_contract.py",
    "config_flow.py",
    "const.py",
    "dashboard_cards.py",
    "diagnostics.py",
    "discovery.py",
    "events.py",
    "frontend/THIRD_PARTY_LICENSES.md",
    "frontend/panel.js",
    "manifest.json",
    "panel.py",
    "quirk_config.py",
    "quirk_file.py",
    "quirk_ha.py",
    "quirk_lifecycle.py",
    "quirk_preflight.py",
    "registry-v1.schema.json",
    "registry.py",
    "registry_schema.py",
    "runtime.py",
    "quirk_source.py",
    "extensions_source.py",
    "translations/en.json",
    "websocket.py",
)


def main() -> None:
    """Build one exact version and check the resulting archive before saving it."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("version", help="Numeric version matching the proposed tag")
    parser.add_argument("--output", type=Path, default=ROOT / "build" / "b-market.1")
    args = parser.parse_args()
    if not re.fullmatch(r"(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)", args.version):
        parser.error("version must use X.Y.Z")

    repository = json.loads((ROOT / "hacs.json").read_text(encoding="utf-8"))
    if repository.get("zip_release") is not True or repository.get("filename") != f"{DOMAIN}.zip":
        parser.error("hacs.json must enable ZIP delivery and name the integration asset")

    # Read only the explicitly distributed files and verify the source version.
    files = {name: (COMPONENT / name).read_bytes() for name in RUNTIME_FILES}
    files["LICENSE"] = (ROOT / "LICENSE").read_bytes()
    manifest = json.loads(files["manifest.json"])
    if manifest["domain"] != DOMAIN or manifest["name"] != repository.get("name"):
        parser.error("manifest and repository metadata do not identify the same integration")
    if manifest.get("version") != args.version:
        parser.error("source manifest version must match the proposed tag")
    files["manifest.json"] = (json.dumps(manifest, indent=2) + "\n").encode()
    if not all(files.values()):
        parser.error("runtime files and licenses must be non-empty")

    dest = args.output / args.version
    dest.mkdir(parents=True, exist_ok=True)
    asset = dest / repository["filename"]

    # Fixed ZIP timestamps, permissions and order keep repeated builds stable.
    with ZipFile(asset, "w", compression=ZIP_DEFLATED, compresslevel=9) as archive:
        for name, payload in sorted(files.items()):
            item = ZipInfo(name)
            item.create_system = 3
            item.external_attr = 0o100644 << 16
            archive.writestr(item, payload, compress_type=ZIP_DEFLATED, compresslevel=9)

    with ZipFile(asset) as archive:
        if archive.namelist() != sorted(files) or archive.testzip() is not None:
            raise ValueError(f"Unexpected archive structure or checksum failure: {asset}")
        for name, payload in files.items():
            if archive.read(name) != payload:
                raise ValueError(f"Archived bytes differ: {name}")

    digest = sha256(asset.read_bytes()).hexdigest()
    (dest / "SHA256SUMS.txt").write_text(f"{digest}  {asset.name}\n", encoding="ascii")
    print(f"{args.version} {asset.name} SHA-256 {digest}")
    for name in sorted(files):
        print(f"{len(files[name]):>7}  {name}")


if __name__ == "__main__":
    main()
