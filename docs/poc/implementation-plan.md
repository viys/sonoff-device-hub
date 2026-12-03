# PoC implementation plan — approval required

2026-12-02. B-local implemented and owner accepted; see [acceptance](p0-b-acceptance.md) and [report](p0-b-local-report.md). B-market.1 BM01–03 reported PASS and owner accepted; BM04–08 reported PASS and owner accepted; scheduled discovery NOT RUN; C1–C4 reported implemented; R1–R6 revision pending. [P0-B development contract](p0-b-development-contract.md) is the scoped handoff. This refines [research gates](../research/poc-and-open-questions.md). Target local HA Container on Windows/Docker or isolated equivalent; candidate pinned HA 2026.11.0, not minimum supported version. Verify image/tag availability and current stable before testing. Use separate config volume, disposable data, no production Zigbee network, secrets or real user automation. Owner approves each mutation gate and any release.

## Current handoff

Use [v0.8 revision contract](v0.8-revision-contract.md) for next implementation. Original phase definitions below are historical baseline, not renewed authorization.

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

B-market.1 and B-market.2 accepted; [report](b-market.2-report.md). Native custom-link distribution verified per report. Scheduled discovery NOT RUN; original evidence not independently reviewed. Formal listing and executable-extension eligibility separate.

## P0-C1: catalog and discovery (read-only)

[C1 contract](c1-development-contract.md), [schema](../architecture/c1-registry-schema.md), [UI](../architecture/c1-ui.md) and [diagnostics](../architecture/diagnostics.md) govern implementation. Diagnostic download and sanitized logging required in C05. No artifact download or installer.

SONOFF-only positioning confirmed by ADR-011; MVP scope confirmed in [ADR-010](../decisions/architecture-decisions.md) and [scope](../architecture/mvp-scope.md). Start synthetic blueprint-only schema; after fixture tests use authorized read-only real HA device inventory and representative SONOFF matching rules, retain non-SONOFF fixture as a negative independent-device match test, plus two SONOFF model fixtures. Show actual device/extension list and details; no placeholder install actions.

| Work ID | Deliverable | Acceptance |
|---|---|---|
| C01 | Canonical schema subset and synthetic fixture | Both repos validate same pinned blueprint-only subset; stable channel, empty dependencies, one source; no production registry yet |
| C02 | Catalog refresh/cache | 200/304, malformed JSON, wrong schema, duplicate IDs, older revision, offline, stale and missing cache |
| C03 | Discovery/matcher | HA inventory, two synthetic SONOFF model rules and negative non-SONOFF fixture, missing fields -> unknown, rename/remove and duplicate groups handled |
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

After synthetic C06–C10 pass, separately approve one authorized existing remote-temperature blueprint migration; validate real import/update and references without changing existing user links. No Quirk or panel implementation in C2.

## P0-C3: ZHA Quirk Manager

Separate authorization after C2 and policy/trust review. Q01 inspect selected real quirk source/license, actual ZHA version, raw signature and firmware compatibility. Q02 plan/backup/install owned file in configured directory, detect official/custom conflicts, no silent YAML edits. Q03 verify activation after supported restart/reload on isolated test HA and separately approved real paired device; check entities and existing automations, pending state until verified. Q04 update/remove/restore and failure tests; preserve user files. Q05 report. No general script runner or arbitrary code sources. Stop if policy disallows execution, import fails, existing device mapping breaks or recovery cannot be verified.

## P0-C4: Device Panels — ZBL Weekly Schedule

Separate authorization after C3; inspect actual editor and device protocol first. C4 first inspects the existing ZBL editor source, ownership/license, actual protocol, device/firmware match, read/write and group activation semantics. Screenshot-derived UX target: three groups, seven-day timelines, up to 12 points per day, time/temperature editing, copy day to weekdays/weekend/all days, read whole week, discard, explicit save and read-back verification. These limits are ZBL UI observations, not verified protocol constants. Reading may activate a group: classify any such command as a mutation, disclose and require explicit consent; do not silently switch schedules on opening. Use a narrow versioned panel context and allowlisted operations bound to the selected device, admin checks and validated ranges; no arbitrary command or raw cluster write endpoint, no broad SDK. Keep ZBL logic in extension content, not core. Validate existing implementation before deciding reuse or adaptation. Downloaded JS/Python execution requires policy/trust gate; if disallowed, propose supported user-directed handoff or reviewed bundled panel alternative for explicit owner approval (independent panel updates not proven in bundled alternative). No bypass.

| Work ID | Acceptance |
|---|---|
| P01 | Source/provenance/license and protocol review; actual supported device/firmware and side effects documented |
| P02 | Minimal versioned panel interface; safe install/update/open/remove; admin and device binding enforced; no arbitrary JS source or generic SDK |
| P03 | Read actual schedule, edit times/temperatures, select group/day, copy days, discard; enforce verified limits; no implicit mutation |
| P04 | Explicit save, serialized writes, read-back compare, timeout/partial failure visible, no false success or blind retries; restore only if supported and approved |
| P05 | Real-device and isolated HA regression, permissions, independent version update, responsive UI, evidence report |

## MVP 1.0 integration gate

Only three core functions plus necessary shared services. Verify real blueprint, real Quirk and ZBL panel end-to-end, independent updates with unchanged app, native distribution, security and recovery. Searchable catalog listing is separate publication approval. If feature blocked by policy or rights, report BLOCKED and seek decision. No other feature implementations, SDK or community intake.

## Exit criteria and decision gate

Record PASS/FAIL/BLOCKED/NOT RUN per work ID with actual evidence. B-local and B-market accepted; C1 requires explicit owner authorization; C1 before C2 before C3 before C4, each with separate authorization and previous evidence review. Any unauthorized write, lost user file, incorrect success or non-admin access is a stop condition. Report failed/unrun tests explicitly. Marketplace public submission and executable installers require separate approval, policy confirmation, licensing and safety validation. No target dates or final versions promised. Architecture docs are proposals, not task execution authorization.

## v0.8 precedence

ADR-013/014 (PLAN v0.8) govern the target design: Hub is an extension manager only. Home lists SONOFF devices; only device detail shows applicable Blueprint, ZHA Quirk and Panel categories, no empty groups or top-level type tabs. Panels have independent HA UI and device operations, never embedded in Hub; Hub manages installation/update/removal and optional navigation. Each Quirk script has exactly one current upstream PR, no duplicate maintained Python source. Full reviewed Git commit SHA is its revision identity (short SHA displayed); compare approved artifact content/digest and catalog publication order for updates, not commit lexical order or SemVer. No bug/feature categorization or mandatory changelog. Historical source PR remains provenance only. See [v0.8 design](../architecture/v0.8-product-design.md) and [revision contract](../poc/v0.8-revision-contract.md) where relative paths apply.
Historical C1 specs/reports remain evidence of previous implementation, not new target. No business code or release authorized.
