# System design

Status: reviewed proposal, 2026-12-02. Sources: [PLAN](../../PLAN.md), [application research](../research/application-architecture.md), [registry](../research/registry.md), [device discovery](../research/device-discovery.md), [frontend](../research/frontend-architecture.md), [release](../research/release-engineering.md), [installation](../research/extension-installation.md).

## MVP implementation boundary

MVP 1.0 is limited to Blueprint Manager (blueprint), ZHA Quirk Manager (zha_quirk), and Device Panels (panel; first real panel ZBL Weekly Schedule), with only the shared registry, discovery, compatibility, UI, security and lifecycle capabilities required by those three. Z2M external converters, dashboard cards, packs, presets, tools, firmware, general SDK, public community intake and custom sources are planning-only; do not implement or scaffold them. Modular, data-driven core, two repositories and independent extension releases remain required. Each phase requires owner authorization; this scope decision does not authorize implementation or publication.

See [MVP scope](mvp-scope.md). Diagrams and directory trees below describe long-term architecture; Z2M, card and other deferred branches are not implementation instructions.

SONOFF-only product: discover and recommend extensions for supported SONOFF devices, using curated model/fingerprint rules rather than manufacturer display text alone. Non-SONOFF devices may participate in a SONOFF automation (e.g. a remote temperature source) but are not independent supported products. Keep shared implementation modular and data-driven; do not build a cross-brand marketplace, public extension intake or arbitrary custom sources. Any future change of product scope requires an explicit new owner decision.

## Cross-cutting diagnostics

Use [diagnostics](diagnostics.md) from C1: HA logging, bounded recent events and admin-only sanitized export. This is application-side infrastructure; extensions contribute safe event codes only when implemented. No remote collection.

## Context and boundaries

```mermaid
flowchart LR
 M[HA Marketplace] -->|App release| H
 subgraph HA[User Home Assistant]
 H[Device Hub integration] --> UI[Single admin panel]
 UI --> API[Authenticated WS]
 API --> S[Application services]
 S --> D[Discovery and matching]
 S --> R[Registry client]
 S --> L[Lifecycle manager]
 L --> T[Typed installers]
 D --> A[Integration adapters]
 T --> A
 S --> P[Local storage]
 end
 R -->|HTTPS read only| C[Extensions catalog]
 T -->|Approved artifacts| E[SONOFF extension releases]
 A --> Z[HA / ZHA]
```

Marketplace distributes the application only. Extensions repository owns catalog and maintained content; external contributions for SONOFF require review and preserve provenance. No runtime dependency on the old blueprints repository. No device inventory sent to catalog. Core must not contain manufacturer-specific protocol or model logic.

## Modules and dependency direction

| Module | Owns | Must not own |
|---|---|---|
| Integration runtime | Config entry, startup/unload, service composition | Device protocol |
| API | HA authorization, request validation, DTO conversion | Direct file writes |
| Discovery | Local inventory and event subscription | Remote downloads |
| Matching | Pure rule evaluation and compatibility reasons | Network or HA mutations |
| Registry | Fetch, validation, source isolation, cached snapshot | Installation |
| Planner | Release selection, dependency graph, conflict/risk plan | Side effects |
| Lifecycle | Durable operation state, locking, backup, recovery | Type-specific protocol |
| Installers | Typed apply/verify/restore implementation | Arbitrary shell or user-supplied paths |
| Adapters | HA/ZHA/Z2M version-sensitive interfaces | Brand-specific logic |
| Storage | Versioned local records, ownership and journal | Remote catalog authoring |
| Frontend | Navigation, status, approval UX | Security authority |

API -> services -> domain/ports; adapter and storage implementations satisfy ports. Matching and planner remain testable without HA. Do not create empty modules for future types.

## Proposed layout (incremental)

```text
custom_components/sonoff_device_hub/
  __init__.py, manifest.json, config_flow.py
  runtime.py, websocket.py, panel.py
  registry/, discovery/, compatibility/
  lifecycle/, installers/, adapters/, security/
  storage.py, translations/, brand/, frontend/
frontend/src/
  app/, views/, components/, api/, state/, i18n/
schemas/
sdk/
tests/
docs/
.github/workflows/
hacs.json
```

The tree above is a future reference, not a creation checklist. P0-B uses only the [minimal layout](../poc/p0-b-development-contract.md), no storage abstraction, ports, registry or installers. C1 introduces read-only registry/discovery; C2 blueprint; C3 Quirk; C4 minimal ZBL panel interface after gates. General SDK and all non-MVP installers deferred. Source frontend is outside distributable directory; Vite output packaged inside integration. Python and TS dependency versions selected after build compatibility test. npm single project is the P0-B candidate per ADR-003; workspace deferred.

