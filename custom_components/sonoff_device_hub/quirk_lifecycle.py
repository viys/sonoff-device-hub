"""Plan and journal one reviewed native ZHA quirk transition at a time."""

from asyncio import Lock, shield
from base64 import b64decode, b64encode
from collections.abc import Callable
from copy import deepcopy
from dataclasses import dataclass
from hashlib import sha256
import json
from pathlib import Path
import re
from time import monotonic
from uuid import uuid4

from homeassistant.core import CoreState, HomeAssistant
from homeassistant.helpers.storage import Store

from .const import DOMAIN
from .quirk_config import ensure_zha_custom_quirks_path
from .quirk_file import QuirkFile
from .quirk_ha import QuirkObservation, require_no_conflict
from .quirk_preflight import (
    MAX_QUIRK_BYTES, QuirkPreflightError, QuirkTarget, check_zha_versions,
    configured_directory, verify_reviewed_quirk,
)
from .registry_schema import GIT_COMMIT, MAX_SEQUENCE, quirk_update_available

_DIGEST = re.compile(r"[0-9a-f]{64}")
_EXTENSION = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*")
_TOKEN = re.compile(r"[0-9a-f]{32}")
_ACTIONS = {"install", "update", "remove"}
_PLAN_LIFETIME = 300
_MAX_RECORDS = 16
# Model-global installs are not bound to a live HA device id.
GLOBAL_DEVICE_ID = "catalog"
_GLOBAL_FINGERPRINT = sha256(b"sonoff-device-hub:catalog-quirk").hexdigest()


@dataclass(frozen=True)
class ReviewedQuirk:
    """Carry independent review evidence and the complete paired-device target."""

    extension_id: str
    commit: str
    publication_sequence: int
    artifact_digest: str
    reviewed_digest: str
    size: int
    artifact: bytes
    target: QuirkTarget


@dataclass(frozen=True)
class ReviewedQuirkBinding:
    """Supply one reviewed artifact and its selected device to a loaded Hub entry."""

    lifecycle: "QuirkLifecycle"
    device_id: str
    candidate: ReviewedQuirk


@dataclass(frozen=True)
class _Plan:
    """Bind a single-use approval to the observed target and exact artifact."""

    owner: str
    device_id: str
    action: str
    extension_id: str
    observation: QuirkObservation
    candidate: ReviewedQuirk | None
    expires: float


def _fingerprint(target: QuirkTarget) -> str:
    """Bind persisted ownership to the exact observed firmware and endpoints."""
    fields = [target.manufacturer, target.model, sorted(target.firmware), [
        [endpoint.id, endpoint.profile_id, endpoint.device_type, sorted(endpoint.input_clusters),
         sorted(endpoint.output_clusters)] for endpoint in target.endpoints
    ]]
    return sha256(json.dumps(fields, separators=(",", ":")).encode()).hexdigest()


def _valid_record(record: object) -> bool:
    """Check persisted ownership and its exact rollback bytes before use."""
    fields = {"device_id", "directory", "digest", "bytes", "fingerprint"}
    if not isinstance(record, dict):
        return False
    if set(record) == fields | {"version"}:
        # Preserve legacy ownership and recovery without inferring a commit.
        revision_valid = isinstance(record["version"], str) and 0 < len(record["version"]) <= 64
    elif set(record) == fields | {"commit", "publication_sequence"}:
        revision_valid = (isinstance(record["commit"], str) and GIT_COMMIT.fullmatch(record["commit"])
                          and type(record["publication_sequence"]) is int
                          and 1 <= record["publication_sequence"] <= MAX_SEQUENCE)
    else:
        return False
    if not revision_valid or not all(isinstance(record[field], str) for field in fields) or not (
        re.fullmatch(r"[a-zA-Z0-9_-]{1,64}", record["device_id"])
        and _DIGEST.fullmatch(record["digest"])
        and _DIGEST.fullmatch(record["fingerprint"])
        and len(record["directory"]) <= 4096 and Path(record["directory"]).is_absolute()
        and len(record["bytes"]) <= (MAX_QUIRK_BYTES + 2) // 3 * 4
    ):
        return False
    try:
        raw = b64decode(record["bytes"], validate=True)
    except ValueError:
        return False
    return 0 < len(raw) <= MAX_QUIRK_BYTES and sha256(raw).hexdigest() == record["digest"]


