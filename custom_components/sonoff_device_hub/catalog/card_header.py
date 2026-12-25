"""Parse official Dashboard card metadata from a JavaScript file header."""

from pathlib import Path
import re

SEMVER = re.compile(r"[0-9]+\.[0-9]+\.[0-9]+")
_CARD_TAGS = ("name", "version")
_CARD_TAG = re.compile(r"^@(name|version|description)(?:[ \t]+(.*))?$")
_OTHER_TAG = re.compile(r"^@[A-Za-z]")


def parse_card_header(path: Path) -> dict[str, str]:
    """Read @name and @version, plus optional @description, from the first metadata block."""
    raw = path.read_bytes()
    if raw.startswith(b"\xef\xbb\xbf"):
        raw = raw[3:]
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError as error:
        raise ValueError(f"{path}: invalid UTF-8") from error
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    candidates = [block for block in _leading_jsdoc_blocks(path, text) if _has_card_tag(block)]
    if not candidates:
        raise ValueError(f"{path}: missing card metadata block")
    if len(candidates) > 1:
        raise ValueError(f"{path}: multiple card metadata blocks")
    return _parse_card_block(path, candidates[0])


def _leading_jsdoc_blocks(path: Path, text: str) -> list[str]:
    """Collect JSDoc bodies that appear before the first statement."""
    index = 0
    blocks = []
    length = len(text)
    while index < length:
        while index < length and text[index] in " \t\n":
            index += 1
        if index >= length:
            break
        if text.startswith("//", index):
            newline = text.find("\n", index)
            index = length if newline < 0 else newline + 1
            continue
        if text.startswith("/*", index):
            end = text.find("*/", index + 2)
            if end < 0:
                raise ValueError(f"{path}: unterminated comment")
            # Only /** ... */ blocks can carry the card tags.
            if text.startswith("/**", index):
                blocks.append(text[index + 3:end])
            index = end + 2
            continue
        break
    return blocks


def _has_card_tag(block: str) -> bool:
    """Treat a JSDoc block as metadata when it contains a required card tag."""
    return any(_CARD_TAG.match(_jsdoc_line(line)) for line in block.split("\n"))


def _jsdoc_line(raw: str) -> str:
    """Strip decorative stars and surrounding whitespace from one JSDoc line."""
    line = raw.strip()
    if line.startswith("*"):
        line = line[1:].strip()
    return line


def _parse_card_block(path: Path, block: str) -> dict[str, str]:
    """Require each card tag once and join a multi-line description."""
    values: dict[str, str] = {}
    current = None
    parts: list[str] = []

    def finish() -> None:
        """Store the tag that just ended, rejecting empty or repeated fields."""
        nonlocal current, parts
        if current is None:
            return
        if current in values:
            raise ValueError(f"{path}: duplicate @{current}")
        text = " ".join(part for part in parts if part)
        if not text:
            raise ValueError(f"{path}: empty @{current}")
        values[current] = text
        current = None
        parts = []

    for raw in block.split("\n"):
        line = _jsdoc_line(raw)
        match = _CARD_TAG.match(line)
        if match:
            finish()
            current = match.group(1)
            parts = [match.group(2).strip()] if match.group(2) else []
            continue
        if _OTHER_TAG.match(line):
            finish()
            continue
        if current == "description":
            if line:
                parts.append(line)
            continue
        if current in {"name", "version"} and line:
            raise ValueError(f"{path}: @{current} must be a single line")
    finish()
    missing = [tag for tag in _CARD_TAGS if tag not in values]
    if missing:
        raise ValueError(f"{path}: missing @{missing[0]}")
    if not SEMVER.fullmatch(values["version"]):
        raise ValueError(f"{path}: invalid @version")
    header = {"title": values["name"], "version": values["version"]}
    if "description" in values:
        header["description"] = values["description"]
    return header
