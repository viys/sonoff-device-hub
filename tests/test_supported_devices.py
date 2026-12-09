"""Supported catalog list and model detail projection."""

from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, Mock, patch

from homeassistant.core import HomeAssistant

from custom_components.sonoff_device_hub.discovery import (
    LocalDevice, build_supported_devices, catalog_device_detail,
)
from custom_components.sonoff_device_hub.registry_schema import (
    load_card_validator, load_device_validator, load_index_validator, load_resolved_validator,
    validate_card, validate_device, validate_index, validate_resolved,
)
from custom_components.sonoff_device_hub.runtime import Runtime


class SupportedDevicesTests(unittest.IsolatedAsyncioTestCase):
    """Project index.json identities with optional in-home overlay."""

    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2] / "sonoff-device-hub-extensions"
        schema = (
            Path(__file__).resolve().parents[1]
            / "custom_components" / "sonoff_device_hub" / "registry-v1.schema.json"
        )
        index = validate_index((root / "registry" / "index.json").read_bytes(), load_index_validator(schema))
        devices = [
            validate_device((root / "devices" / f"{device_id}.json").read_bytes(), device_id, load_device_validator(schema))
            for device_id in index["devices"]
        ]
        refs: list[str] = []
        seen: set[str] = set()
        for device in devices:
            for ref in device.get("dashboard", []):
                if ref not in seen:
                    seen.add(ref)
                    refs.append(ref)
        cards = []
        for ref in refs:
            kind, _, card_id = ref.partition("/")
            path = (
                root / "dashboard" / "upstream" / f"{card_id}.json"
                if kind == "upstream"
                else root / "dashboard" / "local" / card_id / "card.json"
            )
            cards.append(validate_card(path.read_bytes(), card_id, load_card_validator(schema)))
        cls.data = validate_resolved(
            {**index, "devices": devices, "dashboard": cards}, load_resolved_validator(schema),
        )
        cls.index_ids = list(index["devices"])

    def test_lists_every_catalog_device_with_empty_inventory(self):
        """Supported rows exist even when HA has no matched hardware."""
        rows = build_supported_devices(([], 0), self.data)
        ids = [row["id"] for row in rows]
        self.assertEqual(ids, sorted(self.index_ids))
        self.assertTrue(all(row["matched_count"] == 0 for row in rows))
        tp = next(row for row in rows if row["id"] == "tp-wgzba")
        self.assertIn("zha", tp["integrations"])
        self.assertIn("mqtt", tp["integrations"])
        self.assertGreater(tp["extension_count"], 0)

    def test_in_home_overlay_does_not_hide_unpaired(self):
        """Paired and unpaired models both appear; only match counts differ."""
        inventory = [
            LocalDevice("zha-tp", "TP", "SONOFF", "TP-WGZBA", None, "zha"),
        ]
        rows = {row["id"]: row for row in build_supported_devices((inventory, 0), self.data)}
        self.assertEqual(set(rows), set(self.index_ids))
        self.assertEqual(rows["tp-wgzba"]["matched_count"], 1)
        self.assertEqual(rows["tp-wgzba"]["matched_device_ids"], ["zha-tp"])
        self.assertEqual(rows["trv-zbl"]["matched_count"], 0)

    def test_catalog_detail_labels_card_integrations(self):
        """Model detail keeps zha/mqtt labels on dashboard cards."""
        detail = catalog_device_detail(self.data, "trv-zbl")
        self.assertIsNotNone(detail)
        self.assertTrue(detail["blueprints"])
        self.assertTrue(detail["quirks"])
        card = next(item for item in detail["dashboard"] if item["id"] == "trv-schedule-card")
        self.assertEqual(card["integrations"], ["mqtt"])

    async def test_device_lists_aggregate_local_extension_updates(self):
        """Mark compatible models using local data and ignore upstream Release cards."""
        inventory = ([
            LocalDevice("sensor", "Sensor", "SONOFF", "SNZB-02DR2", None, "zha"),
            LocalDevice("contact-zha", "Contact", "SONOFF", "TP-WGZBA", None, "zha"),
            LocalDevice("contact-mqtt", "Contact", "SONOFF", "Contact", "TP-WGZBA", "mqtt"),
            LocalDevice("valve", "Valve", "SONOFF", "Valve", "TRV-ZBL", "mqtt"),
        ], 0)
        folder = Path(self.enterContext(TemporaryDirectory()))
        runtime = Runtime(HomeAssistant(str(folder)), "0.3.2")
        runtime.registry.catalog = SimpleNamespace(data=self.data)
        # Read a Settings-imported Blueprint without a Hub installation record.
        blueprint = folder / "blueprints" / "automation" / runtime.source.blueprint_owner / "remote_source_link_snzb02dr2.yaml"
        blueprint.parent.mkdir(parents=True)
        blueprint.write_text("# sonoff_version: 0.9.0\nblueprint: {name: Sensor}\n", encoding="utf-8")
        runtime.quirks = SimpleNamespace(installed_record=Mock(side_effect=lambda extension_id: (
            {"version": "0.9.0"} if extension_id == "sonoff.tp-wgzba" else None
        )))
        runtime.cards.async_list = AsyncMock(return_value=[
            {"id": "tp-wgzba-schedule-card", "state": "installed", "update_available": True},
        ])

        with patch("custom_components.sonoff_device_hub.runtime.read_inventory", return_value=inventory):
            view, _ = await runtime.async_view(include_updates=True)
            supported = await runtime.async_supported_devices()
            # A local card can mark Supported even if the local Quirk is current.
            runtime.quirks.installed_record.side_effect = None
            runtime.quirks.installed_record.return_value = {"version": "1.0.0"}
            supported_from_cards = await runtime.async_supported_devices()

        self.assertEqual({row["id"] for row in view.devices if row["update_available"]}, {"sensor", "contact-zha"})
        self.assertEqual({row["id"] for row in supported if row["update_available"]}, {"snzb-02dr2", "tp-wgzba"})
        self.assertTrue(next(row for row in supported_from_cards if row["id"] == "tp-wgzba")["update_available"])
        for call in runtime.cards.async_list.await_args_list:
            self.assertEqual([card["id"] for card in call.args[0]], ["tp-wgzba-schedule-card"])