## Runtime lifecycle

Single config entry candidate. In later phases setup loads storage; P0-B uses only HA config entry. Setup registers process-wide static routes and WS handlers idempotently, registers panel, then attaches entry-scoped tasks/listeners. WS handlers resolve active runtime; after unload reject calls rather than access stale entry. Unload cancels refresh/tasks safely, removes panel and unsubscribes; active durable operations must settle or persist recoverable state before unload. Routes that HA cannot remove expose only public bundled static assets; authenticated commands reject inactive runtime. Failed setup rolls back panel/listeners and clears runtime; registration guards must reflect actual successful registration. Initial P0-B has no remote catalog or installer. P0-C starts with cache/read-only discovery; blueprint activation is separate gate.

## Local storage boundaries

Use HA storage helper for versioned metadata and validated cache, not direct .storage edits. Proposed managed data area below HA config, outside replaceable custom_components/sonoff_device_hub; exact path and HA Store keys determined in PoC. Separate cached catalog, installed records and durable transaction journal. Store cache plus ETag atomically; record raw artifact hash and actual installed hash independently. Backups and staging are private, bounded and never served via static paths. Type-specific owned resources (blueprint YAML, configured quirk directory, card resource, Z2M bridge file) tracked by canonical target. Never overwrite unowned resources or silently remove upon app uninstall. Default preserve extension files and records on app removal; later reinstall reconciles recorded ownership and on-disk state, never assumes ownership based on filename. No arbitrary target path supplied by remote manifest.

## Failure and trust boundaries

Admin required for all initial Hub WS operations; explicit approval for mutation. Network inputs and publisher metadata are untrusted; hashes verify integrity against trusted catalog, not code safety. Unknown compatibility blocks all install/update in C2, not just automatic actions. Offline cache usable for viewing; new installs/updates require successful online revalidation of catalog and revocations before mutation. Local restore/removal may proceed under separate verified ownership/approval even offline. Revoked installed versions remain recorded and warn; no silent deletion. Quirk, converter and downloaded JS gated by policy and isolated test, no auto enabling external JS. Rollback is verified, not guaranteed; uncertain state reported as recovery_required. Details in [interfaces](interfaces.md).

## Scope

Product MVP is exactly blueprint, quirk and ZBL-first panel subject to evidence/policy; C1 is read-only. C4 first inspects the existing ZBL editor source, ownership/license, actual protocol, device/firmware match, read/write and group activation semantics. Screenshot-derived UX target: three groups, seven-day timelines, up to 12 points per day, time/temperature editing, copy day to weekdays/weekend/all days, read whole week, discard, explicit save and read-back verification. These limits are ZBL UI observations, not verified protocol constants. Reading may activate a group: classify any such command as a mutation, disclose and require explicit consent; do not silently switch schedules on opening. Use a narrow versioned panel context and allowlisted operations bound to the selected device, admin checks and validated ranges; no arbitrary command or raw cluster write endpoint, no broad SDK. Keep ZBL logic in extension content, not core. Validate existing implementation before deciding reuse or adaptation. Downloaded JS/Python execution requires policy/trust gate; if disallowed, propose supported user-directed handoff or reviewed bundled panel alternative for explicit owner approval (independent panel updates not proven in bundled alternative). No bypass. B-local and B-market are separate gates; local pass does not prove distribution. Z2M, cards, packs, presets, tools and OTA retain existing roadmap. No support claims, final dependency versions or Marketplace approval implied.

## v0.8 precedence

ADR-013/014 (PLAN v0.8) govern the target design: Hub is an extension manager only. Home lists SONOFF devices; only device detail shows applicable Blueprint, ZHA Quirk and Panel categories, no empty groups or top-level type tabs. Panels have independent HA UI and device operations, never embedded in Hub; Hub manages installation/update/removal and optional navigation. Each Quirk script has exactly one current upstream PR, no duplicate maintained Python source. Full reviewed Git commit SHA is its revision identity (short SHA displayed); compare approved artifact content/digest and catalog publication order for updates, not commit lexical order or SemVer. No bug/feature categorization or mandatory changelog. Historical source PR remains provenance only. See [v0.8 design](../architecture/v0.8-product-design.md) and [revision contract](../poc/v0.8-revision-contract.md) where relative paths apply.
Historical C1 specs/reports remain evidence of previous implementation, not new target. No business code or release authorized.
