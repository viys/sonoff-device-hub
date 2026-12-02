# C1 — Registry & Device Discovery development contract
2026-12-02 | Awaiting explicit implementation authorization. B-local and B-market.1/.2 owner accepted; [distribution evidence](b-market.2-report.md). ADR-010/011 define product scope. This contract governs C01–C05 and cross-cutting diagnostics; later interfaces are not implementation instructions.

## Objective and boundaries
Deliver a usable read-only SONOFF inventory and blueprint catalog with diagnostics inside the existing admin panel. Application owns canonical schema, client/cache, discovery/matching, UI, diagnostics and tests; extensions owns pinned schema reference and synthetic fixtures. No production catalog, real blueprint migration, artifact downloads, installer, device writes, ZHA commands, MQTT, Quirk/panel loader, SDK, new Release/Tag, master merge or listing application. No new repo or empty future tabs. Diagnostic export is read-only with respect to device and user configuration; bounded local cache/log metadata is allowed.

## Start
After approval, fetch both repos, check clean worktrees, fast-forward only; preserve local edits. Application poc/p0-b-local; extensions master; report exact commits. Push only with authorization. Read AGENTS, PLAN, ADR, this contract, [schema](../architecture/c1-registry-schema.md), [UI/API](../architecture/c1-ui.md), [diagnostics](../architecture/diagnostics.md). Candidate HA Container 2026.11.1 (B-market tested); verify image/digest/API, not minimum supported version. Use disposable isolated HA, loopback and test accounts. Real inventory only with separate permission for specified instance; read registry only, no device commands. No real private identifiers in committed fixtures or logs.

## Work and mandatory acceptance
| ID | Deliverable | Acceptance |
|---|---|---|
| C01 | Canonical draft 2020-12 JSON Schema, semantic validation, synthetic fixtures | Both repos validate same pinned schema digest; stable automation blueprint only, one source, empty dependencies; positive v1/v2 plus malformed, duplicate, dangling reference cases |
| C02 | Registry client/cache | Fixed source, bounded HTTP, ETag/304, startup/manual refresh and 24h browsing freshness, last-valid durable cache; test malformed, older revision, same revision changed bytes, timeout, offline restart, 304 without cache, failed persistence, concurrent refresh and unload |
| C03 | Inventory/matching | Verify actual HA registry API; two synthetic SONOFF model rules, unrelated manufacturer excluded, missing required evidence unknown, disabled/group/composite excluded, rename/remove reflected; actual read-only device evidence if separately approved, otherwise mark real hardware NOT RUN |
| C04 | Independent discovery | v1 then v2 fixture, identical app build hash, new available version visible, revoked version excluded, digest mutation rejected; no claim of installed update; no inventory sent remotely |
| C05 | UI, diagnostics and regression | My Devices and Blueprints data/details/search/refresh, dark/light, narrow/wide, keyboard, error/empty/stale/unknown; backend admin and strict input checks; diagnostic acceptance below; P0-B lifecycle/status regression; evidence report |

## Diagnostic acceptance (part of C05)
Implement HA standard logging, native integration diagnostics export and bounded recent structured diagnostic events; Device Hub admin-only Download diagnostics action (verify supported native handoff or authenticated download). Follow diagnostics.md. Inject synthetic secrets/identifiers into error inputs and assert absent from exported bytes and emitted log messages. Verify bounded count/bytes, eviction, export on offline/failure state, non-admin rejection and no unrelated HA logs/config. Include operation correlation, app/HA version, catalog revision/freshness, safe error codes and aggregate matching counts. No automatic upload or device commands. Verify no sensitive data in screenshots/report.

## Exit
All mandatory synthetic and isolated HA tests pass; real inventory test separately reported and owner review required if NOT RUN. Evidence includes exact source commits/schema hash, app build hash, commands, logs, screenshots, sanitized example diagnostic and test matrix PASS/FAIL/BLOCKED/NOT RUN. No false success, secret leak, unauthorized access or unexpected device/config mutation; any such event blocks signoff. Stop after report, no C2 or Release. Production trust/signatures, automatic Marketplace update discovery, formal listing and executable-extension policy remain separate.
