# AGENTS.md — SONOFF Device Hub

## Scope

This repository contains the Home Assistant application, generic frontend/backend, registry client, typed installers, adapters, canonical schemas and SDK. The product is intended for Marketplace distribution; custom-link application distribution verified per accepted report; formal listing and extension installer APIs remain unverified.

## Architectural constraints

- Maintain two project repositories: [application](https://github.com/viys/sonoff-device-hub) and [extensions](https://github.com/viys/sonoff-device-hub-extensions). Do not split the registry or create additional project repositories without approval.
- SONOFF-only product: discover and recommend extensions for supported SONOFF devices, using curated model/fingerprint rules rather than manufacturer display text alone. Non-SONOFF devices may participate in a SONOFF automation (e.g. a remote temperature source) but are not independent supported products. Keep shared implementation modular and data-driven; do not build a cross-brand marketplace, public extension intake or arbitrary custom sources. Any future change of product scope requires an explicit new owner decision.
- Application releases, extension releases and remote catalog refreshes are independent. The canonical catalog lives in the extensions repository; never require an application upgrade merely to discover a new compatible extension.
- External contributions for SONOFF may be reviewed; preserve authorship, rights and provenance. No public extension marketplace or intake workflow.
- Migrate selected existing blueprints only after checking permissions, provenance and compatibility. Do not depend on the old home-assistant-blueprints repository at runtime.
- Never imply official SONOFF endorsement or Marketplace approval before confirmation.

## Development workflow

- Read the current [PLAN.md](PLAN.md) before changing architecture. Respect explicit user decisions; treat proposed paths, APIs, versions and schedules as RFCs.
- Current phase: B-local/B-market accepted; C1–C4 implementation reported, actual ZBL hardware NOT RUN with owner waiver for this round. Await separate R1–R6 authorization; read [revision contract](docs/poc/v0.8-revision-contract.md) and [product design](docs/architecture/v0.8-product-design.md).
- MVP 1.0 is limited to Blueprint Manager (blueprint), ZHA Quirk Manager (zha_quirk), and Device Panels (panel; first real panel ZBL Weekly Schedule), with only the shared registry, discovery, compatibility, UI, security and lifecycle capabilities required by those three. Z2M external converters, dashboard cards, packs, presets, tools, firmware, general SDK, public community intake and custom sources are outside the product target; other listed extension types are planning-only; do not implement or scaffold them. Modular, data-driven core, two repositories and independent extension releases remain required. Each phase requires owner authorization; this scope decision does not authorize implementation or publication.
- Preserve reusable C1–C4 implementation; no new features, public releases/tags, master merge, production registry or device writes without explicit approval. Follow R1–R6; stop for review.
- Research official documentation and actual upstream code. Record repository, commit SHA, file path, evidence, license and limitations in research notes. Separate verified facts, proposals and open questions.
- Keep changes focused. Do not silently change architecture, dependencies, licenses, public APIs or supported versions. Ask for a decision when a consequential tradeoff is unresolved.
- Do not copy upstream code without license and attribution review. Never commit credentials, tokens, private device data or local reference clones.
- Run relevant tests and checks when available; report exact commands and results, including checks not run. Do not claim untested compatibility.
- Do not publish releases, submit upstream PRs, or make destructive changes without explicit authorization.

## Security

- Enforce authorization on the backend, not only in the UI. Require administrator authorization and explicit confirmation for future extension installation, removal and risky device writes; none are in B-market.
- Use typed installers, validated manifests, trusted catalog metadata and pinned artifacts with SHA-256. No arbitrary shell commands from manifests.
- Guard downloads and archives against SSRF, unsafe redirects, path traversal, symlinks, excessive sizes and timeouts.
- Preserve user-owned files and automation references; plan conflicts, backups, rollback and restart verification.
- Python and JavaScript extensions are not sandboxed by a manifest. Do not enable unattended executable-code updates by default.
- CI must use least privilege and must not execute unreviewed community code with write credentials.

## Application-specific instructions

- Keep SONOFF-specific protocols, quirks, blueprints and device panels out of the generic application.
- Keep the remote catalog client separate from the catalog data. Cache the last valid catalog, handle offline failures and never replace good data with invalid responses.
- Keep frontend source separate from distributable assets; validate packaging against the target HA version before finalizing the layout.
- Prefer HA authentication, theme, localization and device registry. Validate all internal or version-sensitive interfaces against the target release.
- Version public extension interfaces and schemas; do not silently introduce breaking changes.
- Validate a minimal integration, panel and remote catalog before adding installers. Blueprint is the proposed first installer; Quirk and panel loading require separate PoCs.
- Research notes belong in `docs/research/`; architecture proposals and decisions belong in `docs/architecture/` and `docs/decisions/` when needed. Record Marketplace eligibility for secondary executable-extension management early.
- Do not claim successful installation, hot reload, rollback or official listing until verified.

## Definition of done

A change has a clear scope, evidence or tests, documented limitations and no unauthorized architecture changes. For research tasks, deliver reproducible references and explicit acceptance criteria rather than speculative production code.

## v0.8 governing design

See [product design](docs/architecture/v0.8-product-design.md) and [revision contract](docs/poc/v0.8-revision-contract.md). Device-first management, independent Panels and single-PR Commit SHA Quirk revisions supersede earlier conflicting design. No implementation authorization.
