# System design

Status: reviewed proposal, 2026-12-02. Sources: [PLAN](../../PLAN.md), [application research](../research/application-architecture.md), [registry](../research/registry.md), [device discovery](../research/device-discovery.md), [frontend](../research/frontend-architecture.md), [release](../research/release-engineering.md), [installation](../research/extension-installation.md).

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
 T -->|Approved artifacts| E[Publisher releases]
 A --> Z[HA / ZHA / Z2M]
```

Marketplace distributes the application only. Extensions repository owns catalog and maintained content; community authors own their artifacts. No runtime dependency on the old blueprints repository. No device inventory sent to catalog. Core must not contain manufacturer-specific protocol or model logic.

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

The tree above is a future reference, not a creation checklist. P0-B uses only the [minimal layout](../poc/p0-b-development-contract.md), no storage abstraction, ports, registry or installers. P0-C introduces registry, discovery and blueprint path incrementally. SDK and executable panel loader deferred. Source frontend is outside distributable directory; Vite output packaged inside integration. Python and TS dependency versions selected after build compatibility test. npm single project is the P0-B candidate per ADR-003; workspace deferred.

## Runtime lifecycle

Single config entry candidate. In later phases setup loads storage; P0-B uses only HA config entry. Setup registers process-wide static routes and WS handlers idempotently, registers panel, then attaches entry-scoped tasks/listeners. WS handlers resolve active runtime; after unload reject calls rather than access stale entry. Unload cancels refresh/tasks safely, removes panel and unsubscribes; active durable operations must settle or persist recoverable state before unload. Routes that HA cannot remove expose only public bundled static assets; authenticated commands reject inactive runtime. Failed setup rolls back panel/listeners and clears runtime; registration guards must reflect actual successful registration. Initial P0-B has no remote catalog or installer. P0-C starts with cache/read-only discovery; blueprint activation is separate gate.

## Local storage boundaries

Use HA storage helper for versioned metadata and validated cache, not direct .storage edits. Proposed managed data area below HA config, outside replaceable custom_components/sonoff_device_hub; exact path and HA Store keys determined in PoC. Separate cached catalog, installed records and durable transaction journal. Store cache plus ETag atomically; record raw artifact hash and actual installed hash independently. Backups and staging are private, bounded and never served via static paths. Type-specific owned resources (blueprint YAML, configured quirk directory, card resource, Z2M bridge file) tracked by canonical target. Never overwrite unowned resources or silently remove upon app uninstall. Default preserve extension files and records on app removal; later reinstall reconciles recorded ownership and on-disk state, never assumes ownership based on filename. No arbitrary target path supplied by remote manifest.

## Failure and trust boundaries

Admin required for all initial Hub WS operations; explicit approval for mutation. Network inputs and publisher metadata are untrusted; hashes verify integrity against trusted catalog, not code safety. Unknown compatibility blocks all install/update in C2, not just automatic actions. Offline cache usable for viewing; new installs/updates require successful online revalidation of catalog and revocations before mutation. Local restore/removal may proceed under separate verified ownership/approval even offline. Revoked installed versions remain recorded and warn; no silent deletion. Quirk, converter and downloaded JS gated by policy and isolated test, no auto enabling external JS. Rollback is verified, not guaranteed; uncertain state reported as recovery_required. Details in [interfaces](interfaces.md).

## Scope

Product MVP still targets blueprint, quirk and panel subject to evidence/policy; first PoC is read-only. B-local and B-market are separate gates; local pass does not prove distribution. Z2M, cards, packs, presets, tools and OTA retain existing roadmap. No support claims, final dependency versions or Marketplace approval implied.
