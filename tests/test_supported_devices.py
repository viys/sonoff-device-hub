"""Supported catalog list and model detail projection."""

from pathlib import Path
import unittest

from custom_components.sonoff_device_hub.discovery import (
    LocalDevice, build_supported_devices, catalog_device_detail,
)
from custom_components.sonoff_device_hub.registry_schema import (
    load_card_validator, load_device_validator, load_index_validator, load_resolved_validator,
    validate_card, validate_device, validate_index, validate_resolved,
)


class SupportedDevicesTests(unittest.TestCase):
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
