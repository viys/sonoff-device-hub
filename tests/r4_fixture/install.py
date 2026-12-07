"""Replace one reviewed standalone test package inside the disposable container."""

from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from shutil import rmtree
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile


ROOT = Path("/config")
DOMAIN = "sonoff_zbl_schedule"
TARGET = ROOT / "custom_components" / DOMAIN
ASSETS = ROOT / "r4-assets"
EXPECTED = {
    "LICENSE", "__init__.py", "config_flow.py", "controller.py", "ha_panel.py",
    "manifest.json", "panel.js", "schedule.py", "standalone.js", "translations/en.json",
    "wire.py", "zha_transport.py",
}

version = sys.argv[1]
# This script belongs to the isolated harness; it never accepts a user path.
assert TARGET.is_dir() and TARGET.resolve() == TARGET
current = json.loads((TARGET / "manifest.json").read_bytes())
assert current["domain"] == DOMAIN
if version == "remove":
    rmtree(TARGET)
else:
    pin = json.loads((ASSETS / "local-pins.json").read_bytes())[version]
    raw = (ASSETS / pin["filename"]).read_bytes()
    assert sha256(raw).hexdigest() == pin["sha256"]
    with ZipFile(BytesIO(raw)) as archive, TemporaryDirectory(dir=TARGET.parent) as directory:
        prefix = f"custom_components/{DOMAIN}/"
        assert len(archive.namelist()) == len(EXPECTED)
        assert set(archive.namelist()) == {prefix + name for name in EXPECTED}
        manifest = json.loads(archive.read(prefix + "manifest.json"))
        assert manifest["domain"] == DOMAIN and manifest["version"] == version
        ready = Path(directory) / "ready"
        for name in EXPECTED:
            dest = ready / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(archive.read(prefix + name))
        backup = Path(directory) / "prior"
        TARGET.rename(backup)
        try:
            ready.rename(TARGET)
        except OSError:
            backup.rename(TARGET)
            raise
    print(f"Installed reviewed fixture {version} {pin['sha256']}")
