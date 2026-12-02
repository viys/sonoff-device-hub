# Architecture decision records

2026-12-02. Status vocabulary: Confirmed = already explicit product decision; Proposed = recommended for review and PoC; Deferred = gate not satisfied. Local PoC accepted = implemented, reported runtime-tested at the pinned baseline and accepted by owner; not independent runtime certification or production compatibility.

| ID | Decision | Status |
|---|---|---|
| ADR-001 | Two repositories, remote registry, modular core | Confirmed |
| ADR-002 | HA custom integration and one admin panel | Local PoC accepted |
| ADR-003 | TypeScript/Lit/Vite/npm without workspace initially | Local PoC accepted |
| ADR-004 | Single versioned catalog and last-valid cache | Proposed |
| ADR-005 | Local inventory and pure matching with adapters | Proposed |
| ADR-006 | Typed lifecycle, durable ownership and trust gates | Proposed |
| ADR-007 | Independent releases and isolated CI permissions | Application distribution accepted; extension pipeline proposed |
| ADR-008 | Read-only application PoC before installers | Accepted phase boundary; B-local and B-market closed |
| ADR-009 | Downloaded executable extension activation | Deferred |
| ADR-011 | SONOFF-only product positioning | Confirmed; supersedes broader brand/community goals |
| ADR-012 | Bounded logging and downloadable sanitized diagnostics | Confirmed requirement; implementation pending |
| ADR-010 | MVP 1.0 limited to Blueprint, ZHA Quirk, ZBL Panel | Confirmed product scope |

See [decision records](architecture-decisions.md). See [B-local acceptance](../poc/p0-b-acceptance.md). ADR-007 application distribution accepted per [B-market report](../poc/b-market.2-report.md); extension release pipeline remains proposed. C1 awaits explicit implementation authorization. ADR-004/005 have narrowed candidate specs, not runtime validation.
