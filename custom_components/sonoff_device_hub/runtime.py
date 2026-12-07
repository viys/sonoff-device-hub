"""Entry-owned C1 state shared by the panel API and diagnostic providers."""

from datetime import UTC, datetime
import json
from pathlib import Path
from secrets import token_bytes
from time import monotonic
from typing import TYPE_CHECKING, Protocol

from homeassistant.const import __version__ as HA_VERSION
from homeassistant.core import HomeAssistant

from .blueprint_lifecycle import BlueprintLifecycle
from .const import DOMAIN
from .discovery import DiscoveryView, build_view, read_inventory
from .events import EventLog
from .extensions_source import ExtensionsSource
from .registry import Registry, bind_catalog_fetch

if TYPE_CHECKING:
    from .quirk_lifecycle import ReviewedQuirkBinding

API_VERSION = 1
CAPABILITIES = ["status", "catalog", "discovery", "diagnostics"]
DIAGNOSTIC_BYTES = 256 * 1024
DEVICE_PANEL_CHANGED = f"{DOMAIN}_device_panel_changed"


class DevicePanelMount(Protocol):
    """An administrator-selected, already verified local extension mount."""

    revision: str
    device_id: str
    command_scope: str

    async def async_close(self) -> None:
        """Revoke the extension bindings on Hub unload."""
        ...


class Runtime:
    """Own catalog, local inventory projections and sanitized diagnostics."""

    def __init__(
        self, hass: HomeAssistant, version: str, source: ExtensionsSource | None = None,
    ) -> None:
        """Create an entry's private cache path and process-local state."""
        self.hass = hass
        self.version = version
        self.source = source or ExtensionsSource.from_entry(None)
        self.events = EventLog()
        self.registry = Registry(
            hass,
            Path(hass.config.path(".storage", f"{DOMAIN}.catalog")),
            self.events,
            fetch=bind_catalog_fetch(self.source),
            source=self.source,
        )
        self.blueprints = BlueprintLifecycle(hass, self.registry, version)
        self.device_panel: DevicePanelMount | None = None
        self.device_panel_mount_id: str | None = None
        self.reviewed_quirk: ReviewedQuirkBinding | None = None
        self.cursor_key = token_bytes(32)
        self._last_counts = None
        self._last_count_event = float("-inf")

    def attach_reviewed_quirk(self, binding: "ReviewedQuirkBinding") -> None:
        """Expose a reviewed local artifact for this entry without fetching executable code."""
        if self.reviewed_quirk is not None:
            raise ValueError("quirk_conflict")
        self.reviewed_quirk = binding

    def attach_device_panel(self, mount: DevicePanelMount) -> None:
        """Expose a reviewed local mount to this Hub entry and notify open panels."""
        if self.device_panel is not None:
            raise ValueError("panel_conflict")
        self.device_panel = mount
        # The same package and device can be attached again with a fresh approval runtime.
        self.device_panel_mount_id = token_bytes(16).hex()
        self.hass.bus.async_fire(DEVICE_PANEL_CHANGED)

    async def async_detach_device_panel(self) -> None:
        """Hide the mount before awaiting extension cleanup."""
        mount = self.device_panel
        if mount is not None:
            self.device_panel = None
            self.device_panel_mount_id = None
            self.hass.bus.async_fire(DEVICE_PANEL_CHANGED)
            await mount.async_close()

    async def async_view(self) -> tuple[DiscoveryView, int | None]:
        """Read HA locally and compute matching from one captured catalog revision."""
        current = self.registry.catalog
        data = current.data if current else None
        inventory = read_inventory(self.hass)
        view = await self.hass.async_add_executor_job(build_view, inventory, data, self.version)
        now = monotonic()
        if view.counts != self._last_counts and now - self._last_count_event >= 10:
            self._last_counts = view.counts
            self._last_count_event = now
            # Only safe aggregate values reach the ring and HA logger.
            self.events.record("match_counts", counts={**view.counts, **view.counts["reason_counts"]})
        return view, data["revision"] if data else None

    async def async_diagnostics(self) -> dict:
        """Export allowlisted data, excluding HA wrapper and registry identity."""
        # A refresh might finish during worker matching. Retry to align aggregate
        # counts with the catalog status reported to the user.
        view, revision = await self.async_view()
        status = self.registry.status()
        if revision != status["revision"]:
            view, revision = await self.async_view()
            status = self.registry.status()
        discovery = view.counts if revision == status["revision"] else None
        result = {
            "schema_version": 1,
            "generated_at": datetime.now(UTC).isoformat().replace("+00:00", "Z"),
            "app_version": self.version,
            "ha_version": HA_VERSION,
            "api_version": API_VERSION,
            "readiness": "ready",
            "catalog": {
                "schema_version": status["schema_version"], "revision": status["revision"],
                "generated_at": status["generated_at"], "last_checked_at": status["last_checked_at"],
                "freshness": status["freshness"], "last_outcome": status["outcome"],
                "safe_error_code": status["safe_error"],
            },
            "discovery": discovery,
            "recent_events": self.events.snapshot(),
            "dropped_event_count": self.events.dropped,
            "limitations": ["recent_events_reset_on_unload", "excludes_ha_and_other_integration_logs"],
        }
        if len(json.dumps(result, ensure_ascii=False).encode("utf-8")) > DIAGNOSTIC_BYTES:
            result["dropped_event_count"] += len(result["recent_events"])
            result["recent_events"] = []
            result["limitations"].append("event_export_truncated")
        return result


def active_runtime(hass: HomeAssistant) -> Runtime | None:
    """Resolve the live single config entry for every request."""
    for entry in hass.config_entries.async_loaded_entries(DOMAIN):
        if runtime := getattr(entry, "runtime_data", None):
            return runtime
    return None
