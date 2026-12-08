"""Exercise native HA Dashboard resources and the Hub installation journal."""

import asyncio
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, MagicMock, patch

from homeassistant.components.lovelace.const import LOVELACE_DATA
from homeassistant.components.lovelace.resources import ResourceStorageCollection, ResourceYAMLCollection
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError

from custom_components.sonoff_device_hub.card_asset import CardError, asset_url, fetch_release
from custom_components.sonoff_device_hub.dashboard_cards import DashboardCards


RAW = b"export {};"
NEXT = b"export const version = 2;"
FIRST = {"tag": "v1", "sha256": sha256(RAW).hexdigest(), "asset": "test-card.js", "sequence": 1, "withdrawn": False}
SECOND = {**FIRST, "tag": "v2", "sha256": sha256(NEXT).hexdigest(), "sequence": 2}
CARD = {
    "id": "test-card", "element": "test-card", "title": "Test card", "author": "Test",
    "repository": "owner/test-card", "source": "github_release", "releases": [FIRST],
}


class DashboardInstallationTests(unittest.IsolatedAsyncioTestCase):
    """Use a temporary HA configuration and its actual storage and YAML classes."""

    async def asyncSetUp(self):
        """Prepare native HA resources and isolate dependencies outside Lovelace."""
        self.path = self.enterContext(TemporaryDirectory())
        self.hass = HomeAssistant(self.path)
        self.hass.http = SimpleNamespace(async_register_static_paths=AsyncMock())
        self.default = SimpleNamespace(async_load=AsyncMock(return_value={}))
        self.collection = ResourceStorageCollection(self.hass, self.default)
        self.hass.data[LOVELACE_DATA] = SimpleNamespace(resources=self.collection, resource_mode="storage")
        self.cards = DashboardCards(self.hass)
        await self.cards.async_load()
        self.fetch = self.enterContext(patch(
            "custom_components.sonoff_device_hub.dashboard_cards.fetch_release", new_callable=AsyncMock,
        ))
        self.fetch.return_value = RAW
        self.resolve = AsyncMock(return_value=CARD)

    async def test_shared_installation_update_and_remove(self):
        """Register once, preserve one resource through update, then uninstall."""
        await asyncio.gather(*(self.cards.async_change(
            CARD["id"], self.resolve, digest=FIRST["sha256"],
        ) for _ in range(2)))
        first_resource, = self.collection.async_items()
        first_cards = await self.cards.async_list([CARD])
        self.assertEqual(first_cards, await self.cards.async_list([CARD]))
        self.fetch.assert_awaited_once()
        self.assertEqual(first_cards[0]["installed_tag"], "v1")
        self.fetch.return_value = NEXT
        self.resolve.return_value = {**CARD, "releases": [FIRST, SECOND]}
        await self.cards.async_change(CARD["id"], self.resolve, digest=SECOND["sha256"])
        updated, = self.collection.async_items()
        self.assertEqual(first_resource["id"], updated["id"])
        self.assertEqual(updated["url"], asset_url(CARD["id"], SECOND))
        await self.cards.async_change(CARD["id"], AsyncMock(return_value=None), remove=True)
        self.assertEqual(self.collection.async_items(), [])
        self.assertEqual(await self.cards.async_list([], installed_only=True), [])

    async def test_update_recovers_previous_storage_resource(self):
        """After an interrupted update, reload the journal and preserve the old module."""
        await self.cards.async_change(CARD["id"], self.resolve, digest=FIRST["sha256"])
        self.fetch.return_value = NEXT
        self.resolve.return_value = {**CARD, "releases": [FIRST, SECOND]}
        with patch.object(self.collection, "async_update_item", side_effect=HomeAssistantError):
            with self.assertRaises(HomeAssistantError):
                await self.cards.async_change(CARD["id"], self.resolve, digest=SECOND["sha256"])
        recovered_collection = ResourceStorageCollection(self.hass, self.default)
        self.hass.data[LOVELACE_DATA].resources = recovered_collection
        recovered = DashboardCards(self.hass)
        await recovered.async_load()
        status, = await recovered.async_list([self.resolve.return_value])
        self.assertEqual(status["installed_tag"], "v1")
        row, = recovered_collection.async_items()
        self.assertEqual(row["url"], asset_url(CARD["id"], FIRST))

    async def test_yaml_registration_switch_and_remove(self):
        """Wait until users register, replace and remove the YAML resource."""
        rows = []
        self.hass.data[LOVELACE_DATA] = SimpleNamespace(
            resources=ResourceYAMLCollection(rows), resource_mode="yaml",
        )
        first = await self.cards.async_change(CARD["id"], self.resolve, digest=FIRST["sha256"])
        self.assertEqual(first["state"], "yaml_pending")
        rows.append({"type": "module", "url": first["resource_url"]})
        installed, = await self.cards.async_list([CARD])
        self.assertEqual(installed["state"], "installed")
        self.fetch.return_value = NEXT
        self.resolve.return_value = {**CARD, "releases": [FIRST, SECOND]}
        next_status = await self.cards.async_change(CARD["id"], self.resolve, digest=SECOND["sha256"])
        rows[:] = [{"type": "module", "url": next_status["resource_url"]}]
        updated, = await self.cards.async_list([self.resolve.return_value])
        self.assertEqual(updated["installed_tag"], "v2")
        staged = await self.cards.async_change(CARD["id"], self.resolve, remove=True)
        self.assertEqual(staged["state"], "yaml_pending")
        rows.clear()
        self.assertEqual(await self.cards.async_list([], installed_only=True), [])

    async def test_external_install_has_no_duplicate(self):
        """Leave an existing Marketplace resource and its ownership alone."""
        await self.collection.async_create_item({"res_type": "module", "url": "/local/community/test-card/test-card.js?v=1"})
        item, = await self.cards.async_list([CARD])
        self.assertEqual(item["state"], "external")
        with self.assertRaisesRegex(CardError, "card_ownership_conflict"):
            await self.cards.async_change(CARD["id"], self.resolve, digest=FIRST["sha256"])
        self.fetch.assert_not_awaited()

    async def test_resource_edited_by_user_remains_intact(self):
        """An HA resource with a changed URL can no longer be mutated by Hub."""
        await self.cards.async_change(CARD["id"], self.resolve, digest=FIRST["sha256"])
        row, = self.collection.async_items()
        custom_url = "/local/user-managed.js"
        await self.collection.async_update_item(row["id"], {"url": custom_url})
        item, = await self.cards.async_list([CARD])
        self.assertEqual(item["state"], "conflict")
        with self.assertRaisesRegex(CardError, "card_ownership_conflict"):
            await self.cards.async_change(CARD["id"], self.resolve, remove=True)
        self.assertEqual(self.collection.async_items()[0]["url"], custom_url)

    async def test_withdrawal_still_allows_removal_from_installed_view(self):
        """Keep a withdrawn release visible for cleanup after its device is gone."""
        await self.cards.async_change(CARD["id"], self.resolve, digest=FIRST["sha256"])
        current = {**CARD, "releases": [{**FIRST, "withdrawn": True}]}
        item, = await self.cards.async_list([current], installed_only=True)
        self.assertTrue(item["withdrawn"])
        self.assertIsNone(item["candidate_digest"])
        await self.cards.async_change(CARD["id"], AsyncMock(return_value=None), remove=True)
        self.assertEqual(self.collection.async_items(), [])


