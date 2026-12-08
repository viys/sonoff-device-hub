"""Verify the fixed C4 test package shape and independent review pins."""

from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from runpy import run_path
from stat import S_IFLNK, S_IFREG
from tempfile import TemporaryDirectory
import unittest
import warnings
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from custom_components.sonoff_device_hub.panel_artifact import PanelArtifactError, verify_panel_package


class PanelArtifactTests(unittest.TestCase):
    """Keep both build and validation independent of HA's executable loader."""

    def setUp(self):
        """Build the actual Extensions fixtures with the checked-in packer."""
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.directory = Path(temp.name)
        builder = Path(__file__).resolve().parents[2] / "sonoff-device-hub-extensions" / "tests" / "build_managed_zbl_panel_fixtures.py"
        self.build = run_path(str(builder))["build"]
        self.build(self.directory)
        self.pins = json.loads((self.directory / "fixture-pins.json").read_text(encoding="utf-8"))
        self.first = self.pins["v1"]
        self.raw = (self.directory / self.first["filename"]).read_bytes()

    def test_deterministic_independent_candidates(self):
        """Keep file identity and hashes stable, and advance only the frontend asset."""
        first, second, third = [
            verify_panel_package((self.directory / pin["filename"]).read_bytes(), pin["version"], pin["sha256"])
            for pin in self.pins.values()
        ]
        self.assertEqual({name for name in first if first[name] != second[name]}, {"panel.js"})
        self.assertEqual({name for name in second if second[name] != third[name]}, {"ha_mount.py", "panel.js"})
        self.assertIn(b"FIXTURE_BACKEND_REVISION = 3", third["ha_mount.py"])
        self.assertIn(b"Apache License", first["LICENSE"])
        again = self.directory / "rebuild"
        self.build(again)
        for pin in self.pins.values():
            self.assertEqual((self.directory / pin["filename"]).read_bytes(), (again / pin["filename"]).read_bytes())

    def test_outside_pin_and_release_identity(self):
        """Reject changed Python bytes, a wrong release identity and an unpinned package."""
        changed = self.raw.replace(b"from .wire", b"from .wixe", 1)
        self.assertNotEqual(changed, self.raw)
        for data, version, digest in (
            (changed, self.first["version"], self.first["sha256"]),
            (self.raw, "0.1.9", self.first["sha256"]),
            (self.raw, self.first["version"], None),
        ):
            with self.subTest(version=version, digest=digest), self.assertRaisesRegex(PanelArtifactError, "^unverified_panel$"):
                verify_panel_package(data, version, digest)

    def test_inadmissible_entries_even_with_a_matching_archive_hash(self):
        """Block traversal, symlinks, compression and an inconsistent internal manifest."""
        for variant in ("traversal", "symlink", "compressed", "manifest", "duplicate"):
            updated = BytesIO()
            with ZipFile(BytesIO(self.raw)) as source, ZipFile(updated, "w") as target:
                for name in source.namelist():
                    data = source.read(name)
                    entry = ZipInfo("../wire.py" if name == "wire.py" and variant == "traversal" else name)
                    entry.create_system = 3
                    mode = S_IFLNK if name == "wire.py" and variant == "symlink" else S_IFREG
                    entry.external_attr = (mode | 0o644) << 16
                    if name == "wire.py" and variant == "compressed":
                        entry.compress_type = ZIP_DEFLATED
                    if name == "panel-manifest.json" and variant == "manifest":
                        data = data.replace(b'"test_only":true', b'"test_only":false')
                    target.writestr(entry, data)
                    if name == "wire.py" and variant == "duplicate":
                        # The ZIP API allows duplicate names, so exercise the host's own check.
                        with warnings.catch_warnings():
                            warnings.simplefilter("ignore", UserWarning)
                            target.writestr(entry, data)
            raw = updated.getvalue()
            with self.subTest(variant=variant), self.assertRaisesRegex(PanelArtifactError, "^unverified_panel$"):
                verify_panel_package(raw, self.first["version"], sha256(raw).hexdigest())
