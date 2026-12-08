"""C1 wire, replay, storage, privacy and matcher regression on pinned HA."""

import asyncio
from dataclasses import replace
from datetime import timedelta
import json
import logging
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from aiohttp import ClientConnectionError, web
from homeassistant.helpers import device_registry as dr

from custom_components.sonoff_device_hub.discovery import LocalDevice, build_view, collect_devices
from custom_components.sonoff_device_hub.events import EVENT_BYTES, EVENT_LIMIT, EventLog
from custom_components.sonoff_device_hub import registry as registry_module
from custom_components.sonoff_device_hub.registry import Registry, Response
from custom_components.sonoff_device_hub.registry_schema import CatalogError, load_validator, validate_snapshot

FIXTURES = Path(__file__).resolve().parents[3] / "sonoff-device-hub-extensions/tests/fixtures/registry"
SECRET = "C1_SYNTHETIC_SECRET_MARKER"


class FakeHass:
    """Use an event loop without starting HA or loading devices."""

    def async_add_executor_job(self, target, *args):
        """Mirror HA's awaitable executor interface."""
        return asyncio.get_running_loop().run_in_executor(None, target, *args)

    def async_create_background_task(self, coro, name):
        """Name the task without changing its scheduling."""
        return asyncio.create_task(coro, name=name)


class WireTests(unittest.TestCase):
    """Reject malformed, oversized and semantically invalid snapshots."""

    def test_wire(self):
        """Check both revisions and structural/reference negatives."""
        validator = load_validator()
        for name in ("v1.json", "v2.json"):
            self.assertGreater(validate_snapshot((FIXTURES / name).read_bytes(), validator)["revision"], 0)
        for name, code in {
            "malformed.json": "invalid_json", "duplicate-key.json": "duplicate_key",
            "duplicate-id.json": "duplicate_id", "dangling-reference.json": "dangling_reference",
        }.items():
            with self.subTest(name=name), self.assertRaisesRegex(CatalogError, code):
                validate_snapshot((FIXTURES / name).read_bytes(), validator)

        for raw, code in (
            (b"\xff", "invalid_json"), (b"[" * 21 + b"]" * 21, "too_deep"),
            (b" " * (2**20 + 1), "too_large"), (b"NaN", "invalid_json"),
            (b'{"schema_version":1.0}', "invalid_json"),
        ):
            with self.subTest(code=code), self.assertRaisesRegex(CatalogError, code):
                validate_snapshot(raw, validator)

    def test_mutations(self):
        """Reject schema extensions, malformed formats and semantic contradictions."""
        validator = load_validator()
        for field, replacement in (
            ("type", "panel"), ("publisher_id", "other-test"),
            ("device_ids", ["test-does-not-exist"]), ("unknown", "value"),
        ):
            data = json.loads((FIXTURES / "v1.json").read_bytes())
            data["extensions"][0][field] = replacement
            with self.subTest(field=field), self.assertRaises(CatalogError):
                validate_snapshot(json.dumps(data).encode(), validator)
        for field, replacement in (
            ("url", "https://user:password@example.invalid/c1/v1.0.0/blueprint.yaml"),
            ("url", "https://example.invalid/latest/blueprint.yaml"),
            ("sha256", "g" * 64), ("size_bytes", 1048577),
        ):
            data = json.loads((FIXTURES / "v1.json").read_bytes())
            data["releases"][0]["artifact"][field] = replacement
            with self.subTest(field=field), self.assertRaises(CatalogError):
                validate_snapshot(json.dumps(data).encode(), validator)
        for modification in (
            {"version": "01.2.3"}, {"compatibility": {"ha_min": "2026.11.1", "ha_max_exclusive": "2026.11.0"}},
        ):
            data = json.loads((FIXTURES / "v1.json").read_bytes())
            data["releases"][0].update(modification)
            with self.assertRaises(CatalogError):
                validate_snapshot(json.dumps(data).encode(), validator)


