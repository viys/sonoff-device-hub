# Registry architecture — P0-A batch 3

Date: 2026-12-02. Status: source-backed proposal, not implemented. Baseline [HA Core 2026.11.0, 74cf5a49](https://github.com/home-assistant/core/tree/74cf5a49c63ed8d4d87717844bf14f79c28c9cea). Follow the existing two-repository PLAN.md.

## Native Marketplace evidence

- [data_client.py:24–201](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/marketplace/data_client.py#L24-L201): per-category catalog, per-entry schema validation, separate removed/critical feeds, bounded read, 60-second timeout, If-None-Match, 304 handling, endpoint fallback. Remembers ETag only after usable response. It permits partial valid entries; an entirely invalid nonempty section fails.
- [base.py:900–956](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/marketplace/base.py#L900-L956): six-hour catalog/removed/critical refresh, independent custom repository refresh.
- [base.py:1104–1245](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/marketplace/base.py#L1104-L1245): preserves existing repository state when a request fails, notifies listeners on reachability changes, reconciles by repository identity and preserves installed domain; no assumption that missing entries imply uninstall.
- [base.py:961–1067](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/marketplace/base.py#L961-L1067): bounded downloads, endpoint fallback, limited retries and rate-limit handling.
- [utils/version.py](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/marketplace/utils/version.py): AwesomeVersion comparison returns unknown for uncomparable strings. [const.py](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/marketplace/const.py): 100 MiB transfer/expanded limit and 50,000 archive entries. These limits are not proposed defaults for Device Hub.

Do not import Marketplace private implementation as a runtime dependency. Its repository-centric model differs from our extension-centric monorepo.

## Proposed catalog RFC (not a finalized schema)

Use one self-contained generated registry/index.json in sonoff-device-hub-extensions for initial scale. Application repository owns canonical versioned schema; extensions CI consumes a pinned schema release. Source metadata can remain split by publisher, extension and device; generated snapshot is atomic at the Git commit level. Keep revocations in snapshot initially to avoid inconsistent separate generations.

| Logical field | Purpose |
|---|---|
| schema_version, revision, generated_at | Protocol, monotonic snapshot generation and UTC timestamp |
| publishers | Stable publisher IDs, provenance, trust labels |
| devices | Stable catalog device IDs, integration-specific matching rules |
| extensions | Stable publisher.extension ID, type, presentation, supported devices |
| releases | Per-extension immutable version record, compatibility, dependency constraints, artifact URL, size, SHA-256 |
| revocations | Extension/version/hash affected, reason, timestamp |
| channels | Stable and beta selection rules |

Proposed initial URL: https://raw.githubusercontent.com/viys/sonoff-device-hub-extensions/master/registry/index.json (not yet published). Do not include device instances, IEEE addresses, user tokens or local settings in public data. No arbitrary shell commands or remote executable matching expressions. Custom sources remain isolated namespaces and do not silently override curated IDs.

## Client lifecycle

```mermaid
flowchart TD
 A[Startup or scheduled refresh] --> B[Conditional HTTPS request]
 B --> C{304 with valid local cache?}
 C -->|Yes| D[Keep snapshot]
 C -->|No| E[Bounded parse and validate]
 E -->|Valid| F[Atomically store snapshot and ETag]
 E -->|Invalid or offline| G[Keep last valid cache and mark stale]
 F --> H[Recompute matches and available versions]
 D --> H
 G --> H
```

Use HA-managed HTTP session and storage; confirm exact APIs in PoC. Single-flight refresh per source, bounded response and parse depth, deadline, backoff with jitter; manual refresh throttled. Initial 24-hour cadence is a proposal, not a requirement; revocation freshness needs separate review. ETag scoped to exact source URL; 304 without local validated content triggers unconditional retry. Persist snapshot plus validator together; update ETag only after successful validation/storage. Prevent older snapshots replacing newer ones unless explicit trusted recovery procedure. Do not treat a network failure or omission as deletion; explicit revocation disables future install and warns for installed versions, not silent removal. Reject whole invalid initial snapshot instead of partially accepting entries until safe merge semantics exist.

## Version and compatibility

Use strict SemVer for project extension versions, separate HA calendar versions and adapter-specific upstream/library versions. Never compare arbitrary firmware strings lexically; use explicitly declared scheme or exact match, otherwise unknown. Filter revoked, unsupported schema/type, channel, compatibility and dependencies before selecting highest valid version. Distinguish incompatible, unknown and compatible; do not equate unknown with supported. Detect dependency cycles and conflicting file ownership; pin selected artifact in install plan. App version stays unchanged for supported schema/type updates.

## Acceptance and open issues

Validate 200/304, corrupt JSON, invalid schema, missing cache, source outage, delayed concurrent result, version rollback, duplicate IDs, revocation, channel and dependency selection, offline stale banner, and independent extension update with unchanged app release. Signing/key rotation, minimum schema compatibility and exact freshness thresholds remain RFCs. No catalog, client or schema created in this batch.
