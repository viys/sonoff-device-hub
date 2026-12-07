"""Exercise durable C3 transitions with native filesystem operations."""

import asyncio
from copy import deepcopy
from dataclasses import replace
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from custom_components.sonoff_device_hub.quirk_file import QuirkFile
from custom_components.sonoff_device_hub.quirk_ha import QuirkObservation
from custom_components.sonoff_device_hub.quirk_lifecycle import QuirkLifecycle, ReviewedQuirk, ReviewedQuirkBinding
from custom_components.sonoff_device_hub.quirk_preflight import EndpointEvidence, QuirkPreflightError, QuirkTarget

TARGET = QuirkTarget("SONOFF", "C3-FIXTURE", frozenset({1}), (
    EndpointEvidence(1, 260, 0, frozenset({0}), frozenset({25})),
))
EXTENSION = "test-sonoff.c3-inert"


class TestHost:
    """Keep state in memory and use real worker-thread filesystem calls."""

    state = None

    def __init__(self):
        """Keep each isolated test's journal independent."""
        self.persisted = None
        self.drop_next = False

    async def async_add_executor_job(self, target, *args):
        """Execute the synchronous preflight and file routines."""
        return await asyncio.to_thread(target, *args)

    def async_create_task(self, operation):
        """Schedule a file transition independently of the caller."""
        return asyncio.create_task(operation)

    async def async_save(self, state):
        """Simulate HA Store and an optionally failed write."""
        if self.drop_next:
            self.drop_next = False
            return
        self.persisted = deepcopy(state)

    async def async_load(self):
        """Read the confirmed durable copy."""
        return deepcopy(self.persisted)


def candidate(sequence):
    """Make a separately review-pinned and inert synthetic artifact."""
    raw = ('from zhaquirks.builder import QuirkBuilder\n'
           'QuirkBuilder("SONOFF", "C3-FIXTURE").add_to_registry()\n'
           f'FIXTURE = {sequence}\n').encode()
    digest = sha256(raw).hexdigest()
    return ReviewedQuirk(EXTENSION, f"{sequence:x}" * 40, sequence, digest, digest, len(raw), raw, TARGET)


