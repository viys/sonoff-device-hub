"""Plan and approve Hub-mediated native blueprint imports (代导入)."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass
from hashlib import sha256
from pathlib import Path
from time import monotonic
from uuid import uuid4

from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError

from .blueprint_ha import BlueprintHA, BlueprintHAError
from .blueprint_journal import BlueprintJournal
from .extensions_source import SourceError
from .registry import Registry
from .registry_schema import CatalogError, blueprint_id, blueprint_repo_path


_PLAN_TTL = 300
_PLAN_LIMIT = 100


class LifecycleError(ValueError):
    """A stable C2 error returned without user content or local paths."""


@dataclass(frozen=True)
class Plan:
    """Bind an admin and import URL to a short TTL confirmation."""

    id: str
    owner: str
    extension_id: str
    action: str
    deadline: float
    revision: int | None
    source_url: str
    path: str
    exists: bool
    references: int
    digest: str


class BlueprintLifecycle:
    """Import curated blueprints through HA's native URL import path."""

    def __init__(self, hass: HomeAssistant, registry: Registry, app_version: str) -> None:
        """Construct entry-owned state without registering endpoints or writing files."""
        self.hass = hass
        self.registry = registry
        self.app_version = app_version
        # Journal is retained only so existing storage loads cleanly; imports do not mutate it.
        self.journal = BlueprintJournal(hass)
        self.ha = BlueprintHA(hass)
        self._plans: dict[str, Plan] = {}
        self._preview: dict[str, tuple[float, dict[str, str]]] = {}
        self._lock = asyncio.Lock()
        self._closed = False
        self._jobs: set[asyncio.Task] = set()

    def _native_path(self, extension_id: str) -> str:
        """HA blueprint path as written by ``blueprint/save``: ``owner/stem.yaml``.

        Owner comes from ``ExtensionsSource.blueprint_owner`` (see
        ``const.DEFAULT_EXTENSIONS_REPOSITORY``); never hardcode ``viys`` or
        ``sonoff_device_hub`` here.
        """
        return f"{self.registry.source.blueprint_owner}/{extension_id}.yaml"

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

    def _import_url(self, extension_id: str) -> str:
        """Build the GitHub blob URL stored as blueprint source_url on master/ref."""
        relative = self._blueprint_relative(extension_id)
        try:
            source_path = blueprint_repo_path(relative)
            return self.registry.source.blueprint_import_url(source_path)
        except (CatalogError, SourceError) as error:
            raise LifecycleError("not_found") from error

    def _local_present(self, extension_id: str) -> bool:
        """Detect ``owner/stem.yaml`` (official) or a legacy extensionless file."""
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

    def _status_sync(self, extension_id: str) -> dict:
        """Filesystem-backed status payload (run in an executor)."""
        path = self._native_path(extension_id)
        imported = self._local_present(extension_id)
        try:
            source_url = self._import_url(extension_id)
        except LifecycleError:
            source_url = None
        return {
            "imported": imported,
            "path": path if imported else None,
            "source_url": source_url,
            "remove_in_settings": True,
        }

    async def async_status(self, owner: str, extension_id: str) -> dict:
        """Expose import presence and the Re-import URL; removal stays in Settings."""
        del owner  # Presence is not per-admin; WS still requires admin.
        return await self.hass.async_add_executor_job(self._status_sync, extension_id)

    def _list_installed_sync(self) -> dict:
        """Scan the owner folder off the event loop."""
        root = (
            Path(self.hass.config.config_dir)
            / "blueprints"
            / "automation"
            / self.registry.source.blueprint_owner
        )
        items: list[dict] = []
        try:
            if root.is_dir():
                seen: set[str] = set()
                for file in sorted(root.iterdir()):
                    if not file.is_file() or file.name.startswith("."):
                        continue
                    stem = file.stem if file.suffix.lower() in {".yaml", ".yml"} else file.name
                    if stem in seen:
                        continue
                    seen.add(stem)
                    items.append({"extension_id": stem, "imported": True})
        except OSError:
            items = []
        return {"items": items}

    async def async_list_installed(self, owner: str) -> dict:
        """List automation blueprints present under the configured GitHub owner folder."""
        del owner
        return await self.hass.async_add_executor_job(self._list_installed_sync)

    async def async_preview_metadata(self, extension_id: str) -> dict[str, str]:
        """Load name/description like HA import preview — fetch URL, do not install.

        Prefer an already-imported local blueprint when present. Failures return
        an empty description so the panel can keep the catalog title.
        """
        now = monotonic()
        cached = self._preview.get(extension_id)
        if cached and cached[0] > now:
            return dict(cached[1])
        name = ""
        description = ""
        try:
            path = self._native_path(extension_id)
            if await self.ha.async_exists(path):
                from homeassistant.components.automation.helpers import async_get_blueprints

                blueprint = await async_get_blueprints(self.hass).async_get_blueprint(path)
            else:
                blueprint = (await self.ha.async_fetch(self._import_url(extension_id))).blueprint
            meta = blueprint.metadata
            name = str(meta.get("name") or blueprint.name or "")
            description = str(meta.get("description") or "")
        except (LifecycleError, BlueprintHAError, HomeAssistantError, OSError, KeyError, TypeError, ValueError):
            name = ""
            description = ""
        payload = {"name": name, "description": description}
        self._preview[extension_id] = (now + _PLAN_TTL, payload)
        return dict(payload)

    async def async_plan(self, *, owner: str, extension_id: str, action: str) -> dict:
        """Preview a native import (or reject remove with a Settings hint)."""
        async with self._lock:
            if self._closed:
                raise LifecycleError("not_ready")
            if action == "remove":
                raise LifecycleError("remove_in_settings")
            if action != "import":
                raise LifecycleError("invalid_request")
            status = self.registry.status()
            if status["freshness"] != "fresh":
                raise LifecycleError("stale_catalog")
            source_url = self._import_url(extension_id)
            path = self._native_path(extension_id)
            try:
                fetched = await self.ha.async_fetch(source_url)
            except BlueprintHAError as error:
                raise LifecycleError(str(error)) from error
            # Official save appends ``.yaml``; importer suggested_filename does not.
            suggested = fetched.suggested_filename
            if not suggested.endswith(".yaml"):
                suggested = f"{suggested}.yaml"
            if suggested != path:
                raise LifecycleError("plan_changed")
            exists = await self.hass.async_add_executor_job(self._local_present, extension_id)
            references = len(await self.ha.async_references(path)) if exists else 0
            digest = sha256(fetched.raw_data.encode("utf-8")).hexdigest()
            revision = self.registry.catalog.data["revision"] if self.registry.catalog else None
            now = monotonic()
            self._plans = {key: entry for key, entry in self._plans.items() if entry.deadline > now}
            if len(self._plans) >= _PLAN_LIMIT:
                raise LifecycleError("plan_limit")
            plan = Plan(
                uuid4().hex, owner, extension_id, action, now + _PLAN_TTL,
                revision, source_url, path, exists, references, digest,
            )
            self._plans[plan.id] = plan
            return {
                "plan_id": plan.id,
                "action": action,
                "expires_in": _PLAN_TTL,
                "extension_id": extension_id,
                "target": path,
                "source_url": source_url,
                "exists": exists,
                "references": references,
                "sha256": digest,
                "reload_automations": bool(exists and references),
            }

    async def async_approve(self, *, owner: str, plan_id: str, key: str) -> dict:
        """Complete one consented native import even if its websocket disconnects."""
        del key  # Idempotency keys are accepted for wire compatibility; imports are replaceable.
        if self._closed:
            raise LifecycleError("not_ready")
        job = self.hass.async_create_background_task(
            self._async_apply(owner, plan_id), "Device Hub Blueprint import",
        )
        self._jobs.add(job)
        job.add_done_callback(self._jobs.discard)
        return await asyncio.shield(job)

    async def async_close(self) -> None:
        """Refuse new work and wait until active imports finish."""
        self._closed = True
        if self._jobs:
            await asyncio.wait(self._jobs)

    async def async_recover(self, *, owner: str, operation_id: str) -> dict:
        """Native import has no Hub journal recovery path."""
        del owner, operation_id
        raise LifecycleError("not_found")

    async def _async_apply(self, owner: str, plan_id: str) -> dict:
        """Re-check catalog freshness and perform HA native import with override."""
        async with self._lock:
            plan = self._plans.get(plan_id)
            if plan is None or plan.owner != owner or plan.deadline <= monotonic():
                raise LifecycleError("plan_expired")
            current_user = await self.hass.auth.async_get_user(owner)
            if current_user is None or not current_user.is_admin or not current_user.is_active:
                raise LifecycleError("forbidden")
            status = await self.registry.async_refresh()
            if status["outcome"] not in {"updated", "unchanged"} or status["freshness"] != "fresh":
                raise LifecycleError("stale_catalog")
            if status["revision"] != plan.revision:
                raise LifecycleError("plan_changed")
            live_url = self._import_url(plan.extension_id)
            if live_url != plan.source_url or self._native_path(plan.extension_id) != plan.path:
                raise LifecycleError("plan_changed")
            if plan.deadline <= monotonic():
                raise LifecycleError("plan_expired")
            user = await self.hass.auth.async_get_user(owner)
            if user is None or not user.is_admin or not user.is_active:
                raise LifecycleError("forbidden")
            self._plans.pop(plan.id, None)
            try:
                result = await self.ha.async_import(plan.source_url, allow_override=True)
            except BlueprintHAError as error:
                return {
                    "operation_id": uuid4().hex,
                    "action": plan.action,
                    "state": "failed",
                    "error": str(error),
                }
            digest = sha256(result["raw_data"].encode("utf-8")).hexdigest()
            if digest != plan.digest or result["path"] != plan.path:
                return {
                    "operation_id": uuid4().hex,
                    "action": plan.action,
                    "state": "failed",
                    "error": "plan_changed",
                }
            return {
                "operation_id": uuid4().hex,
                "action": plan.action,
                "state": "succeeded",
                "error": None,
            }

    @staticmethod
    def public_result(result: dict) -> dict:
        """Return only operation state and identifiers intended for the admin UI."""
        return {key: result[key] for key in ("operation_id", "action", "state", "error")}
