"""Validate curated card identity records and their device references."""

from copy import deepcopy
from pathlib import Path
import unittest

from custom_components.sonoff_device_hub.discovery import LocalDevice, build_view
from custom_components.sonoff_device_hub.registry_schema import (
    CatalogError, load_card_validator, load_device_validator, load_index_validator,
    load_resolved_validator, validate_card, validate_card_history, validate_device,
    validate_index, validate_resolved,
)


class DashboardCatalogTests(unittest.TestCase):
    """Exercise the slim index → device → card expansion used by Hub refresh."""

    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2] / "sonoff-device-hub-extensions"
        schema = (
            Path(__file__).resolve().parents[1]
            / "custom_components" / "sonoff_device_hub" / "registry-v1.schema.json"
        )
        cls.root = root
        cls.index_validator = load_index_validator(schema)
        cls.device_validator = load_device_validator(schema)
        cls.card_validator = load_card_validator(schema)
        cls.resolved_validator = load_resolved_validator(schema)

    def _resolve(self) -> dict:
        index = validate_index((self.root / "registry" / "index.json").read_bytes(), self.index_validator)
        devices = [
            validate_device((self.root / "devices" / f"{device_id}.json").read_bytes(), device_id, self.device_validator)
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
                self.root / "dashboard" / "upstream" / f"{card_id}.json"
                if kind == "upstream"
                else self.root / "dashboard" / "local" / card_id / "card.json"
            )
            cards.append(validate_card(path.read_bytes(), card_id, self.card_validator))
        return validate_resolved(
            {**index, "devices": devices, "dashboard": cards}, self.resolved_validator,
        )

    def test_extensions_catalog_resolves(self):
        """Load the sibling Extensions tree with the shared Hub schema."""
        self.data = self._resolve()
        self.assertGreaterEqual(self.data["revision"], 1)
        self.assertTrue(any(card["id"] == "trv-schedule-card" for card in self.data["dashboard"]))

    def test_identity_history_rejects_repo_swap(self):
        """Curators may not retarget repository/element/asset without a new card id."""
        data = self._resolve()
        changed = deepcopy(data)
        changed["dashboard"][0]["repository"] = "other/fork"
        with self.assertRaisesRegex(CatalogError, "release_mutated"):
            validate_card_history(data, changed)
        validate_card_history(data, deepcopy(data))

    def test_mqtt_and_zha_cards_match_integrations(self):
        """Upstream MQTT card and local ZHA card bind to the right integrations."""
        data = self._resolve()
        inventory = [
            LocalDevice("mqtt", "TRV", "SONOFF", "TRV", "TRV-ZBL", "mqtt"),
            LocalDevice("zha-trv", "TRV ZHA", "SONOFF", "TRV-ZBL", None, "zha"),
            LocalDevice("zha-tp", "TP", "SONOFF", "TP-WGZBA", None, "zha"),
        ]
        view = build_view((inventory, 0), data, "0.1.2")
        rows = {device["id"]: device for device in view.devices}
        self.assertTrue(any(
            item["type"] == "dashboard_card" and item["id"] == "trv-schedule-card"
            for item in rows["mqtt"]["applicable_extensions"]
        ))
        self.assertFalse(any(
            item["type"] == "dashboard_card" and item["id"] == "trv-schedule-card"
            for item in rows["zha-trv"]["applicable_extensions"]
        ))
        self.assertTrue(any(
            item["type"] == "dashboard_card" and item["id"] == "tp-wgzba-schedule-card"
            for item in rows["zha-tp"]["applicable_extensions"]
        ))
