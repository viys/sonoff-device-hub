"""Prove first-batch candidates update independently through the Hub cache."""

from datetime import UTC, datetime
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from catalog_snapshot_checks import FakeHass

from custom_components.sonoff_device_hub.discovery import LocalDevice, _selection, build_view
from custom_components.sonoff_device_hub.events import EventLog
from custom_components.sonoff_device_hub.registry import Registry, Response
from custom_components.sonoff_device_hub.registry_schema import (
    CatalogError, quirk_update_available, release_identity, validate_snapshot, load_validator,
)

from hashlib import sha256

CANDIDATES = Path(__file__).resolve().parents[3] / "sonoff-device-hub-extensions/candidates/connect-two-extension-catalog"
REVISION_N = (CANDIDATES / "revision-n.json").read_bytes()
REVISION_N1 = (CANDIDATES / "revision-n1.json").read_bytes()
print(f"candidate revision-n sha256={sha256(REVISION_N).hexdigest()}")
print(f"candidate revision-n1 sha256={sha256(REVISION_N1).hexdigest()}")


class IndependentCatalogTests(unittest.IsolatedAsyncioTestCase):
    """Load two local candidate revisions with one Hub build."""

    async def test_blueprint_bytes_change_without_quirk_update(self):
        """Only the changed blueprint is selected as an update."""
        with TemporaryDirectory() as temp:
            path = Path(temp) / "catalog"
            replies = [Response(200, '"n"', REVISION_N), Response(200, '"n1"', REVISION_N1)]

            async def fetch(_etag):
                return replies.pop(0)

            registry = Registry(FakeHass(), path, EventLog(), fetch)
            try:
                await registry.async_load()
                first = await registry.async_refresh()
                self.assertEqual(first["schema_version"], 2)
                self.assertEqual(first["revision"], 1)
                first_data = registry.catalog.data
                bp = _selection(
                    [item for item in first_data["releases"] if item["extension_id"] == "sonoff.average-temperature"],
                    set(), "0.1.2",
                )
                qk = _selection(
                    [item for item in first_data["releases"] if item["extension_id"] == "sonoff.tp-wgzba"],
                    set(), "0.1.2",
                )
                self.assertEqual(bp, {"state": "available", "version": "1.0.0"})
                quirk_release = next(
                    item for item in first_data["releases"] if item["extension_id"] == "sonoff.tp-wgzba"
                )
                self.assertEqual(qk["version"], quirk_release["commit"])

                second = await registry.async_refresh()
                self.assertEqual(second["revision"], 2)
                second_data = registry.catalog.data
                bp2 = _selection(
                    [item for item in second_data["releases"] if item["extension_id"] == "sonoff.average-temperature"],
                    set(), "0.1.2",
                )
                qk2 = _selection(
                    [item for item in second_data["releases"] if item["extension_id"] == "sonoff.tp-wgzba"],
                    set(), "0.1.2",
                )
                self.assertEqual(bp2, {"state": "available", "version": "1.0.1"})
                self.assertEqual(qk2["version"], qk["version"])
                unchanged = next(
                    item for item in second_data["releases"] if item["extension_id"] == "sonoff.tp-wgzba"
                )
                self.assertEqual(unchanged["artifact"]["sha256"], quirk_release["artifact"]["sha256"])
                self.assertEqual(unchanged["publication_sequence"], quirk_release["publication_sequence"])
                self.assertFalse(quirk_update_available(
                    quirk_release["publication_sequence"], quirk_release["artifact"]["sha256"],
                    unchanged["publication_sequence"], unchanged["artifact"]["sha256"],
                ))
            finally:
                await registry.async_close()

    async def test_cache_rejects_digest_mutation_and_keeps_snapshot(self):
        """Reject rewritten release digests and keep the last good candidate."""
        with TemporaryDirectory() as temp:
            path = Path(temp) / "catalog"
            mutated = validate_snapshot(REVISION_N1, load_validator())
            mutated["revision"] = 3
            for release in mutated["releases"]:
                if release["extension_id"] == "sonoff.tp-wgzba":
                    release["artifact"]["sha256"] = "9" * 64
            replies = [
                Response(200, '"n"', REVISION_N),
                Response(200, '"bad"', __import__("json").dumps(mutated).encode()),
            ]

            async def fetch(_etag):
                return replies.pop(0)

            registry = Registry(FakeHass(), path, EventLog(), fetch)
            try:
                await registry.async_load()
                await registry.async_refresh()
                good = path.read_bytes()
                result = await registry.async_refresh()
                self.assertEqual(result["safe_error"], "quirk_history_changed")
                self.assertEqual(path.read_bytes(), good)
                self.assertEqual(registry.catalog.raw, REVISION_N)
            finally:
                await registry.async_close()

    def test_same_digest_higher_sequence_is_not_an_update(self):
        """A newer publication sequence with identical bytes stays quiet."""
        data = validate_snapshot(REVISION_N, load_validator())
        quirk = next(item for item in data["releases"] if item["extension_id"] == "sonoff.tp-wgzba")
        self.assertFalse(quirk_update_available(
            quirk["publication_sequence"], quirk["artifact"]["sha256"],
            quirk["publication_sequence"] + 1, quirk["artifact"]["sha256"],
        ))

    def test_revocation_removal_is_rejected(self):
        """A later snapshot may not drop an issued Quirk revocation."""
        previous = validate_snapshot(REVISION_N, load_validator())
        quirk = next(item for item in previous["releases"] if item["extension_id"] == "sonoff.tp-wgzba")
        previous["revocations"] = [{
            "extension_id": quirk["extension_id"],
            "commit": quirk["commit"],
            "reason": "Reviewed local candidate",
            "revoked_at": previous["generated_at"],
        }]
        current = validate_snapshot(REVISION_N1, load_validator())
        current["revocations"] = []
        with self.assertRaisesRegex(CatalogError, "quirk_revocation_removed"):
            Registry._validate_quirk_history(previous, current)


