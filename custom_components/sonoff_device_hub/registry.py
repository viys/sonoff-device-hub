"""Read the fixed C1 catalog and atomically retain its last valid snapshot."""

import asyncio
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, replace
from datetime import UTC, datetime, timedelta
from hashlib import sha256
import json
import os
from pathlib import Path
import re
from tempfile import NamedTemporaryFile
from time import monotonic
from uuid import uuid4

from aiohttp import ClientError, ClientSession, ClientTimeout, DummyCookieJar
from homeassistant.core import HomeAssistant

from .const import DOMAIN, PUBLISHED_CATALOG_URL
from .events import EventLog, SAFE_ERRORS
from .extensions_source import ExtensionsSource, SourceError
from .registry_schema import (
    CatalogError, MAX_BODY, SHA256,
    card_id_from_ref, load_card_validator, load_device_validator, load_index_validator, load_validator,
    validate_card, validate_card_history, validate_device, validate_index, validate_resolved,
    validate_catalog_bundle, validate_snapshot,
)

HTTP_TIMEOUT = 20
MAX_HISTORY = 10_000
MAX_CACHE = 5 * MAX_BODY
FRESH_FOR = timedelta(hours=24)
MANUAL_COOLDOWN = 10
_ETAG = re.compile(r'(?:W/)?"[\x21\x23-\x7e]{0,254}"')
_COMMIT = re.compile(r"^[0-9a-f]{40}$")
_USER_AGENT = "SONOFF-Device-Hub"
_LOCAL_FILENAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,100}\.json")


@dataclass(frozen=True)
class Response:
    """The only HTTP metadata retained by the catalog client."""

    status: int
    etag: str | None = None
    body: bytes = b""


@dataclass(frozen=True)
class CachedCatalog:
    """An immutable disk and in-memory commit of catalog state."""

    raw: bytes
    data: dict
    etag: str | None
    checked: datetime
    history: dict[str, str]

    @property
    def digest(self) -> str:
        """Identify the exact validated wire bytes."""
        return sha256(self.raw).hexdigest()


async def _fetch_bytes(
    url: str, *, etag: str | None = None, accept: str = "application/json",
) -> Response:
    """GET one body without credentials, redirects or compression."""
    headers = {
        "Accept": accept,
        "Accept-Encoding": "identity",
        "User-Agent": _USER_AGENT,
        "Cache-Control": "no-cache",
    }
    if etag is not None:
        headers["If-None-Match"] = etag
    async with ClientSession(
        timeout=ClientTimeout(total=HTTP_TIMEOUT), trust_env=False,
        cookie_jar=DummyCookieJar(), auto_decompress=False,
    ) as session, session.get(url, headers=headers, allow_redirects=False) as response:
        if response.status != 200:
            return Response(response.status, response.headers.get("ETag"))
        if response.headers.get("Content-Encoding", "identity").lower() != "identity":
            raise CatalogError("unexpected_encoding")
        if response.content_length is not None and response.content_length > MAX_BODY:
            raise CatalogError("too_large")
        body = bytearray()
        async for chunk in response.content.iter_chunked(64 * 1024):
            if len(body) + len(chunk) > MAX_BODY:
                raise CatalogError("too_large")
            body.extend(chunk)
        return Response(response.status, response.headers.get("ETag"), bytes(body))


async def _fetch_json(url: str, *, etag: str | None = None) -> Response:
    """GET one JSON document without credentials, redirects or compression."""
    return await _fetch_bytes(url, etag=etag, accept="application/json")


def bind_catalog_fetch(source: ExtensionsSource) -> Callable[[str | None], Awaitable[Response]]:
    """Build a catalog index GET bound to the configured repository/ref."""
    catalog_url = source.catalog_url

    async def fetch_catalog(etag: str | None) -> Response:
        return await _fetch_json(catalog_url, etag=etag)

    return fetch_catalog


def read_local_catalog(hass: HomeAssistant, filename: str) -> bytes:
    """Read a bounded catalog from the HA config subtree, resolving symlinks first."""
    if not _LOCAL_FILENAME.fullmatch(filename):
        raise CatalogError("invalid_source_path")
    config = Path(hass.config.path()).resolve()
    expected = config / DOMAIN / "catalogs"
    path = (expected / filename).resolve()
    if not path.is_relative_to(expected) or not path.is_file():
        raise CatalogError("artifact_unavailable")
    with path.open("rb") as stream:
        return stream.read(MAX_BODY + 1)


