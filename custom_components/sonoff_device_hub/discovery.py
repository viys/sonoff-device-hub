"""Project the HA device registry and match curated SONOFF rules."""

from collections import Counter, defaultdict
from dataclasses import dataclass
from hashlib import sha256
import json
import re

from homeassistant.const import __version__ as HA_VERSION
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr

from .registry_schema import numeric_version

_STABLE = re.compile(r"(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)")


@dataclass(frozen=True)
class LocalDevice:
    """The minimum local device metadata needed by the matcher."""

    id: str
    name: str
    manufacturer: str | None
    model: str | None
    model_id: str | None


def collect_devices(
    registry: dr.DeviceRegistry, entry_ids: list[str],
) -> tuple[list[LocalDevice], int]:
    """Read physical ZHA device records without querying a device."""
    devices = []
    excluded = 0
    for entry_id in entry_ids:
        # This HA API returns concrete entries, without composite stand-ins.
        for entry in dr.async_entries_for_config_entry(registry, entry_id):
            if (
                entry.disabled_by is not None
                or entry.entry_type is dr.DeviceEntryType.SERVICE
                or not any(domain == "zha" for domain, _ in entry.identifiers)
                or not any(kind == dr.CONNECTION_ZIGBEE for kind, _ in entry.connections)
            ):
                excluded += 1
                continue
            devices.append(LocalDevice(
                entry.id, entry.name_by_user or entry.name or entry.model or entry.model_id or "SONOFF",
                entry.manufacturer, entry.model, entry.model_id,
            ))
    return sorted(devices, key=lambda device: device.id), excluded


def read_inventory(hass: HomeAssistant) -> tuple[list[LocalDevice], int]:
    """Take a fresh metadata-only snapshot of enabled ZHA ownership."""
    entries = hass.config_entries.async_entries("zha", include_ignore=False, include_disabled=False)
    return collect_devices(dr.async_get(hass), [entry.entry_id for entry in entries])


def _release_state(release: dict, app_version: str) -> str:
    """Intersect the declared HA and Hub version intervals."""
    versions = {"ha": HA_VERSION, "hub": app_version}
    compatibility = release["compatibility"]
    if any(not _STABLE.fullmatch(value) for value in versions.values()):
        return "unknown"
    for target, raw in versions.items():
        value = numeric_version(raw)
        low = compatibility.get(f"{target}_min")
        high = compatibility.get(f"{target}_max_exclusive")
        if (low and value < numeric_version(low)) or (high and value >= numeric_version(high)):
            return "unavailable"
    return "available"


def _selection(releases: list[dict], revoked: set[tuple[str, str]], app_version: str) -> dict:
    """Select the highest stable non-revoked compatible release."""
    remaining = [
        release for release in releases
        if (release["extension_id"], release["version"]) not in revoked
    ]
    if not remaining:
        return {"state": "revoked", "version": None}

    uncertain = False
    for release in sorted(remaining, key=lambda item: numeric_version(item["version"]), reverse=True):
        state = _release_state(release, app_version)
        if state == "available":
            return {"state": state, "version": release["version"]}
        uncertain |= state == "unknown"
    return {"state": "unknown" if uncertain else "unavailable", "version": None}


def _match(device: LocalDevice, rules: list[tuple[str, dict]]) -> tuple[str | None, str]:
    """Evaluate raw AND predicates, OR alternatives and ambiguous identities."""
    matched = set()
    unresolved = False
    for identity, predicates in rules:
        unknown = False
        for field, expected in predicates.items():
            value = getattr(device, field)
            if value and value != expected:
                # A contradiction dominates missing evidence in this rule.
                break
            unknown |= not value
        else:
            if unknown:
                unresolved = True
            else:
                matched.add(identity)

    if len(matched) > 1:
        return None, "ambiguous_identity"
    if matched:
        return matched.pop(), "supported"
    return None, "missing_evidence" if unresolved or not (device.model or device.model_id) else "no_rule"