class RuntimeTests(unittest.IsolatedAsyncioTestCase):
    """Exercise real cache bytes, refresh coordination and safe log fields."""

    async def asyncSetUp(self):
        """Allocate a fresh cache with no executable configuration."""
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / "catalog"
        self.events = EventLog()
        self.queue = []
        self.headers = []

        async def fetch(etag):
            """Consume the next declared response and remember ETag use."""
            self.headers.append(etag)
            item = self.queue.pop(0)
            if isinstance(item, Exception):
                raise item
            return item

        self.registry = Registry(FakeHass(), self.path, self.events, fetch)
        await self.registry.async_load()
        self.addAsyncCleanup(self.registry.async_close)

    def response(self, name="v1", etag='"fixture"'):
        """Wrap a fixture in a synthetic validated transport result."""
        return Response(200, etag, (FIXTURES / (name + ".json")).read_bytes())

    async def test_refresh_and_replay(self):
        """Accept v2 atomically and retain exact bytes on every rejection."""
        self.queue.extend([self.response(), Response(304), self.response("v2")])
        for revision in (1, 1, 2):
            self.assertEqual((await self.registry.async_refresh())["revision"], revision)
        self.assertEqual(self.headers, [None, '"fixture"', '"fixture"'])
        old = self.path.read_bytes()
        for name, reason in (
            ("v1", "older_revision"), ("same-revision", "same_revision"),
            ("digest-mutation", "digest_mutation"), ("malformed", "invalid_json"),
        ):
            self.queue.append(self.response(name))
            state = await self.registry.async_refresh()
            self.assertEqual((state["revision"], state["freshness"], state["safe_error"]), (2, "stale", reason))
            self.assertEqual(self.path.read_bytes(), old)

    async def test_304_recovery_and_offline_restart(self):
        """Require a cached snapshot for HTTP 304 and reopen last good bytes offline."""
        self.queue.extend([Response(304), Response(304), Response(304), self.response()])
        self.assertEqual((await self.registry.async_refresh())["safe_error"], "missing_cache")
        self.assertEqual((await self.registry.async_refresh())["revision"], 1)
        self.assertEqual(self.headers, [None] * 4)
        restored = Registry(FakeHass(), self.path, self.events, self.registry.fetch)
        await restored.async_load()
        self.addAsyncCleanup(restored.async_close)
        self.assertEqual(restored.status()["freshness"], "fresh")
        self.queue.append(ClientConnectionError(SECRET))
        with self.assertLogs("custom_components.sonoff_device_hub", level=logging.WARNING) as captured:
            result = await restored.async_refresh()
        self.assertEqual((result["revision"], result["freshness"], result["safe_error"]), (1, "stale", "offline"))
        self.assertNotIn(SECRET, str(captured.output) + json.dumps(self.events.snapshot()))
        restored.error = None
        restored.catalog = replace(restored.catalog, checked=restored.catalog.checked - timedelta(hours=24))
        self.assertEqual(restored.status()["freshness"], "stale")

    async def test_persistence_is_atomic(self):
        """A failed store keeps both the active and persisted last-known snapshot."""
        self.queue.extend([self.response(), self.response("v2")])
        await self.registry.async_refresh()
        old = self.path.read_bytes()
        with patch.object(self.registry, "_write_cache", side_effect=OSError(SECRET)):
            with self.assertLogs("custom_components.sonoff_device_hub", level=logging.ERROR) as captured:
                status = await self.registry.async_refresh()
        self.assertEqual((status["revision"], status["safe_error"]), (1, "cache_write"))
        self.assertEqual(self.path.read_bytes(), old)
        self.assertNotIn(SECRET, str(captured.output) + json.dumps(self.events.snapshot()))

    async def test_single_flight_timeout_and_close(self):
        """Share concurrent work, enforce cooldown and stop a pending request on unload."""
        entered = asyncio.Event()
        proceed = asyncio.Event()
        count = 0

        async def fetch(_etag):
            """Block until both requests have had a chance to join."""
            nonlocal count
            count += 1
            entered.set()
            await proceed.wait()
            return self.response()

        self.registry.fetch = fetch
        first = asyncio.create_task(self.registry.async_refresh(manual=True))
        await entered.wait()
        second = asyncio.create_task(self.registry.async_refresh(manual=True))
        await asyncio.sleep(0)
        proceed.set()
        self.assertEqual(await first, await second)
        self.assertEqual(count, 1)
        self.assertEqual((await self.registry.async_refresh(manual=True))["outcome"], "rate_limited")
        proceed.clear()
        with patch.object(registry_module, "HTTP_TIMEOUT", 0.01):
            self.assertEqual((await self.registry.async_refresh())["safe_error"], "timeout")
        entered.clear()
        pending = asyncio.create_task(self.registry.async_refresh())
        await entered.wait()
        await self.registry.async_close()
        with self.assertRaises(asyncio.CancelledError):
            await pending

    async def test_retained_history_limit(self):
        """Keep released digests even after the record leaves a snapshot."""
        self.queue.append(self.response())
        await self.registry.async_refresh()
        data = json.loads((FIXTURES / "v2.json").read_bytes())
        data["releases"] = data["releases"][1:]
        data["revocations"] = []
        self.queue.append(Response(200, body=json.dumps(data).encode()))
        with patch.object(registry_module, "MAX_HISTORY", 1):
            self.assertEqual((await self.registry.async_refresh())["safe_error"], "history_limit")
        self.queue.append(Response(200, body=json.dumps(data).encode()))
        self.assertEqual((await self.registry.async_refresh())["revision"], 2)
        self.queue.append(self.response("digest-mutation"))
        self.assertEqual((await self.registry.async_refresh())["safe_error"], "digest_mutation")

    async def test_http_boundary(self):
        """Check conditional headers, no credential or redirect and bounded body."""
        observed = []

        async def respond(request):
            observed.append(dict(request.headers))
            return web.Response(status=302, headers={"Location": "/never", "Set-Cookie": "unexpected=yes"})

        async def oversized(_request):
            return web.Response(body=b"a" * (2**20 + 1))

        app = web.Application()
        app.router.add_get("/catalog", respond)
        app.router.add_get("/oversized", oversized)
        runner = web.AppRunner(app)
        await runner.setup()
        self.addAsyncCleanup(runner.cleanup)
        site = web.TCPSite(runner, "127.0.0.1", 0)
        await site.start()
        base = f"http://127.0.0.1:{runner.addresses[0][1]}"
        with patch.object(registry_module, "SOURCE", base + "/catalog"):
            for _ in range(2):
                self.assertEqual((await registry_module.fetch_catalog('"x"')).status, 302)
        for headers in observed:
            self.assertEqual(headers["If-None-Match"], '"x"')
            self.assertNotIn("Cookie", headers)
            self.assertNotIn("Authorization", headers)
        with patch.object(registry_module, "SOURCE", base + "/oversized"):
            with self.assertRaisesRegex(CatalogError, "too_large"):
                await registry_module.fetch_catalog(None)


