"""Exercise native blueprint import planning and approval."""

import asyncio
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from custom_components.sonoff_device_hub.blueprint_ha import BlueprintHAError
from custom_components.sonoff_device_hub.blueprint_lifecycle import BlueprintLifecycle, LifecycleError
from custom_components.sonoff_device_hub.const import (
    DEFAULT_EXTENSIONS_OWNER,
    DEFAULT_EXTENSIONS_REF,
    DEFAULT_EXTENSIONS_REPOSITORY,
)


EXTENSION = "door_window_link_tp_wgzba"
OWNER = "a" * 32
RAW = "blueprint:\n  name: Fixture\n  domain: automation\n  input: {}\ntriggers: []\nactions: []\n"


class MemoryStore:
    """Provide deterministic HA Store reads and writes."""

    def __init__(self, *_args, **_kwargs):
        self.data = None

    async def async_load(self):
        return None

    async def async_save(self, payload):
        self.data = payload


class FakeHass:
    """Provide executor, task and native user lookup interfaces."""

    def __init__(self, root):
        self.config = SimpleNamespace(config_dir=root)
        self.auth = SimpleNamespace(async_get_user=self.user)
        self.allowed = True

    async def user(self, _user):
        return SimpleNamespace(is_admin=self.allowed, is_active=True)

    async def async_add_executor_job(self, target, *args):
        return await asyncio.get_running_loop().run_in_executor(None, target, *args)

    def async_create_background_task(self, coro, name):
        return asyncio.create_task(coro, name=name)


class FakeHAAdapter:
    """Inject fetch/import outcomes for the native import path."""

    def __init__(self):
        self.fail_import = False
        self.references = 0
        self.fetched_url = None

    async def async_fetch(self, url):
        self.fetched_url = url
        return SimpleNamespace(
            suggested_filename=f"{DEFAULT_EXTENSIONS_OWNER}/{EXTENSION}",
            raw_data=RAW,
            blueprint=SimpleNamespace(metadata={"domain": "automation", "name": "Fixture Blueprint"}),
        )

    async def async_exists(self, _path):
        """Use the remote preview stub without starting HA's Blueprint manager."""
        return False

    async def async_references(self, _path):
        return [{}] * self.references

    async def async_import(self, url, *, allow_override=True):
        if self.fail_import:
            raise BlueprintHAError("verification_failed")
        return {
            "path": f"{DEFAULT_EXTENSIONS_OWNER}/{EXTENSION}.yaml",
            "source_url": url,
            "exists": False,
            "overridden": False,
            "raw_data": RAW,
        }


class FixtureRegistry:
    """Keep a valid pinned catalog without network access."""

    def __init__(self):
        self.offline = False
        self.publish(1)

    def publish(self, revision):
        from custom_components.sonoff_device_hub.extensions_source import ExtensionsSource

        self.source = ExtensionsSource(DEFAULT_EXTENSIONS_REPOSITORY, DEFAULT_EXTENSIONS_REF)
        relative = f"automation/sonoff/{EXTENSION}.yaml"
        self.catalog = SimpleNamespace(data={
            "revision": revision,
            "devices": [{"id": "tp-wgzba", "blueprints": [relative]}],
            "extensions": [],
            "publishers": [],
            "releases": [],
            "revocations": [],
        })

    def status(self):
        return {
            "outcome": "error" if self.offline else "unchanged",
            "freshness": "stale" if self.offline else "fresh",
            "revision": self.catalog.data["revision"],
        }

    async def async_refresh(self):
        return self.status()