class QuirkLifecycleTests(unittest.IsolatedAsyncioTestCase):
    """Prove approval, restart evidence, ownership and recovery boundaries."""

    async def asyncSetUp(self):
        """Set up an isolated native directory and a fresh loading state."""
        work = TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.directory = Path(work.name)
        self.host = TestHost()
        self.observation = QuirkObservation(TARGET, str(self.directory), None)
        self.manager = await self.reload()

    async def reload(self):
        """Recreate the manager using the same private store."""
        with patch("custom_components.sonoff_device_hub.quirk_lifecycle.Store", return_value=self.host):
            manager = QuirkLifecycle(self.host, lambda _: self.observation, self.directory / "built-in")
        await manager.async_load()
        return manager

    def path(self, item):
        """Look up the exact managed filename for fixture assertions."""
        return QuirkFile(self.directory, EXTENSION, item.artifact_digest).path

    async def stage(self, action, item=None):
        """Prepare and explicitly approve one operation as the same administrator."""
        plan = await self.manager.async_prepare("owner", "device", action, EXTENSION, item)
        reply = await self.manager.async_approve("owner", plan["plan_id"])
        self.assertEqual(reply["state"], "restart_required")
        return reply["operation_id"]

    def activate(self, item):
        """Simulate the native adapter observing a newly resolved device."""
        path = str(self.path(item)) if item else None
        self.observation = replace(self.observation, selected_source=path, active_source=path)

    async def test_install_update_rollback_and_remove(self):
        """Keep a known prior file through update rollback and verify after reload."""
        first, second = candidate(1), candidate(2)
        operation = await self.stage("install", first)
        self.assertEqual(self.path(first).read_bytes(), first.artifact)
        self.manager = await self.reload()
        # Selection alone must never count as native activation.
        self.observation = replace(self.observation, selected_source=str(self.path(first)))
        with self.assertRaisesRegex(QuirkPreflightError, "^verification_pending$"):
            await self.manager.async_verify("owner", operation)
        with self.assertRaisesRegex(QuirkPreflightError, "^invalid_operation$"):
            await self.manager.async_verify("another", operation)
        self.activate(first)
        self.assertEqual(await self.manager.async_verify("owner", operation), {"state": "verified"})
        operation = await self.stage("update", second)
        self.assertFalse(self.path(first).exists())
        self.activate(second)
        self.assertEqual((await self.manager.async_rollback("owner", operation))["state"], "rollback_restart_required")
        self.assertEqual(self.path(first).read_bytes(), first.artifact)
        self.assertFalse(self.path(second).exists())
        with self.assertRaisesRegex(QuirkPreflightError, "^verification_pending$"):
            await self.manager.async_verify("owner", operation)
        self.activate(first)
        await self.manager.async_verify("owner", operation)
        operation = await self.stage("remove")
        with self.assertRaisesRegex(QuirkPreflightError, "^verification_pending$"):
            await self.manager.async_verify("owner", operation)
        self.activate(None)
        await self.manager.async_verify("owner", operation)
        self.assertEqual(self.host.persisted, {"installed": {}, "pending": None})

    async def test_write_ahead_journal_and_target_change(self):
        """Reject an unconfirmed journal write and observations changed since approval."""
        item = candidate(1)
        plan = await self.manager.async_prepare("owner", "device", "install", EXTENSION, item)
        self.observation = replace(self.observation, target=replace(TARGET, firmware=frozenset({2})))
        with self.assertRaisesRegex(QuirkPreflightError, "^target_changed$"):
            await self.manager.async_approve("owner", plan["plan_id"])
        self.observation = replace(self.observation, target=TARGET)
        plan = await self.manager.async_prepare("owner", "device", "install", EXTENSION, item)
        self.host.drop_next = True
        with self.assertRaisesRegex(QuirkPreflightError, "^journal_unavailable$"):
            await self.manager.async_approve("owner", plan["plan_id"])
        self.assertFalse(self.path(item).exists())

    async def test_unsupported_native_version_keeps_journal_and_files_untouched(self):
        """Reject workflows before replaying state on an unverified native ABI."""
        item = candidate(1)
        await self.stage("install", item)
        saved = self.host.persisted
        with patch("custom_components.sonoff_device_hub.quirk_preflight.version", return_value="0.0.0"):
            with self.assertRaisesRegex(QuirkPreflightError, "^unsupported_zha_version$"):
                await self.reload()
        self.assertEqual(self.host.persisted, saved)
        self.assertEqual(self.path(item).read_bytes(), item.artifact)

    async def test_hub_approval_is_bound_to_the_loaded_review_and_device(self):
        """A reused approval cannot escape the currently reviewed Hub binding."""
        first, second = candidate(1), candidate(2)
        plan = await self.manager.async_prepare("owner", "device", "install", EXTENSION, first)
        for device, item in (("other-device", first), ("device", second)):
            other = ReviewedQuirkBinding(self.manager, device, item)
            with self.assertRaisesRegex(QuirkPreflightError, "^invalid_plan$"):
                await self.manager.async_approve("owner", plan["plan_id"], binding=other)
        self.assertFalse(self.path(first).exists())
        accepted = ReviewedQuirkBinding(self.manager, "device", first)
        await self.manager.async_approve("owner", plan["plan_id"], binding=accepted)
        self.assertEqual(self.manager.describe("owner", accepted)["operation_id"], plan["plan_id"])
        self.assertIsNone(self.manager.describe("other-admin", accepted)["operation_id"])

    async def test_update_rejects_changed_bytes_at_the_installed_version(self):
        """Keep the installed bytes when a reused release version points at a different digest."""
        first = candidate(1)
        operation = await self.stage("install", first)
        self.activate(first)
        await self.manager.async_verify("owner", operation)
        changed = replace(candidate(2), commit=first.commit)
        with self.assertRaisesRegex(QuirkPreflightError, "^version_conflict$"):
            await self.manager.async_prepare("owner", "device", "update", EXTENSION, changed)
        self.assertEqual(self.path(first).read_bytes(), first.artifact)

    async def test_interrupted_update_will_not_remove_unconfirmed_destination(self):
        """Recover after a publish collision without deleting a competing file."""
        first, second = candidate(1), candidate(2)
        operation = await self.stage("install", first)
        self.activate(first)
        await self.manager.async_verify("owner", operation)
        plan = await self.manager.async_prepare("owner", "device", "update", EXTENSION, second)
        original = QuirkFile.publish

        def collide(file, payload):
            """Inject a matching competitor after the preflight and journal write."""
            if file.digest == second.artifact_digest:
                file.path.write_bytes(payload)
            return original(file, payload)

        with patch.object(QuirkFile, "publish", collide), self.assertRaisesRegex(QuirkPreflightError, "^recovery_required$"):
            await self.manager.async_approve("owner", plan["plan_id"])
        self.manager = await self.reload()
        with self.assertRaisesRegex(QuirkPreflightError, "^ownership_conflict$"):
            await self.manager.async_rollback("owner", plan["plan_id"])
        self.assertEqual(self.path(second).read_bytes(), second.artifact)

    async def test_legacy_record_retains_ownership_without_inventing_commit(self):
        """Allow verified removal and rollback of an old installed label."""
        item = candidate(1)
        operation = await self.stage("install", item)
        self.activate(item)
        await self.manager.async_verify("owner", operation)
        legacy = self.host.persisted["installed"][EXTENSION]
        legacy.pop("commit")
        legacy.pop("publication_sequence")
        legacy["version"] = "1.1.0"
        self.manager = await self.reload()
        binding = ReviewedQuirkBinding(self.manager, "device", candidate(2))
        status = self.manager.describe("owner", binding)
        self.assertTrue(status["legacy_installed"])
        self.assertFalse(status["update_available"])
        self.assertEqual(status["installed_version"], "1.1.0")
        with self.assertRaisesRegex(QuirkPreflightError, "^legacy_revision$"):
            await self.manager.async_prepare("owner", "device", "update", EXTENSION, binding.candidate)
        operation = await self.stage("remove")
        await self.manager.async_rollback("owner", operation)
        await self.manager.async_verify("owner", operation)
        self.assertEqual(self.path(item).read_bytes(), item.artifact)
        self.assertEqual(self.host.persisted["installed"][EXTENSION], legacy)

    async def test_new_commit_with_equal_bytes_does_not_offer_update(self):
        """Keep the installed file when a PR commit changes only unrelated content."""
        item = candidate(1)
        operation = await self.stage("install", item)
        self.activate(item)
        await self.manager.async_verify("owner", operation)
        same_bytes = replace(item, commit="b" * 40, publication_sequence=2)
        binding = ReviewedQuirkBinding(self.manager, "device", same_bytes)
        self.assertFalse(self.manager.describe("owner", binding)["update_available"])
        with self.assertRaisesRegex(QuirkPreflightError, "^no_update$"):
            await self.manager.async_prepare("owner", "device", "update", EXTENSION, same_bytes)
        self.assertEqual(self.path(item).read_bytes(), item.artifact)
