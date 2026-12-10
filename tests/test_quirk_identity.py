"""Verify published Quirk identities align with their device references."""

from pathlib import Path
import unittest

from custom_components.sonoff_device_hub.quirk_source import QuirkSourceError, quirk_extension_id
from custom_components.sonoff_device_hub.registry_schema import validate_catalog_bundle


class QuirkIdentityTests(unittest.TestCase):
    """Cover the path-derived IDs used for install and update."""

    def test_path_derives_hyphenated_id(self):
        """Underscores in device paths resolve to the stable extension ID."""
        self.assertEqual(quirk_extension_id("sonoff/tp_wgzba"), "sonoff.tp-wgzba")
        self.assertEqual(quirk_extension_id("sonoff/tp-wgzba"), "sonoff.tp-wgzba")

    def test_published_manifest_pins_all_device_quirks(self):
        """Each device reference maps to one published version and digest."""
        fixture = Path(__file__).parent / "fixtures/catalog-bundle.json"
        data = validate_catalog_bundle(fixture.read_bytes())
        paths = {path for device in data["devices"] for path in device["quirks"]}
        self.assertEqual({quirk_extension_id(path) for path in paths}, data["quirks"].keys())
        for entry in data["quirks"].values():
            self.assertRegex(entry["sha256"], r"^[a-f0-9]{64}$")

    def test_missing_publisher_is_invalid(self):
        """An incomplete source path cannot derive an installation ID."""
        with self.assertRaisesRegex(QuirkSourceError, "invalid_source_path"):
            quirk_extension_id("tp_wgzba")
