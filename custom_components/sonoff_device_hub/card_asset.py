"""Fetch Dashboard module bytes and publish content-addressed local copies."""

from hashlib import sha256
from hmac import compare_digest
import os
from pathlib import Path
import re
from tempfile import NamedTemporaryFile
from urllib.parse import urljoin, urlsplit

from aiohttp import ClientError, ClientSession, ClientTimeout, DummyCookieJar

from .const import DOMAIN

CARD_PREFIX = f"/{DOMAIN}_cards"
MAX_CARD_BYTES = 1024 * 1024
_RELEASE_HOST = "release-assets.githubusercontent.com"
_USER_AGENT = "SONOFF-Device-Hub"
_TAG = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")
_ASSET = re.compile(r"^[a-z0-9][a-z0-9._-]{0,95}\.js$")


class CardError(ValueError):
    """A card lifecycle error with a fixed, safe UI code."""


def card_asset_name(card: dict) -> str:
    """Default module filename is ``{id}.js`` unless overridden."""
    return str(card.get("asset") or f"{card['id']}.js")


def asset_url(card_id: str, release: dict) -> str:
    """Use a content-addressed local URL for each installed digest."""
    return f"{CARD_PREFIX}/{card_id}/{release['sha256']}/{release['asset']}"


def _blocked(card: dict, tag: str, digest: str) -> bool:
    return tag in set(card.get("blocked_tags") or ()) or digest in set(card.get("blocked_sha256") or ())


async def _session_get(session: ClientSession, url: str, *, allow_redirects: bool = False):
    return session.get(url, allow_redirects=allow_redirects)


async def _read_body(response) -> bytes:
    """Bound streamed bytes without digest verification."""
    if response.status != 200:
        raise CardError("card_download_failed")
    if (
        response.headers.get("Content-Encoding", "identity").lower() != "identity"
        or (response.content_length is not None and response.content_length > MAX_CARD_BYTES)
    ):
        raise CardError("card_digest_mismatch")
    data = bytearray()
    async for chunk in response.content.iter_chunked(64 * 1024):
        if len(data) + len(chunk) > MAX_CARD_BYTES:
            raise CardError("card_digest_mismatch")
        data.extend(chunk)
    raw = bytes(data)
    if not raw:
        raise CardError("card_digest_mismatch")
    return raw


async def resolve_candidate(card: dict) -> dict:
    """Download the live tip (upstream latest Release or Extensions branch asset).

    Returns ``tag``, ``sha256``, ``asset``, and ``raw`` for install. Catalog JSON
    does not pin digests; integrity is measured at download time.
    """
    asset = card_asset_name(card)
    if not _ASSET.fullmatch(asset):
        raise CardError("card_source_invalid")
    source = card["source"]
    try:
        async with ClientSession(
            timeout=ClientTimeout(total=20), trust_env=False, cookie_jar=DummyCookieJar(),
            auto_decompress=False,
            headers={"Accept-Encoding": "identity", "User-Agent": _USER_AGENT},
        ) as session:
            if source == "extensions":
                url = (
                    f"https://raw.githubusercontent.com/{card['repository']}/{card['ref']}/"
                    f"dashboard/local/{card['id']}/{asset}"
                )
                async with session.get(url, allow_redirects=False) as response:
                    raw = await _read_body(response)
                tag = str(card.get("ref") or "tip")
                if len(tag) > 64:
                    tag = tag[:64]
            elif source == "github_release":
                # Stable GitHub URL that redirects to the current non-draft latest asset.
                url = f"https://github.com/{card['repository']}/releases/latest/download/{asset}"
                async with session.get(url, allow_redirects=False) as response:
                    if response.status not in (301, 302, 303, 307, 308):
                        raise CardError("card_download_failed")
                    destination = urljoin(url, response.headers.get("Location", ""))
                    parsed = urlsplit(destination)
                    if parsed.scheme != "https" or parsed.netloc != _RELEASE_HOST or parsed.fragment:
                        raise CardError("card_source_invalid")
                    tag = _tag_from_release_url(destination, card["repository"])
                async with session.get(destination, allow_redirects=False) as response:
                    raw = await _read_body(response)
            else:
                raise CardError("card_source_invalid")
    except (ClientError, TimeoutError, OSError) as error:
        raise CardError("card_download_failed") from error

    digest = sha256(raw).hexdigest()
    if _blocked(card, tag, digest):
        raise CardError("card_incompatible")
    return {
        "tag": tag, "sha256": digest, "asset": asset, "raw": raw,
        "sequence": 1, "withdrawn": False,
    }


