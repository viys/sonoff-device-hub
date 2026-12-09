"""Exercise refresh and persistence with the device-first catalog format."""

import asyncio
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import AsyncMock, call, patch

from custom_components.sonoff_device_hub.discovery import LocalDevice, build_view
from custom_components.sonoff_device_hub.events import EventLog
from custom_components.sonoff_device_hub.registry import Registry, Response
from custom_components.sonoff_device_hub.registry_schema import CATALOG_SCHEMA_VERSION


DEVICE = {
    "id": "tp-wgzba",
    "manufacturer": "SONOFF",
    "model": "TP-WGZBA",
    "match_rules": [
        {"id": "tp-zha", "integration": "zha", "predicates": {"manufacturer": "SONOFF", "model": "TP-WGZBA"}},
        {"id": "tp-mqtt", "integration": "mqtt", "predicates": {"manufacturer": "SONOFF", "model_id": "TP-WGZBA"}},
    ],
    "blueprints": ["automation/sonoff/door_window_link_tp_wgzba.yaml"],
    "quirks": ["sonoff/tp_wgzba"],
}


class FakeHass:
    """Run registry work on an event loop without starting Home Assistant."""

    async def async_add_executor_job(self, target, *args):
        """Run synchronous registry operations off the event loop."""
        return await asyncio.to_thread(target, *args)

    def async_create_background_task(self, coro, name):
        """Schedule a named refresh task."""
        return asyncio.create_task(coro, name=name)


