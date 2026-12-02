# Phase 0-A — Research index

2026-12-02 | Three evidence-backed research batches. See [project plan](../../PLAN.md) and [agent guidelines](../../AGENTS.md).

| Document | Status |
|---|---|
| [Marketplace distribution](marketplace.md) | Catalog and core source verified; full policy and eligibility pending |
| [Application architecture](application-architecture.md) | Alarmo, Spook, Blueprints Updater, historical HACS selected source files inspected at pinned commits |
| [Extension installation](extension-installation.md) | Blueprint, ZHA quirks, Z2M converters, panel and card source paths traced; runtime verification pending |
| [Security and eligibility](security-and-eligibility.md) | Publishing guidance and trust model; maintainer question drafted, not submitted |
| [Registry architecture](registry.md) | Native catalog client and version/cache behavior inspected; schema RFC |
| [Device discovery](device-discovery.md) | HA registry migration, ZHA identity and Z2M bridge metadata inspected |
| [Frontend architecture](frontend-architecture.md) | Alarmo/Spook build and panel patterns; candidate stack |
| [Release engineering](release-engineering.md) | Marketplace install checks and Spook release pipeline; independent release proposal |
| [PoC and open questions](poc-and-open-questions.md) | Proposed acceptance criteria; no implementation or execution |

## Findings

Native Marketplace is the planned application distribution layer; remote extension catalog belongs in the extensions repository. Alarmo offers a concrete custom-panel pattern, Spook demonstrates guarded static registration and cleanup, and Blueprints Updater provides a native update-entity precedent. No evidence requires changing the two-repository design.

## Next gate

Architecture review and consolidation are documented in [review](../architecture/review.md). Use the [P0-B development contract](../poc/p0-b-development-contract.md) for implementation scope; await owner authorization. Research is historical evidence; B-local and B-market are separate gates. Confirm Marketplace eligibility with maintainers before enabling executable extension installs. Blueprint remains the first installer candidate. Remaining source gaps include complete native archive/backup transaction, Blueprint file store/reload, ZHA raw signature and Z2M HA discovery mapping, exact frontend API stability and full catalog policy. Xiaomi Home and SonoffLAN source review remains optional follow-up. No live HA tests, MQTT commands, hardware tests, releases, upstream PRs, business code or final architecture decisions performed.

## Product scope clarification

Historical research about cross-brand catalogs, community intake and positive non-SONOFF matching is retained as evidence only. [ADR-011](../decisions/architecture-decisions.md) supersedes those product goals. Current product is SONOFF-only with reusable core and cross-brand automation source participation.
