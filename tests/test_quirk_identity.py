"""Quirk path ↔ SOURCE.json extension_id alignment (no HA imports)."""

from __future__ import annotations

import json
import re
import unittest
from pathlib import Path

EXTENSIONS = Path(__file__).resolve().parents[2] / "sonoff-device-hub-extensions"
SOURCE = EXTENSIONS / "quirks" / "sonoff" / "tp_wgzba" / "SOURCE.json"
SCRIPT = EXTENSIONS / "quirks" / "sonoff" / "tp_wgzba" / "quirk.py"
QUIRK_DIR = "sonoff/tp_wgzba"
_EXTENSION_ID = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*$")


def quirk_extension_id(quirk_dir: str) -> str:
    """Mirror custom_components.sonoff_device_hub.quirk_source.quirk_extension_id."""
    normalized = quirk_dir.replace("\\", "/").strip("/")
    identity = normalized.replace("/", ".").replace("_", "-")
    if not _EXTENSION_ID.fullmatch(identity):
        raise ValueError("invalid_source_path")
    return identity


class QuirkIdentityTests(unittest.TestCase):
    def test_path_derives_hyphenated_id(self):
        self.assertEqual(quirk_extension_id(QUIRK_DIR), "sonoff.tp-wgzba")
        self.assertEqual(quirk_extension_id("sonoff/tp-wgzba"), "sonoff.tp-wgzba")

    def test_source_pin_matches_catalog_path(self):
        self.assertTrue(SOURCE.is_file(), f"missing {SOURCE}")
        self.assertTrue(SCRIPT.is_file(), f"missing {SCRIPT}")
        data = json.loads(SOURCE.read_text(encoding="utf-8"))
        derived = quirk_extension_id(QUIRK_DIR)
        self.assertEqual(data["extension_id"], derived)
        self.assertEqual(derived, "sonoff.tp-wgzba")
        self.assertIn("upstream", data)
        self.assertTrue(SCRIPT.stat().st_size > 0)

    def test_underscore_id_is_invalid_for_pin_rules(self):
        self.assertIsNone(_EXTENSION_ID.fullmatch("sonoff.tp_wgzba"))


if __name__ == "__main__":
    unittest.main()
