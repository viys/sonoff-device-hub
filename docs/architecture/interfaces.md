# Module interface specification — draft v1

2026-12-02 | Conceptual contracts, not executable signatures or final API. See [system design](system-design.md), [protocol](registry-protocol.md), [installation research](../research/extension-installation.md).

## MVP scope

MVP 1.0 is limited to Blueprint Manager (blueprint), ZHA Quirk Manager (zha_quirk), and Device Panels (panel; first real panel ZBL Weekly Schedule), with only the shared registry, discovery, compatibility, UI, security and lifecycle capabilities required by those three. Z2M external converters, dashboard cards, packs, presets, tools, firmware, general SDK, public community intake and custom sources are planning-only; do not implement or scaffold them. Modular, data-driven core, two repositories and independent extension releases remain required. Each phase requires owner authorization; this scope decision does not authorize implementation or publication.

C1 read-only interfaces, C2 single blueprint lifecycle, C3 Quirk, C4 narrow ZBL panel operations. Future interfaces below are conceptual, not a checklist. C4 first inspects the existing ZBL editor source, ownership/license, actual protocol, device/firmware match, read/write and group activation semantics. Screenshot-derived UX target: three groups, seven-day timelines, up to 12 points per day, time/temperature editing, copy day to weekdays/weekend/all days, read whole week, discard, explicit save and read-back verification. These limits are ZBL UI observations, not verified protocol constants. Reading may activate a group: classify any such command as a mutation, disclose and require explicit consent; do not silently switch schedules on opening. Use a narrow versioned panel context and allowlisted operations bound to the selected device, admin checks and validated ranges; no arbitrary command or raw cluster write endpoint, no broad SDK. Keep ZBL logic in extension content, not core. Validate existing implementation before deciding reuse or adaptation. Downloaded JS/Python execution requires policy/trust gate; if disallowed, propose supported user-directed handoff or reviewed bundled panel alternative for explicit owner approval (independent panel updates not proven in bundled alternative). No bypass.

SONOFF-only product: discover and recommend extensions for supported SONOFF devices, using curated model/fingerprint rules rather than manufacturer display text alone. Non-SONOFF devices may participate in a SONOFF automation (e.g. a remote temperature source) but are not independent supported products. Keep shared implementation modular and data-driven; do not build a cross-brand marketplace, public extension intake or arbitrary custom sources. Any future change of product scope requires an explicit new owner decision.

## C1 concrete scope

[c1-ui.md](c1-ui.md) defines C1 read-only API and [diagnostics.md](diagnostics.md) the bounded admin export. These supersede conceptual C1 method signatures below; future install APIs remain deferred.

## Internal contracts

All asynchronous I/O runs through HA-compatible async adapters; blocking file access goes to executor. Return typed results; cancellation must not be swallowed. Domain modules take immutable snapshots and have no HA imports where practical.

| Port / operation | Input | Output / guarantee |
|---|---|---|
| Registry.refresh | source ID, force flag | snapshot revision, freshness, outcome; single flight |
| Registry.snapshot | source ID | validated immutable snapshot or unavailable |
| Discovery.list | optional integration filter | normalized devices with provenance |
| Discovery.subscribe | callback | unsubscribe handle, debounced changes |
| Matching.evaluate | device, rule, environment | compatible/incompatible/unknown, reasons, missing fields |
| Planner.create | source/extension ID, action, requested version or auto, resource scope, optional matching device IDs | immutable expiring plan, ordered dependencies and warnings |
| Lifecycle.approve | plan ID, caller identity, idempotency key | operation ID; revalidate permission and plan |
| Lifecycle.status | operation ID | persisted state, step, sanitized error |
| Installer.preflight | resolved release and target | supported action, ownership, activation requirements |
| Installer.apply | verified staged bytes, authorized plan, backup reference | written resource evidence |
| Installer.verify | expected target and installed revision | active/pending/failed/unknown |
| Installer.restore | backup and current revision | verified restoration or recovery_required |
| Installer.remove | owned resource and precondition | removal evidence; refuses active references |
| Store | versioned DTOs | migration-aware durable records |

Installer selection is closed allowlist by type; no manifest-defined command. Blueprint backend interface remains to validate; use supported HA import UX if unsupported. Quirk activation requires configured directory and separate restart/reload verification. Z2M requires explicit bridge and enable_external_js; no automatic enabling. Panel runtime loading is C4 and policy-gated; cards and Z2M are post-MVP planning only.

## WebSocket RFC

Namespace sonoff_device_hub/. Reuse HA authenticated connection and native result/error envelope. All initial methods require admin in backend. P0-B exact experimental status DTO and errors are in [development contract](../poc/p0-b-development-contract.md). Protocol negotiation through get_status; no tokens exposed to frontend. Request size and pagination bounded; list cursors tied to snapshot revision. Proposed names:

