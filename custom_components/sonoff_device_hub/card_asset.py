"""Fetch and publish exact, reviewed Dashboard module bytes."""

from hashlib import sha256
from hmac import compare_digest
import os
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.parse import urljoin, urlsplit

from aiohttp import ClientError, ClientSession, ClientTimeout, DummyCookieJar

from .const import DOMAIN

CARD_PREFIX = f"/{DOMAIN}_cards"
MAX_CARD_BYTES = 1024 * 1024
_RELEASE_HOST = "release-assets.githubusercontent.com"


class CardError(ValueError):
    """A card lifecycle error with a fixed, safe UI code."""


def asset_url(card_id: str, release: dict) -> str:
    """Use a content-addressed local URL for each approved version."""
    return f"{CARD_PREFIX}/{card_id}/{release['sha256']}/{release['asset']}"


async def fetch_release(card: dict, release: dict) -> bytes:
    """Fetch one reviewed GitHub Release, upstream commit, or Extensions asset."""
    source = card["source"]
    if source == "extensions":
        url = (
            f"https://raw.githubusercontent.com/{card['repository']}/{card['ref']}/"
            f"dashboard/local/{card['id']}/{release['tag']}/{release['asset']}"
        )
    elif source == "git":
        path = card.get("path", release["asset"])
        url = f"https://raw.githubusercontent.com/{card['repository']}/{release['commit']}/{path}"
    else:
        url = f"https://github.com/{card['repository']}/releases/download/{release['tag']}/{release['asset']}"
    try:
        async with ClientSession(
            timeout=ClientTimeout(total=20), trust_env=False, cookie_jar=DummyCookieJar(),
            auto_decompress=False, headers={"Accept-Encoding": "identity", "User-Agent": "SONOFF-Device-Hub"},
        ) as session:
            async with session.get(url, allow_redirects=False) as response:
                if response.status not in (301, 302, 303, 307, 308):
                    return await _read_asset(response, release)
                destination = urljoin(url, response.headers.get("Location", ""))
                parsed = urlsplit(destination)
                # Signed CDN query parameters are used as received and never logged.
                if source != "github_release" or parsed.scheme != "https" or parsed.netloc != _RELEASE_HOST or parsed.fragment:
                    raise CardError("card_source_invalid")
            async with session.get(destination, allow_redirects=False) as response:
                return await _read_asset(response, release)
    except (ClientError, TimeoutError, OSError) as error:
        raise CardError("card_download_failed") from error


async def _read_asset(response, release: dict) -> bytes:
    """Bound streamed bytes and verify the reviewed SHA-256."""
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
    if not raw or not compare_digest(sha256(raw).hexdigest(), release["sha256"]):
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
    """Check that the active local resource still refers to reviewed bytes."""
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
        # A hard link publishes the staged bytes and fails if the target appeared.
        os.link(stage, target)
    finally:
        if stage is not None:
            stage.unlink(missing_ok=True)
