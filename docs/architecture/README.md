# Architecture design — revision 0.2

2026-12-02 | Reviewed engineering baseline; local P0-B awaits owner authorization. Proposed ADRs remain experimental.

[PLAN.md](../../PLAN.md) remains the product authority. This design refines it using the [three research batches](../research/README.md), not new runtime evidence.

| Document | Purpose |
|---|---|
| [Architecture review](review.md) | Findings, fixes and remaining gates |
| [P0-B development contract](../poc/p0-b-development-contract.md) | Minimal implementation and test scope |
| [System design](system-design.md) | Boundaries, components, repository layout and runtime lifecycle |
| [Interface contracts](interfaces.md) | Internal services, WebSocket API and operation state |
| [Registry protocol](registry-protocol.md) | Shared catalog, release and device matching contract |
| [ADR register](../decisions/README.md) | Decisions and alternatives |
| [PoC implementation](../poc/implementation-plan.md) | Ordered work and objective acceptance gates |

The companion [extensions architecture](https://github.com/viys/sonoff-device-hub-extensions/blob/master/docs/architecture/README.md) defines authoring and publication. The application repository owns the canonical protocol; the extensions repository must not introduce a competing definition. No code or schema implementation exists yet.
