"""Exercise the approved C4 mount without pairing a live valve."""

from asyncio import Lock
from hashlib import sha256
from importlib import import_module
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

from homeassistant.components import websocket_api
from custom_components.sonoff_device_hub import registry
from custom_components.sonoff_device_hub.panel_artifact import MAX_PANEL_PACKAGE_BYTES, PanelArtifactError, verify_panel_package
from custom_components.sonoff_device_hub.runtime import active_runtime

_PACKAGE = "extensions.sonoff_zbl_schedule"


async def async_setup(hass, config):
    """Bind the existing synthetic Zigpy radio only inside this HA fixture."""
    radio = None
    mount = None
    backend_root = None
    lock = Lock()
    fixture = Path(hass.config.path("c4-fixtures"))
    root = Path(hass.config.path("c4-installed"))
    expected = json.loads(await hass.async_add_executor_job((fixture / "fixture-pins.json").read_text, "utf-8"))

    def stage(revision):
        """Verify every file before publishing an import directory in this private HA sandbox."""
        pin = expected["v1" if revision in ("invalid", "stale") else revision]
        archive = expected["v2"] if revision == "stale" else pin
        with (fixture / archive["filename"]).open("rb") as stream:
            raw = stream.read(MAX_PANEL_PACKAGE_BYTES + 1)
        if revision == "invalid":
            # Simulate a changed Python module arriving with the unchanged external pin.
            raw = raw.replace(b"from .wire", b"from .wixe", 1)
        files = verify_panel_package(raw, pin["version"], pin["sha256"])
        python_files = {name: data for name, data in sorted(files.items()) if name.endswith(".py")}
        digest = sha256(b"".join(sha256(data).digest() for data in python_files.values())).hexdigest()
        selected_root = root / digest
        # Native HA WebSocket callbacks belong to the first imported Python runtime.
        if backend_root is not None and selected_root != backend_root:
            raise PanelArtifactError("panel_restart_required")
        destination = selected_root / "extensions" / "sonoff_zbl_schedule"
        if not selected_root.exists():
            root.mkdir(exist_ok=True)
            # Isolate versions on disk and publish all Python files before exposing the import path.
            with TemporaryDirectory(dir=root) as workspace:
                staged = Path(workspace) / "backend"
                prepared = staged / "extensions" / "sonoff_zbl_schedule"
                prepared.mkdir(parents=True)
                for name, data in python_files.items():
                    (prepared / name).write_bytes(data)
                staged.rename(selected_root)
        if not all((destination / name).read_bytes() == data for name, data in python_files.items()):
            raise PanelArtifactError("unverified_panel")
        return selected_root, pin, {name: files[name] for name in ("mount.js", "panel.js")}

    async def offline_catalog(_etag):
        """Keep the standalone Hub test independent of public catalog requests."""
        raise OSError("synthetic offline")

    @websocket_api.websocket_command({"type": "managed_zbl_panel_fixture/state"})
    @websocket_api.require_admin
    def fixture_state(_host, connection, msg):
        """Expose no synthetic state to regular users."""
        connection.send_result(msg["id"], {
            "active": radio.active if radio is not None else None,
            "mutations": radio.mutations if radio is not None else [],
            "code_loaded": f"{_PACKAGE}.ha_mount" in sys.modules,
            "backend_revision": getattr(sys.modules.get(f"{_PACKAGE}.ha_mount"), "FIXTURE_BACKEND_REVISION", None),
        })

    @websocket_api.websocket_command({"type": "managed_zbl_panel_fixture/mount", "revision": str})
    @websocket_api.require_admin
    @websocket_api.async_response
    async def fixture_mount(host, connection, msg):
        """Activate one locally staged set or reject a stale or tampered asset."""
        nonlocal mount, radio, backend_root
        revision = msg["revision"]
        if revision not in ("invalid", "stale", "v1", "v2", "v3"):
            connection.send_error(msg["id"], "invalid_revision", "Unknown fixture revision")
            return
        runtime = active_runtime(host)
        if runtime is None:
            connection.send_error(msg["id"], "not_ready", "Fixture Hub is not ready")
            return
        async with lock:
            try:
                selected_root, pin, scripts = await hass.async_add_executor_job(stage, revision)
            except PanelArtifactError as error:
                connection.send_error(msg["id"], str(error), "Fixture ZIP did not verify")
                return
            # None of these imports run until the standalone digest and manifest have matched.
            if backend_root is None:
                backend_root = selected_root
                sys.path.insert(0, str(backend_root))
            api = await hass.async_add_executor_job(import_module, f"{_PACKAGE}.ha_panel")
            loader = await hass.async_add_executor_job(import_module, f"{_PACKAGE}.ha_mount")
            if radio is None:
                synthetic = await hass.async_add_executor_job(import_module, f"{__package__}.synthetic")
                radio = synthetic.TransportTests("test_real_framing_consent_and_read_back")
                await radio.asyncSetUp()

                def synthetic_device(current, device_id):
                    """Resolve only the synthetic device selected by this fixture."""
                    if current is not hass or device_id != "fixture-zbl":
                        raise api.ScheduleError("device_unavailable")
                    return radio.device

                api._zha_device = synthetic_device
            try:
                digests = {name: sha256(data).hexdigest() for name, data in scripts.items()}
                mounted = await loader.async_mount_zbl_panel(host, "fixture-zbl", digests, verified_files=scripts)
            except api.ScheduleError as error:
                connection.send_error(msg["id"], str(error), "Fixture did not mount")
                return
            if active_runtime(host) is not runtime or runtime.device_panel is not None:
                await mounted.async_close()
                connection.send_error(msg["id"], "panel_conflict", "Fixture Hub entry changed")
                return
            runtime.attach_device_panel(mounted)
            mount = mounted
            connection.send_result(msg["id"], {"revision": mount.revision, **pin})

    @websocket_api.websocket_command({"type": "managed_zbl_panel_fixture/unmount"})
    @websocket_api.require_admin
    @websocket_api.async_response
    async def fixture_unmount(host, connection, msg):
        """Remove the native panel and revoke the old approval runtime."""
        nonlocal mount
        async with lock:
            if mount is not None:
                runtime = active_runtime(host)
                if runtime and runtime.device_panel is mount:
                    await runtime.async_detach_device_panel()
                mount = None
        connection.send_result(msg["id"], True)

    registry.fetch_catalog = offline_catalog
    for handler in (fixture_state, fixture_mount, fixture_unmount):
        websocket_api.async_register_command(hass, handler)
    return True
