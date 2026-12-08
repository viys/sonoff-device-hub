"""Entry-owned C1 state shared by the panel API and diagnostic providers."""

from datetime import UTC, datetime
import json
import logging
from pathlib import Path
from secrets import token_bytes
from time import monotonic

from homeassistant.const import __version__ as HA_VERSION
from homeassistant.core import HomeAssistant

from .blueprint_lifecycle import BlueprintLifecycle
from .const import DEFAULT_EXTENSIONS_REPOSITORY, DOMAIN
from .dashboard_cards import DashboardCards
from .discovery import DiscoveryView, build_view, read_inventory
from .events import EventLog
from .extensions_source import ExtensionsSource
from .quirk_ha import observe_quirk
from .quirk_lifecycle import QuirkLifecycle, ReviewedQuirk, ReviewedQuirkBinding
from .quirk_preflight import QuirkPreflightError
from .quirk_source import QuirkSourceError, fetch_quirk_script, quirk_dirs_in_catalog
from .registry import Registry, bind_catalog_fetch

API_VERSION = 1
CAPABILITIES = ["status", "catalog", "discovery", "diagnostics"]
DIAGNOSTIC_BYTES = 256 * 1024
FIRST_WAVE_QUIRK_DIR = "sonoff/tp_wgzba"
_LOGGER = logging.getLogger(__name__)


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
        self.cards = DashboardCards(hass)
        self.quirks: QuirkLifecycle | None = None
        self.reviewed_quirk: ReviewedQuirkBinding | None = None
        self.cursor_key = token_bytes(32)
        self._last_counts = None
        self._last_count_event = float("-inf")

    def attach_reviewed_quirk(self, binding: ReviewedQuirkBinding, *, replace: bool = False) -> None:
        """Expose a reviewed local artifact for this entry without fetching executable code."""
        if self.reviewed_quirk is not None and not replace:
            raise ValueError("quirk_conflict")
        self.reviewed_quirk = binding

    async def async_init_quirks(self) -> None:
        """Load the quirk journal once when ZHA custom quirks are available."""
        if self.quirks is not None:
            return
        try:
            import zhaquirks
            package_root = Path(next(iter(zhaquirks.__path__))).resolve()
        except (ImportError, StopIteration, OSError, RuntimeError):
            self.events.record("quirk_failure", error="zha_not_ready")
            return
        lifecycle = QuirkLifecycle(
            self.hass, lambda device_id: observe_quirk(self.hass, device_id), package_root,
        )
        try:
            await lifecycle.async_load()
        except QuirkPreflightError as error:
            code = str(error) or "journal_unavailable"
            self.events.record("quirk_failure", error=code)
            return
        self.quirks = lifecycle

    async def async_bind_reviewed_quirk(self) -> None:
        """Resolve the first-wave pin and attach it to one matched ZHA device."""
        await self.async_init_quirks()
        if self.quirks is None or self.registry.catalog is None:
            return
        dirs = quirk_dirs_in_catalog(self.registry.catalog.data)
        quirk_dir = FIRST_WAVE_QUIRK_DIR if FIRST_WAVE_QUIRK_DIR in dirs else None
        if quirk_dir is None:
            return
        try:
            extension_id, artifact, digest = await fetch_quirk_script(self.source, quirk_dir)
        except QuirkSourceError as error:
            self.events.record("quirk_failure", error=str(error) or "artifact_unavailable")
            return

        view, _ = await self.async_view()
        device_ids = [
            device["id"]
            for device in view.devices
            if device["integration"] == "zha"
            and any(
                item["id"] == extension_id and item["type"] == "zha_quirk" and item["state"] == "compatible"
                for item in device["applicable_extensions"]
            )
        ]
        if not device_ids:
            self.events.record("quirk_failure", error="incompatible_device")
            return
        observation = None
        device_id = None
        observe_error = "compatibility_unknown"
        for candidate_id in device_ids:
            try:
                observation = observe_quirk(self.hass, candidate_id)
                device_id = candidate_id
                break
            except QuirkPreflightError as error:
                observe_error = str(error) or observe_error
                continue
        if observation is None or device_id is None:
            self.events.record("quirk_failure", error=observe_error)
            return

        # Content identity like blueprints: version label is the artifact SHA-256.
        candidate = ReviewedQuirk(
            extension_id,
            digest,
            1,
            digest,
            digest,
            len(artifact),
            artifact,
            observation.target,
        )
        self.attach_reviewed_quirk(
            ReviewedQuirkBinding(self.quirks, device_id, candidate), replace=True,
        )
        self.events.record("quirk_bound")
        _LOGGER.debug("Bound reviewed quirk %s to device %s", extension_id, device_id)
        # HA restart reloads Hub; settle staged install/update/remove without a Verify click.
        if await self.quirks.async_settle_after_restart():
            self.events.record("quirk_transition")

    async def async_view(self) -> tuple[DiscoveryView, int | None]:
        """Read HA locally and compute matching from one captured catalog revision."""
        current = self.registry.catalog
        data = current.data if current else None
        inventory = read_inventory(self.hass)
        repo_name = self.source.repository_name
        view = await self.hass.async_add_executor_job(
            lambda: build_view(
                inventory, data, self.version, repository_name=repo_name,
            ),
        )
        now = monotonic()
        if view.counts != self._last_counts and now - self._last_count_event >= 10:
            self._last_counts = view.counts
            self._last_count_event = now
            # Only safe aggregate values reach the ring and HA logger.
            self.events.record("match_counts", counts={**view.counts, **view.counts["reason_counts"]})
        return view, data["revision"] if data else None

    async def async_card_catalog(self, device_id: str | None) -> list[dict]:
        """Resolve card bindings from the trusted Extensions repository only."""
        if self.source.repository.casefold() != DEFAULT_EXTENSIONS_REPOSITORY.casefold():
            return []
        while True:
            current = self.registry.catalog
            if current is None:
                return []
            # Resolve authoring defaults into operation metadata after catalog validation.
            cards = [
                {**card, "element": card.get("element", card["id"]),
                 "repository": card.get("repository", self.source.repository),
                 "source": "git" if "branch" in card else "github_release" if "repository" in card else "extensions",
                 "ref": self.source.ref, "releases": [
                    {**release, "asset": card.get("asset", card.get("path", f"{card['id']}.js").rsplit("/", 1)[-1]),
                     "sequence": sequence,
                     "tag": release.get("tag") or f"{card['branch']}@{release['commit'][:8]}",
                     "withdrawn": release.get("withdrawn", False)}
                    for sequence, release in enumerate(card["releases"], 1)
                ]}
                for card in current.data["dashboard"]
            ]
            if device_id is None:
                return cards
            view, _ = await self.async_view()
            # Keep matching and reviewed releases in the same catalog snapshot.
            if current is not self.registry.catalog:
                continue
            device = next((device for device in view.devices if device["id"] == device_id), None)
            ids = {
                item["id"] for item in device["applicable_extensions"]
                if item["type"] == "dashboard_card" and item["state"] == "compatible"
            } if device else set()
            return [card for card in cards if card["id"] in ids]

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
