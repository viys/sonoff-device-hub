# Architecture decision records — consolidated draft

Date: 2026-12-02. Links to research provide pinned upstream evidence. Confirmed decisions derive from PLAN and user discussion; proposed choices are not final implementation approval.

## ADR-001 — repository and product boundaries (Confirmed)
Context: independent updates and third-party ownership. Decision: core application plus extensions repository containing registry; core vendor-neutral and local-first. Alternatives: embedded catalog forces coupling; separate registry adds governance overhead. Consequence: shared protocol must be versioned; remote availability handled via cache. Revisit registry split only for actual independent governance. Evidence: [PLAN](../../PLAN.md).

## ADR-002 — HA integration and panel (Local PoC accepted)
Choose Custom Integration with config flow and one admin custom panel using HA authentication/WS, not standalone service, HA OS add-on or separate login. Alarmo and Spook demonstrate pattern. Consequences: HA lifecycle/version coupling and backend authorization; B-local report records reload, static routes and local package lifecycle PASS on HA 2026.11.0; owner accepted. Marketplace and cross-version validation pending. [Research](../research/application-architecture.md).

## ADR-003 — frontend stack (Local PoC accepted)
Prefer TypeScript + Lit + Vite, npm single package with lockfile for PoC. Alternative Rollup/Babel has Alarmo precedent; pnpm/workspaces useful once multiple packages exist, but adds setup cost. PLAN v0.5 retains the locally accepted stack. Report records Lit 3.3.3, TypeScript 5.9.3, Vite 8.4.1 and Node 24.13.0/npm 11.6.2 with lockfile build and license notices. Broader compatibility and publication license review pending. [Research](../research/frontend-architecture.md).

## ADR-004 — catalog (Proposed)
One self-contained snapshot with schema/revision, ETag, last-valid cache and explicit revocations; reject malformed snapshot. Alternative per-category/multi-file feeds scale better but create cross-generation consistency problem. Use strict validation, bounded HTTP, no embedded changing catalog. Revisit after measured scale and security review. [Research](../research/registry.md).

## ADR-005 — device matching (Proposed)
HA registries for inventory, version-sensitive ZHA/Z2M adapters for enrichment, pure rules and three-valued compatibility. Alternative hardcoded device logic or treating MQTT as Z2M would undermine brand neutrality. No automatic merge by display name; preserve raw identity locally. Verify HA registry migration and bridge mapping. [Research](../research/device-discovery.md).

## ADR-006 — typed installation (Proposed)
Lifecycle manager owns plans, permissions, journal, backup and conflict checks; typed installers operate only on owned safe targets; verified outcome required. Alternative universal script runner rejected because arbitrary execution and rollback impossible to bound. No direct .storage edits or automatic YAML changes; unknown compatibility blocks automatic action. HA blueprint backend still needs PoC. [Research](../research/extension-installation.md).

## ADR-007 — releases (Proposed)
App ZIP via HA Marketplace; independent extension versions and versioned GitHub assets; publish artifact before catalog. Read-only build, isolated privileged publication, no overwrite, pinned actions. Alternatives repo-wide latest tag and app-bundled extensions rejected for coupling. Verify archive layout, permissions and tag syntax in [B-market contract](../poc/b-market-development-contract.md); no actual distribution verification yet. [Research](../research/release-engineering.md).

## ADR-008 — phased PoC (Accepted phase boundary; B-local closed)
P0-B minimal non-installing app; B-local manual package lifecycle separate from B-market custom-link distribution (separate authorization). P0-C1 read-only registry/discovery then C2 blueprint (synthetic then real), C3 Quirk, C4 ZBL panel, each after review and separate authorization. Alternatives all-at-once MVP obscures failures and increases risk. HA Container 2026.11.0 is the reported tested baseline, not supported minimum. B-local owner acceptance recorded in [acceptance](../poc/p0-b-acceptance.md); B-market.1 reported PASS and owner accepted; B-market.2 separately authorize publication. C1-first only with explicit risk acceptance. [PoC](../poc/implementation-plan.md).

## ADR-009 — executable extensions (Deferred)
No downloaded Python/JS activation in initial PoC. Marketplace eligibility, code trust, ZHA/Z2M behavior and frontend SDK require separate policy confirmation and tests. Alternatives: discovery-only plus user-directed supported install if restricted. No bypass, no unattended executable updates. [Research](../research/security-and-eligibility.md).

## ADR-010 — MVP scope (Confirmed product decision)
MVP 1.0 is limited to Blueprint Manager (blueprint), ZHA Quirk Manager (zha_quirk), and Device Panels (panel; first real panel ZBL Weekly Schedule), with only the shared registry, discovery, compatibility, UI, security and lifecycle capabilities required by those three. Z2M external converters, dashboard cards, packs, presets, tools, firmware, general SDK, public community intake and custom sources are planning-only; do not implement or scaffold them. Brand-neutral core, two repositories and independent extension releases remain required. Each phase requires owner authorization; this scope decision does not authorize implementation or publication.
Alternative: implement nine types and community SDK simultaneously; rejected to prioritize real user value and isolate risk. C1–C4 sequential, distribution gate unchanged. C4 first inspects the existing ZBL editor source, ownership/license, actual protocol, device/firmware match, read/write and group activation semantics. Screenshot-derived UX target: three groups, seven-day timelines, up to 12 points per day, time/temperature editing, copy day to weekdays/weekend/all days, read whole week, discard, explicit save and read-back verification. These limits are ZBL UI observations, not verified protocol constants. Reading may activate a group: classify any such command as a mutation, disclose and require explicit consent; do not silently switch schedules on opening. Use a narrow versioned panel context and allowlisted operations bound to the selected device, admin checks and validated ranges; no arbitrary command or raw cluster write endpoint, no broad SDK. Keep ZBL logic in extension content, not core. Validate existing implementation before deciding reuse or adaptation. Downloaded JS/Python execution requires policy/trust gate; if disallowed, propose supported user-directed handoff or reviewed bundled panel alternative for explicit owner approval (independent panel updates not proven in bundled alternative). No bypass.
See [scope and acceptance](../architecture/mvp-scope.md). Technical implementation and policy remain unvalidated.
