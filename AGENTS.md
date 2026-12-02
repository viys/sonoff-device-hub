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

- Read the current [PLAN.md](PLAN.md) before changing architecture. Respect explicit user decisions; treat proposed paths, APIs, versions and schedules as RFCs.
- Current phase: B-local accepted by owner on 2026-12-02. Read [acceptance](docs/poc/p0-b-acceptance.md), [B-market contract](docs/poc/b-market-development-contract.md), [ADR register](docs/decisions/README.md). PLAN owns product scope; phase contract limits implementation; research is historical evidence.
- Await explicit authorization to start B-market.1 (BM01–BM03). Prepare only necessary release metadata, packaging configuration and local test artifacts after approval. No new business features, Registry, discovery, installer, SDK, MQTT, device writes, extensions repository implementation or speculative scaffolding.
- Stop at readiness report; B-market.2 requires separate explicit approval of exact public tags/releases/assets, policy and brand rights. No public release, tag, upstream PR or maintainer contact without approval. B-market NOT RUN; C1 NOT STARTED. C1-first requires explicit distribution-risk acceptance and owner authorization. Do not claim runtime PASS for tests not run.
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
