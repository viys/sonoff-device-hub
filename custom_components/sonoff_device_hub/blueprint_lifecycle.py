"""Plan, approve and verify one deterministic blueprint mutation at a time."""

import asyncio
from base64 import b64decode, b64encode
from dataclasses import dataclass
from functools import partial
from hashlib import sha256
from pathlib import Path
from time import monotonic
from uuid import uuid4

from homeassistant.core import HomeAssistant

from .blueprint_artifact import ArtifactError, check_blueprint_source, download_blueprint, verify_blueprint
from .blueprint_ha import BlueprintHA, BlueprintHAError
from .blueprint_journal import MAX_INSTALLED, BlueprintJournal, JournalError
from .blueprint_target import BlueprintTarget, TargetError
from .extensions_source import SourceError
from .registry import Registry
from .registry_schema import CatalogError, blueprint_id, blueprint_repo_path


_PLAN_TTL = 300
_PLAN_LIMIT = 100


class LifecycleError(ValueError):
    """A stable C2 error returned without user content or local paths."""


@dataclass(frozen=True)
class Plan:
    """Bind an admin, selected live artifact, revision and local target to a short TTL."""

    id: str
    owner: str
    extension_id: str
    action: str
    deadline: float
    revision: int | None
    release: dict | None
    previous: dict | None
    references: int