| Method suffix | Request fields (besides HA id/type) | Result | Phase |
|---|---|---|---|
| get_status | none | api_version, app_version, capabilities, readiness | P0-B |
| list_devices | cursor?, limit?, integration? | items, next_cursor, inventory_revision | P0-C |
| list_extensions | cursor?, limit?, device_id?, type?, query? | items, next_cursor, catalog_revision | P0-C |
| refresh_catalog | source_id | outcome, revision, freshness | P0-C |
| get_extension | source_id, extension_id | details, versions, match reasons | P0-C |
| create_plan | source_id, extension_id, action, version?, resource_scope, device_ids? | plan_id, expiry, steps, conflicts, risks | blueprint gate |
| approve_plan | plan_id, idempotency_key | operation_id | blueprint gate |
| get_operation | operation_id | state, steps, pending activation, error | blueprint gate |
| subscribe_operations | none | initial snapshot and change events; cleanup on disconnect | later |
| list_installed | cursor?, limit? | records and effective states | blueprint gate |

No arbitrary URL, filesystem path, command, token or raw broker topic in install request. Plan created and approved by same admin (or regenerated for another), bound to selected artifact digest, snapshot revision, target identity, local revision and dependency versions. Expiry and recheck on approval; changed material facts require new plan. Idempotency scoped by user + key with request/plan digest; same key with different request rejected, exact replay returns recorded operation. Recheck under target lock immediately before mutation (including latest validated catalog, revocation, permissions and local revision). C2 starts with single target; do not implement a distributed transaction engine. Do not retry ambiguous remote mutations automatically.

## Data and states

Device DTO: local_id, integration, config_entry_id, bridge_id?, manufacturer/model/model_id?, firmware {value, scheme, provenance}?, hardware?, capabilities, observed_at, freshness, kind, disabled. IEEE and raw registry details remain local and omitted from generic frontend DTO unless needed. Match reasons identify rule and missing constraints.

InstalledRecord key = source_id + extension_id + canonical resource scope; global blueprint/quirk/card ownership not duplicated per matching device. Matching device IDs are evidence, not install targets. Physical target ownership index is unique across all sources/extensions: e.g. HA instance + normalized blueprint path, or bridge ID + converter basename. Source namespace does not permit collision. C2 permits one blueprint resource only; dependency graph and batch operations deferred. Remove uses installed record, not remote release availability. Record version, artifact digest, installed hash, owned resource IDs, prior backup reference, dependency references, activation and verification timestamp.

```mermaid
stateDiagram-v2
 [*] --> planned
 planned --> approved
 planned --> expired
 planned --> cancelled
 approved --> staging
 approved --> cancelled
 approved --> failed
 staging --> applying
 staging --> failed
 staging --> cancelled
 applying --> verifying
 applying --> restoring
 applying --> recovery_required
 verifying --> succeeded
 verifying --> pending_activation
 verifying --> restoring
 verifying --> recovery_required
 pending_activation --> verifying
 pending_activation --> recovery_required
 restoring --> rolled_back
 restoring --> recovery_required
```

Diagram is a future conceptual model, not P0-B implementation. Remove is an explicit planned action with owned target and reference checks; no remote download required. Pre-mutation validation failure terminates without rollback. After mutation failure, restore only if current resource matches expected post-write revision and backup is available; otherwise recovery_required. Persist intent before external side effect, record evidence after. Lock by canonical target, acquire multiple locks in deterministic order, protect against stale local hash. Cancellation before mutation may terminate; during mutation finish safe checkpoint. On restart inspect journal and real resources; never blindly replay. Pending activation is not success. Update failure retains old verified record where possible; report uncertain state separately.

Errors: forbidden, invalid_request, unsupported_schema, source_unavailable, stale_catalog, incompatible, compatibility_unknown, dependency_conflict, ownership_conflict, plan_expired, plan_changed, hash_mismatch, unsafe_artifact, target_unavailable, activation_pending, verification_failed, recovery_required. Return stable code and localized safe message, no stack/credentials. Native HA errors mapped at boundary.

## Compatibility and validation

API major version is independent from catalog schema and app SemVer. Additive fields may be ignored only where specified; reject unsupported major versions. P0-B implements get_status only; remaining names are reviewable design, not commitments. Test non-admin, invalid payload, stale plan, duplicated approval, failure/restart and unload. No interface code created.

## v0.8 precedence

ADR-013/014 (PLAN v0.8) govern the target design: Hub is an extension manager only. Home lists SONOFF devices; only device detail shows applicable Blueprint, ZHA Quirk and Panel categories, no empty groups or top-level type tabs. Panels have independent HA UI and device operations, never embedded in Hub; Hub manages installation/update/removal and optional navigation. Each Quirk script has exactly one current upstream PR, no duplicate maintained Python source. Full reviewed Git commit SHA is its revision identity (short SHA displayed); compare approved artifact content/digest and catalog publication order for updates, not commit lexical order or SemVer. No bug/feature categorization or mandatory changelog. Historical source PR remains provenance only. See [v0.8 design](../architecture/v0.8-product-design.md) and [revision contract](../poc/v0.8-revision-contract.md) where relative paths apply.
Historical C1 specs/reports remain evidence of previous implementation, not new target. No business code or release authorized.
