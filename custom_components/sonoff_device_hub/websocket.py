"""Expose the experimental admin-only application status."""

from typing import Any

import probatio

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from .const import DOMAIN


# HA skips schema validation for the plain type-only dictionary form.
@websocket_api.websocket_command(
    probatio.All(probatio.Schema({"type": f"{DOMAIN}/get_status"}))
)
@websocket_api.require_admin
@callback
def websocket_get_status(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return status only while the entry owns an active panel."""
    # Resolve state for every request, including requests on older connections.
    for entry in hass.config_entries.async_loaded_entries(DOMAIN):
        if version := getattr(entry, "runtime_data", None):
            connection.send_result(
                msg["id"],
                {
                    "api_version": 1,
                    "app_version": version,
                    "readiness": "ready",
                    "capabilities": ["status"],
                },
            )
            return

    connection.send_error(msg["id"], "not_ready", "SONOFF Device Hub is not ready")
