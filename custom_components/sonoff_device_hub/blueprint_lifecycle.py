"""Plan and approve Hub-mediated native blueprint imports with SemVer status."""

from __future__ import annotations

import asyncio
from base64 import b64decode, b64encode
from dataclasses import dataclass
from functools import partial
from hashlib import sha256
from pathlib import Path
from time import monotonic
from uuid import uuid4

from homeassistant.core import HomeAssistant

from .blueprint_artifact import ArtifactError, blueprint_hub_version, verify_blueprint
from .blueprint_ha import BlueprintHA, BlueprintHAError
from .blueprint_journal import MAX_INSTALLED, BlueprintJournal, JournalError
from .extensions_source import SourceError
from .registry import Registry
from .registry_schema import (
    CatalogError, blueprint_id, blueprint_repo_path, catalog_blueprint_version,
    is_semver, semver_update_available,
)

_PLAN_TTL = 300
_PLAN_LIMIT = 100


class LifecycleError(ValueError):
    """A stable C2 error returned without user content or local paths."""


@dataclass(frozen=True)
class Plan:
    """Bind an admin, action, catalog revision and native target to a short TTL."""

    id: str
    owner: str
    extension_id: str
    action: str
    deadline: float
    revision: int | None
    source_url: str | None
    path: str
    exists: bool
    references: int
    previous: dict | None
    installed_version: str | None
    available_version: str | None


