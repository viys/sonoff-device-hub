"""Validate device-first registry index and resolved device catalogs."""

from __future__ import annotations

import json
from pathlib import Path
import re

from jsonschema import Draft202012Validator, ValidationError
from referencing import Registry as SchemaRegistry, Resource


MAX_BODY = 1024 * 1024
MAX_DEPTH = 20
CATALOG_SCHEMA_VERSION = 1
SHA256 = re.compile(r"[a-f0-9]{64}")
_SEMVER = re.compile(r"^\d+\.\d+\.\d+$")
# Full git commit (40) or legacy journal commit labels.
GIT_COMMIT = re.compile(r"[a-f0-9]{40}(?:[a-f0-9]{24})?")
MAX_SEQUENCE = 9007199254740991
_BLUEPRINT_PATH = re.compile(r"^[a-z0-9]+(?:/[A-Za-z0-9._-]+)+\.ya?ml$")
_QUIRK_PATH = re.compile(r"^[a-z0-9]+(?:/[a-z0-9_-]+)+$")
_DEVICE_ID = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
_CARD_REF = re.compile(r"^(upstream|local)/([a-z0-9]+(?:-[a-z0-9]+)*)$")


class CatalogError(ValueError):
    """A registry rejection carrying only a predefined error code."""


def _object(pairs: list[tuple[str, object]]) -> dict:
    result = {}
    for key, value in pairs:
        if key in result:
            raise CatalogError("duplicate_key")
        result[key] = value
    return result


def _reject_number(_value: str) -> None:
    raise CatalogError("invalid_json")


def _check_depth(text: str) -> None:
    depth = 0
    quoted = escaped = False
    for char in text:
        if quoted:
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == '"':
                quoted = False
        elif char == '"':
            quoted = True
        elif char in "[{":
            depth += 1
            if depth > MAX_DEPTH:
                raise CatalogError("too_deep")
        elif char in "]}":
            depth -= 1
            if depth < 0:
                raise CatalogError("invalid_json")


def _schema_path(path: Path | None = None) -> Path:
    return path or Path(__file__).with_name("registry-v1.schema.json")


def _validator_for(schema_path: Path, def_name: str) -> Draft202012Validator:
    schema = json.loads(schema_path.read_bytes())
    Draft202012Validator.check_schema(schema)
    root = {"$schema": schema["$schema"], "$ref": f"{schema['$id']}#/$defs/{def_name}"}
    registry = SchemaRegistry().with_resource(schema["$id"], Resource.from_contents(schema))
    return Draft202012Validator(
        root, registry=registry, format_checker=Draft202012Validator.FORMAT_CHECKER,
    )


def load_index_validator(path: Path | None = None) -> Draft202012Validator:
    return _validator_for(_schema_path(path), "catalog")


def load_resolved_validator(path: Path | None = None) -> Draft202012Validator:
    return _validator_for(_schema_path(path), "resolvedCatalog")


def load_device_validator(path: Path | None = None) -> Draft202012Validator:
    return _validator_for(_schema_path(path), "device")


def load_card_validator(path: Path | None = None) -> Draft202012Validator:
    return _validator_for(_schema_path(path), "card")


def load_validator(path: Path | None = None) -> Draft202012Validator:
    """Default Hub validator: resolved catalog with full device objects."""
    return load_resolved_validator(path)


def parse_card_ref(ref: str) -> tuple[str, str]:
    """Split a device dashboard path into (kind, card_id)."""
    match = _CARD_REF.fullmatch(ref)
    if match is None:
        raise CatalogError("invalid_schema")
    return match.group(1), match.group(2)


def card_id_from_ref(ref: str) -> str:
    """Return the card id segment of an upstream|local path reference."""
    return parse_card_ref(ref)[1]


def numeric_version(value: str) -> tuple[int, int, int]:
    major, minor, patch = value.split(".")
    return int(major), int(minor), int(patch)


def is_semver(value: str) -> bool:
    """Return whether a string is a plain ``major.minor.patch`` SemVer label."""
    return bool(_SEMVER.fullmatch(value))


def semver_update_available(installed: str | None, available: str | None) -> bool:
    """Offer an update when catalog SemVer is strictly newer than the installed SemVer."""
    if installed is None or available is None or not is_semver(installed) or not is_semver(available):
        return False
    return numeric_version(available) > numeric_version(installed)


def quirk_version_segment(version: str) -> str:
    """Normalize a SemVer label for a Python module filename segment."""
    if not is_semver(version):
        raise CatalogError("invalid_schema")
    return version.replace(".", "_")


def catalog_blueprint_version(catalog: dict | None, extension_id: str) -> str | None:
    """Read the cached catalog SemVer for a blueprint stem id."""
    if not catalog:
        return None
    entry = (catalog.get("blueprints") or {}).get(extension_id)
    if not isinstance(entry, dict):
        return None
    version = entry.get("version")
    return version if isinstance(version, str) and is_semver(version) else None


