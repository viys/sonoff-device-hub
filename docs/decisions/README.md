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
| ADR-007 | Independent releases and isolated CI permissions | Proposed |
| ADR-008 | Read-only application PoC before installers | Accepted phase boundary; B-local closed |
| ADR-009 | Downloaded executable extension activation | Deferred |
| ADR-011 | SONOFF-only product positioning | Confirmed; supersedes broader brand/community goals |
| ADR-010 | MVP 1.0 limited to Blueprint, ZHA Quirk, ZBL Panel | Confirmed product scope |

See [decision records](architecture-decisions.md). See [B-local acceptance](../poc/p0-b-acceptance.md). ADR-007 remains proposed; B-market.1 readiness owner accepted, native distribution pending. Other proposed choices remain reversible; no production approval. B-market and C1 require separate phase authorization. See [review](../architecture/review.md) and [P0-B contract](../poc/p0-b-development-contract.md). Update status with actual evidence.
