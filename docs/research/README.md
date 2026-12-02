# Phase 0-A — Research index

2026-12-02 | Two evidence-backed research batches. See [project plan](../../PLAN.md) and [agent guidelines](../../AGENTS.md).

| Document | Status |
|---|---|
| [Marketplace distribution](marketplace.md) | Catalog and core source verified; full policy and eligibility pending |
| [Application architecture](application-architecture.md) | Alarmo, Spook, Blueprints Updater, historical HACS selected source files inspected at pinned commits |
| [Extension installation](extension-installation.md) | Blueprint, ZHA quirks, Z2M converters, panel and card source paths traced; runtime verification pending |
| [Security and eligibility](security-and-eligibility.md) | Publishing guidance and trust model; maintainer question drafted, not submitted |
| [PoC and open questions](poc-and-open-questions.md) | Proposed acceptance criteria; no implementation or execution |

## Findings

Native Marketplace is the planned application distribution layer; remote extension catalog belongs in the extensions repository. Alarmo offers a concrete custom-panel pattern, Spook demonstrates guarded static registration and cleanup, and Blueprints Updater provides a native update-entity precedent. No evidence requires changing the two-repository design.

## Next gate

Confirm eligibility with maintainers before enabling executable extension installs. Blueprint is the first installer candidate. Continue source tracing for Marketplace install internals, Blueprint file store/rollback, device matching and API stability. Review the proposed minimal non-installing application PoC before implementation. Full catalog guide retrieval remains incomplete; indexed publishing guidance and direct GitHub source were inspected. No live HA tests, MQTT commands, hardware tests, releases or upstream PRs performed. No business code added.