def catalog_quirk_version(catalog: dict | None, extension_id: str) -> str | None:
    """Read the cached catalog SemVer for a quirk extension id."""
    if not catalog:
        return None
    entry = (catalog.get("quirks") or {}).get(extension_id)
    if not isinstance(entry, dict):
        return None
    version = entry.get("version")
    return version if isinstance(version, str) and is_semver(version) else None


def catalog_card_version(catalog: dict | None, card_id: str) -> str | None:
    """Read the cached catalog SemVer for a dashboard card id."""
    if not catalog:
        return None
    for card in catalog.get("dashboard") or ():
        if card.get("id") == card_id:
            version = card.get("version")
            return version if isinstance(version, str) and is_semver(version) else None
    return None


def _unique(records: list[dict], *keys: str) -> dict:
    result = {}
    for item in records:
        values = tuple(item[key] for key in keys)
        identity = values[0] if len(values) == 1 else values
        if identity in result:
            raise CatalogError("duplicate_id")
        result[identity] = item
    return result


def _card_index(cards: list[dict]) -> dict:
    """Validate dispatch identities; digests are resolved at install time, not here."""
    indexed = _unique(cards, "id")
    _unique([{"element": card.get("element", card["id"])} for card in cards], "element")
    return indexed


def validate_card_history(previous: dict, candidate: dict) -> None:
    """Reject identity swaps for curated cards (repo/element/asset must stay stable)."""
    current = _card_index(candidate["dashboard"])
    for old_card in previous["dashboard"]:
        card = current.get(old_card["id"])
        if card is None or any(
            card.get(key) != old_card.get(key) for key in ("repository", "element", "asset")
        ):
            raise CatalogError("release_mutated")


def quirk_update_available(installed_version: str | None, available_version: str | None) -> bool:
    """Offer a quirk update from SemVer comparison only."""
    return semver_update_available(installed_version, available_version)


def blueprint_repo_path(relative: str) -> str:
    """Map a device blueprints[] entry to the repo path under blueprints/."""
    if not _BLUEPRINT_PATH.fullmatch(relative) or ".." in relative.split("/"):
        raise CatalogError("invalid_schema")
    return f"blueprints/{relative}"


def blueprint_id(relative: str) -> str:
    """Stable install/API id: YAML filename stem."""
    name = Path(relative).name
    if not name.lower().endswith((".yaml", ".yml")):
        raise CatalogError("invalid_schema")
    return Path(name).stem


# Canonical model labels keyed by compact alnum form (tp_wgzba / tpwgzba / TP-WGZBA → tpwgzba).
_KNOWN_MODELS = {
    "tpwgzba": "TP-WGZBA",
    "trvzbl": "TRV-ZBL",
    "trvzbt": "TRV-ZBT",
    "trvzb": "TRVZB",
    "snzb02dr2": "SNZB-02DR2",
    "snzb02ul": "SNZB-02UL",
    "snzb03pr2": "SNZB-03PR2",
}


def _compact_model(value: str) -> str:
    """Normalize model / stem fragments for equality (ignore case, -, _)."""
    return re.sub(r"[^a-z0-9]", "", value.lower())


def humanize_blueprint(relative: str, models: list[str] | None = None) -> str:
    """Local title from the YAML stem; preserve matched model ids (no network fetch)."""
    stem = blueprint_id(relative)
    labels = dict(_KNOWN_MODELS)
    for model in models or ():
        if isinstance(model, str) and model.strip():
            labels[_compact_model(model)] = model.strip()
    parts = stem.split("_")
    for length in range(min(4, len(parts)), 0, -1):
        chunk = "".join(parts[-length:])
        label = labels.get(_compact_model(chunk))
        if label is None:
            continue
        head = " ".join(parts[:-length]).strip().title()
        return f"{head} {label}".strip() if head else label
    return stem.replace("_", " ").strip().title()


def normalize_device(data: dict) -> dict:
    """Ensure optional quirks defaults to []."""
    if "quirks" not in data:
        data = {**data, "quirks": []}
    return data


def _decode(raw: bytes) -> dict:
    if len(raw) > MAX_BODY:
        raise CatalogError("too_large")
    try:
        text = raw.decode("utf-8")
        _check_depth(text)
        data = json.loads(text, object_pairs_hook=_object, parse_float=_reject_number,
                          parse_constant=_reject_number)
        json.dumps(data, ensure_ascii=False).encode("utf-8")
    except (UnicodeError, json.JSONDecodeError, RecursionError):
        raise CatalogError("invalid_json") from None
    except ValueError as error:
        if isinstance(error, CatalogError):
            raise
        raise CatalogError("invalid_json") from None
    return data


