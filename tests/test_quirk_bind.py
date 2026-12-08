"""Multi-device reviewed quirk binding (no live GitHub / ZHA radio)."""

from __future__ import annotations

import unittest
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

from custom_components.sonoff_device_hub.quirk_ha import QuirkObservation
from custom_components.sonoff_device_hub.quirk_lifecycle import QuirkLifecycle
from custom_components.sonoff_device_hub.quirk_preflight import EndpointEvidence, QuirkTarget
from custom_components.sonoff_device_hub.runtime import Runtime


def _target(model: str) -> QuirkTarget:
    return QuirkTarget(
        "SONOFF",
        model,
        frozenset({1}),
        (EndpointEvidence(1, 260, 0, frozenset({0}), frozenset()),),
    )


def _observation(model: str) -> QuirkObservation:
    return QuirkObservation(_target(model), "/tmp/quirks", None, None)


class QuirkBindTests(unittest.IsolatedAsyncioTestCase):
    async def test_binds_every_compatible_catalog_quirk(self) -> None:
        hass = MagicMock()
        hass.config.path = MagicMock(side_effect=lambda *parts: str(Path("/tmp") / Path(*parts)))
        runtime = Runtime(hass, "0.0-test")
        runtime.quirks = MagicMock(spec=QuirkLifecycle)
        runtime.quirks.async_settle_after_restart = AsyncMock(return_value=False)
        runtime.registry.catalog = MagicMock()
        runtime.registry.catalog.data = {
            "devices": [
                {"id": "tp-wgzba", "quirks": ["sonoff/tp_wgzba"]},
                {"id": "trv-zbl", "quirks": ["sonoff/trvzbl"]},
            ],
        }

        async def fake_view():
            return MagicMock(devices=[
                {
                    "id": "dev-tp", "integration": "zha",
                    "applicable_extensions": [
                        {"id": "sonoff.tp-wgzba", "type": "zha_quirk", "state": "compatible"},
                    ],
                },
                {
                    "id": "dev-trv", "integration": "zha",
                    "applicable_extensions": [
                        {"id": "sonoff.trvzbl", "type": "zha_quirk", "state": "compatible"},
                    ],
                },
                {
                    "id": "dev-mqtt", "integration": "mqtt",
                    "applicable_extensions": [
                        {"id": "sonoff.trvzbl", "type": "zha_quirk", "state": "compatible"},
                    ],
                },
            ]), 1

        runtime.async_view = fake_view  # type: ignore[method-assign]

        async def fake_fetch(_source, quirk_dir: str):
            extension_id = quirk_dir.replace("/", ".").replace("_", "-")
            body = f"# {quirk_dir}\n".encode()
            return extension_id, body, "a" * 64

        def fake_observe(_hass, device_id: str):
            return _observation("TP-WGZBA" if device_id == "dev-tp" else "TRVZB-L")

        with (
            patch(
                "custom_components.sonoff_device_hub.runtime.fetch_quirk_script",
                side_effect=fake_fetch,
            ),
            patch(
                "custom_components.sonoff_device_hub.runtime.observe_quirk",
                side_effect=fake_observe,
            ),
            patch.object(runtime, "async_init_quirks", AsyncMock()),
        ):
            await runtime.async_bind_reviewed_quirk()

        self.assertEqual(set(runtime.reviewed_quirks), {"dev-tp", "dev-trv"})
        self.assertEqual(runtime.reviewed_quirks["dev-tp"].candidate.extension_id, "sonoff.tp-wgzba")
        self.assertEqual(runtime.reviewed_quirks["dev-trv"].candidate.extension_id, "sonoff.trvzbl")
        self.assertIsNone(runtime.reviewed_quirk)
        self.assertEqual(runtime.binding_for("dev-trv").candidate.extension_id, "sonoff.trvzbl")
        self.assertIsNone(runtime.binding_for("missing"))


if __name__ == "__main__":
    unittest.main()
