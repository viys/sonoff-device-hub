"""Supply a synthetic Zigpy valve only in the disposable R4 HA."""

from homeassistant.components import websocket_api

from custom_components.sonoff_zbl_schedule import ha_panel
from custom_components.sonoff_zbl_schedule.wire import ScheduleError

from .synthetic import TransportTests


async def async_setup(hass, config):
    """Replace only device lookup, keeping native standalone operation handling."""
    radio = TransportTests("test_real_framing_consent_and_read_back")
    await radio.asyncSetUp()

    def resolve(host, identifier):
        """Bind the fixture to exactly one simulated target."""
        if host is not hass or identifier != "fixture-zbl":
            raise ScheduleError("device_unavailable")
        return radio.device

    ha_panel._zha_device = resolve

    @websocket_api.websocket_command({"type": "standalone_zbl_panel_fixture/status"})
    @websocket_api.require_admin
    def status(_host, connection, msg):
        """Report only synthetic mutation counters to the administrator."""
        connection.send_result(msg["id"], {"mutations": radio.mutations})

    websocket_api.async_register_command(hass, status)
    return True