def _valid_state(state: object) -> bool:
    """Reject incomplete or inconsistent journals without overwriting them."""
    if not isinstance(state, dict) or set(state) != {"installed", "pending"}:
        return False
    installed, pending = state["installed"], state["pending"]
    if not isinstance(installed, dict) or len(installed) > _MAX_RECORDS or not all(
        isinstance(key, str) and len(key) <= 129 and _EXTENSION.fullmatch(key) and _valid_record(record)
        for key, record in installed.items()
    ):
        return False
    if pending is None:
        return True
    if not isinstance(pending, dict) or set(pending) != {
        "id", "owner", "extension_id", "action", "before", "after", "state",
    }:
        return False
    key = pending["extension_id"]
    if not (
        isinstance(key, str) and len(key) <= 129 and _EXTENSION.fullmatch(key)
        and isinstance(pending["id"], str) and _TOKEN.fullmatch(pending["id"])
        and isinstance(pending["owner"], str) and 0 < len(pending["owner"]) <= 128
        and pending["action"] in ("install", "update", "remove")
        and pending["state"] in ("applying", "restart_required", "recovery_required",
                                 "rolling_back", "rollback_restart_required")
    ):
        return False
    before, after = pending["before"], pending["after"]
    if before != installed.get(key) or any(record is not None and not _valid_record(record) for record in (before, after)):
        return False
    if pending["action"] == "install":
        return before is None and after is not None
    if pending["action"] == "remove":
        return before is not None and after is None
    return (before is not None and after is not None and before["device_id"] == after["device_id"]
            and before["directory"] == after["directory"] and before["fingerprint"] == after["fingerprint"]
            and before["digest"] != after["digest"])


