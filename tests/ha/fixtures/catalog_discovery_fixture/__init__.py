"""This test-only integration supplies synthetic registry records and transport."""

import asyncio
from pathlib import Path

from homeassistant.components import panel_custom, websocket_api
from homeassistant.helpers import device_registry as dr

DOMAIN = "catalog_discovery_fixture"


async def async_setup(hass, config):
    """Inject the synthetic source into the disposable process."""
    from custom_components.sonoff_device_hub import registry, runtime
    from custom_components.sonoff_device_hub.discovery import collect_devices

    root = Path(hass.config.path("c1-fixtures"))

    def read_mode():
        """Read a test control and its explicitly selected fixture."""
        mode = (root / "mode.txt").read_text(encoding="ascii").strip()
        filenames = {
            "v1": "v1.json", "v2": "v2.json", "malformed": "malformed.json",
            "mutation": "digest-mutation.json", "equivocation": "same-revision.json",
        }
        filename = filenames.get(mode)
        return mode, (root / filename).read_bytes() if filename else b""

    async def fetch(etag):
        """Serve controlled 200, 304 and failure sequences without Internet."""
        mode, body = await hass.async_add_executor_job(read_mode)
        if mode == "offline":
            raise OSError("C1_SYNTHETIC_SECRET_MARKER")
        if mode == "timeout":
            await asyncio.sleep(60)
        if mode == "not-modified" or (mode in {"v1", "v2"} and etag == f'"{mode}"'):
            return registry.Response(304)
        return registry.Response(200, f'"{mode}"', body)

    def inventory(instance):
        """Exercise the same concrete HA registry adapter against fixture owners."""
        return collect_devices(
            dr.async_get(instance),
            [entry.entry_id for entry in instance.config_entries.async_entries(DOMAIN)],
        )

    registry.fetch_catalog = fetch
    runtime.read_inventory = inventory
    hass.data[DOMAIN] = {}

    register_panel = panel_custom.async_register_panel

    async def panel_with_failure(instance, path, *args, **kwargs):
        """Fail after registering only the Hub test panel when requested."""
        await register_panel(instance, path, *args, **kwargs)
        if path == "sonoff-device-hub" and await hass.async_add_executor_job(
            (root / "fail-panel").exists,
        ):
            raise RuntimeError("C1 fixture post-registration failure")

    panel_custom.async_register_panel = panel_with_failure

    @websocket_api.websocket_command({"type": "catalog_discovery_fixture/ready"})
    @websocket_api.require_admin
    def ready(instance, connection, msg):
        """Confirm the fixture adapter is active before loading the Hub entry."""
        connection.send_result(msg["id"], bool(instance.data[DOMAIN]))

    @websocket_api.websocket_command({"type": "catalog_discovery_fixture/rename_remove"})
    @websocket_api.require_admin
    def rename_remove(instance, connection, msg):
        """Mutate only synthetic records to exercise fresh device snapshots."""
        devices = dr.async_get(instance)
        items = instance.data[DOMAIN]
        devices.async_update_device(items["a"], name_by_user="C1 Fixture Renamed")
        devices.async_remove_device(items["b"])
        connection.send_result(msg["id"])

    websocket_api.async_register_command(hass, ready)
    websocket_api.async_register_command(hass, rename_remove)
    if not hass.config_entries.async_entries(DOMAIN):
        hass.async_create_background_task(
            hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"}),
            "C1 create fixture registry owner",
        )
    return True


async def async_setup_entry(hass, entry):
    """Populate actual HA device records with invented data only."""
    registry = dr.async_get(hass)
    fixtures = [
        ("a", "SONOFF", "C1-SYNTH-A", None, False, False),
        ("b", "SONOFF", None, "C1-SYNTH-B", False, False),
        ("unknown", "SONOFF", None, None, False, False),
        ("unrelated", "C1 Unrelated", "C1-SYNTH-A", None, False, False),
        ("disabled", "SONOFF", "C1-SYNTH-A", None, True, False),
        ("group", "SONOFF", "C1-SYNTH-A", None, False, True),
    ]
    for number, (key, brand, model, model_id, disabled, group) in enumerate(fixtures, 1):
        identifier = f"00:00:00:00:00:00:00:{number:02x}"
        options = {"entry_type": dr.DeviceEntryType.SERVICE} if group else {}
        device = registry.async_get_or_create(
            config_entry_id=entry.entry_id,
            identifiers={("zha", identifier)},
            connections={(dr.CONNECTION_ZIGBEE, identifier)},
            name=f"C1 Fixture {key.upper()}",
            manufacturer=brand, model=model, model_id=model_id,
            **options,
        )
        if disabled:
            registry.async_update_device(device.id, disabled_by=dr.DeviceEntryDisabler.USER)
        hass.data[DOMAIN][key] = device.id
    return True
