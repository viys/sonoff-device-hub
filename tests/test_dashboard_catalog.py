"""Validate reviewed card releases and their device references."""

from copy import deepcopy
from pathlib import Path
import json
import unittest

from custom_components.sonoff_device_hub.registry_schema import (
    CatalogError, card_id_from_ref, validate_card_history, validate_index, validate_resolved,
)
from custom_components.sonoff_device_hub.discovery import LocalDevice, build_view


class DashboardCatalogTests(unittest.TestCase):
    """Check the same candidate metadata that ships from Extensions."""

    def setUp(self):
        """Load the slim index, device files, and referenced card records."""
        root = Path(__file__).resolve().parents[2] / "sonoff-device-hub-extensions"
        index = validate_index((root / "registry" / "index.json").read_bytes())
        devices = [
            json.loads((root / "devices" / f"{device_id}.json").read_bytes())
            for device_id in index["devices"]
        ]
        refs: list[str] = []
        seen: set[str] = set()
        for device in devices:
            for ref in device.get("dashboard", []):
                if ref in seen:
                    continue
                seen.add(ref)
                refs.append(ref)
        cards = []
        for ref in refs:
            kind, card_id = ref.split("/", 1)
            path = (
                root / "dashboard" / "upstream" / f"{card_id}.json"
                if kind == "upstream"
                else root / "dashboard" / "local" / card_id / "card.json"
            )
            card = json.loads(path.read_bytes())
            self.assertEqual(card["id"], card_id_from_ref(ref))
            cards.append(card)
        self.data = {**index, "devices": devices, "dashboard": cards}

    def test_card_and_reference_are_validated(self):
        """Accept the candidate and reject duplicate or dangling cards."""
        self.assertEqual(validate_resolved(self.data)["dashboard"][0]["license"], "MIT")
        duplicate = deepcopy(self.data)
        duplicate["dashboard"].append(duplicate["dashboard"][0])
        with self.assertRaisesRegex(CatalogError, "duplicate_id"):
            validate_resolved(duplicate)
        with self.assertRaisesRegex(CatalogError, "dangling_reference"):
            validate_resolved({**self.data, "dashboard": []})

    def test_release_identity_and_withdrawal_are_monotonic(self):
        """Keep artifact identity and signed-off withdrawal across catalog refreshes."""
        changed = deepcopy(self.data)
        release = changed["dashboard"][0]["releases"][0]
        release["sha256"] = "a" * 64
        with self.assertRaisesRegex(CatalogError, "release_mutated"):
            validate_card_history(self.data, changed)
        withdrawn = deepcopy(self.data)
        withdrawn["dashboard"][0]["releases"][0]["withdrawn"] = True
        validate_card_history(self.data, withdrawn)
        with self.assertRaisesRegex(CatalogError, "release_mutated"):
            validate_card_history(withdrawn, self.data)

    def test_card_only_mqtt_binding(self):
        """Match the model identifier without changing ZHA or other MQTT eligibility."""
        inventory = [
            LocalDevice("mqtt-one", "Bedroom thermostat", "SONOFF", "Thermostatic radiator valve", "TRV-ZBL", "mqtt"),
            LocalDevice("mqtt-two", "Hall thermostat", "SONOFF", "Radiator valve", "TRV-ZBL", "mqtt"),
            LocalDevice("mqtt-incomplete", "Other thermostat", "SONOFF", "Radiator valve", None, "mqtt"),
            LocalDevice("zha", "Valve", "SONOFF", "TRV-ZBL", None, "zha"),
        ]
        view = build_view((inventory, 0), validate_resolved(self.data), "0.2.0")
        rows = {row["id"]: row for row in view.devices}
        self.assertEqual(set(rows), {"mqtt-one", "mqtt-two", "zha"})
        for name in ("mqtt-one", "mqtt-two"):
            self.assertEqual(rows[name]["compatible_count"], 1)
            self.assertEqual(view.blueprints(name), [])
            self.assertIn({"id": "trv-schedule-card", "type": "dashboard_card", "state": "compatible"},
                          rows[name]["applicable_extensions"])
        self.assertTrue(view.blueprints("zha"))
        self.assertFalse(any(item["type"] == "dashboard_card" for item in rows["zha"]["applicable_extensions"]))
