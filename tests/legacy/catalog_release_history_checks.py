"""Verify v0.8 identity rules through the canonical wire and native cache."""

from datetime import UTC, datetime
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from catalog_snapshot_checks import FakeHass, FIXTURES

from custom_components.sonoff_device_hub.discovery import _selection, build_view
from custom_components.sonoff_device_hub.events import EventLog
from custom_components.sonoff_device_hub.registry import Registry, Response
from custom_components.sonoff_device_hub.registry_schema import (
    CatalogError, load_validator, quirk_update_available, release_identity, validate_snapshot,
)


class RegistryRevisionTests(unittest.IsolatedAsyncioTestCase):
    """Distinguish script identity, published order, bytes and cache migration."""

    def setUp(self):
        """Read the shared review fixture with all three artifact types."""
        self.raw = (FIXTURES / "mixed-extension-v2.json").read_bytes()
        self.snapshot = json.loads(self.raw)
        self.validator = load_validator()
        self.quirks = [item for item in self.snapshot["releases"] if "commit" in item]

    def test_type_order_source_and_content(self):
        """Order commits by reviewed publication and suppress equal-byte updates."""
        data = validate_snapshot(self.raw, self.validator)
        self.assertEqual({item["type"] for item in data["extensions"]}, {"blueprint", "zha_quirk", "panel"})
        old, new = self.quirks
        self.assertGreater(old["commit"], new["commit"])
        self.assertEqual(_selection(self.quirks, set(), "0.1.2")["version"], new["commit"])
        self.assertEqual(_selection(self.quirks, {release_identity(new)}, "0.1.2")["version"], old["commit"])
        self.assertFalse(quirk_update_available(1, old["artifact"]["sha256"], 2, old["artifact"]["sha256"]))
        self.assertTrue(quirk_update_available(1, old["artifact"]["sha256"], 2, new["artifact"]["sha256"]))
        # Content-hash model: different bytes offer an update even if sequence moves backward.
        self.assertTrue(quirk_update_available(2, new["artifact"]["sha256"], 1, old["artifact"]["sha256"]))
        self.assertEqual(len(build_view(([], 0), data, "0.1.2").blueprints(None)), 1)

    def test_wire_rejects_mixed_types_and_unpinned_sources(self):
        """Reject mutable sources, invalid commits and a duplicate sequence."""
        quirk = self.quirks[1]
        for patch, error in (
            ({"version": "1.0.0"}, "invalid_schema"),
            ({"commit": "123abcd"}, "invalid_schema"),
            ({"publication_sequence": 1}, "duplicate_id"),
            ({"artifact": {**quirk["artifact"], "url": quirk["artifact"]["url"].replace(quirk["commit"], "main")}},
             "invalid_artifact_url"),
        ):
            with self.subTest(patch=patch), self.assertRaisesRegex(CatalogError, error):
                mutated = json.loads(self.raw)
                next(item for item in mutated["releases"] if item.get("commit") == quirk["commit"]).update(patch)
                validate_snapshot(json.dumps(mutated).encode(), self.validator)

    async def test_upgrade_reload_and_failed_refresh_keep_history(self):
        """Migrate an exact v1 cache, reject rollback, and reopen the v2 bytes."""
        with TemporaryDirectory() as temp:
            path = Path(temp) / "catalog"
            v1 = (FIXTURES / "v1.json").read_bytes()
            replies = [Response(200, '"v1"', v1), Response(200, '"v2"', self.raw)]

            async def fetch(_etag):
                """Use local deterministic responses without network."""
                return replies.pop(0)

            registry = Registry(FakeHass(), path, EventLog(), fetch)
            try:
                await registry.async_load()
                self.assertEqual((await registry.async_refresh())["schema_version"], 1)
                await registry.async_close()
                registry = Registry(FakeHass(), path, EventLog(), fetch)
                await registry.async_load()
                self.assertEqual(registry.catalog.raw, v1)
                self.assertEqual((await registry.async_refresh())["schema_version"], 2)
                good = path.read_bytes()
                old = json.loads(v1)
                old["revision"] = 30
                replies.append(Response(200, '"rollback"', json.dumps(old).encode()))
                self.assertEqual((await registry.async_refresh())["safe_error"], "schema_rollback")
                self.assertEqual(path.read_bytes(), good)

                mutated = json.loads(self.raw)
                mutated["revision"] += 1
                mutated["releases"][-1]["artifact"]["sha256"] = "9" * 64
                replies.append(Response(200, '"mutation"', json.dumps(mutated).encode()))
                self.assertEqual((await registry.async_refresh())["safe_error"], "quirk_history_changed")
                self.assertEqual(path.read_bytes(), good)
                await registry.async_close()
                registry = Registry(FakeHass(), path, EventLog(), fetch)
                await registry.async_load()
                self.assertEqual(registry.catalog.raw, self.raw)
                self.assertIn(release_identity(self.quirks[0]), registry.catalog.history)
            finally:
                await registry.async_close()

    def test_revocations_and_sequences_survive_catalog_updates(self):
        """Allow PR reassignment while preserving an issued revocation and absolute order."""
        previous = self.snapshot
        old, new = self.quirks
        previous["revocations"] = [{
            "extension_id": old["extension_id"], "commit": old["commit"],
            "reason": "Reviewed fixture", "revoked_at": previous["generated_at"],
        }]
        current = json.loads(json.dumps(previous))
        current["extensions"][-1]["current_pr"]["number"] += 1
        Registry._validate_quirk_history(previous, current)
        current["revocations"] = []
        with self.assertRaisesRegex(CatalogError, "quirk_revocation_removed"):
            Registry._validate_quirk_history(previous, current)
        previous["releases"].remove(old)
        current["revocations"] = []
        previous["revocations"] = []
        with self.assertRaisesRegex(CatalogError, "quirk_sequence_rollback"):
            Registry._validate_quirk_history(previous, current)
