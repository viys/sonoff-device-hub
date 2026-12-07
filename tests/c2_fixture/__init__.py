"""Serve local inert C2 assets and test controls in the isolated HA process."""

from asyncio import Future
from hashlib import sha256
import json
from pathlib import Path
from uuid import uuid4

import voluptuous as vol

from homeassistant.components import websocket_api


async def async_setup(hass, config):
    """Point the disposable Hub entry at original synthetic bytes."""
    from custom_components.sonoff_device_hub import blueprint_journal, blueprint_lifecycle, registry
    from custom_components.sonoff_device_hub.runtime import active_runtime

    root = Path(hass.config.path("c2-fixtures"))
    migration = await hass.async_add_executor_job((root / "real.txt").is_file)
    boot = uuid4().hex
    armed = None
    reached = None
    mutate = blueprint_lifecycle.BlueprintLifecycle._async_mutate
    finish = blueprint_journal.BlueprintJournal.async_finish

    async def checkpoint(point):
        """Pause only the armed fixture update while the harness observes the disk."""
        nonlocal reached
        if armed == point:
            reached = point
            await Future()

    async def interrupt_before(lifecycle, plan, target, result, record, data, before, active):
        """Hold the durable checkpoint before the target file is changed."""
        if plan.action == "update":
            await checkpoint("before")
        return await mutate(lifecycle, plan, target, result, record, data, before, active)

    async def interrupt_after(journal, result, extension_id, record, *, retain=False):
        """Hold the update after native verification and before committing ownership."""
        if result["action"] == "update" and result["state"] == "succeeded":
            await checkpoint("after")
        return await finish(journal, result, extension_id, record, retain=retain)

    @websocket_api.websocket_command({
        "type": "c2_fixture/checkpoint", vol.Optional("arm"): vol.In(("before", "after")),
    })
    @websocket_api.require_admin
    def fixture_checkpoint(_host, connection, msg):
        """Arm one interruption per process or read the reached checkpoint."""
        nonlocal armed
        if "arm" in msg:
            if armed is not None:
                connection.send_error(msg["id"], "already_armed", "Restart the fixture first")
                return
            armed = msg["arm"]
        connection.send_result(msg["id"], {"boot": boot, "reached": reached})

    def read_asset(version):
        """Read an inert artifact and derive the deliberately incompatible input variant."""
        filename = "v1.yaml" if version == "1.0.0" else "v2.yaml"
        document = (root / filename).read_bytes()
        if version == "1.2.0":
            document = document.replace(b"triggers: []", b"    required_new_input:\n      name: Required new input\ntriggers: []")
        return document

    def read_catalog():
        """Create versioned test metadata bound to both native fixture files."""
        mode = (root / "mode.txt").read_text(encoding="ascii").strip()
        if mode == "offline":
            raise OSError("synthetic offline")
        revision = 1 if mode == "v1" else 3 if mode in ("empty", "required") else 2
        catalog = json.loads((root / f"catalog-v{min(revision, 2)}.json").read_bytes())
        catalog["revision"] = revision
        if mode == "empty":
            for key in ("publishers", "devices", "extensions", "releases", "revocations"):
                catalog[key] = []
            return revision, json.dumps(catalog).encode()
        catalog["publishers"][0]["trust"] = "curated"
        if migration:
            catalog["extensions"][0].update(
                name="Sync Remote Temperature Sources to TRV-ZBL",
                description="Local migration verification using exact SONOFF source bytes.",
                license="LicenseRef-SONOFF-Test-Only",
            )
        sequence_by_label = {"1.0.0": 1, "1.1.0": 2, "1.2.0": 3}
        for release in catalog["releases"]:
            label = release.pop("version")
            release.pop("release_tag", None)
            release.pop("source_commit", None)
            if mode == "required" and label == "1.1.0":
                label = "1.2.0"
            artifact = read_asset(label)
            source_path = f"blueprints/automation/sonoff/fixture-{label}.yaml"
            release.update(
                revision_kind="content",
                publication_sequence=sequence_by_label[label],
                source_path=source_path,
            )
            release["artifact"].update(
                format="yaml",
                domain="automation",
                sha256=sha256(artifact).hexdigest(),
                size_bytes=len(artifact),
            )
        for revocation in catalog["revocations"]:
            label = revocation.pop("version", None)
            revocation.pop("release_tag", None)
            matching = next(
                release for release in catalog["releases"]
                if release["publication_sequence"] == sequence_by_label.get(label, -1)
                or release["source_path"].endswith(f"fixture-{label}.yaml")
            )
            revocation["sha256"] = matching["artifact"]["sha256"]
            # Keep revocation identity aligned with content release_identity.
            if "commit" not in revocation:
                revocation["sha256"] = matching["artifact"]["sha256"]
        return revision, json.dumps(catalog).encode()

    async def catalog(etag):
        """Return deterministic 200 or 304 without external networking."""
        revision, raw = await hass.async_add_executor_job(read_catalog)
        current = f'"fixture-{revision}"'
        return registry.Response(304) if etag == current else registry.Response(200, current, raw)

    async def asset(url, size, source_path=None):
        """Resolve fixture YAML by curated master raw path or size-bound URL."""
        path = source_path or url.split("/master/", 1)[-1]
        label = path.rsplit("fixture-", 1)[-1].removesuffix(".yaml")
        return await hass.async_add_executor_job(read_asset, label)

    @websocket_api.websocket_command({"type": "c2_fixture/ready"})
    @websocket_api.require_admin
    def ready(host, connection, msg):
        """Rebind fixture transports even when HA restored the Hub entry first."""
        runtime = active_runtime(host)
        if runtime is not None:
            runtime.registry.fetch = catalog
            runtime.blueprints.fetch = asset
        connection.send_result(msg["id"], True)

    registry.fetch_catalog = catalog
    blueprint_lifecycle.download_blueprint = asset
    blueprint_lifecycle.BlueprintLifecycle._async_mutate = interrupt_before
    blueprint_journal.BlueprintJournal.async_finish = interrupt_after
    websocket_api.async_register_command(hass, ready)
    websocket_api.async_register_command(hass, fixture_checkpoint)
    return True