class DeviceMatchTests(unittest.TestCase):
    """Match TP-WGZBA with registry fields only."""

    def test_reviewed_model_is_compatible(self):
        """A device with the reviewed model matches both first-batch assets."""
        data = validate_snapshot(REVISION_N, load_validator())
        device = LocalDevice("dev-1", "Valve", "SONOFF", "TP-WGZBA", None, "zha")
        view = build_view(([device], 0), data, "0.1.2")
        self.assertEqual(view.counts["eligible_count"], 1)
        self.assertEqual(view.devices[0]["state"], "compatible")
        applicable = view.devices[0].get("applicable_extensions")
        self.assertIsNotNone(applicable)
        by_id = {item["id"]: item for item in applicable}
        self.assertEqual(by_id["sonoff.average-temperature"]["state"], "compatible")
        self.assertEqual(by_id["sonoff.tp-wgzba"]["state"], "compatible")
        self.assertEqual(by_id["sonoff.tp-wgzba"]["type"], "zha_quirk")

    def test_other_model_is_incompatible_for_quirk(self):
        """Another recognized SONOFF model does not match the TP-WGZBA rule."""
        data = validate_snapshot(REVISION_N, load_validator())
        device = LocalDevice("dev-2", "Other", "SONOFF", "TRV-ZBL", None, "zha")
        view = build_view(([device], 0), data, "0.1.2")
        if not view.devices:
            self.skipTest("TRV-ZBL has no catalog extensions in this candidate")
        by_id = {item["id"]: item for item in view.devices[0]["applicable_extensions"]}
        self.assertEqual(by_id["sonoff.tp-wgzba"]["state"], "incompatible")

    def test_dongle_without_catalog_extensions_is_excluded(self):
        """Coordinator-like SONOFF nodes with no catalog match stay off My Devices."""
        data = validate_snapshot(REVISION_N, load_validator())
        dongle = LocalDevice("dongle-1", "SONOFF Dongle Plus MG24", "SONOFF", "Dongle Plus MG24", None, "zha")
        panel = LocalDevice("dev-1", "Panel", "SONOFF", "TP-WGZBA", None, "zha")
        view = build_view(([dongle, panel], 0), data, "0.1.2")
        self.assertEqual([item["id"] for item in view.devices], ["dev-1"])
        self.assertEqual(view.counts["eligible_count"], 1)
        self.assertGreaterEqual(view.counts["excluded_count"], 1)

    def test_missing_model_is_excluded(self):
        """Blank model evidence is not listed as a managed device."""
        data = validate_snapshot(REVISION_N, load_validator())
        device = LocalDevice("dev-3", "Blank", "SONOFF", None, None, "zha")
        view = build_view(([device], 0), data, "0.1.2")
        self.assertEqual(view.devices, [])
        self.assertEqual(view.counts["eligible_count"], 0)


if __name__ == "__main__":
    unittest.main()
