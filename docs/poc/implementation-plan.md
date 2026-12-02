# PoC implementation plan — approval required

2026-12-02. B-local implemented and owner accepted; see [acceptance](p0-b-acceptance.md) and [report](p0-b-local-report.md). B-market NOT RUN; C1 NOT STARTED. [P0-B development contract](p0-b-development-contract.md) is the scoped handoff. This refines [research gates](../research/poc-and-open-questions.md). Target local HA Container on Windows/Docker or isolated equivalent; candidate pinned HA 2026.11.0, not minimum supported version. Verify image/tag availability and current stable before testing. Use separate config volume, disposable data, no production Zigbee network, secrets or real user automation. Owner approves each mutation gate and any release.

## P0-B: application only (B-local — ACCEPTED)

| Work ID | Deliverable | Acceptance |
|---|---|---|
| B01 | Minimal custom integration manifest/config flow/runtime | Config entry setup, duplicate entry prevented, clean unload |
| B02 | Minimal Lit panel and get_status WS | Admin can open; direct non-admin call rejected; no second auth |
| B03 | Build and package | Lockfile build, manifest version, complete runtime assets, ZIP layout checked |
| B04 | Isolated install/upgrade/reload/remove | Manual local package install and two local versions; correct restart indication, no duplicate routes, stale cache avoided; partial failure and remove/re-add tested |
| B05 | Evidence report | Exact HA image/version, commit, commands, logs, checks and failures |

No remote fetch, installers, device writes, community SDK, release publishing or UI polish beyond necessary error/status display. Local build/test commands selected and recorded when actual tooling exists; do not claim tests run now.

## B-market: separate distribution gate

Next recommended gate: [B-market development contract](b-market-development-contract.md). BM01–03 readiness requires explicit start authorization; BM04–08 actual distribution requires separate publication approval. No release in preparation. Catalog listing and executable-manager eligibility are separate. B-market may remain BLOCKED/DEFERRED while read-only C1 proceeds only after explicit owner risk acceptance and authorization; do not claim Marketplace readiness.

## P0-C1: catalog and discovery (read-only)

| Work ID | Deliverable | Acceptance |
|---|---|---|
| C01 | Canonical schema subset and synthetic fixture | Both repos validate same pinned blueprint-only subset; stable channel, empty dependencies, one source; no production registry yet |
| C02 | Catalog refresh/cache | 200/304, malformed JSON, wrong schema, duplicate IDs, older revision, offline, stale and missing cache |
| C03 | Discovery/matcher | HA inventory, synthetic non-SONOFF rule, missing fields -> unknown, rename/remove and duplicate groups handled |
| C04 | Independent update simulation | Fixture v1 then v2 catalog with unchanged app; revoked release not selectable; no device data sent |
| C05 | Review | Check memory/size limits, API permissions, source isolation and UI status |

Use local HTTP fixture/mocked transport in tests; production HTTPS rules retained. Remote test catalog/asset publication only with owner approval and visibly test-only path/channel.

## P0-C2: synthetic automation blueprint installer

Proceed only after C1 pass, supported HA adapter verification and policy review for blueprint operation. No Python/JS or OTA activation.

| Work ID | Deliverable | Acceptance |
|---|---|---|
| C06 | Plan + artifact verification | Admin approval bound to digest/target, online catalog revalidation, stale plan rejected, hash mismatch no writes |
| C07 | Owned YAML install | Validated safe path, no overwrite user file, visible HA blueprint, no automatic automation execution |
| C08 | Update and restore | Existing reference remains valid, changed inputs blocked or explained, backup and reload status verified |
| C09 | Failure injection | Crash before/after write, concurrent change, duplicate approval, restore failure; durable recovery state |
| C10 | Uninstall | Referenced blueprint blocked, only owned unused file removed, user data preserved |

If backend interface unsupported, implement no bypass; document native import handoff alternative and reconsider scope. No fabricated connection or privileged localhost token.

## Exit criteria and decision gate

Record PASS/FAIL/BLOCKED/NOT RUN per work ID with actual evidence. B-local accepted; B-market preferred next. C1 requires owner authorization after B-market acceptance or explicit distribution-risk acceptance; C1 before C2 with separate authorization. Any unauthorized write, lost user file, incorrect success or non-admin access is a stop condition. Report failed/unrun tests explicitly. Marketplace public submission and executable installers require separate approval, policy confirmation, licensing and safety validation. No target dates or final versions promised. Architecture docs are proposals, not task execution authorization.
