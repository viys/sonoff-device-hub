"""Exercise C2 planning and recovery around real filesystem writes."""

import asyncio
from copy import deepcopy
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from custom_components.sonoff_device_hub.blueprint_artifact import ArtifactError
from custom_components.sonoff_device_hub.blueprint_ha import BlueprintHAError
from custom_components.sonoff_device_hub.blueprint_journal import JournalError
from custom_components.sonoff_device_hub.blueprint_lifecycle import BlueprintLifecycle, LifecycleError


EXTENSION = "test-sonoff.c2-automation"
OWNER = "a" * 32
FIXTURES = Path(__file__).resolve().parents[2] / "sonoff-device-hub-extensions/tests/fixtures/blueprints"


class MemoryStore:
    """Provide deterministic HA Store reads and writes for fault injection."""

    def __init__(self, *_args, **_kwargs):
        """Keep the fake persisted state separate from the live state object."""
        self.data = None
        self.ignore_next = False

    async def async_load(self):
        """Return separate data as a disk read would."""
        return deepcopy(self.data)

    async def async_save(self, payload):
        """Simulate a swallowed HA write failure when requested."""
        if self.ignore_next:
            self.ignore_next = False
            return
        self.data = deepcopy(payload)


class FakeHass:
    """Provide executor, task and native user lookup interfaces to the C2 service."""

    def __init__(self, root):
        """Keep every file inside the disposable path."""
        self.config = SimpleNamespace(config_dir=root)
        self.state = None
        self.auth = SimpleNamespace(async_get_user=self.user)
        self.allowed = True

    async def user(self, _user):
        """Allow the tests to revoke approval before applying."""
        return SimpleNamespace(is_admin=self.allowed, is_active=True)

    async def async_add_executor_job(self, target, *args):
        """Run real filesystem and parser operations away from the event loop."""
        return await asyncio.get_running_loop().run_in_executor(None, target, *args)

    def async_create_background_task(self, coro, name):
        """Create an operation task with its scope-specific name."""
        return asyncio.create_task(coro, name=name)


class FakeHAAdapter:
    """Inject configured references, active references and reload failures."""

    references = 0
    fail_next = False

    async def async_references(self, _path):
        """Count references even when they are not active."""
        return [{}] * self.references

    async def async_validate_references(self, _path, _blueprint):
        """Return the count after the fake validator accepts the candidate."""
        return self.references

    def active_references(self, _path):
        """Supply an active reference where the fixture expects a reload."""
        return frozenset({"automation.synthetic"} if self.references else set())

    async def async_verify(self, _path, *, present, active):
        """Inject one native verification failure after a write."""
        if self.fail_next:
            self.fail_next = False
            raise BlueprintHAError("verification_failed")


class FixtureRegistry:
    """Keep a valid pinned catalog and simulate offline/stale approval."""

    def __init__(self):
        """Open only locally authored inert fixture YAML."""
        self.offline = False
        self.publish(1)

    def publish(self, revision):
        """Expose a new immutable content release and unchanged app build."""
        from custom_components.sonoff_device_hub.extensions_source import ExtensionsSource

        self.source = ExtensionsSource("viys/sonoff-device-hub-extensions", "master")
        self.raw = (FIXTURES / f"v{revision}.yaml").read_bytes()
        source_path = f"blueprints/automation/sonoff/fixture-v{revision}.yaml"
        digest = sha256(self.raw).hexdigest()
        self.catalog = SimpleNamespace(data={
            "revision": revision, "extensions": [{"id": EXTENSION, "publisher_id": "test-sonoff", "type": "blueprint"}],
            "publishers": [{"id": "test-sonoff", "trust": "curated"}], "revocations": [],
            "releases": [{
                "extension_id": EXTENSION,
                "revision_kind": "content",
                "publication_sequence": revision,
                "source_path": source_path,
                "compatibility": {},
                "artifact": {
                    "sha256": digest,
                    "size_bytes": len(self.raw),
                    "format": "yaml",
                    "domain": "automation",
                },
            }],
        })

    def status(self):
        """Report a refresh attempt that either succeeds or is explicitly offline."""
        return {"outcome": "error" if self.offline else "unchanged",
                "freshness": "stale" if self.offline else "fresh", "revision": self.catalog.data["revision"]}

    async def async_refresh(self):
        """Avoid network access while exercising the online-validation outcome."""
        return self.status()

    async def fetch(self, *_args):
        """Return the fixture corresponding to the verified catalog revision."""
        return self.raw


