# Architecture decision records — consolidated draft

Date: 2026-12-02. Links to research provide pinned upstream evidence. Confirmed decisions derive from PLAN and user discussion; proposed choices are not final implementation approval.

## ADR-001 — repository and product boundaries (Confirmed)
Context: independent updates and third-party ownership. Decision: core application plus extensions repository containing registry; core vendor-neutral and local-first. Alternatives: embedded catalog forces coupling; separate registry adds governance overhead. Consequence: shared protocol must be versioned; remote availability handled via cache. Revisit registry split only for actual independent governance. Evidence: [PLAN](../../PLAN.md).

## ADR-002 — HA integration and panel (Proposed)
Choose Custom Integration with config flow and one admin custom panel using HA authentication/WS, not standalone service, HA OS add-on or separate login. Alarmo and Spook demonstrate pattern. Consequences: HA lifecycle/version coupling and backend authorization; verify reload, static routes, package installation. [Research](../research/application-architecture.md).

## ADR-003 — frontend stack (Proposed)
Prefer TypeScript + Lit + Vite, npm single package with lockfile for PoC. Alternative Rollup/Babel has Alarmo precedent; pnpm/workspaces useful once multiple packages exist, but adds setup cost. PLAN v0.3 aligns with this reversible P0-B candidate; owner start approval required. Verify build, licenses and compatibility before locking versions. [Research](../research/frontend-architecture.md).

## ADR-004 — catalog (Proposed)
One self-contained snapshot with schema/revision, ETag, last-valid cache and explicit revocations; reject malformed snapshot. Alternative per-category/multi-file feeds scale better but create cross-generation consistency problem. Use strict validation, bounded HTTP, no embedded changing catalog. Revisit after measured scale and security review. [Research](../research/registry.md).

## ADR-005 — device matching (Proposed)
HA registries for inventory, version-sensitive ZHA/Z2M adapters for enrichment, pure rules and three-valued compatibility. Alternative hardcoded device logic or treating MQTT as Z2M would undermine brand neutrality. No automatic merge by display name; preserve raw identity locally. Verify HA registry migration and bridge mapping. [Research](../research/device-discovery.md).

## ADR-006 — typed installation (Proposed)
Lifecycle manager owns plans, permissions, journal, backup and conflict checks; typed installers operate only on owned safe targets; verified outcome required. Alternative universal script runner rejected because arbitrary execution and rollback impossible to bound. No direct .storage edits or automatic YAML changes; unknown compatibility blocks automatic action. HA blueprint backend still needs PoC. [Research](../research/extension-installation.md).

## ADR-007 — releases (Proposed)
App ZIP via HA Marketplace; independent extension versions and versioned GitHub assets; publish artifact before catalog. Read-only build, isolated privileged publication, no overwrite, pinned actions. Alternatives repo-wide latest tag and app-bundled extensions rejected for coupling. Verify archive layout, permissions and tag syntax. [Research](../research/release-engineering.md).

## ADR-008 — phased PoC (Proposed)
P0-B minimal non-installing app; B-local manual package lifecycle separate from B-market custom-link distribution (separate authorization). P0-C1 read-only registry/discovery then C2 synthetic blueprint installation only after review. Alternatives all-at-once MVP obscures failures and increases risk. Candidate HA Container 2026.11.0 for pinned source baseline, not supported minimum. [PoC](../poc/implementation-plan.md).

## ADR-009 — executable extensions (Deferred)
No downloaded Python/JS activation in initial PoC. Marketplace eligibility, code trust, ZHA/Z2M behavior and frontend SDK require separate policy confirmation and tests. Alternatives: discovery-only plus user-directed supported install if restricted. No bypass, no unattended executable updates. [Research](../research/security-and-eligibility.md).
