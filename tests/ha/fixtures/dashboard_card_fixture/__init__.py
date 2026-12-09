"""Supply isolated fixture devices, assets, and state for Dashboard acceptance."""

from hashlib import sha256
import json
from pathlib import Path
from urllib.parse import urlsplit

from homeassistant.components import websocket_api
from homeassistant.core import callback
import probatio as p


async def async_setup(hass, config):
    """Replace network and physical-device access inside the disposable test host."""
    from custom_components.sonoff_device_hub import dashboard_cards, registry, runtime
    from custom_components.sonoff_device_hub.card_asset import CardError
    from custom_components.sonoff_device_hub.discovery import LocalDevice

    root = Path(hass.config.path("dashboard-fixture"))
    card, device, asset = await hass.async_add_executor_job(_read_fixture, root)
    device = {**device, "dashboard": ["upstream/trv-schedule-card"]}
    devices = [
        LocalDevice(device_id, f"Fixture {device_id}", "SONOFF", "Radiator valve", "TRV-ZBL", "mqtt")
        for device_id in ("one", "two")
    ]
    mode = {"revision": 1, "bad": False}
    updated = asset + b"\n// isolated second release\n"
    first_digest = sha256(asset).hexdigest()
    second_digest = sha256(updated).hexdigest()

    async def fetch_index(_etag):
        """Provide a slim catalog; test controls select its next revision."""
        blueprints = {
            relative: "1.0.0"
            for relative in device.get("blueprints") or []
        }
        index = {
            "schema_version": 1,
            "revision": mode["revision"],
            "devices": [device["id"]],
            "blueprints": blueprints,
            "quirks": {path: "1.0.0" for path in device.get("quirks", [])},
        }
        return registry.Response(200, body=json.dumps(index).encode())

    async def fetch_catalog_data(url, *, etag=None):
        """Route index and referenced record requests through the native resolver."""
        path = urlsplit(url).path
        if path.endswith("/registry/index.json"):
            return await fetch_index(etag)
        if path.endswith(f"/devices/{device['id']}.json"):
            return registry.Response(200, body=json.dumps(device).encode())
        if path.endswith("/dashboard/upstream/trv-schedule-card.json"):
            return registry.Response(200, body=json.dumps(card).encode())
        return registry.Response(404)

    async def resolve_live(_card):
        """Supply tip bytes the way Hub would after following latest Release."""
        if mode["bad"]:
            raise CardError("card_digest_mismatch")
        if mode["revision"] == 1:
            raw, tag = asset, "fixture-v1"
        else:
            raw, tag = updated, "fixture-v2"
        return {
            "tag": tag,
            "sha256": sha256(raw).hexdigest(),
            "asset": "trv-schedule-card.js",
            "raw": raw,
            "sequence": 1,
            "withdrawn": False,
        }

    @websocket_api.websocket_command(p.All(p.Schema({
        "type": "dashboard_card_fixture/control",
        "revision": int, "bad": bool,
    }, required=True)))
    @websocket_api.require_admin
    @callback
    def control(_hass, connection, msg):
        """Change fixture inputs without exposing a test path in Hub itself."""
        mode.update(revision=msg["revision"], bad=msg["bad"])
        connection.send_result(msg["id"])

    async def set_value(call):
        """Record a browser's actual HA service call as disposable fixture state."""
        for entity_id in [call.data["entity_id"]]:
            assert entity_id.startswith("text.fixture_valve_weekly_schedule_")
            hass.states.async_set(entity_id, call.data["value"])

    # Install test transports before the only test config entry is created.
    registry._fetch_json = fetch_catalog_data
    runtime.read_inventory = lambda _hass: (devices, 0)
    dashboard_cards.resolve_candidate = resolve_live
    websocket_api.async_register_command(hass, control)
    hass.states.async_set("climate.fixture_valve", "auto")
    for day in ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"):
        hass.states.async_set(f"text.fixture_valve_weekly_schedule_{day}", "00:00/16 06:00/20")
    hass.services.async_register("text", "set_value", set_value)
    # Touch digests so unused-variable lint stays quiet in packaging scans.
    del first_digest, second_digest
    return True


def _read_fixture(root: Path):
    """Load the reviewed card metadata, device binding, and release asset."""
    return (
        json.loads((root / "card.json").read_text(encoding="utf-8")),
        json.loads((root / "device.json").read_bytes()),
        (root / "trv-schedule-card.js").read_bytes(),
    )
