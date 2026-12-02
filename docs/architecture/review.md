# Architecture review — P0-B readiness

Date: 2026-12-02. Scope: all 27 Markdown documents at application commit 8c812b1e6a4ec35f76159e8c0c3782aed26e4122 and extensions commit 798c48b985c4242b9a25e1c7eed4b96a225000c4 (20 application + 7 extensions). Static document review only; upstream evidence is inherited from pinned research, not independently revalidated in this review. No code, releases, builds or runtime tests.

## Findings and disposition

| ID | Finding | Severity | Disposition |
|---|---|---|---|
| R01 | Document authority and stale phase ambiguous | High | PLAN owns product scope; ADR statuses and phase plan govern implementation; research historical; AGENTS points to entry gate |
| R02 | PLAN suggests pnpm workspace while architecture suggests npm | Medium | Single npm package proposed for P0-B only; no final package-manager commitment |
| R03 | Custom-link release required by old research but publishing forbidden | High | Local package lifecycle gate B-local; separate authorized Marketplace distribution gate B-market |
| R04 | Future ports, SDK, storage and installers can become speculative scaffolding | Medium | Minimal vertical slice; no future modules until used |
| R05 | Old panel manifest and new catalog differ; packs artifact exception | High | Retire illustrative old wire example; canonical RFC; scope C1 to blueprint metadata |
| R06 | Matching device vs install target vs resource ownership ambiguous | High | Separate IDs and canonical ownership; no per-device duplicate global installs |
| R07 | Transaction graph incomplete; stale approval, crash, cancel, remove unclear | High | Clarify pre-mutation failure, cancellation, recovery and explicit uninstall plan; defer production state machine to C2 |
| R08 | Cache fresh versus revocation trust and replay unclear | High | Separate last checked/generated time; failed refresh blocks new mutation; revalidate online before C2 write; no executable trust claim |
| R09 | Process-scoped registration vs entry unload and partial setup failure | High | Idempotent routes/WS, active runtime check, cleanup on failed setup, no sensitive static paths |
| R10 | App removal may orphan or silently remove extensions | High | Default preserve resources, no implicit cleanup, durable ownership outside package; future reconciliation |
| R11 | B scope and status response not testable enough | Medium | Add P0-B development contract with exact minimum DTO, errors and test matrix |
| R12 | Two repos disagree about phase, entry docs and activation gates | Medium | Update AGENTS, README, plans and indices; extensions idle during B |

## Additional deferred risks

Source authenticity, publisher transfer, SSRF redirect/DNS validation, atomic writes and process crashes, HA config-entry APIs, raw ZHA signature, released Z2M version, dependency licenses, brand rights and Marketplace secondary executable-manager eligibility remain unresolved. No runtime evidence permits a final production protocol. Do not claim catalog listing, signature validation, sandbox, guaranteed rollback or hot reload. Existing Apache license files were not changed; dependency/asset rights remain distinct.

## Review verdict

Ready for owner authorization of local P0-B only. This is a documentation readiness verdict, not implementation or Marketplace approval. B-local does not require a public release; B-market remains a distinct pending gate and must pass before claiming distribution readiness. C1 may be considered after B-local passes and owner reviews remaining B-market risk; C2 needs explicit separate approval and adapter/policy review. No executable downloads or device writes. See [P0-B contract](../poc/p0-b-development-contract.md) and [implementation plan](../poc/implementation-plan.md).

Architecture choices for P0-B are proposed/reversible, not silently accepted as production ADRs. Owner approval to start B authorizes trying the candidate stack only within that scope.
