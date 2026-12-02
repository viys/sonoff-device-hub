"""Set up the local status panel and its WebSocket command."""

from homeassistant.components import frontend, websocket_api
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryError
from homeassistant.loader import async_get_integration

from .const import DOMAIN
from .panel import PANEL_PATH, async_setup_panel
from .websocket import websocket_get_status

type HubEntry = ConfigEntry[str]


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Register the authenticated command once per Home Assistant process."""
    websocket_api.async_register_command(hass, websocket_get_status)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: HubEntry) -> bool:
    """Activate the panel and record the loaded manifest version."""
    # Also defend against multiple entries restored from an existing config.
    if hass.config_entries.async_entries(DOMAIN)[0] is not entry:
        raise ConfigEntryError("Only one SONOFF Device Hub entry is supported")

    integration = await async_get_integration(hass, DOMAIN)
    version = str(integration.version)
    await async_setup_panel(hass, version)
    entry.runtime_data = version
    return True


async def async_unload_entry(hass: HomeAssistant, entry: HubEntry) -> bool:
    """Clear entry-owned state before taking the panel out of service."""
    # A failed setup may be unloaded after its panel was already rolled back.
    if hasattr(entry, "runtime_data"):
        del entry.runtime_data
        frontend.async_remove_panel(hass, PANEL_PATH, warn_if_unknown=False)
    return True