class LifecycleTests(unittest.IsolatedAsyncioTestCase):
    """Verify C2 side effects, stale plans, idempotency and recovery checkpoints."""

    async def asyncSetUp(self):
        """Create the actual lifecycle and real target within a temporary directory."""
        self.scratch = TemporaryDirectory()
        self.addCleanup(self.scratch.cleanup)
        self.registry = FixtureRegistry()
        self.hass = FakeHass(self.scratch.name)
        with patch("custom_components.sonoff_device_hub.blueprint_journal.Store", MemoryStore):
            self.hub = BlueprintLifecycle(self.hass, self.registry, "0.1.1")
        self.hub.ha = FakeHAAdapter()
        self.hub.fetch = self.registry.fetch
        await self.hub.journal.async_load()
        self.target = Path(self.scratch.name) / "blueprints/automation/sonoff_device_hub" / (EXTENSION + ".yaml")

    async def plan(self, action):
        """Create a plan as the selected synthetic administrator."""
        return await self.hub.async_plan(owner=OWNER, extension_id=EXTENSION, action=action)

    async def approve(self, plan, key):
        """Approve that exact plan with a fresh or deliberately reused key."""
        return await self.hub.async_approve(owner=OWNER, plan_id=plan["plan_id"], key=key * 32)

    async def test_install_update_restore_remove(self):
        """Keep ownership and raw bytes exact across the supported lifecycle."""
        install = await self.plan("install")
        self.assertFalse(self.target.exists())
        first, duplicate = await asyncio.gather(self.approve(install, "1"), self.approve(install, "1"))
        self.assertEqual(first["state"], "succeeded")
        self.assertEqual(duplicate, first)
        self.assertEqual(await self.approve(install, "1"), first)
        self.hub.ha.references = 1
        self.registry.publish(2)
        update = await self.plan("update")
        self.assertTrue(update["reload_automations"])
        with self.assertRaisesRegex(LifecycleError, "^idempotency_conflict$"):
            await self.approve(update, "1")
        self.assertEqual((await self.approve(update, "2"))["state"], "succeeded")
        self.assertEqual(self.target.read_bytes(), (FIXTURES / "v2.yaml").read_bytes())
        with self.assertRaisesRegex(LifecycleError, "^blueprint_in_use$"):
            await self.plan("remove")
        self.assertEqual((await self.approve(await self.plan("restore"), "3"))["state"], "succeeded")
        self.assertEqual(self.target.read_bytes(), (FIXTURES / "v1.yaml").read_bytes())
        self.hub.ha.references = 0
        self.assertEqual((await self.approve(await self.plan("remove"), "4"))["state"], "succeeded")
        self.assertFalse(self.target.exists())

    async def test_refresh_and_permissions_are_rechecked(self):
        """Changed catalog, offline status, or lost permission cannot write a file."""
        plan = await self.plan("install")
        self.registry.offline = True
        with self.assertRaisesRegex(LifecycleError, "^stale_catalog$"):
            await self.approve(plan, "1")
        self.registry.offline = False
        self.registry.publish(2)
        with self.assertRaisesRegex(LifecycleError, "^plan_changed$"):
            await self.approve(plan, "1")
        plan = await self.plan("install")
        self.hass.allowed = False
        with self.assertRaisesRegex(LifecycleError, "^forbidden$"):
            await self.approve(plan, "2")
        self.assertFalse(self.target.exists())

    async def test_native_failure_rolls_back(self):
        """No failed native verification leaves a new blueprint reported as installed."""
        self.hub.ha.fail_next = True
        result = await self.approve(await self.plan("install"), "1")
        self.assertEqual(result["state"], "rolled_back")
        self.assertFalse(self.target.exists())
        self.assertIsNone(self.hub.status(OWNER, EXTENSION)["installed_version"])

    async def test_failed_journal_does_not_write(self):
        """Do not change the target if HA cannot persist the prepared record."""
        self.hub.journal._store.ignore_next = True
        with self.assertRaisesRegex(JournalError, "^journal_unavailable$"):
            await self.approve(await self.plan("install"), "1")
        self.assertFalse(self.target.exists())

    async def test_hash_mismatch_does_not_write(self):
        """Downloaded bytes must match before the journal or target can change."""
        async def changed(*_args):
            """Return wrong bytes with the otherwise correct length."""
            return b"z" + self.registry.raw[1:]

        self.hub.fetch = changed
        with self.assertRaisesRegex(ArtifactError, "^hash_mismatch$"):
            await self.approve(await self.plan("install"), "1")
        self.assertFalse(self.target.exists())
        self.assertIsNone(self.hub.journal.state["pending"])

    async def test_interrupted_write_never_overwrites_unknown_bytes(self):
        """Resume only a persisted operation with a known before or after digest."""
        intent = {
            "owner": OWNER, "key": "1" * 32, "plan_id": "2" * 32, "operation_id": "3" * 32,
            "action": "install", "extension_id": EXTENSION, "previous": None, "before_content": None,
            "after_digest": sha256(self.registry.raw).hexdigest(),
        }
        await self.hub.journal.async_begin(intent)
        self.target.parent.mkdir(parents=True)
        self.target.write_bytes(b"foreign data")
        await self.hub.journal.async_load()
        with self.assertRaisesRegex(LifecycleError, "^recovery_required$"):
            await self.hub.async_recover(owner=OWNER, operation_id=intent["operation_id"])
        self.assertEqual(self.target.read_bytes(), b"foreign data")
        self.target.write_bytes(self.registry.raw)
        self.assertEqual(
            (await self.hub.async_recover(owner=OWNER, operation_id=intent["operation_id"]))["state"], "rolled_back",
        )
        self.assertFalse(self.target.exists())
