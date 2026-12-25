"""Parse first-party Dashboard card headers without executing JavaScript."""

from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from tools.catalog.tests.diagnostics import CatalogTestCase

import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from catalog_sources import parse_card_header


HEADER = """/**
 * @name Fixture Card
 * @version 1.2.3
 * @description Compose a short memo
 *              for the fixture display.
 */
export {};
"""


class CardHeaderTests(CatalogTestCase):
    """Cover accepted headers and the diagnostics for rejected files."""

    def parse(self, text: str, *, bom: bool = False) -> dict:
        """Write one temporary module and return its parsed header."""
        with TemporaryDirectory() as directory:
            path = Path(directory) / "fixture-card.js"
            raw = text.encode("utf-8")
            path.write_bytes((b"\xef\xbb\xbf" + raw) if bom else raw)
            return parse_card_header(path)

    def test_accepts_supported_header_shapes(self):
        """BOM, CRLF, a license prefix and a single-line description all parse."""
        parsed = self.parse(HEADER, bom=True)
        self.assertEqual(parsed, {
            "title": "Fixture Card",
            "version": "1.2.3",
            "description": "Compose a short memo for the fixture display.",
        })
        crlf = HEADER.replace("\n", "\r\n")
        self.assertEqual(self.parse(crlf)["version"], "1.2.3")
        licensed = "/* SPDX-License-Identifier: Apache-2.0 */\n\n" + HEADER
        self.assertEqual(self.parse(licensed)["title"], "Fixture Card")
        single = "/**\n * @name Solo\n * @version 2.0.0\n * @description One line.\n */\n"
        self.assertEqual(self.parse(single)["description"], "One line.")
        without_description = "/**\n * @name Solo\n * @version 2.0.0\n */\n"
        self.assertEqual(self.parse(without_description), {"title": "Solo", "version": "2.0.0"})

    def test_rejects_invalid_headers(self):
        """Missing, repeated, empty and illegal fields fail with the file path."""
        cases = {
            "missing card metadata block": "export {};\n",
            "multiple card metadata blocks": HEADER.replace("export {};\n", "") + HEADER,
            "duplicate @name": HEADER.replace("@version 1.2.3", "@name Other\n * @version 1.2.3"),
            "empty @description": "/**\n * @name Fixture Card\n * @version 1.2.3\n * @description\n */\n",
            "missing @version": "/**\n * @name Fixture Card\n * @description Text.\n */\n",
            "invalid @version": HEADER.replace("1.2.3", "v1.2.3"),
            "missing card metadata block ": "// v1.0.0\nexport {};\n",
        }
        for reason, text in cases.items():
            with self.subTest(reason=reason), self.assertRaisesRegex(ValueError, reason.strip()):
                self.parse(text)

    def test_ignores_trailing_examples_and_runtime_text(self):
        """A later comment or string must not supply the published metadata."""
        text = HEADER + "\n/**\n * @name Trailing\n * @version 9.9.9\n * @description Ignore.\n */\n"
        # The second block sits after code, so it is not a leading candidate.
        self.assertEqual(self.parse(text)["title"], "Fixture Card")
        with self.assertRaisesRegex(ValueError, "missing card metadata block"):
            self.parse('const note = "@name Hidden";\nexport {};\n')


if __name__ == "__main__":
    unittest.main()
