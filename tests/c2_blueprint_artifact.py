"""Check the C2 parser and pinned Home Assistant blueprint schema together."""

from hashlib import sha256
from pathlib import Path
import unittest

from custom_components.sonoff_device_hub.blueprint_artifact import ArtifactError, check_blueprint_source, verify_blueprint


FIXTURES = Path(__file__).resolve().parents[2] / "sonoff-device-hub-extensions/tests/fixtures/blueprints"
INERT = (FIXTURES / "v1.yaml").read_bytes()


class BlueprintArtifactTests(unittest.TestCase):
    """Reject unsafe or changed bytes before any installation is attempted."""

    def test_valid(self) -> None:
        """Accept an inert blueprint with normal native input substitution."""
        bp = verify_blueprint(INERT, size=len(INERT), digest=sha256(INERT).hexdigest())
        self.assertEqual(bp.domain, "automation")
        self.assertEqual(bp.inputs["note"]["default"], "synthetic")
        newer = (FIXTURES / "v2.yaml").read_bytes()
        updated = verify_blueprint(newer, size=len(newer), digest=sha256(newer).hexdigest())
        self.assertEqual(updated.inputs, bp.inputs)

    def test_curated_origin(self) -> None:
        """Reject cross-repository, non-HTTPS, traversal and wrong-tag URLs."""
        prefix = "https://github.com/viys/sonoff-device-hub-extensions/releases/download"
        url = prefix + "/blueprint/v1.0.0/fixture.yaml"
        check_blueprint_source(url, "blueprint/v1.0.0")
        for bad, tag in (
            (url.replace("/viys/", "/another/"), "blueprint/v1.0.0"),
            (url.replace("https:", "http:"), "blueprint/v1.0.0"),
            (url + "?foo=bar", "blueprint/v1.0.0"),
            (url, "blueprint/v1.0.1"),
            (prefix + "/../v1.0.0/fixture.yaml", "../v1.0.0"),
        ):
            with self.assertRaisesRegex(ArtifactError, "^unsafe_artifact_source$"):
                check_blueprint_source(bad, tag)

    def test_identity(self) -> None:
        """Reject wrong length and any modified bytes."""
        with self.assertRaisesRegex(ArtifactError, "^size_mismatch$"):
            verify_blueprint(INERT, size=len(INERT) + 1, digest=sha256(INERT).hexdigest())
        with self.assertRaisesRegex(ArtifactError, "^hash_mismatch$"):
            verify_blueprint(INERT, size=len(INERT), digest="0" * 64)

    def test_unsafe_artifacts(self) -> None:
        """Reject nested path tags, aliases, duplicate keys and invalid HA metadata."""
        for sample in (
            INERT.replace(b"!input note", b"!include ignored.yaml"),
            INERT.replace(b"!input note", b"!secret ignored"),
            INERT.replace(b"!input note", b"!input missing"),
            INERT.replace(b"!input note", b"[" * 50 + b"0" + b"]" * 50),
            INERT.replace(b"synthetic\ntriggers", b"&n synthetic\ntriggers") + b"other: *n\n",
            INERT.replace(b"domain: automation", b"domain: script"),
            INERT + b"actions: []\n",
            INERT + b"---\nother: second document\n",
        ):
            with self.subTest(sample=sample[-40:]), self.assertRaisesRegex(ArtifactError, "^unsafe_artifact$"):
                verify_blueprint(sample, size=len(sample), digest=sha256(sample).hexdigest())


if __name__ == "__main__":
    unittest.main(verbosity=2)
