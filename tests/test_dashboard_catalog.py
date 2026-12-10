"""Validate curated card identity records and their device references."""

from copy import deepcopy
from pathlib import Path
import unittest

from custom_components.sonoff_device_hub.discovery import LocalDevice, build_view
from custom_components.sonoff_device_hub.registry_schema import (
    CatalogError, validate_card_history, validate_catalog_bundle,
)


class DashboardCatalogTests(unittest.TestCase):
    """Exercise the published card bindings consumed by Hub."""

    def _resolve(self) -> dict:
        """Validate a frozen official Catalog snapshot."""
        return validate_catalog_bundle((Path(__file__).parent / "fixtures/catalog-bundle.json").read_bytes())

    def test_extensions_catalog_resolves(self):
        """Load the published snapshot with the shared Hub schema."""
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
