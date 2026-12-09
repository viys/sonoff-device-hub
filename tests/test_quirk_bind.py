"""Catalog-only quirk display; artifact download only on ensure/prepare."""

from __future__ import annotations

from hashlib import sha256
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

from custom_components.sonoff_device_hub.quirk_lifecycle import GLOBAL_DEVICE_ID, QuirkLifecycle
from custom_components.sonoff_device_hub.quirk_preflight import QuirkPreflightError
from custom_components.sonoff_device_hub.quirk_source import QuirkSourceError, fetch_published_quirk
from custom_components.sonoff_device_hub.runtime import Runtime


_QUIRK = b'from zhaquirks.const import QuirkBuilder\nQuirkBuilder("SONOFF", "TP-WGZBA")\n'
_DIGEST = "a" * 64


class QuirkBindTests(unittest.IsolatedAsyncioTestCase):
    async def test_published_quirk_requires_matching_digest(self) -> None:
        """Fetch the versioned Pages path and reject altered bytes before binding."""
        with patch("custom_components.sonoff_device_hub.quirk_source._fetch_raw", new_callable=AsyncMock) as fetch:
            fetch.return_value = _QUIRK
            entry = {"version": "1.0.0", "sha256": sha256(_QUIRK).hexdigest()}
            self.assertEqual((await fetch_published_quirk("sonoff.tp-wgzba", entry))[1], _QUIRK)
            self.assertTrue(fetch.await_args.args[0].endswith("/quirks/sonoff.tp-wgzba/1.0.0/quirk.py"))
            fetch.return_value = b"modified"
            with self.assertRaisesRegex(QuirkSourceError, "artifact_digest_mismatch"):
                await fetch_published_quirk("sonoff.tp-wgzba", entry)

    def _runtime(self) -> Runtime:
        hass = MagicMock()
        hass.config.path = MagicMock(side_effect=lambda *parts: str(Path("/tmp") / Path(*parts)))
        runtime = Runtime(hass, "0.0-test")
        runtime.quirks = MagicMock(spec=QuirkLifecycle)
        runtime.quirks.async_settle_after_restart = AsyncMock(return_value=False)
        runtime.quirks.installed_record = MagicMock(return_value=None)
        runtime.registry.catalog = MagicMock()
        runtime.registry.catalog.data = {
            "devices": [
                {"id": "tp-wgzba", "model": "TP-WGZBA", "manufacturer": "SONOFF",
                 "quirks": ["sonoff/tp_wgzba"]},
                {"id": "trv-zbl", "model": "TRV-ZBL", "manufacturer": "SONOFF",
                 "quirks": ["sonoff/trvzbl"]},
            ],
            "quirks": {
                "sonoff.tp-wgzba": {"path": "sonoff/tp_wgzba", "version": "1.0.0"},
            },
        }
        return runtime

    async def test_display_status_from_catalog_without_fetch(self) -> None:
        runtime = self._runtime()
        with patch(
            "custom_components.sonoff_device_hub.runtime.fetch_quirk_script",
            new_callable=AsyncMock,
        ) as fetch:
            status = await runtime.async_quirk_display_status("sonoff.tp-wgzba")
        fetch.assert_not_called()
        self.assertIsNotNone(status)
        assert status is not None
        self.assertEqual(status["extension_id"], "sonoff.tp-wgzba")
        self.assertEqual(status["available_version"], "1.0.0")
        self.assertIsNone(status["installed_version"])
        self.assertEqual(status["device_model"], "TP-WGZBA")
        self.assertEqual(status["device_id"], GLOBAL_DEVICE_ID)
        self.assertFalse(status["update_available"])

    async def test_display_status_includes_journal_install(self) -> None:
        runtime = self._runtime()
        runtime.quirks.installed_record = MagicMock(return_value={
            "version": "1.0.0", "digest": _DIGEST,
            "device_id": GLOBAL_DEVICE_ID, "directory": "/tmp", "bytes": "", "fingerprint": "f" * 64,
        })
        status = await runtime.async_quirk_display_status("sonoff.tp-wgzba", device_id="dev-1")
        assert status is not None
        self.assertEqual(status["installed_version"], "1.0.0")
        self.assertEqual(status["device_id"], "dev-1")

    async def test_ensure_binding_fetches_one_quirk(self) -> None:
        runtime = self._runtime()

        async def fake_fetch(_source, quirk_dir: str):
            self.assertEqual(quirk_dir, "sonoff/tp_wgzba")
            return "sonoff.tp-wgzba", _QUIRK, _DIGEST

        with (
            patch(
                "custom_components.sonoff_device_hub.runtime.fetch_quirk_script",
                side_effect=fake_fetch,
            ),
            patch.object(runtime, "async_init_quirks", AsyncMock()),
        ):
            binding = await runtime.async_ensure_quirk_binding("sonoff.tp-wgzba")

        self.assertEqual(binding.candidate.extension_id, "sonoff.tp-wgzba")
        self.assertEqual(binding.device_id, GLOBAL_DEVICE_ID)
        self.assertIs(runtime.binding_for(extension_id="sonoff.tp-wgzba"), binding)
        self.assertIsNone(runtime.binding_for(extension_id="sonoff.trvzbl"))

    async def test_ensure_binding_missing_catalog_raises(self) -> None:
        runtime = self._runtime()
        with self.assertRaises(QuirkPreflightError):
            await runtime.async_ensure_quirk_binding("sonoff.missing")


if __name__ == "__main__":
    unittest.main()