class QuirkLifecycle:
    """Only stage reviewed bytes. Native registration remains a separate step."""

    def __init__(
        self, hass: HomeAssistant, observe: Callable[[str], QuirkObservation], package_root: Path,
    ) -> None:
        """Own a bounded plan cache and an atomic, entry-independent HA store."""
        self.hass = hass
        self._observe = observe
        self._package_root = package_root
        self._store = Store(hass, 1, f"{DOMAIN}.quirk_lifecycle", private=True, atomic_writes=True,
                            serialize_in_event_loop=False)
        self._state: dict | None = None
        self._plans: dict[str, _Plan] = {}
        self._lock = Lock()

    async def async_load(self) -> None:
        """Confirm the native ABI and recover durable state without starting the radio."""
        await self.hass.async_add_executor_job(check_zha_versions)
        data = await self._store.async_load()
        if data is None:
            data = {"installed": {}, "pending": None}
        if not await self.hass.async_add_executor_job(_valid_state, data):
            raise QuirkPreflightError("journal_unavailable")
        self._state = data

    def _current(self) -> dict:
        """Block edits when the persisted journal has not been confirmed."""
        if self._state is None:
            raise QuirkPreflightError("journal_unavailable")
        return deepcopy(self._state)

    async def _save(self, state: dict) -> None:
        """Confirm HA Store persistence before moving any native file."""
        if self.hass.state is CoreState.stopping or not await self.hass.async_add_executor_job(_valid_state, state):
            raise QuirkPreflightError("journal_unavailable")
        try:
            await self._store.async_save(state)
            if await self._store.async_load() != state:
                raise QuirkPreflightError("journal_unavailable")
        except (OSError, ValueError, TypeError):
            # A failed read-back may follow a successful write. Force reloading the journal.
            self._state = None
            raise QuirkPreflightError("journal_unavailable") from None
        self._state = deepcopy(state)

    def status(self) -> dict:
        """Expose progress without paths, device identities or source code."""
        pending = self._current()["pending"]
        if pending is None:
            return {"state": "idle"}
        return {
            "operation_id": pending["id"], "extension_id": pending["extension_id"],
            "state": "recovery_required" if pending["state"] in ("applying", "rolling_back") else pending["state"],
        }

    def installed_record(self, extension_id: str) -> dict | None:
        """Return the journal install row for one extension id, if any."""
        return self._current()["installed"].get(extension_id)

    def describe(self, owner: str, binding: ReviewedQuirkBinding) -> dict:
        """Describe the selected artifact without exposing paths, code or another owner's token."""
        current = self._current()
        pending = current["pending"]
        candidate = binding.candidate
        # Ownership is per extension id (model-global); device_id is display context only.
        installed = current["installed"].get(candidate.extension_id)
        state, operation_id = "idle", None
        if pending is not None:
            if pending["extension_id"] == candidate.extension_id and pending["owner"] == owner:
                state = "recovery_required" if pending["state"] in ("applying", "rolling_back") else pending["state"]
                operation_id = pending["id"]
            else:
                state = "busy"
        pending_action = None
        if operation_id is not None and pending is not None and pending.get("extension_id") == candidate.extension_id:
            pending_action = pending.get("action")
        return {
            "extension_id": candidate.extension_id, "available_version": candidate.commit,
            "installed_version": (
                (installed.get("commit") or installed["version"]) if installed else None
            ),
            "legacy_installed": installed is not None and "commit" not in installed,
            "update_available": (
                installed is not None
                and quirk_update_available(
                    installed.get("publication_sequence"), installed["digest"],
                    candidate.publication_sequence, candidate.artifact_digest,
                )
            ),
            "state": state, "operation_id": operation_id, "pending_action": pending_action,
            "device_id": binding.device_id, "device_model": candidate.target.model,
        }

    async def _async_quirks_observation(
        self, device_id: str, candidate: ReviewedQuirk | None,
    ) -> QuirkObservation:
        """Live observe a device, or use the configured quirks directory for catalog installs."""
        if device_id == GLOBAL_DEVICE_ID:
            try:
                ensured = await self.hass.async_add_executor_job(ensure_zha_custom_quirks_path, self.hass)
            except QuirkPreflightError:
                raise
            if ensured.restart_required:
                raise QuirkPreflightError("quirks_restart_required")
            directory = await self.hass.async_add_executor_job(configured_directory, ensured.path)
            target = candidate.target if candidate is not None else QuirkTarget("", "", frozenset(), ())
            return QuirkObservation(target, str(directory), None, None)
        try:
            return self._observe(device_id)
        except QuirkPreflightError as error:
            if str(error) != "quirks_not_configured":
                raise
            ensured = await self.hass.async_add_executor_job(ensure_zha_custom_quirks_path, self.hass)
            if ensured.restart_required:
                raise QuirkPreflightError("quirks_restart_required") from None
            return self._observe(device_id)

    async def async_prepare(
        self, owner: str, device_id: str, action: str, extension_id: str, candidate: ReviewedQuirk | None,
    ) -> dict:
        """Capture an explicit operation for a model-global or device-scoped quirk."""
        if action not in _ACTIONS or (candidate is None) != (action == "remove") or (
            candidate is not None and candidate.extension_id != extension_id
        ):
            raise QuirkPreflightError("invalid_request")
        async with self._lock:
            state = self._current()
            if state["pending"] is not None:
                raise QuirkPreflightError("operation_pending")
            observation = await self._async_quirks_observation(device_id, candidate)
            plan = _Plan(owner, device_id, action, extension_id, observation, candidate, monotonic() + _PLAN_LIFETIME)
            before, after = await self.hass.async_add_executor_job(self._check_plan, plan, state["installed"])
            self._plans = {key: item for key, item in self._plans.items() if item.expires > monotonic()}
            if len(self._plans) >= 32:
                raise QuirkPreflightError("too_many_plans")
            key = uuid4().hex
            self._plans[key] = plan
            reviewed = after if after is not None else before
            assert reviewed is not None
            return {"plan_id": key, "action": action, "version": reviewed.get("commit") or reviewed["version"],
                    "sha256": reviewed["digest"], "restart_required": True}

    def _check_plan(self, plan: _Plan, installed: dict) -> tuple[dict | None, dict | None]:
        """Validate exact ownership, approved bytes, target and the existing registry."""
        before = installed.get(plan.extension_id)
        old = None
        global_install = plan.device_id == GLOBAL_DEVICE_ID
        if plan.action == "install" and len(installed) >= _MAX_RECORDS:
            raise QuirkPreflightError("too_many_installations")
        if (plan.action == "install") != (before is None):
            raise QuirkPreflightError("ownership_conflict")
        if before is not None:
            if before["directory"] != plan.observation.directory:
                raise QuirkPreflightError("target_changed")
            if not global_install and (
                before["device_id"] != plan.device_id
                or before["fingerprint"] != _fingerprint(plan.observation.target)
            ):
                raise QuirkPreflightError("target_changed")
            old = QuirkFile(Path(before["directory"]), plan.extension_id, before["digest"])
            if old.read() is None:
                raise QuirkPreflightError("ownership_conflict")
        require_no_conflict(plan.observation, self._package_root, old.path if old else None)
        candidate = plan.candidate
        if candidate is None:
            return before, None
        if not GIT_COMMIT.fullmatch(candidate.commit) or type(candidate.publication_sequence) is not int or not (
            1 <= candidate.publication_sequence <= MAX_SEQUENCE
        ):
            raise QuirkPreflightError("unreviewed_code")
        if before is not None:
            if "commit" not in before:
                raise QuirkPreflightError("legacy_revision")
            if candidate.commit == before["commit"] and candidate.artifact_digest != before["digest"]:
                raise QuirkPreflightError("version_conflict")
            if not quirk_update_available(before["publication_sequence"], before["digest"],
                                          candidate.publication_sequence, candidate.artifact_digest):
                raise QuirkPreflightError("no_update")
        if not global_install:
            candidate.target.verify(plan.observation.target)
        verify_reviewed_quirk(candidate.artifact, size=candidate.size, artifact_digest=candidate.artifact_digest,
                              reviewed_digest=candidate.reviewed_digest, target=candidate.target)
        file = QuirkFile(Path(plan.observation.directory), plan.extension_id, candidate.artifact_digest)
        if file.read() is not None:
            raise QuirkPreflightError("ownership_conflict")
        fingerprint = (
            _GLOBAL_FINGERPRINT if global_install else _fingerprint(plan.observation.target)
        )
        return before, {
            "device_id": GLOBAL_DEVICE_ID if global_install else plan.device_id,
            "directory": plan.observation.directory, "commit": candidate.commit,
            "publication_sequence": candidate.publication_sequence,
            "digest": candidate.artifact_digest, "bytes": b64encode(candidate.artifact).decode("ascii"),
            "fingerprint": fingerprint,
        }

    async def async_approve(self, owner: str, plan_id: str, *, binding: ReviewedQuirkBinding | None = None) -> dict:
        """Consume the original administrator's approval and journal before mutation."""
        # Do not let a disconnected request interrupt a durable file transition.
        task = self.hass.async_create_task(self._async_apply(owner, plan_id, binding))
        return await shield(task)

    async def _async_apply(self, owner: str, plan_id: str, binding: ReviewedQuirkBinding | None) -> dict:
        """Revalidate ownership and the exact native observation at approval time."""
        async with self._lock:
            plan = self._plans.get(plan_id)
            if plan is None or plan.owner != owner or plan.expires <= monotonic():
                raise QuirkPreflightError("invalid_plan")
            if binding is not None and (
                plan.device_id != binding.device_id or plan.extension_id != binding.candidate.extension_id
                or (plan.candidate is not None and plan.candidate != binding.candidate)
            ):
                raise QuirkPreflightError("invalid_plan")
            del self._plans[plan_id]
            state = self._current()
            if state["pending"] is not None:
                raise QuirkPreflightError("operation_pending")
            if plan.device_id != GLOBAL_DEVICE_ID and self._observe(plan.device_id) != plan.observation:
                raise QuirkPreflightError("target_changed")
            before, after = await self.hass.async_add_executor_job(self._check_plan, plan, state["installed"])
            pending = {"id": plan_id, "owner": owner, "extension_id": plan.extension_id, "action": plan.action,
                       "before": before, "after": after, "state": "applying"}
            state["pending"] = pending
            await self._save(state)
            try:
                await self.hass.async_add_executor_job(self._change, before, after, plan.extension_id)
            except QuirkPreflightError:
                pending["state"] = "recovery_required"
                await self._save(state)
                raise QuirkPreflightError("recovery_required") from None
            # Hub tracks the quirk file immediately. Do not gate UI on HA/ZHA reload.
            if after is None:
                state["installed"].pop(plan.extension_id, None)
            else:
                state["installed"][plan.extension_id] = after
            state["pending"] = None
            await self._save(state)
            return self.status()

    @staticmethod
    def _change(before: dict | None, after: dict | None, extension_id: str) -> None:
        """Move only known files, retaining rollback bytes in the journal."""
        if before is not None:
            source = QuirkFile(Path(before["directory"]), extension_id, before["digest"])
            source.retire()
        if after is not None:
            target = QuirkFile(Path(after["directory"]), extension_id, after["digest"])
            target.publish(b64decode(after["bytes"], validate=True))

    async def async_verify(self, owner: str, operation_id: str) -> dict:
        """Finish only after native selection agrees with the recorded operation."""
        async with self._lock:
            state = self._current()
            pending = state["pending"]
            if pending is None or pending["owner"] != owner or pending["id"] != operation_id or pending["state"] not in (
                "restart_required", "rollback_restart_required",
            ):
                raise QuirkPreflightError("invalid_operation")
            before, after = pending["before"], pending["after"]
            desired, displaced = (before, after) if pending["state"] == "rollback_restart_required" else (after, before)
            record = before or after
            observation = self._observe(record["device_id"])
            if observation.directory != record["directory"] or _fingerprint(observation.target) != record["fingerprint"]:
                raise QuirkPreflightError("target_changed")
            await self.hass.async_add_executor_job(self._verify, pending["extension_id"], desired, displaced, observation)
            if desired is None:
                state["installed"].pop(pending["extension_id"], None)
            else:
                state["installed"][pending["extension_id"]] = desired
            state["pending"] = None
            await self._save(state)
            return {"state": "verified"}

    async def async_settle_after_restart(self) -> bool:
        """Clear leftover restart_required journals from older Hub builds without waiting on ZHA."""
        return await self._async_finalize_restart_pending()

    async def async_auto_verify(self, owner: str, binding: ReviewedQuirkBinding) -> dict:
        """Drop legacy restart gates, then describe from the install journal."""
        await self._async_finalize_restart_pending()
        return self.describe(owner, binding)

    async def _async_finalize_restart_pending(self) -> bool:
        """Apply the journaled file result and clear restart_required / rollback_restart_required."""
        async with self._lock:
            state = self._current()
            pending = state["pending"]
            if pending is None or pending["state"] not in {"restart_required", "rollback_restart_required"}:
                return False
            before, after = pending["before"], pending["after"]
            desired = before if pending["state"] == "rollback_restart_required" else after
            if desired is None:
                state["installed"].pop(pending["extension_id"], None)
            else:
                state["installed"][pending["extension_id"]] = desired
            state["pending"] = None
            await self._save(state)
            return True

    @staticmethod
    def _verify(extension_id: str, desired: dict | None, displaced: dict | None, observation: QuirkObservation) -> None:
        """Check Hub-owned files and that ZHA is not still applying the displaced Hub quirk."""
        displaced_path = None
        if displaced is not None:
            old = QuirkFile(Path(displaced["directory"]), extension_id, displaced["digest"])
            if old.read() is not None:
                raise QuirkPreflightError("verification_pending")
            displaced_path = str(old.path)
        if desired is None:
            # Removal only needs the Hub file gone and unloaded — another quirk may still match.
            if displaced_path is not None and (
                observation.selected_source == displaced_path or observation.active_source == displaced_path
            ):
                raise QuirkPreflightError("verification_pending")
            return
        file = QuirkFile(Path(desired["directory"]), extension_id, desired["digest"])
        if (file.read() is None or observation.selected_source != str(file.path)
                or observation.active_source != str(file.path)):
            raise QuirkPreflightError("verification_pending")

    async def async_rollback(self, owner: str, operation_id: str) -> dict:
        """Explicitly restore a known previous file and wait for native verification."""
        return await shield(self.hass.async_create_task(self._async_restore(owner, operation_id)))

    async def _async_restore(self, owner: str, operation_id: str) -> dict:
        """Leave unknown bytes untouched when a publish could not be confirmed."""
        async with self._lock:
            state = self._current()
            pending = state["pending"]
            if pending is None or pending["owner"] != owner or pending["id"] != operation_id or pending["state"] not in (
                "applying", "restart_required", "recovery_required", "rolling_back",
            ):
                raise QuirkPreflightError("invalid_operation")
            record = pending["before"] or pending["after"]
            observation = self._observe(record["device_id"])
            if observation.directory != record["directory"] or _fingerprint(observation.target) != record["fingerprint"]:
                raise QuirkPreflightError("target_changed")
            remove_confirmed = pending["state"] in ("restart_required", "rolling_back")
            if remove_confirmed:
                pending["state"] = "rolling_back"
                await self._save(state)
            await self.hass.async_add_executor_job(
                self._restore, pending["extension_id"], pending["before"], pending["after"], remove_confirmed,
            )
            pending["state"] = "rollback_restart_required"
            await self._save(state)
            return self.status()

    @staticmethod
    def _restore(extension_id: str, before: dict | None, after: dict | None, remove_confirmed: bool) -> None:
        """Reconcile only known files and never adopt a possible concurrent creation."""
        if after is not None:
            target = QuirkFile(Path(after["directory"]), extension_id, after["digest"])
            if target.read() is not None:
                if not remove_confirmed:
                    raise QuirkPreflightError("ownership_conflict")
                target.retire()
        if before is not None:
            source = QuirkFile(Path(before["directory"]), extension_id, before["digest"])
            if source.read() is None:
                source.publish(b64decode(before["bytes"], validate=True))
