# AGENTS.md — SONOFF Device Hub

## Scope

This repository contains the Home Assistant application, generic frontend/backend, registry client, typed installers, adapters, canonical schemas and SDK. The product is intended for Marketplace distribution; eligibility and installation APIs are not yet verified.

## Architectural constraints

- Maintain two project repositories: [application](https://github.com/viys/sonoff-device-hub) and [extensions](https://github.com/viys/sonoff-device-hub-extensions). Do not split the registry or create additional project repositories without approval.
- SONOFF is the product focus, not a restriction on core code. Device matching, brands and supported capabilities are data-driven.
- Application releases, extension releases and remote catalog refreshes are independent. The canonical catalog lives in the extensions repository; never require an application upgrade merely to discover a new compatible extension.
- Community authors retain their own repositories and release artifacts; catalog entries contain metadata, not copied community source.
- Migrate selected existing blueprints only after checking permissions, provenance and compatibility. Do not depend on the old home-assistant-blueprints repository at runtime.
- Never imply official SONOFF endorsement or Marketplace approval before confirmation.

## Development workflow

- Read the current [PLAN.md](https://github.com/viys/sonoff-device-hub/blob/master/PLAN.md) before changing architecture. Respect explicit user decisions; treat proposed paths, APIs, versions and schedules as RFCs.
- Current phase: architecture review complete; awaiting explicit owner authorization for local P0-B. Read [P0-B development contract](docs/poc/p0-b-development-contract.md), [ADR register](docs/decisions/README.md) and [review](docs/architecture/review.md). PLAN owns product scope; phase contract limits implementation; proposed ADRs are reversible candidates; research is historical evidence. Explicit user decisions prevail. Do not start automatically.
- Once authorized, implement only B01–B05: minimal integration, one admin panel, get_status, local packaging/lifecycle tests. No Registry, discovery, installer, journal, SDK, production schema, MQTT, device writes, or empty future scaffolding. Use one npm package candidate, not a workspace; document actual versions. No public release; B-market separately authorized.
- Stop at B-local evidence report; do not advance to C1 or modify extensions repository until owner review. Do not claim PASS if required runtime tests cannot run.
- Research official documentation and actual upstream code. Record repository, commit SHA, file path, evidence, license and limitations in research notes. Separate verified facts, proposals and open questions.
- Keep changes focused. Do not silently change architecture, dependencies, licenses, public APIs or supported versions. Ask for a decision when a consequential tradeoff is unresolved.
- Do not copy upstream code without license and attribution review. Never commit credentials, tokens, private device data or local reference clones.
- Run relevant tests and checks when available; report exact commands and results, including checks not run. Do not claim untested compatibility.
- Do not publish releases, submit upstream PRs, or make destructive changes without explicit authorization.

## Security

- Enforce authorization on the backend, not only in the UI. Require administrator authorization and explicit confirmation for future extension installation, removal and risky device writes; none are in P0-B.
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