class CatalogRefreshTests(unittest.IsolatedAsyncioTestCase):
    """Check refresh, matching, and last-known-good cache recovery."""

    async def asyncSetUp(self):
        """Set up a fresh cache with separate canned index and device responses."""
        scratch = self.enterContext(TemporaryDirectory())
        self.path = Path(scratch) / "catalog"
        self.fetch_index = AsyncMock()
        self.fetch_record = self.enterContext(patch(
            "custom_components.sonoff_device_hub.registry._fetch_json",
            new_callable=AsyncMock,
        ))
        self.registry = Registry(FakeHass(), self.path, EventLog(), self.fetch_index)
        self.device_url = self.registry.source.device_url("tp-wgzba")
        self.records = {
            self.device_url: Response(200, body=json.dumps(DEVICE).encode()),
        }
        self.fetch_record.side_effect = self.records.__getitem__
        self.addAsyncCleanup(self.registry.async_close)
        await self.registry.async_load()

    def publish(self, revision, device_ids=("tp-wgzba",), *, quirk_version="1.0.0"):
        """Serve the revision and device IDs from the configured catalog endpoint."""
        body = json.dumps({
            "schema_version": CATALOG_SCHEMA_VERSION,
            "revision": revision,
            "devices": list(device_ids),
            "blueprints": {
                "automation/sonoff/door_window_link_tp_wgzba.yaml": "1.0.0",
            },
            "quirks": {"sonoff/tp_wgzba": quirk_version},
        }).encode()
        self.fetch_index.return_value = Response(200, f'"{revision}"', body)

    async def test_resolved_catalog_matches_zha_and_mqtt(self):
        """Resolve the device record once and project both supported integrations."""
        self.publish(2)
        self.assertEqual((await self.registry.async_refresh())["revision"], 2)
        self.fetch_record.assert_awaited_once_with(self.device_url)
        self.assertEqual(
            self.registry.catalog.data["blueprints"]["door_window_link_tp_wgzba"],
            {"path": DEVICE["blueprints"][0], "version": "1.0.0"},
        )
        self.assertEqual(self.registry.catalog.data["quirks"]["sonoff.tp-wgzba"]["version"], "1.0.0")
        inventory = [
            LocalDevice("zha", "Contact", "SONOFF", "TP-WGZBA", None, "zha"),
            LocalDevice("mqtt", "Other contact", "SONOFF", "Contact Sensor", "TP-WGZBA", "mqtt"),
            LocalDevice("other", "Other device", "SONOFF", "Unknown", None, "zha"),
        ]
        view = build_view((inventory, 0), self.registry.catalog.data, "0.1.2")
        self.assertEqual([device["id"] for device in view.devices], ["zha", "mqtt"])
        self.assertEqual(view.counts["excluded_count"], 1)
        self.assertEqual(len(view.blueprints("mqtt")), 1)

    async def test_failed_refreshes_keep_saved_snapshot(self):
        """Keep the exact good cache after invalid index, fetch, or storage failures."""
        self.publish(2)
        await self.registry.async_refresh()
        saved = self.path.read_bytes()
        self.publish(1)
        self.assertEqual((await self.registry.async_refresh())["safe_error"], "older_revision")
        self.publish(3, ("tp-wgzba", "tp-wgzba"))
        self.assertEqual((await self.registry.async_refresh())["safe_error"], "invalid_schema")
        self.publish(3)
        healthy_device = self.records[self.device_url]
        self.records[self.device_url] = Response(404)
        self.assertEqual((await self.registry.async_refresh())["safe_error"], "artifact_unavailable")
        self.records[self.device_url] = healthy_device
        with patch.object(self.registry, "_write_cache", side_effect=OSError):
            self.assertEqual((await self.registry.async_refresh())["safe_error"], "cache_write")
        self.assertEqual(self.path.read_bytes(), saved)
        self.assertEqual(self.registry.catalog.data["revision"], 2)

    async def test_duplicate_blueprint_stems_reject_index(self):
        """Reject ambiguous Blueprint IDs before fetching device records."""
        self.publish(2)
        index = json.loads(self.fetch_index.return_value.body)
        # Distinct paths can still resolve to the same install and journal ID.
        index["blueprints"]["automation/other/door_window_link_tp_wgzba.yml"] = "1.0.1"
        self.fetch_index.return_value = Response(200, body=json.dumps(index).encode())
        self.assertEqual((await self.registry.async_refresh())["safe_error"], "duplicate_id")
        self.fetch_record.assert_not_awaited()

    async def test_quirk_index_controls_cached_version(self):
        """Reject invalid Quirk versions and refresh the cache from a valid index."""
        self.publish(2)
        await self.registry.async_refresh()
        saved = self.path.read_bytes()
        self.publish(3, quirk_version="tip")
        self.assertEqual((await self.registry.async_refresh())["safe_error"], "invalid_schema")
        self.assertEqual(self.path.read_bytes(), saved)

        # A version-only change needs only the index and device records.
        self.publish(3, quirk_version="1.0.1")
        self.assertEqual((await self.registry.async_refresh())["revision"], 3)
        self.assertEqual(self.registry.catalog.data["quirks"]["sonoff.tp-wgzba"]["version"], "1.0.1")
        self.assertEqual(self.fetch_record.await_args_list, [call(self.device_url), call(self.device_url)])

    async def test_cached_revision_survives_restart_and_conditional_refresh(self):
        """Reopen the saved catalog and retain it when the server returns 304."""
        self.publish(2)
        await self.registry.async_refresh()
        await self.registry.async_close()
        restarted = Registry(FakeHass(), self.path, EventLog(), self.fetch_index)
        self.addAsyncCleanup(restarted.async_close)
        await restarted.async_load()
        self.assertEqual(restarted.catalog.data["revision"], 2)
        self.fetch_index.return_value = Response(304)
        self.assertEqual((await restarted.async_refresh())["revision"], 2)
        self.fetch_index.assert_awaited_with('"2"')
        self.fetch_record.assert_awaited_once_with(self.device_url)

    async def test_previous_format_cache_is_rebuilt(self):
        """Load a real prior cache envelope and replace it from a current index."""
        self.publish(2)
        await self.registry.async_refresh()
        cache = json.loads(self.path.read_bytes())
        snapshot = json.loads(cache["wire"])
        snapshot.pop("schema_version")
        snapshot.pop("dashboard")
        cache["wire"] = json.dumps(snapshot)
        self.path.write_text(json.dumps(cache), encoding="utf-8")
        restarted = Registry(FakeHass(), self.path, EventLog(), self.fetch_index)
        self.addAsyncCleanup(restarted.async_close)
        await restarted.async_load()
        self.assertIsNone(restarted.catalog)
        self.assertEqual((await restarted.async_refresh())["schema_version"], CATALOG_SCHEMA_VERSION)
        self.fetch_index.assert_awaited_with(None)
