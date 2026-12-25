"""Keep shipped Home Assistant translation files aligned with English."""

import json
from pathlib import Path
import unittest

TRANSLATIONS = Path(__file__).resolve().parents[2] / "custom_components" / "sonoff_device_hub" / "translations"


def _keys(value, prefix=""):
    """Collect dotted keys so nested translation files can be compared."""
    if isinstance(value, dict):
        found = set()
        for key, child in value.items():
            found.update(_keys(child, f"{prefix}{key}."))
        return found
    return {prefix[:-1]}


class TranslationFileTests(unittest.TestCase):
    """Require every shipped language to cover the English source keys."""

    def test_language_files_match_english_keys(self):
        """A missing or extra key would show a raw label or hide English fallback."""
        english = json.loads((TRANSLATIONS / "en.json").read_text(encoding="utf-8"))
        expected = _keys(english)
        languages = sorted(path for path in TRANSLATIONS.glob("*.json") if path.name != "en.json")
        self.assertTrue(languages)
        for path in languages:
            with self.subTest(path.name):
                translated = json.loads(path.read_text(encoding="utf-8"))
                self.assertSetEqual(_keys(translated), expected)