@dataclass
class DiscoveryView:
    """Assemble filtered device/blueprint DTOs from one local snapshot."""

    devices: list[dict]
    extensions: list[dict]
    details: dict[str, dict]
    supported_models: dict[str, str | None]
    counts: dict[str, int]
    inventory_revision: str

    def blueprints(self, device_id: str | None) -> list[dict] | None:
        """Return the catalog or the compatible subset for an eligible device."""
        if device_id is None:
            return self.extensions
        if device_id not in self.supported_models:
            return None
        model = self.supported_models[device_id]
        return [item for item in self.extensions if (
            model in self.details[item["id"]]["device_ids"] and item["selection"]["state"] == "available"
        )]

    def extension(self, extension_id: str, device_id: str | None) -> dict | None:
        """Return one blueprint and, when asked, the selected device's match."""
        item = self.details.get(extension_id)
        if item is None:
            return None
        if device_id is None:
            return {key: value for key, value in item.items() if key != "device_ids"}
        if device_id not in self.supported_models:
            return None
        device = next(device for device in self.devices if device["id"] == device_id)
        if self.supported_models[device_id] in item["device_ids"]:
            reason = "supported" if item["selection"]["state"] == "available" else "release_unavailable"
            state = "compatible" if item["selection"]["state"] == "available" else (
                "unknown" if item["selection"]["state"] == "unknown" else "incompatible"
            )
        elif device["state"] == "unknown":
            reason = device["reasons"][0]
            state = "unknown"
        else:
            reason = "no_rule"
            state = "incompatible"
        return {
            **{key: value for key, value in item.items() if key != "device_ids"},
            "match": {"state": state, "reasons": [reason]},
        }


def build_view(inventory: tuple[list[LocalDevice], int], catalog: dict | None, version: str) -> DiscoveryView:
    """Build bounded DTOs and a revision sensitive to relevant local edits."""
    source, excluded = inventory
    data = catalog or {}
    publishers = {item["id"]: item for item in data.get("publishers", [])}
    models = {item["id"]: item["model"] for item in data.get("devices", [])}
    rules = defaultdict(list)
    for model in data.get("devices", []):
        for rule in model["match_rules"]:
            predicates = rule["predicates"]
            rules[predicates["manufacturer"]].append((model["id"], predicates))
    releases = defaultdict(list)
    for release in data.get("releases", []):
        releases[release["extension_id"]].append(release)
    revoked = {(item["extension_id"], item["version"]) for item in data.get("revocations", [])}

    extensions = []
    details = {}
    available = Counter()
    uncertain = Counter()
    relevant = Counter()
    for extension in data.get("extensions", []):
        identity = extension["id"]
        publisher = publishers[extension["publisher_id"]]
        selected = _selection(releases[identity], revoked, version)
        relevant.update(extension["device_ids"])
        if selected["state"] == "available":
            available.update(extension["device_ids"])
        elif selected["state"] == "unknown":
            uncertain.update(extension["device_ids"])
        summary = {
            "id": identity, "name": extension["name"], "selection": selected,
            "models": [models[key] for key in extension["device_ids"]],
            "publisher": publisher["display_name"], "test_only": publisher["trust"] == "test",
            "repository": extension["repository"], "license": extension["license"],
        }
        extensions.append(summary)
        details[identity] = {
            **summary, "description": extension["description"], "device_ids": extension["device_ids"],
        }

    devices = []
    model_for_device = {}
    reasons = Counter()
    for device in source:
        if device.manufacturer != "SONOFF" and device.manufacturer not in rules:
            excluded += 1
            continue
        model, reason = _match(device, rules[device.manufacturer])
        model_for_device[device.id] = model
        count = available[model]
        if catalog is None:
            state, reason = "unknown", "catalog_missing"
        elif model is not None:
            state = "compatible" if count else ("unknown" if uncertain[model] else "incompatible")
            reason = "supported" if count else ("release_unavailable" if relevant[model] else "no_blueprint")
        else:
            state = "incompatible" if reason == "no_rule" else "unknown"
        reasons[reason] += 1
        devices.append({
            "id": device.id, "name": device.name, "model": device.model or device.model_id,
            "integration": "zha", "state": state, "reasons": [reason], "compatible_count": count,
        })

    # Include raw matching evidence in the digest, never in any user response.
    revision = sha256(json.dumps(
        [[d.id, d.name, d.manufacturer, d.model, d.model_id] for d in source],
        separators=(",", ":"),
    ).encode()).hexdigest()
    return DiscoveryView(
        devices, sorted(extensions, key=lambda item: item["id"]), details, model_for_device,
        {"eligible_count": len(devices), "matched_count": reasons["supported"],
         "unknown_count": sum(device["state"] == "unknown" for device in devices),
         "excluded_count": excluded, "reason_counts": dict(reasons)},
        revision,
    )
