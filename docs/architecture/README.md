# Architecture design — revision 0.3

2026-12-02 | Reviewed engineering baseline; B-local accepted by owner. B-market.2 owner accepted; C1 awaits authorization; proposed ADRs remain experimental outside local PoC.

[PLAN.md](../../PLAN.md) remains the product authority. This design refines it using the [three research batches](../research/README.md), not new runtime evidence.

| Document | Purpose |
|---|---|
| [C1 contract](../poc/c1-development-contract.md) | Read-only phase gates |
| [C1 registry schema](c1-registry-schema.md) | Minimal wire contract |
| [C1 UI/API](c1-ui.md) | Product interface |
| [Diagnostics](diagnostics.md) | Logging and downloadable sanitized evidence |
| [MVP 1.0 scope](mvp-scope.md) | Confirmed three-feature boundary and acceptance |
| [Architecture review](review.md) | Findings, fixes and remaining gates |
| [B-local acceptance](../poc/p0-b-acceptance.md) | Owner decision and evidence limits |
| [B-market contract](../poc/b-market-development-contract.md) | Distribution preparation and validation gates |
| [P0-B development contract](../poc/p0-b-development-contract.md) | Minimal implementation and test scope |
| [System design](system-design.md) | Boundaries, components, repository layout and runtime lifecycle |
| [Interface contracts](interfaces.md) | Internal services, WebSocket API and operation state |
| [Registry protocol](registry-protocol.md) | Shared catalog, release and device matching contract |
| [ADR register](../decisions/README.md) | Decisions and alternatives |
| [PoC implementation](../poc/implementation-plan.md) | Ordered work and objective acceptance gates |

The companion [extensions architecture](https://github.com/viys/sonoff-device-hub-extensions/blob/master/docs/architecture/README.md) defines authoring and publication. The application repository owns the canonical protocol; the extensions repository must not introduce a competing definition. Minimal local application is implemented; registry schema and extension lifecycle are not implemented.

## v0.8 precedence

ADR-013/014 (PLAN v0.8) govern the target design: Hub is an extension manager only. Home lists SONOFF devices; only device detail shows applicable Blueprint, ZHA Quirk and Panel categories, no empty groups or top-level type tabs. Panels have independent HA UI and device operations, never embedded in Hub; Hub manages installation/update/removal and optional navigation. Each Quirk script has exactly one current upstream PR, no duplicate maintained Python source. Full reviewed Git commit SHA is its revision identity (short SHA displayed); compare approved artifact content/digest and catalog publication order for updates, not commit lexical order or SemVer. No bug/feature categorization or mandatory changelog. Historical source PR remains provenance only. See [v0.8 design](../architecture/v0.8-product-design.md) and [revision contract](../poc/v0.8-revision-contract.md) where relative paths apply.
Historical C1 specs/reports remain evidence of previous implementation, not new target. No business code or release authorized.
