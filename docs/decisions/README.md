# Architecture decision records

2026-12-02. Status vocabulary: Confirmed = already explicit product decision; Proposed = recommended for review and PoC; Deferred = gate not satisfied. No proposed choice is claimed runtime-validated.

| ID | Decision | Status |
|---|---|---|
| ADR-001 | Two repositories, remote registry, vendor-neutral core | Confirmed |
| ADR-002 | HA custom integration and one admin panel | Proposed |
| ADR-003 | TypeScript/Lit/Vite/npm without workspace initially | Proposed |
| ADR-004 | Single versioned catalog and last-valid cache | Proposed |
| ADR-005 | Local inventory and pure matching with adapters | Proposed |
| ADR-006 | Typed lifecycle, durable ownership and trust gates | Proposed |
| ADR-007 | Independent releases and isolated CI permissions | Proposed |
| ADR-008 | Read-only application PoC before installers | Proposed |
| ADR-009 | Downloaded executable extension activation | Deferred |

See [decision records](architecture-decisions.md). Review completed at document level; proposed choices remain reversible. Explicit owner authorization of local P0-B permits testing ADR-002/003/008 candidates only, not production approval. See [review](../architecture/review.md) and [P0-B contract](../poc/p0-b-development-contract.md). Update status with actual evidence.
