"""Shared contract for the generated Extensions catalog."""

import json
from pathlib import Path
import re

from jsonschema import Draft202012Validator


def local_card_version(raw: bytes) -> str:
    """Read exactly one version comment from a first-party JavaScript module."""
    comments = re.findall(rb"(?m)^[ \t]*//[ \t]*sonoff_version:[ \t]*([^\r\n]*)", raw)
    if len(comments) != 1 or not re.fullmatch(rb"[0-9]+\.[0-9]+\.[0-9]+", comments[0].strip()):
        raise ValueError("expected one // sonoff_version: X.Y.Z comment")
    return comments[0].strip().decode("ascii")


def validate_catalog(document: dict) -> dict:
    """Validate the wire document and adapt the dashboard map for Hub consumers."""
    schema = json.loads(Path(__file__).with_name("catalog-v2.schema.json").read_bytes())
    Draft202012Validator(schema).validate(document)
    devices = document["devices"]
    blueprints = document["blueprints"]
    quirks = document["quirks"]
    cards = document["dashboard"]

    # Match rule and card element identities are consumed as lookup keys in Hub.
    for ids in (
        [device["id"] for device in devices],
        [rule["id"] for device in devices for rule in device["match_rules"]],
        [card.get("element", key) for key, card in cards.items()],
    ):
        if len(ids) != len(set(ids)):
            raise ValueError("duplicate catalog identity")

    references = {kind: set() for kind in ("blueprints", "quirks", "dashboard")}
    for device in devices:
        for kind, paths in references.items():
            paths.update(device.get(kind, []))

    # A key must identify the same file and kind used by an installation record.
    for key, blueprint in blueprints.items():
        if key != Path(blueprint["path"]).stem or ".." in blueprint["path"].split("/"):
            raise ValueError(f"invalid blueprint path: {key}")
    for key, quirk in quirks.items():
        if key != quirk["path"].replace("/", ".").replace("_", "-"):
            raise ValueError(f"invalid Quirk path: {key}")

    card_paths = set()
    for key, card in cards.items():
        if card["id"] != key:
            raise ValueError(f"invalid dashboard identity: {key}")
        repository = card.get("repository")
        card_paths.add(f"{'upstream' if repository else 'local'}/{key}")
        release = card.get("release")
        if release:
            asset = card.get("asset", f"{key}.js")
            expected = f"https://github.com/{repository}/releases/download/{release['tag']}/{asset}"
            if release["url"] != expected:
                raise ValueError(f"invalid dashboard asset URL: {key}")
        if repository:
            tag = release["tag"].removeprefix("v") if release else ""
            version = tag if re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", tag) else None
            if card.get("version") != version:
                raise ValueError(f"dashboard version does not match release: {key}")

    for kind, paths in (
        ("blueprints", {entry["path"] for entry in blueprints.values()}),
        ("quirks", {entry["path"] for entry in quirks.values()}),
        ("dashboard", card_paths),
    ):
        if paths != references[kind]:
            raise ValueError(f"unmatched {kind} references: {sorted(paths ^ references[kind])}")
    return {**document, "dashboard": list(cards.values())}