class BlueprintLifecycle:
    """Import, update, restore and remove curated blueprints through native HA APIs."""

    def __init__(self, hass: HomeAssistant, registry: Registry, app_version: str) -> None:
        self.hass = hass
        self.registry = registry
        self.app_version = app_version
        self.journal = BlueprintJournal(hass)
        self.ha = BlueprintHA(hass)
        self._plans: dict[str, Plan] = {}
        self._lock = asyncio.Lock()
        self._closed = False
        self._jobs: set[asyncio.Task] = set()
        self._journal_ready = False

    async def _ensure_journal(self) -> None:
        if not self._journal_ready:
            await self.journal.async_load()
            self._journal_ready = True

    def _native_path(self, extension_id: str) -> str:
        return f"{self.registry.source.blueprint_owner}/{extension_id}.yaml"

    def _blueprint_relative(self, extension_id: str) -> str:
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

    def _import_url(self, extension_id: str) -> str:
        relative = self._blueprint_relative(extension_id)
        try:
            return self.registry.source.blueprint_import_url(blueprint_repo_path(relative))
        except (CatalogError, SourceError) as error:
            raise LifecycleError("not_found") from error

    def _catalog_data(self) -> dict | None:
        current = self.registry.catalog
        return current.data if current else None

    def _available_version(self, extension_id: str) -> str | None:
        return catalog_blueprint_version(self._catalog_data(), extension_id)

    def _local_present(self, extension_id: str) -> bool:
        owner = self.registry.source.blueprint_owner
        base = Path(self.hass.config.config_dir) / "blueprints" / "automation" / owner / extension_id
        try:
            return (
                base.with_suffix(".yaml").is_file()
                or base.with_suffix(".yml").is_file()
                or base.is_file()
            )
        except OSError:
            return False

    def _read_local_version(self, extension_id: str) -> str | None:
        owner = self.registry.source.blueprint_owner
        root = Path(self.hass.config.config_dir) / "blueprints" / "automation" / owner
        for candidate in (
            root / f"{extension_id}.yaml",
            root / f"{extension_id}.yml",
            root / extension_id,
        ):
            try:
                if candidate.is_file():
                    return blueprint_hub_version(candidate.read_bytes())
            except OSError:
                continue
        return None

    def _installed_version(self, extension_id: str, record: dict | None) -> str | None:
        if record is not None:
            version = record.get("version")
            if isinstance(version, str) and is_semver(version):
                return version
        if self._local_present(extension_id):
            return self._read_local_version(extension_id)
        return None

    async def async_status(self, owner: str, extension_id: str) -> dict:
        del owner
        await self._ensure_journal()
        state = self.journal.state
        record = state["installed"].get(extension_id)
        # Filesystem SemVer reads must leave the event loop (HA blocks sync open).
        present, installed = await self.hass.async_add_executor_job(
            self._status_versions, extension_id, record,
        )
        imported = present or record is not None
        available = self._available_version(extension_id)
        try:
            source_url = self._import_url(extension_id)
        except LifecycleError:
            source_url = None
        path = self._native_path(extension_id) if imported else None
        pending = state["pending"]
        return {
            "imported": imported,
            "path": path,
            "source_url": source_url,
            "installed_version": installed,
            "available_version": available,
            "update_available": semver_update_available(installed, available),
            "remove_in_settings": False,
            "legacy_installed": imported and installed is not None and not is_semver(installed or ""),
            "recovery_required": pending is not None,
            "recovery_operation": (
                pending["operation_id"] if pending and pending["extension_id"] == extension_id else None
            ),
        }

    def _status_versions(
        self, extension_id: str, record: dict | None,
    ) -> tuple[bool, str | None]:
        """Return local presence and installed SemVer without touching the event loop."""
        return self._local_present(extension_id), self._installed_version(extension_id, record)

    async def async_list_installed(self, owner: str) -> dict:
        await self._ensure_journal()
        state = self.journal.state
        pending = state["pending"]
        identifiers = {extension_id for extension_id, record in state["installed"].items() if record}
        if pending and pending["owner"] == owner:
            identifiers.add(pending["extension_id"])
        items = []
        for extension_id in sorted(identifiers):
            record = state["installed"].get(extension_id)
            _, installed = await self.hass.async_add_executor_job(
                self._status_versions, extension_id, record,
            )
            items.append({
                "extension_id": extension_id,
                "imported": True,
                "installed_version": installed,
            })
        return {"items": items}

    async def async_plan(self, *, owner: str, extension_id: str, action: str) -> dict:
        """Prepare a Blueprint operation using the active catalog and local HA state."""
        async with self._lock:
            if self._closed:
                raise LifecycleError("not_ready")
            await self._ensure_journal()
            if action == "import":
                action = "install"
            if action in {"install", "update"} and getattr(self.registry, "catalog_file", None):
                raise LifecycleError("local_preview")
            if action not in {"install", "update", "restore", "remove"}:
                raise LifecycleError("invalid_request")
            state = self.journal.state
            await self.journal.async_clear_orphaned_pending()
            state = self.journal.state
            if state["pending"] is not None:
                raise LifecycleError("recovery_required")
            previous = state["installed"].get(extension_id)
            installed = self._installed_version(extension_id, previous)
            available = self._available_version(extension_id)
            present = self._local_present(extension_id)
            path = self._native_path(extension_id)
            # Remove/update consult references even when only the journal owns the stem.
            check_refs = present or action in {"remove", "update"}
            references = len(await self.ha.async_references(path)) if check_refs else 0
            active = len(self.ha.active_references(path)) if check_refs else 0
            if action == "install":
                if previous is not None or present:
                    raise LifecycleError("ownership_conflict")
                if len(state["installed"]) >= MAX_INSTALLED:
                    raise LifecycleError("target_limit")
                if references or active:
                    raise LifecycleError("blueprint_in_use")
            elif action == "update":
                if previous is None and not present:
                    raise LifecycleError("ownership_conflict")
                if not semver_update_available(installed, available):
                    raise LifecycleError("no_update")
            elif action == "restore":
                if previous is None or not previous.get("backup"):
                    raise LifecycleError("backup_unavailable")
            elif action == "remove":
                if previous is None and not present:
                    raise LifecycleError("ownership_conflict")
                if references or active:
                    raise LifecycleError("blueprint_in_use")
            # Local deletion only needs the target and its automation references.
            if action != "remove" and self.registry.status()["freshness"] != "fresh":
                raise LifecycleError("stale_catalog")
            source_url = None
            revision = None
            if action in {"install", "update"}:
                source_url = self._import_url(extension_id)
                revision = self.registry.catalog.data["revision"] if self.registry.catalog else None
            now = monotonic()
            self._plans = {key: entry for key, entry in self._plans.items() if entry.deadline > now}
            if len(self._plans) >= _PLAN_LIMIT:
                raise LifecycleError("plan_limit")
            plan = Plan(
                uuid4().hex, owner, extension_id, action, now + _PLAN_TTL, revision,
                source_url, path, present, references, previous, installed, available,
            )
            self._plans[plan.id] = plan
            label = available if action in {"install", "update"} else (
                previous["backup"]["version"] if action == "restore" and previous else installed
            )
            digest = previous["digest"] if previous else None
            return {
                "plan_id": plan.id,
                "action": action,
                "expires_in": _PLAN_TTL,
                "extension_id": extension_id,
                "target": path,
                "source_url": source_url,
                "exists": present,
                "references": references,
                "version": label,
                "sha256": digest,
                "reload_automations": bool(references and action in {"update", "restore"}),
            }

    async def async_approve(self, *, owner: str, plan_id: str, key: str) -> dict:
        if self._closed:
            raise LifecycleError("not_ready")
        job = self.hass.async_create_background_task(
            self._async_apply(owner, plan_id, key), "Device Hub Blueprint operation",
        )
        self._jobs.add(job)
        job.add_done_callback(self._jobs.discard)
        return await asyncio.shield(job)

    async def async_close(self) -> None:
        self._closed = True
        if self._jobs:
            await asyncio.wait(self._jobs)

    async def async_recover(self, *, owner: str, operation_id: str) -> dict:
        del owner, operation_id
        raise LifecycleError("not_found")

    async def _async_apply(self, owner: str, plan_id: str, key: str) -> dict:
        async with self._lock:
            await self._ensure_journal()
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
            user = await self.hass.auth.async_get_user(owner)
            if user is None or not user.is_admin or not user.is_active:
                raise LifecycleError("forbidden")
            if plan.action in {"install", "update"}:
                refresh = await self.registry.async_refresh()
                if refresh["freshness"] != "fresh":
                    raise LifecycleError("stale_catalog")
                # Online refresh is preferred; keep a still-fresh cache if github.com pin fails.
                if refresh["outcome"] not in {"updated", "unchanged"}:
                    if (
                        self.registry.catalog is None
                        or self.registry.catalog.data.get("revision") != plan.revision
                    ):
                        raise LifecycleError("stale_catalog")
                elif refresh["revision"] != plan.revision:
                    raise LifecycleError("plan_changed")
                live = self._available_version(plan.extension_id)
                if live != plan.available_version:
                    raise LifecycleError("plan_changed")
            if state["installed"].get(plan.extension_id) != plan.previous:
                raise LifecycleError("plan_changed")
            result = {
                "owner": owner, "key": key, "plan_id": plan.id, "operation_id": uuid4().hex,
                "action": plan.action, "state": "failed", "error": None,
            }
            self._plans.pop(plan.id, None)
            await self.journal.async_begin({
                **result, "extension_id": plan.extension_id, "previous": plan.previous,
                "before_content": None, "after_digest": None,
            })
            try:
                record = await self._execute(plan)
                result["state"] = "succeeded"
                await self.journal.async_finish(result, plan.extension_id, record)
            except BlueprintHAError as error:
                result["error"] = str(error)
                await self.journal.async_finish(result, plan.extension_id, plan.previous)
            except LifecycleError as error:
                result["error"] = str(error)
                await self.journal.async_finish(result, plan.extension_id, plan.previous)
            except (JournalError, ArtifactError):
                result.update(state="recovery_required", error="recovery_required")
                await self.journal.async_finish(result, plan.extension_id, plan.previous, retain=True)
            return self.public_result(result)

    async def _execute(self, plan: Plan) -> dict | None:
        path = plan.path
        previous = plan.previous
        if plan.action == "remove":
            if plan.exists:
                # A new or unloaded automation can reference the file after preflight.
                if await self.ha.async_references(path) or self.ha.active_references(path):
                    raise LifecycleError("blueprint_in_use")
                await self.ha.async_remove(path)
            return None
        if plan.action == "restore":
            backup = previous["backup"]
            raw = b64decode(backup["content"], validate=True)
            blueprint = await self.hass.async_add_executor_job(
                partial(verify_blueprint, raw, size=len(raw), digest=backup["digest"]),
            )
            if plan.references:
                await self.ha.async_validate_references(path, blueprint)
            await self.hass.async_add_executor_job(self._write_native_yaml, path, raw, plan.exists)
            await self.ha.async_verify(path, present=True, active=self.ha.active_references(path))
            return {"version": backup["version"], "digest": backup["digest"]}
        assert plan.source_url is not None
        previous_raw = await self._read_native_yaml(path) if plan.exists else None
        imported = await self.ha.async_import(plan.source_url, allow_override=plan.action == "update")
        raw = imported["raw_data"].encode("utf-8")
        digest = sha256(raw).hexdigest()
        version = blueprint_hub_version(raw) or plan.available_version or plan.installed_version
        if not isinstance(version, str) or not is_semver(version):
            raise LifecycleError("verification_failed")
        record = {"version": version, "digest": digest}
        if previous is not None and previous_raw is not None:
                record["backup"] = {
                    "version": previous.get("version") or plan.installed_version or version,
                    "digest": previous["digest"],
                    "content": b64encode(previous_raw).decode("ascii"),
                }
        return record

    def _write_native_yaml(self, path: str, raw: bytes, exists: bool) -> None:
        rel = Path(path)
        target = Path(self.hass.config.config_dir) / "blueprints" / "automation" / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        if exists and target.is_file():
            current = target.read_bytes()
            if sha256(current).hexdigest() == sha256(raw).hexdigest():
                return
        target.write_bytes(raw)

    async def _read_native_yaml(self, path: str) -> bytes | None:
        rel = Path(path)
        target = Path(self.hass.config.config_dir) / "blueprints" / "automation" / rel
        try:
            return target.read_bytes() if target.is_file() else None
        except OSError:
            return None

    @staticmethod
    def public_result(result: dict) -> dict:
        return {key: result[key] for key in ("operation_id", "action", "state", "error")}
