# Phase 0-A — Research index

2026-12-02 | First evidence-backed research batch. See [project plan](../../PLAN.md) and [agent guidelines](../../AGENTS.md).

| Document | Status |
|---|---|
| [Marketplace distribution](marketplace.md) | Catalog and core source verified; full policy and eligibility pending |
| [Application architecture](application-architecture.md) | Alarmo, Spook, Blueprints Updater, historical HACS selected source files inspected at pinned commits |
| [PoC and open questions](poc-and-open-questions.md) | Proposed acceptance criteria; no implementation or execution |

## Findings

Native Marketplace is the planned application distribution layer; remote extension catalog belongs in the extensions repository. Alarmo offers a concrete custom-panel pattern, Spook demonstrates guarded static registration and cleanup, and Blueprints Updater provides a native update-entity precedent. No evidence requires changing the two-repository design.

## Next gate

Confirm eligibility for secondary executable extension installation and complete source tracing of installation APIs. Proceed to the minimal application PoC only after review. Full contributor guide retrieval failed in this batch; indexed excerpts, direct GitHub source and catalog were available. No live HA tests or source cloning were performed; GitHub files were read directly at fixed commits. No business code added.