class MatchingAndPrivacyTests(unittest.TestCase):
    """Exercise compatible, unknown and excluded devices and bounded events."""

    def test_registry_projection(self):
        """Exclude services, disabled entries and records without physical Zigbee evidence."""
        base = {
            "id": "fixture-a", "name_by_user": "Renamed fixture", "name": "Original fixture",
            "manufacturer": "SONOFF", "model": "C1-SYNTH-A", "model_id": None,
            "identifiers": {("zha", "fixture-id")},
            "connections": {(dr.CONNECTION_ZIGBEE, "fixture-id")},
            "entry_type": None, "disabled_by": None,
        }
        entries = [SimpleNamespace(**{**base, **overrides}) for overrides in (
            {}, {"entry_type": dr.DeviceEntryType.SERVICE},
            {"disabled_by": dr.DeviceEntryDisabler.USER}, {"connections": set()},
        )]
        # The real HA helper supplies concrete entries. A non-physical record is also rejected.
        with patch.object(dr, "async_entries_for_config_entry", return_value=entries) as read:
            registry = object()
            devices, excluded = collect_devices(registry, ["fixture-entry"])
            read.assert_called_once_with(registry, "fixture-entry")
        self.assertEqual(excluded, 3)
        self.assertEqual([device.name for device in devices], ["Renamed fixture"])

    def test_discovery(self):
        """Verify two model rules, independent catalog update and revision on edits."""
        validator = load_validator()
        devices = [LocalDevice(item["id"], item["name"], item["manufacturer"], item.get("model"), item.get("model_id"))
                   for item in json.loads((FIXTURES / "inventory.json").read_bytes())]
        catalog = validate_snapshot((FIXTURES / "v1.json").read_bytes(), validator)
        view = build_view((devices, 2), catalog, "0.1.1")
        self.assertEqual(view.counts["matched_count"], 2)
        self.assertEqual(view.counts["unknown_count"], 1)
        self.assertEqual(view.counts["excluded_count"], 3)
        self.assertIsNone(view.blueprints("fixture-unrelated"))
        self.assertEqual(view.blueprints("fixture-a")[0]["selection"]["version"], "1.0.0")
        newer = validate_snapshot((FIXTURES / "v2.json").read_bytes(), validator)
        new = build_view((devices, 2), newer, "0.1.1")
        self.assertEqual(new.blueprints("fixture-a")[0]["selection"]["version"], "1.1.0")
        self.assertEqual(new.inventory_revision, view.inventory_revision)
        renamed = build_view(([replace(devices[0], name="New name"), *devices[2:]], 2), newer, "0.1.1")
        self.assertNotEqual(renamed.inventory_revision, view.inventory_revision)
        self.assertIsNone(renamed.blueprints("fixture-b"))
        self.assertEqual(renamed.devices[0]["name"], "New name")
        self.assertEqual(build_view((devices, 0), None, "0.1.1").counts["matched_count"], 0)

    def test_events(self):
        """Drop secret markers before logging and bound exports by count and bytes."""
        events = EventLog()
        with self.assertLogs("custom_components.sonoff_device_hub", logging.WARNING) as captured:
            for _ in range(EVENT_LIMIT + 3):
                events.record("refresh_failure", error=SECRET, counts={"unknown_count": 1, SECRET: 99})
            events.record(SECRET, error=SECRET)
        self.assertEqual((len(events.snapshot()), events.dropped), (EVENT_LIMIT, 3))
        self.assertLessEqual(len(json.dumps(events.snapshot(), separators=(",", ":")).encode()), EVENT_BYTES)
        self.assertNotIn(SECRET, str(captured.output) + json.dumps(events.snapshot()))


if __name__ == "__main__":
    unittest.main(verbosity=2)