class DashboardSourceTests(unittest.IsolatedAsyncioTestCase):
    """Test three deterministic download routes without contacting repositories."""

    async def test_download_routes_and_digest(self):
        """Read from Release, pinned Git commit, and the Extensions version directory."""
        async def chunks(_limit):
            """Stream a small known module."""
            yield RAW

        response = SimpleNamespace(status=200, content_length=len(RAW), headers={},
                                   content=SimpleNamespace(iter_chunked=chunks))
        with patch("custom_components.sonoff_device_hub.card_asset.ClientSession") as constructor:
            session = constructor.return_value.__aenter__.return_value
            session.get = MagicMock()
            session.get.return_value.__aenter__.return_value = response
            for card, release, path in (
                (CARD, FIRST, "https://github.com/owner/test-card/releases/download/v1/test-card.js"),
                ({**CARD, "source": "git", "path": "dist/test-card.js"}, {**FIRST, "commit": "a" * 40},
                 f"https://raw.githubusercontent.com/owner/test-card/{'a' * 40}/dist/test-card.js"),
                ({**CARD, "source": "extensions", "ref": "master"}, FIRST,
                 "https://raw.githubusercontent.com/owner/test-card/master/dashboard/local/test-card/v1/test-card.js"),
            ):
                self.assertEqual(await fetch_release(card, release), RAW)
                session.get.assert_called_with(path, allow_redirects=False)
            with self.assertRaisesRegex(CardError, "card_digest_mismatch"):
                await fetch_release(CARD, SECOND)
            response.status = 302
            response.headers["Location"] = "https://example.com/test-card.js"
            with self.assertRaisesRegex(CardError, "card_source_invalid"):
                await fetch_release(CARD, FIRST)
            session.get.side_effect = TimeoutError
            with self.assertRaisesRegex(CardError, "card_download_failed"):
                await fetch_release(CARD, FIRST)
