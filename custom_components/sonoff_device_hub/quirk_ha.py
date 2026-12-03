"""Inspect native ZHA evidence on the pinned C3 baseline without device commands."""

from dataclasses import dataclass
from pathlib import Path

from homeassistant.components.zha.const import CONF_CUSTOM_QUIRKS_PATH, CONF_ENABLE_QUIRKS, DATA_ZHA
from homeassistant.components.zha.helpers import async_get_zha_device_proxy
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import device_registry as dr
from zha.quirks import DEVICE_REGISTRY, QUIRK_REGISTRY_ENTRY_ATTR
from zigpy.const import SIG_ENDPOINTS, SIG_EP_INPUT, SIG_EP_OUTPUT, SIG_EP_PROFILE, SIG_EP_TYPE, SIG_MANUFACTURER, SIG_MODEL
from zigpy.device import ZigbeeDevice
from zigpy.zcl.clusters.general import Ota

from .quirk_preflight import EndpointEvidence, QuirkPreflightError, QuirkTarget


@dataclass(frozen=True)
class QuirkObservation:
    """Keep HA's configured directory and installed source entirely local."""

    target: QuirkTarget
    directory: str
    selected_source: str | None
    active_source: str | None = None


def cached_target(device: ZigbeeDevice) -> QuirkTarget:
    """Use pre-quirk descriptors and cached firmware without sending a Zigbee read."""
    signature = device.original_signature
    if signature is None:
        if hasattr(device, QUIRK_REGISTRY_ENTRY_ATTR):
            raise QuirkPreflightError("compatibility_unknown")
        signature = device.get_signature()
    manufacturer = signature.get(SIG_MANUFACTURER)
    model = signature.get(SIG_MODEL)
    if not manufacturer or not model:
        raise QuirkPreflightError("compatibility_unknown")
    endpoints = []
    firmware = set()
    for endpoint_id, descriptor in sorted(signature.get(SIG_ENDPOINTS, {}).items()):
        profile_id, device_type = descriptor[SIG_EP_PROFILE], descriptor[SIG_EP_TYPE]
        if not isinstance(profile_id, int) or not isinstance(device_type, int):
            raise QuirkPreflightError("compatibility_unknown")
        endpoints.append(EndpointEvidence(
            endpoint_id, profile_id, device_type,
            frozenset(descriptor[SIG_EP_INPUT]), frozenset(descriptor[SIG_EP_OUTPUT]),
        ))
        # Only an OTA cluster present in the original signature can establish firmware.
        endpoint = device.endpoints.get(endpoint_id)
        ota = endpoint.out_clusters.get(Ota.cluster_id) if endpoint and Ota.cluster_id in descriptor[SIG_EP_OUTPUT] else None
        if ota is not None:
            # Cluster.get reads only the local cache, like the pinned native quirk matcher.
            cached = ota.get(Ota.AttributeDefs.current_file_version.id)
            if isinstance(cached, int) and not isinstance(cached, bool) and 0 <= cached <= 0xFFFFFFFF:
                firmware.add(int(cached))
    return QuirkTarget(manufacturer, model, frozenset(firmware), tuple(endpoints))


@callback
def observe_quirk(hass: HomeAssistant, device_id: str) -> QuirkObservation:
    """Bind compatibility checks to a physical paired device on the active gateway."""
    zha_data = hass.data.get(DATA_ZHA)
    if zha_data is None or zha_data.gateway_proxy is None:
        raise QuirkPreflightError("zha_not_ready")
    if not zha_data.yaml_config.get(CONF_ENABLE_QUIRKS, True):
        raise QuirkPreflightError("quirks_disabled")
    directory = zha_data.yaml_config.get(CONF_CUSTOM_QUIRKS_PATH)
    if not isinstance(directory, str):
        raise QuirkPreflightError("quirks_not_configured")
    device_entry = dr.async_get(hass).async_get(device_id)
    if (
        device_entry is None or device_entry.disabled_by is not None
        or device_entry.entry_type is dr.DeviceEntryType.SERVICE
        or zha_data.gateway_proxy.config_entry.entry_id not in device_entry.config_entries
        or not any(domain == "zha" for domain, _ in device_entry.identifiers)
        or not any(kind == dr.CONNECTION_ZIGBEE for kind, _ in device_entry.connections)
    ):
        raise QuirkPreflightError("incompatible_device")
    try:
        device = async_get_zha_device_proxy(hass, device_id).device.zigpy_device
    except (AttributeError, KeyError, StopIteration, ValueError):
        raise QuirkPreflightError("compatibility_unknown") from None
    if not isinstance(device, ZigbeeDevice):
        raise QuirkPreflightError("incompatible_device")
    selected = DEVICE_REGISTRY.match_entry(device)
    # ZHA tags the resolved device with the entry actually applied to it.
    active = getattr(device, QUIRK_REGISTRY_ENTRY_ATTR, None)
    if any(entry is not None and (entry.source is None or not entry.source.file) for entry in (selected, active)):
        raise QuirkPreflightError("unidentified_quirk")
    return QuirkObservation(
        cached_target(device), directory, selected.source.file if selected else None, active.source.file if active else None,
    )


def require_no_conflict(observation: QuirkObservation, package_root: Path, owned_file: Path | None = None) -> None:
    """Protect a native or separately installed quirk that already matches the target."""
    for match in (observation.selected_source, observation.active_source):
        if match is None:
            continue
        source = Path(match).resolve()
        if owned_file is not None and source == owned_file:
            continue
        if source.is_relative_to(package_root):
            raise QuirkPreflightError("built_in_quirk_conflict")
        raise QuirkPreflightError("custom_quirk_conflict")