def _tag_from_release_url(url: str, repository: str) -> str:
    """Best-effort tag from a release-assets CDN path; fall back to ``latest``."""
    # Typical: /github-production-release-asset/... or path containing /download/TAG/
    match = re.search(r"/download/([^/]+)/", url)
    if match and _TAG.fullmatch(match.group(1)):
        return match.group(1)
    match = re.search(rf"/{re.escape(repository)}/releases/download/([^/]+)/", url)
    if match and _TAG.fullmatch(match.group(1)):
        return match.group(1)
    return "latest"


async def fetch_release(card: dict, release: dict) -> bytes:
    """Re-fetch bytes for an already chosen candidate and verify the digest."""
    asset = release["asset"]
    source = card["source"]
    try:
        async with ClientSession(
            timeout=ClientTimeout(total=20), trust_env=False, cookie_jar=DummyCookieJar(),
            auto_decompress=False,
            headers={"Accept-Encoding": "identity", "User-Agent": _USER_AGENT},
        ) as session:
            if source == "extensions":
                url = (
                    f"https://raw.githubusercontent.com/{card['repository']}/{card['ref']}/"
                    f"dashboard/local/{card['id']}/{asset}"
                )
                async with session.get(url, allow_redirects=False) as response:
                    raw = await _read_body(response)
            elif source == "github_release":
                url = (
                    f"https://github.com/{card['repository']}/releases/download/"
                    f"{release['tag']}/{asset}"
                )
                async with session.get(url, allow_redirects=False) as response:
                    if response.status not in (301, 302, 303, 307, 308):
                        return _require_digest(await _read_body(response), release["sha256"])
                    destination = urljoin(url, response.headers.get("Location", ""))
                    parsed = urlsplit(destination)
                    if parsed.scheme != "https" or parsed.netloc != _RELEASE_HOST or parsed.fragment:
                        raise CardError("card_source_invalid")
                async with session.get(destination, allow_redirects=False) as response:
                    raw = await _read_body(response)
            else:
                raise CardError("card_source_invalid")
    except (ClientError, TimeoutError, OSError) as error:
        raise CardError("card_download_failed") from error
    return _require_digest(raw, release["sha256"])


def _require_digest(raw: bytes, digest: str) -> bytes:
    if not compare_digest(sha256(raw).hexdigest(), digest):
        raise CardError("card_digest_mismatch")
    return raw


def owned_file(root: Path, url: str) -> Path:
    """Resolve a Hub-managed asset URL without following links outside its root."""
    relative = url.removeprefix(f"{CARD_PREFIX}/")
    target = root / relative
    resolved = target.resolve()
    if relative == url or resolved == root or not resolved.is_relative_to(root) or resolved != target:
        raise CardError("card_ownership_conflict")
    return target


def verify_file(root: Path, url: str, release: dict) -> bool:
    """Check that the active local resource still refers to installed bytes."""
    path = owned_file(root, url)
    try:
        with path.open("rb") as file:
            found = file.read(MAX_CARD_BYTES + 1)
    except FileNotFoundError:
        return False
    return 0 < len(found) <= MAX_CARD_BYTES and compare_digest(sha256(found).hexdigest(), release["sha256"])


def write_asset(root: Path, url: str, release: dict, raw: bytes) -> None:
    """Atomically publish an immutable asset without replacing an unrelated file."""
    if not 0 < len(raw) <= MAX_CARD_BYTES or not compare_digest(sha256(raw).hexdigest(), release["sha256"]):
        raise CardError("card_digest_mismatch")
    target = owned_file(root, url)
    if target.exists():
        if verify_file(root, url, release):
            return
        raise CardError("card_ownership_conflict")
    target.parent.mkdir(parents=True, exist_ok=True)
    stage = None
    try:
        with NamedTemporaryFile(dir=target.parent, prefix=".card-", delete=False) as file:
            stage = Path(file.name)
            file.write(raw)
            file.flush()
            os.fsync(file.fileno())
        os.link(stage, target)
    finally:
        if stage is not None:
            stage.unlink(missing_ok=True)