class Registry:
    """Own refresh, revision checks and lifecycle of one active HA config entry."""

    def __init__(
        self, hass: HomeAssistant, cache_path: Path, events: EventLog,
        fetch: Callable[[str | None], Awaitable[Response]] | None = None,
        source: ExtensionsSource | None = None,
        catalog_file: str | None = None,
    ) -> None:
        """Create an unloaded cache and bind the configured or test transport."""
        self.hass = hass
        self.events = events
        self.source = source or ExtensionsSource.from_entry(None)
        self.catalog_file = catalog_file
        # None keeps the old endpoint during coordinated Pages rollout. An empty
        # option selects Pages; a filename selects a read-only preview.
        self.source_key = (
            self.source.catalog_url if catalog_file is None
            else f"local:{catalog_file}" if catalog_file else PUBLISHED_CATALOG_URL
        )
        self.path = cache_path if catalog_file is None else cache_path.with_suffix(
            f".catalog-{sha256(self.source_key.encode()).hexdigest()[:24]}"
        )
        self._fetch_injected = fetch is not None
        self.fetch = fetch if fetch is not None else bind_catalog_fetch(self.source)
        self.catalog: CachedCatalog | None = None
        self.outcome = "idle"
        self.error: str | None = None
        self._flight: asyncio.Task | None = None
        self._last_manual = float("-inf")
        self._untrusted_cache = False
        self._closed = False

    async def async_load(self) -> None:
        """Load the schema and cache on a worker before serving requests."""
        if self.catalog_file is None:
            self._validator = await self.hass.async_add_executor_job(load_validator)
            self._index_validator = await self.hass.async_add_executor_job(load_index_validator)
            self._device_validator = await self.hass.async_add_executor_job(load_device_validator)
            self._card_validator = await self.hass.async_add_executor_job(load_card_validator)
        try:
            self.catalog = await self.hass.async_add_executor_job(self._read_cache)
        except (OSError, CatalogError):
            # Schema migrations and corrupt envelopes leave catalog=None; discard the
            # unreadable file so a later network refresh can commit a fresh snapshot.
            self.catalog = None
            self._untrusted_cache = False
            self.error = "cache_invalid"
            self.outcome = "error"
            self.events.record("cache_load_failure", error=self.error)
            await self.hass.async_add_executor_job(self._discard_cache)
            return
        if self.catalog:
            self.events.record("cache_load", revision=self.catalog.data["revision"])

    def _read_cache(self) -> CachedCatalog | None:
        """Recover bounded, internally consistent data or refuse corrupted history."""
        try:
            with self.path.open("rb") as stream:
                content = stream.read(MAX_CACHE + 1)
        except FileNotFoundError:
            return None
        if len(content) > MAX_CACHE:
            raise CatalogError("cache_invalid")

        try:
            envelope = json.loads(content)
            if (
                set(envelope) != {"schema", "wire", "etag", "checked", "history", "source"}
                or envelope["schema"] != 1
                or envelope["source"] != self.source_key
            ):
                raise ValueError
            raw = envelope["wire"].encode("utf-8")
            data = (
                validate_snapshot(raw, self._validator)
                if self.catalog_file is None else validate_catalog_bundle(raw)
            )
            checked = datetime.fromisoformat(envelope["checked"])
            etag = envelope["etag"]
            history = envelope["history"]
            if (
                checked.tzinfo != UTC
                or (etag is not None and (not isinstance(etag, str) or not _ETAG.fullmatch(etag)))
                or not isinstance(history, dict)
                or len(history) > MAX_HISTORY
                or any(
                    not isinstance(key, str) or not isinstance(digest, str) or not SHA256.fullmatch(digest)
                    for key, digest in history.items()
                )
            ):
                raise ValueError
        except (ValueError, TypeError, AttributeError, KeyError, RecursionError):
            raise CatalogError("cache_invalid") from None
        return CachedCatalog(raw, data, etag, checked, history)

    def _write_cache(self, catalog: CachedCatalog) -> None:
        """Persist a private cache atomically without logging a local path."""
        content = json.dumps({
            "schema": 1, "wire": catalog.raw.decode("utf-8"),
            "source": self.source_key,
            "etag": catalog.etag, "checked": catalog.checked.isoformat(),
            "history": catalog.history,
        }, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        if len(content) > MAX_CACHE:
            raise CatalogError("history_limit")

        # A sibling temporary file gives os.replace an atomic same-volume target.
        self.path.parent.mkdir(parents=True, exist_ok=True)
        stage = None
        try:
            with NamedTemporaryFile(dir=self.path.parent, prefix=".device-hub-", delete=False) as stream:
                stage = Path(stream.name)
                stream.write(content)
                stream.flush()
                os.fsync(stream.fileno())
            os.replace(stage, self.path)
        finally:
            if stage is not None:
                stage.unlink(missing_ok=True)

    def status(self) -> dict:
        """Report browsing freshness without a network request."""
        current = self.catalog
        if current is None:
            freshness = "missing"
        else:
            age = datetime.now(UTC) - current.checked
            # Age decides freshness; last refresh error stays in safe_error for the UI.
            freshness = "fresh" if timedelta() <= age < FRESH_FOR else "stale"
        return {
            "schema_version": current.data["schema_version"] if current else None,
            "revision": current.data["revision"] if current else None,
            "freshness": freshness,
            "outcome": self.outcome,
            "last_checked_at": current.checked.isoformat().replace("+00:00", "Z") if current else None,
            "generated_at": None,
            "safe_error": self.error,
            "local_preview": bool(self.catalog_file),
        }

    async def async_refresh(self, *, manual: bool = False) -> dict:
        """Join the active request or start one allowed refresh."""
        if self._closed:
            return self.status()
        if self._flight is None or self._flight.done():
            now = monotonic()
            if manual:
                if now - self._last_manual < MANUAL_COOLDOWN:
                    return {**self.status(), "outcome": "rate_limited", "safe_error": "rate_limited"}
                self._last_manual = now
            self._flight = self.hass.async_create_background_task(
                self._refresh(), "SONOFF Device Hub catalog refresh",
            )
        # An abandoned WebSocket request must not cancel other refresh callers.
        return await asyncio.shield(self._flight)

    async def async_close(self) -> None:
        """Stop the owned refresh and finish any persistence already in flight."""
        self._closed = True
        if self._flight is not None and not self._flight.done():
            self._flight.cancel()
            try:
                await self._flight
            except asyncio.CancelledError:
                pass

    def _discard_cache(self) -> None:
        """Remove an unreadable cache file so the next refresh can rewrite it."""
        try:
            self.path.unlink(missing_ok=True)
        except OSError:
            pass

    def _accept_resolved(self, data: dict, etag: str | None, checked: datetime) -> CachedCatalog:
        """Enforce monotonic resolved snapshots and persist assembled bytes."""
        data = validate_resolved(data, self._validator)
        raw = (json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")
        previous = self.catalog
        if self._untrusted_cache and previous is not None:
            raise CatalogError("cache_invalid")
        if previous:
            old = previous.data["revision"]
            if data["revision"] < old:
                raise CatalogError("older_revision")
            if data["revision"] == old and raw != previous.raw:
                raise CatalogError("same_revision")
            validate_card_history(previous.data, data)

        history = dict(previous.history) if previous else {}
        if len(history) > MAX_HISTORY:
            raise CatalogError("history_limit")
        self._untrusted_cache = False
        return CachedCatalog(raw, data, etag, checked, history)

    def _accept_bundle(self, raw: bytes, etag: str | None, checked: datetime) -> CachedCatalog:
        """Validate wire bytes and enforce revision ordering for Pages snapshots."""
        data = validate_catalog_bundle(raw)
        previous = self.catalog
        if previous is not None and not self.catalog_file:
            old = previous.data["revision"]
            if data["revision"] < old:
                raise CatalogError("older_revision")
            if data["revision"] == old and raw != previous.raw:
                raise CatalogError("same_revision")
            validate_card_history(previous.data, data)
        return CachedCatalog(raw, data, etag, checked, {})

    async def _pin_source(self) -> ExtensionsSource:
        """Resolve a branch/tag ref to a commit SHA so raw CDN cannot serve a stale tree.

        Prefer the public commits Atom feed over the GitHub REST API — HA hosts often
        share a public IP that already exhausted the unauthenticated API rate limit.
        If github.com is unreachable, keep the configured branch/tag so raw CDN fetches
        can still succeed.
        """
        source = self.source
        if self._fetch_injected or _COMMIT.fullmatch(source.ref):
            return source
        try:
            response = await _fetch_bytes(
                f"https://github.com/{source.repository}/commits/{source.ref}.atom",
                accept="application/atom+xml, application/xml;q=0.9, */*;q=0.8",
            )
        except (TimeoutError, ClientError, OSError):
            return source
        if response.status != 200:
            return source
        match = re.search(rb"/commit/([0-9a-f]{40})", response.body)
        if match is None:
            return source
        return ExtensionsSource(source.repository, match.group(1).decode("ascii"))

    async def _async_resolve_index(
        self, index_body: bytes, source: ExtensionsSource | None = None,
    ) -> dict:
        """Expand slim index device IDs and Dashboard references."""
        source = source or self.source
        index = validate_index(index_body, self._index_validator)
        devices = []
        device_validator = getattr(self, "_device_validator", None)
        card_validator = getattr(self, "_card_validator", None)
        for device_id in index["devices"]:
            try:
                url = source.device_url(device_id)
            except SourceError as error:
                raise CatalogError(str(error) or "invalid_schema") from error
            response = await _fetch_json(url)
            if response.status != 200:
                raise CatalogError("artifact_unavailable")
            devices.append(validate_device(response.body, device_id, device_validator))

        refs: list[str] = []
        seen: set[str] = set()
        for device in devices:
            for ref in device.get("dashboard", []):
                if ref in seen:
                    continue
                seen.add(ref)
                refs.append(ref)

        cards = []
        for ref in refs:
            card_id = card_id_from_ref(ref)
            try:
                url = source.card_record_url(ref)
            except SourceError as error:
                raise CatalogError(str(error) or "invalid_schema") from error
            response = await _fetch_json(url)
            if response.status != 200:
                raise CatalogError("artifact_unavailable")
            cards.append(validate_card(response.body, card_id, card_validator))
        return {**index, "devices": devices, "dashboard": cards}

    async def _refresh(self) -> dict:
        """Validate, expand devices, persist, then expose the result of one refresh."""
        correlation = uuid4()
        start = monotonic()
        previous = self.catalog
        self.outcome = "refreshing"
        self.events.record("refresh_start", correlation=correlation)
        stage = "refresh_failure"
        try:
            if self.catalog_file:
                raw = await self.hass.async_add_executor_job(read_local_catalog, self.hass, self.catalog_file)
                response = Response(200, body=raw)
            elif self.catalog_file == "":
                conditional = previous.etag if previous else None
                # A Pages refresh performs exactly one request, including on errors.
                response = await (
                    self.fetch(conditional) if self._fetch_injected
                    else _fetch_json(PUBLISHED_CATALOG_URL, etag=conditional)
                )
            else:
                pinned = await self._pin_source()
                fetch = self.fetch if pinned.ref == self.source.ref else bind_catalog_fetch(pinned)
                conditional = previous.etag if previous and pinned.ref == self.source.ref else None
                async with asyncio.timeout(HTTP_TIMEOUT * 3):
                    response = await fetch(conditional)
                    if response.status == 304 and previous is None:
                        response = await fetch(None)

            etag = response.etag if response.etag and _ETAG.fullmatch(response.etag) else None
            checked = datetime.now(UTC)
            if response.status == 304:
                if previous is None:
                    raise CatalogError("missing_cache")
                candidate = replace(previous, etag=etag or previous.etag, checked=checked)
            elif response.status == 200:
                stage = "validation_rejected"
                if self.catalog_file is None:
                    resolved = await self._async_resolve_index(response.body, source=pinned)
                    candidate = await self.hass.async_add_executor_job(self._accept_resolved, resolved, etag, checked)
                else:
                    candidate = await self.hass.async_add_executor_job(self._accept_bundle, response.body, etag, checked)
            else:
                raise CatalogError("http_status")

            stage = "cache_save_failure"
            write = self.hass.async_add_executor_job(self._write_cache, candidate)
            try:
                await asyncio.shield(write)
            except asyncio.CancelledError:
                try:
                    await write
                except (OSError, CatalogError):
                    pass
                raise
        except (CatalogError, TimeoutError, ClientError, OSError, SourceError) as error:
            if isinstance(error, CatalogError):
                code = str(error)
            elif isinstance(error, SourceError):
                code = str(error) if str(error) in SAFE_ERRORS else "invalid_schema"
            elif stage == "cache_save_failure":
                code = "cache_write"
            elif isinstance(error, TimeoutError):
                code = "timeout"
            else:
                code = "offline"
            self.error = code if code in SAFE_ERRORS else "invalid_schema"
            self.outcome = "error"
            self.events.record(stage, correlation=correlation, error=self.error,
                               duration_ms=int((monotonic() - start) * 1000))
        else:
            self.catalog = candidate
            self.error = None
            self.outcome = "updated" if response.status == 200 else "unchanged"
            revision = candidate.data["revision"]
            self.events.record("cache_save", correlation=correlation, revision=revision)
            self.events.record(f"refresh_{response.status}", correlation=correlation,
                               revision=revision, duration_ms=int((monotonic() - start) * 1000))
        return self.status()