def validate_index(raw: bytes, validator: Draft202012Validator | None = None) -> dict:
    """Validate the wire index and normalize Blueprint and Quirk versions by ID."""
    data = _decode(raw)
    try:
        (validator or load_index_validator()).validate(data)
    except ValidationError:
        raise CatalogError("invalid_schema") from None
    ids = data["devices"]
    if len(ids) != len(set(ids)):
        raise CatalogError("duplicate_id")
    for device_id in ids:
        if not _DEVICE_ID.fullmatch(device_id):
            raise CatalogError("invalid_schema")
    # Expand path keys to the stable IDs used by the resolved catalog and journal.
    blueprints = {}
    for path, version in data["blueprints"].items():
        if ".." in path.split("/"):
            raise CatalogError("invalid_schema")
        stem = Path(path).stem
        if stem in blueprints:
            raise CatalogError("duplicate_id")
        blueprints[stem] = {"path": path, "version": version}
    quirks = {}
    for path, version in data["quirks"].items():
        # Apply the same directory-to-ID rules used by Quirk installation.
        publisher, _, name = path.replace("_", "-").partition("/")
        if not _DEVICE_ID.fullmatch(publisher) or not _DEVICE_ID.fullmatch(name):
            raise CatalogError("invalid_source_path")
        extension_id = f"{publisher}.{name}"
        if extension_id in quirks:
            raise CatalogError("duplicate_id")
        quirks[extension_id] = {"path": path, "version": version}
    return {
        **data,
        "blueprints": dict(sorted(blueprints.items())),
        "quirks": dict(sorted(quirks.items())),
    }


def validate_device(raw: bytes, expected_id: str, validator: Draft202012Validator | None = None) -> dict:
    data = normalize_device(_decode(raw))
    try:
        (validator or load_device_validator()).validate(data)
    except ValidationError:
        raise CatalogError("invalid_schema") from None
    if data["id"] != expected_id:
        raise CatalogError("dangling_reference")
    for relative in data.get("blueprints", []):
        if not _BLUEPRINT_PATH.fullmatch(relative) or ".." in relative.split("/"):
            raise CatalogError("invalid_schema")
    for quirk_path in data.get("quirks", []):
        if not _QUIRK_PATH.fullmatch(quirk_path) or ".." in quirk_path.split("/"):
            raise CatalogError("invalid_schema")
    for ref in data.get("dashboard", []):
        parse_card_ref(ref)
    return data


def validate_card(raw: bytes, expected_id: str, validator: Draft202012Validator | None = None) -> dict:
    """Validate one authoring card record fetched by device path reference."""
    data = _decode(raw)
    try:
        (validator or load_card_validator()).validate(data)
    except ValidationError:
        raise CatalogError("invalid_schema") from None
    if data["id"] != expected_id:
        raise CatalogError("dangling_reference")
    _card_index([data])
    return data


def validate_resolved(data: dict, validator: Draft202012Validator | None = None) -> dict:
    devices = [normalize_device(item) for item in data.get("devices", [])]
    data = {**data, "devices": devices}
    try:
        (validator or load_resolved_validator()).validate(data)
    except ValidationError:
        raise CatalogError("invalid_schema") from None
    indexed = _unique(data["devices"], "id")
    cards = _card_index(data["dashboard"])
    referenced = set()
    rules = []
    blueprint_paths: set[str] = set()
    quirk_paths: set[str] = set()
    for device in indexed.values():
        rules.extend(device["match_rules"])
        for relative in device.get("blueprints", []):
            blueprint_paths.add(relative)
        for quirk_path in device.get("quirks", []):
            quirk_paths.add(quirk_path)
        for ref in device.get("dashboard", []):
            card_id = card_id_from_ref(ref)
            if card_id not in cards:
                raise CatalogError("dangling_reference")
            referenced.add(card_id)
            card = cards[card_id]
            if "repository" not in card and not isinstance(card.get("version"), str):
                raise CatalogError("invalid_schema")
    # A missing reference in either direction is a publishing error.
    if referenced != cards.keys():
        raise CatalogError("dangling_reference")
    blueprints = data.get("blueprints") or {}
    quirks = data.get("quirks") or {}
    if {item["path"] for item in blueprints.values()} != blueprint_paths:
        raise CatalogError("dangling_reference")
    if {item["path"] for item in quirks.values()} != quirk_paths:
        raise CatalogError("dangling_reference")
    for stem, item in blueprints.items():
        if Path(item["path"]).stem != stem:
            raise CatalogError("invalid_schema")
    _unique(rules, "id")
    return data


def validate_snapshot(raw: bytes, validator: Draft202012Validator | None = None) -> dict:
    """Validate a cached/assembled catalog (full devices) for Hub persistence."""
    return validate_resolved(_decode(raw), validator)


def validate_catalog_bundle(raw: bytes) -> dict:
    """Decode and validate a single-file catalog using the shared wire contract."""
    from .catalog_contract import validate_catalog

    try:
        return validate_catalog(_decode(raw))
    except CatalogError:
        raise
    except (ValueError, ValidationError) as error:
        raise CatalogError("invalid_schema") from error