class LifecycleTests(unittest.IsolatedAsyncioTestCase):
    """Verify import plans, stale rejection and Settings-only remove."""

    async def asyncSetUp(self):
        self.scratch = TemporaryDirectory()
        self.addCleanup(self.scratch.cleanup)
        self.registry = FixtureRegistry()
        self.hass = FakeHass(self.scratch.name)
        with patch("custom_components.sonoff_device_hub.blueprint_journal.Store", MemoryStore):
            self.hub = BlueprintLifecycle(self.hass, self.registry, "0.1.1")
        self.hub.ha = FakeHAAdapter()
        await self.hub.journal.async_load()
        # The native save path includes the YAML suffix.
        self.target = (
            Path(self.scratch.name)
            / "blueprints/automation"
            / DEFAULT_EXTENSIONS_OWNER
            / f"{EXTENSION}.yaml"
        )

    async def test_import_plan_and_approve(self):
        """Native import confirms the owner path and source_url, then succeeds."""
        plan = await self.hub.async_plan(owner=OWNER, extension_id=EXTENSION, action="import")
        self.assertEqual(plan["action"], "import")
        self.assertEqual(plan["target"], f"{DEFAULT_EXTENSIONS_OWNER}/{EXTENSION}.yaml")
        self.assertTrue(plan["source_url"].startswith(
            f"https://github.com/{DEFAULT_EXTENSIONS_REPOSITORY}/blob/{DEFAULT_EXTENSIONS_REF}/"
        ))
        self.assertFalse(plan["exists"])
        result = await self.hub.async_approve(owner=OWNER, plan_id=plan["plan_id"], key="1" * 32)
        self.assertEqual(result["state"], "succeeded", result)
        status = await self.hub.async_status(OWNER, EXTENSION)
        self.assertFalse(status["imported"])
        self.target.parent.mkdir(parents=True)
        self.target.write_text(RAW, encoding="utf-8")
        status = await self.hub.async_status(OWNER, EXTENSION)
        self.assertTrue(status["imported"])
        self.assertEqual(status["path"], f"{DEFAULT_EXTENSIONS_OWNER}/{EXTENSION}.yaml")
        self.assertTrue(status["remove_in_settings"])

    async def test_remove_is_settings_only(self):
        """Hub refuses local deletes and points admins at Blueprint settings."""
        with self.assertRaisesRegex(LifecycleError, "^remove_in_settings$"):
            await self.hub.async_plan(owner=OWNER, extension_id=EXTENSION, action="remove")

    async def test_stale_catalog_and_permissions(self):
        """Changed catalog or lost permission cannot import."""
        plan = await self.hub.async_plan(owner=OWNER, extension_id=EXTENSION, action="import")
        self.registry.offline = True
        with self.assertRaisesRegex(LifecycleError, "^stale_catalog$"):
            await self.hub.async_approve(owner=OWNER, plan_id=plan["plan_id"], key="1" * 32)
        self.registry.offline = False
        self.registry.publish(2)
        with self.assertRaisesRegex(LifecycleError, "^plan_changed$"):
            await self.hub.async_approve(owner=OWNER, plan_id=plan["plan_id"], key="1" * 32)
        plan = await self.hub.async_plan(owner=OWNER, extension_id=EXTENSION, action="import")
        self.hass.allowed = False
        with self.assertRaisesRegex(LifecycleError, "^forbidden$"):
            await self.hub.async_approve(owner=OWNER, plan_id=plan["plan_id"], key="2" * 32)

    async def test_import_failure_is_reported(self):
        """Failed native import does not pretend success."""
        plan = await self.hub.async_plan(owner=OWNER, extension_id=EXTENSION, action="import")
        self.hub.ha.fail_import = True
        result = await self.hub.async_approve(owner=OWNER, plan_id=plan["plan_id"], key="1" * 32)
        self.assertEqual(result["state"], "failed")
        self.assertEqual(result["error"], "verification_failed")

    async def test_list_imported_under_owner_folder(self):
        """Presence listing scans GitHub-owner folder, not sonoff_device_hub/."""
        self.assertEqual(await self.hub.async_list_installed(OWNER), {"items": []})
        self.target.parent.mkdir(parents=True)
        self.target.write_text(RAW, encoding="utf-8")
        listed = await self.hub.async_list_installed(OWNER)
        self.assertEqual(listed["items"], [{"extension_id": EXTENSION, "imported": True}])
