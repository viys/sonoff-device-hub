"""Set up the read-only Device Hub panel and its entry-owned state."""

import logging

from homeassistant.components import frontend
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryError
from homeassistant.loader import async_get_integration

from .const import CONF_CATALOG_FILE, DOMAIN
from .blueprint_journal import JournalError
from .diagnostics import HubDiagnosticsView
from .extensions_source import ExtensionsSource
from .panel import PANEL_PATH, async_setup_panel
from .runtime import Runtime
from .websocket import register_commands

type HubEntry = ConfigEntry[Runtime]
_LOGGER = logging.getLogger(__name__)


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Register authenticated routes and commands once per HA process."""
    register_commands(hass)
    hass.http.register_view(HubDiagnosticsView)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: HubEntry) -> bool:
    """Load the last valid catalog and activate the entry-owned panel."""
    # Also defend against multiple entries restored from an existing config.
    if hass.config_entries.async_entries(DOMAIN)[0] is not entry:
        raise ConfigEntryError("Only one SONOFF Device Hub entry is supported")

    integration = await async_get_integration(hass, DOMAIN)
    version = str(integration.version)
    catalog_file = entry.options.get(CONF_CATALOG_FILE)
    # Preview data never retargets native HA blueprint ownership or artifact URLs.
    source = ExtensionsSource.from_entry(entry if catalog_file is None else None)
    runtime = Runtime(hass, version, source, catalog_file=catalog_file)
    await runtime.registry.async_load()
    await runtime.cards.async_load()
    try:
        await runtime.blueprints.journal.async_load()
    except JournalError:
        # Read-only discovery remains available if the mutation journal is unusable.
        runtime.events.record("blueprint_failure", error="journal_unavailable")
    await runtime.async_init_quirks()
    try:
        await async_setup_panel(hass, version)
    except ConfigEntryError as error:
        # Panel setup reports fixed messages. Prevent HA from logging a traceback.
        _LOGGER.error("%s", error)
        return False
    entry.runtime_data = runtime
    entry.async_on_unload(entry.add_update_listener(_async_update_listener))
    runtime.events.record("setup")

    async def _startup_refresh() -> None:
        """Refresh catalog and load the quirk journal; artifacts download on Install."""
        await runtime.registry.async_refresh()
        await runtime.async_init_quirks()

    hass.async_create_background_task(_startup_refresh(), "SONOFF Device Hub startup refresh")
    return True


async def _async_update_listener(hass: HomeAssistant, entry: HubEntry) -> None:
    """Reload when repository/ref options change so catalog downloads retarget."""
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: HubEntry) -> bool:
    """Clear entry-owned state before taking the panel out of service."""
    # A failed setup may be unloaded after its panel was already rolled back.
    if hasattr(entry, "runtime_data"):
        runtime = entry.runtime_data
        del entry.runtime_data
        frontend.async_remove_panel(hass, PANEL_PATH, warn_if_unknown=False)
        await runtime.cards.async_close()
        await runtime.blueprints.async_close()
        await runtime.registry.async_close()
        runtime.events.record("unload")
    return True
