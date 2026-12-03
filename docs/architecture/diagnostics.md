# Application logging and downloadable diagnostics
2026-12-02 | Owner-requested cross-cutting MVP requirement. C1 establishes minimal foundation; C2/C3/C4 add events only as their features are implemented. Not Device Tools or a generic log platform.

## Architecture
Use Python logging under custom_components.sonoff_device_hub, HA native logger configuration and supported integration diagnostics (diagnostics.py candidate async_get_config_entry_diagnostics). Verify actual HA 2026.11.1 API/admin enforcement in implementation. Provide native Download diagnostics and a discoverable admin action in Hub (supported native handoff acceptable; if custom export needed, use authenticated HA endpoint with explicit backend admin checks, not public static routes or query-string tokens). JSON export UTF-8 with schema_version=1; no external upload, no telemetry, no automatic attachment to issues. User reviews and manually shares file. No reading entire home-assistant.log, .storage, configuration.yaml or third-party logs.

## Events
Use structured allowlisted fields at creation time, shared helper, UTC timestamp, severity, component, event_code, outcome, correlation_id (random per operation), duration_ms optional, safe_error_code optional, bounded numeric counters and approved version/revision fields. DEBUG only when explicitly enabled using HA controls; INFO transitions, WARNING recoverable degradation, ERROR failed operation. Do not log every device or polling loop; coalesce duplicates/rate-limit. No raw exception strings, stack locals, request/response bodies or arbitrary user data. Exception class and sanitized reason sufficient for C1; any extra debug details must be explicitly reviewed/redacted before emission.

| Stage | Events |
|---|---|
| C1 | setup/unload, catalog refresh start/200/304/failure, validation rejection, cache load/save, match aggregate counts and safe reason codes |
| C2 | blueprint preflight, integrity, apply/verify/restore/remove result (no YAML contents or automation inputs) |
| C3 | Quirk conflict/activation/restart/import result (no raw Python code or private paths) |
| C4 | schedule operation/read/write/read-back status, timeout/partial failure (no schedule values or actual device identifiers) |

Keep recent event ring in memory per runtime, candidate maximum 200 entries and 128 KiB serialized total, eviction oldest first, count dropped events; no disk journal in C1. Export maximum 256 KiB; cap/omit optional details with truncation indicator, keep essential status. Native HA log retention is HA-managed, not controlled by Hub. Recent ring resets at restart/unload; explain limitation, do not promise persistent history. Persisted transaction log belongs to C2 separate contract, not this ring.

## Export fields
schema_version, generated_at, app_version, ha_version, api_version, readiness, catalog {schema_version, revision, generated_at, last_checked_at, freshness, last_outcome, safe_error_code}, discovery {eligible_count, matched_count, unknown_count, excluded_count, reason_counts}, recent_events[], dropped_event_count, limitations[]. Allowlisted values only; omit unavailable fields or null consistently documented. No individual inventory by default. Provide safe filename sonoff-device-hub-diagnostics-UTC.json. Export offline and on catalog errors when config entry active. Native diagnostics may remain available on failed setup if safe minimal state can be obtained; do not fabricate status.

## Privacy/security
Never include HA/GitHub tokens, auth headers, cookies, usernames, device/user/entity IDs, IEEE/MAC/serial, IP/hostnames, local paths, user-defined names, configuration, schedules, raw payloads, URLs containing credentials/query strings or device registry dumps. Avoid raw error messages; use allowlist + defensive redaction (HA helper where appropriate); test nested malformed inputs and secret markers. Redact before logging, not just at export. No public static download. Admin only. Document remaining limitations: HA core/other integrations log independently; our export does not guarantee their logs are sanitized. Test export size/ring eviction, offline, denied access, sanitized exception and sensitive markers, reload/unload, safe failure and no network upload. Retain sanitized example and test evidence. No persistent logging framework or remote collector.

## v0.8 precedence

ADR-013/014 (PLAN v0.8) govern the target design: Hub is an extension manager only. Home lists SONOFF devices; only device detail shows applicable Blueprint, ZHA Quirk and Panel categories, no empty groups or top-level type tabs. Panels have independent HA UI and device operations, never embedded in Hub; Hub manages installation/update/removal and optional navigation. Each Quirk script has exactly one current upstream PR, no duplicate maintained Python source. Full reviewed Git commit SHA is its revision identity (short SHA displayed); compare approved artifact content/digest and catalog publication order for updates, not commit lexical order or SemVer. No bug/feature categorization or mandatory changelog. Historical source PR remains provenance only. See [v0.8 design](../architecture/v0.8-product-design.md) and [revision contract](../poc/v0.8-revision-contract.md) where relative paths apply.
Historical C1 specs/reports remain evidence of previous implementation, not new target. No business code or release authorized.