class BlueprintLifecycle:
    """Own C2 plans and serialize writes through HA and the durable journal."""

    def __init__(self, hass: HomeAssistant, registry: Registry, app_version: str) -> None:
        """Construct entry-owned state without registering endpoints or writing files."""
        self.hass = hass
        self.registry = registry
        self.app_version = app_version
        self.journal = BlueprintJournal(hass)
        self.ha = BlueprintHA(hass)
        self.fetch = download_blueprint
        self._plans: dict[str, Plan] = {}
        self._lock = asyncio.Lock()
        self._closed = False
        self._jobs: set[asyncio.Task] = set()

    def status(self, owner: str, extension_id: str) -> dict:
        """Expose no backup contents or other users' approval details."""
        state = self.journal.state
        record = state["installed"].get(extension_id)
        pending = state["pending"]
        return {
            "installed_version": record["version"] if record else None,
            "has_backup": bool(record and record.get("backup")),
            "recovery_required": pending is not None,
            "recovery_operation": (
                pending["operation_id"] if pending and pending["owner"] == owner
                and pending["extension_id"] == extension_id else None
            ),
        }

    def list_installed(self, owner: str) -> dict:
        """Return owned blueprints independently of remote catalog availability."""
        state = self.journal.state
        pending = state["pending"]
        identifiers = set(state["installed"])
        if pending and pending["owner"] == owner:
            identifiers.add(pending["extension_id"])
        return {"items": [
            {"extension_id": extension_id, "installed_version": state["installed"].get(extension_id, {}).get("version")}
            for extension_id in sorted(identifiers)
        ]}

    def _target(self, extension_id: str) -> BlueprintTarget:
        """Resolve the only resource this operation can mutate."""
        return BlueprintTarget(Path(self.hass.config.config_dir), extension_id)

    def _blueprint_relative(self, extension_id: str) -> str:
        """Resolve install id (YAML stem) to the catalog relative path under blueprints/."""
        snapshot = self.registry.catalog
        if snapshot is None:
            raise LifecycleError("stale_catalog")
        for device in snapshot.data["devices"]:
            for relative in device.get("blueprints", []) or []:
                try:
                    if blueprint_id(relative) == extension_id:
                        return relative
                except CatalogError:
                    continue
        raise LifecycleError("not_found")

    async def _async_resolve(self, extension_id: str) -> dict:
        """Fetch live YAML for a catalog blueprint and build a content release record."""
        relative = self._blueprint_relative(extension_id)
        try:
            source_path = blueprint_repo_path(relative)
        except CatalogError as error:
            raise LifecycleError("not_found") from error
        try:
            url = self.registry.source.blueprint_url(source_path)
            check_blueprint_source(url, source_path, self.registry.source)
        except (SourceError, ArtifactError) as error:
            raise LifecycleError(str(error) if str(error) else "unsafe_artifact_source") from error
        try:
            raw = await self.fetch(url, None, source_path, self.registry.source)
        except ArtifactError as error:
            raise LifecycleError(str(error) if str(error) else "artifact_unavailable") from error
        digest = sha256(raw).hexdigest()
        return {
            "extension_id": extension_id,
            "revision_kind": "content",
            "source_path": source_path,
            "artifact": {
                "format": "yaml",
                "domain": "automation",
                "sha256": digest,
                "size_bytes": len(raw),
                "url": url,
            },
        }

    async def _async_local(self, target: BlueprintTarget, record: dict | None) -> bytes | None:
        """Cross-check the file against durable ownership before every operation."""
        raw = await self.hass.async_add_executor_job(target.read)
        digest = record["digest"] if record is not None else None
        if (None if raw is None else sha256(raw).hexdigest()) != digest:
            raise LifecycleError("ownership_conflict")
        return raw

    async def async_plan(self, *, owner: str, extension_id: str, action: str) -> dict:
        """Show the exact version, existing references and restart-free native reload."""
        async with self._lock:
            if self._closed:
                raise LifecycleError("not_ready")
            state = self.journal.state
            if state["pending"] is not None:
                raise LifecycleError("recovery_required")
            target = self._target(extension_id)
            previous = state["installed"].get(extension_id)
            if action not in {"install", "update", "restore", "remove"}:
                raise LifecycleError("invalid_request")
            if (action == "install") != (previous is None):
                raise LifecycleError("ownership_conflict")
            if action == "install" and len(state["installed"]) >= MAX_INSTALLED:
                raise LifecycleError("target_limit")
            await self._async_local(target, previous)
            references = len(await self.ha.async_references(target.relative_path))
            if action in {"install", "remove"} and (references or self.ha.active_references(target.relative_path)):
                raise LifecycleError("blueprint_in_use")
            if action == "restore" and not previous.get("backup"):
                raise LifecycleError("backup_unavailable")
            release = await self._async_resolve(extension_id) if action in {"install", "update"} else None
            if action == "update":
                catalog_digest = release["artifact"]["sha256"]
                if catalog_digest == previous["digest"]:
                    raise LifecycleError("no_update")
            revision = self.registry.catalog.data["revision"] if release is not None else None
            now = monotonic()
            self._plans = {key: entry for key, entry in self._plans.items() if entry.deadline > now}
            if len(self._plans) >= _PLAN_LIMIT:
                raise LifecycleError("plan_limit")
            plan = Plan(uuid4().hex, owner, extension_id, action, now + _PLAN_TTL, revision, release, previous, references)
            self._plans[plan.id] = plan
            backup = previous.get("backup") if previous else None
            if release:
                label = release["artifact"]["sha256"]
                digest = release["artifact"]["sha256"]
            elif action == "restore":
                label = previous["version"]
                digest = backup["digest"] if backup else previous["digest"]
            else:
                label = previous["version"]
                digest = previous["digest"]
            return {
                "plan_id": plan.id, "action": action, "expires_in": _PLAN_TTL,
                "extension_id": extension_id, "target": target.relative_path, "references": references,
                "version": label,
                "sha256": digest,
                "reload_automations": bool(references and action in {"update", "restore"}),
            }

    async def async_approve(self, *, owner: str, plan_id: str, key: str) -> dict:
        """Complete one consented operation even if its websocket disconnects."""
        if self._closed:
            raise LifecycleError("not_ready")
        job = self.hass.async_create_background_task(self._async_apply(owner, plan_id, key), "Device Hub Blueprint operation")
        self._jobs.add(job)
        job.add_done_callback(self._jobs.discard)
        return await asyncio.shield(job)

    async def async_close(self) -> None:
        """Refuse new work and wait until any active journal has a safe checkpoint."""
        self._closed = True
        if self._jobs:
            await asyncio.wait(self._jobs)

    async def async_recover(self, *, owner: str, operation_id: str) -> dict:
        """Roll a durable pending mutation back to the last owned local bytes."""
        async with self._lock:
            pending = self.journal.state["pending"]
            if pending is None or pending["owner"] != owner or pending["operation_id"] != operation_id:
                raise LifecycleError("not_found")
            user = await self.hass.auth.async_get_user(owner)
            if user is None or not user.is_admin or not user.is_active:
                raise LifecycleError("forbidden")
            target = self._target(pending["extension_id"])
            raw = await self.hass.async_add_executor_job(target.read)
            actual_digest = sha256(raw).hexdigest() if raw is not None else None
            previous = pending["previous"]
            before_digest = previous["digest"] if previous else None
            active = self.ha.active_references(target.relative_path)
            if actual_digest != before_digest:
                if actual_digest != pending["after_digest"]:
                    raise LifecycleError("recovery_required")
                before = b64decode(pending["before_content"], validate=True) if previous else None
                if before is not None:
                    blueprint = await self.hass.async_add_executor_job(
                        partial(verify_blueprint, before, size=len(before), digest=before_digest),
                    )
                    await self.ha.async_validate_references(target.relative_path, blueprint)
                elif active or await self.ha.async_references(target.relative_path):
                    raise LifecycleError("blueprint_in_use")
                await self.hass.async_add_executor_job(partial(target.write, before, expected_sha256=actual_digest))
            await self._async_local(target, previous)
            await self.ha.async_verify(target.relative_path, present=previous is not None, active=active)
            result = {key: pending[key] for key in ("owner", "key", "plan_id", "operation_id", "action")}
            result.update(state="rolled_back", error=None)
            await self.journal.async_finish(result, pending["extension_id"], previous)
            return self.public_result(result)

    async def _async_apply(self, owner: str, plan_id: str, key: str) -> dict:
        """Serialize one approved plan against a fresh catalog and local ownership."""
        async with self._lock:
            state = self.journal.state
            for result in state["results"]:
                if result["owner"] == owner and result["key"] == key:
                    if result["plan_id"] != plan_id:
                        raise LifecycleError("idempotency_conflict")
                    return self.public_result(result)
            if state["pending"] is not None:
                raise LifecycleError("recovery_required")
            plan = self._plans.get(plan_id)
            if plan is None or plan.owner != owner or plan.deadline <= monotonic():
                raise LifecycleError("plan_expired")
            current_user = await self.hass.auth.async_get_user(owner)
            if current_user is None or not current_user.is_admin or not current_user.is_active:
                raise LifecycleError("forbidden")
            if plan.release is not None:
                status = await self.registry.async_refresh()
                if status["outcome"] not in {"updated", "unchanged"} or status["freshness"] != "fresh":
                    raise LifecycleError("stale_catalog")
                if status["revision"] != plan.revision:
                    raise LifecycleError("plan_changed")
                live = await self._async_resolve(plan.extension_id)
                if live["artifact"]["sha256"] != plan.release["artifact"]["sha256"]:
                    raise LifecycleError("plan_changed")
                plan = Plan(
                    plan.id, plan.owner, plan.extension_id, plan.action, plan.deadline,
                    plan.revision, live, plan.previous, plan.references,
                )
            if state["installed"].get(plan.extension_id) != plan.previous:
                raise LifecycleError("plan_changed")
            if plan.action == "install" and len(state["installed"]) >= MAX_INSTALLED:
                raise LifecycleError("target_limit")
            target = self._target(plan.extension_id)
            previous_bytes = await self._async_local(target, plan.previous)
            if plan.release:
                artifact = plan.release["artifact"]
                source_path = plan.release.get("source_path")
                url = artifact.get("url") or self.registry.source.blueprint_url(source_path)
                new_bytes = await self.fetch(
                    url, artifact["size_bytes"], source_path, self.registry.source,
                )
                new_record = {"version": artifact["sha256"], "digest": artifact["sha256"]}
            elif plan.action == "restore":
                backup = plan.previous["backup"]
                new_bytes = b64decode(backup["content"], validate=True)
                new_record = {"version": backup["version"], "digest": backup["digest"]}
            else:
                new_bytes = new_record = None
            if new_record and plan.previous:
                new_record["backup"] = {
                    "version": plan.previous["version"], "digest": plan.previous["digest"],
                    "content": b64encode(previous_bytes).decode("ascii"),
                }
            if new_bytes is not None:
                blueprint = await self.hass.async_add_executor_job(
                    partial(
                        verify_blueprint, new_bytes,
                        size=plan.release["artifact"]["size_bytes"] if plan.release else len(new_bytes),
                        digest=new_record["digest"],
                    ),
                )
                references = await self.ha.async_validate_references(target.relative_path, blueprint)
            else:
                references = len(await self.ha.async_references(target.relative_path))
            active = self.ha.active_references(target.relative_path)
            if references != plan.references or (plan.action in {"install", "remove"} and (references or active)):
                raise LifecycleError("plan_changed")
            if plan.deadline <= monotonic():
                raise LifecycleError("plan_expired")
            if plan.release and (self.registry.status()["freshness"] != "fresh"
                                 or self.registry.catalog.data["revision"] != plan.revision):
                raise LifecycleError("plan_changed")
            user = await self.hass.auth.async_get_user(owner)
            if user is None or not user.is_admin or not user.is_active:
                raise LifecycleError("forbidden")
            result = {
                "owner": owner, "key": key, "plan_id": plan.id, "operation_id": uuid4().hex,
                "action": plan.action, "state": "failed", "error": None,
            }
            await self.journal.async_begin({
                **result, "extension_id": plan.extension_id, "previous": plan.previous,
                "before_content": b64encode(previous_bytes).decode("ascii") if previous_bytes is not None else None,
                "after_digest": new_record["digest"] if new_record is not None else None,
            })
            self._plans.pop(plan.id, None)
            return await self._async_mutate(plan, target, result, new_record, new_bytes, previous_bytes, active)

    async def _async_mutate(self, plan, target, result, record, data, before, active) -> dict:
        """Commit a verified target or recover only when the observed file is known."""
        before_digest = plan.previous["digest"] if plan.previous else None
        after_digest = record["digest"] if record else None
        try:
            await self.hass.async_add_executor_job(partial(target.write, data, expected_sha256=before_digest))
            await self._async_local(target, record)
            await self.ha.async_verify(target.relative_path, present=data is not None, active=active)
            result["state"] = "succeeded"
            await self.journal.async_finish(result, plan.extension_id, record)
        except (TargetError, LifecycleError, BlueprintHAError, JournalError) as error:
            result["error"] = str(error)
            try:
                actual = await self.hass.async_add_executor_job(target.read)
                actual_digest = sha256(actual).hexdigest() if actual is not None else None
                if actual_digest == after_digest and after_digest != before_digest:
                    await self.hass.async_add_executor_job(partial(target.write, before, expected_sha256=after_digest))
                    await self._async_local(target, plan.previous)
                    await self.ha.async_verify(target.relative_path, present=before is not None, active=active)
                    result["state"] = "rolled_back"
                elif actual_digest == before_digest:
                    result["state"] = "failed"
                else:
                    raise LifecycleError("recovery_required")
                await self.journal.async_finish(result, plan.extension_id, plan.previous)
            except (TargetError, LifecycleError, BlueprintHAError, JournalError):
                result.update(state="recovery_required", error="recovery_required")
                await self.journal.async_finish(result, plan.extension_id, plan.previous, retain=True)
        return self.public_result(result)

    @staticmethod
    def public_result(result: dict) -> dict:
        """Return only operation state and identifiers intended for the admin UI."""
        return {key: result[key] for key in ("operation_id", "action", "state", "error")}
