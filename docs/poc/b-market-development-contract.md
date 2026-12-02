# B-market development contract — proposed, approval required

2026-12-02 | B-local accepted by owner; B-market NOT RUN. Baseline: [acceptance record](p0-b-acceptance.md), [local report](p0-b-local-report.md), [ADR-007/008](../decisions/architecture-decisions.md), [phase plan](implementation-plan.md).

## Objective and boundaries

Verify native Home Assistant Marketplace custom-link distribution of the existing minimal application, including install, config flow, upgrade, restart and removal. Keep existing runtime functionality unchanged. This is not catalog inclusion, production release or eligibility approval for a secondary extension manager.

B-market.1 (BM01–BM03) is preparation only; explicit start authorization required. B-market.2 (BM04–BM08) requires a separate owner decision after readiness review. No Release, tag, upstream PR, public listing request or maintainer contact is authorized by this document. No Registry, Discovery, MQTT, ZHA adapter, installer, SDK, new repository, extension repository implementation or UI feature expansion. No production HA. If runtime changes are necessary, document defect and request scope approval rather than silently expanding work.

## B-market.1 — readiness

| ID | Work | Acceptance |
|---|---|---|
| BM01 | Revalidate current official Marketplace publishing, custom-link, repository/ref, release channel, archive and security requirements against target HA version | Record URLs, access date, exact requirements and unresolved policy; confirm brand/name authorization before public publication; separate listing and executable-manager questions |
| BM02 | Prepare minimal release metadata and packaging configuration after authorization | Verify manifest version/domain, issue tracker, translations, repository metadata, hacs.json options and actual ZIP layout; avoid unnecessary runtime edits; use neutral assets pending rights |
| BM03 | Reproducible local build and inspect two candidate packages | Locked dependency install, lint/typecheck/test/build, manifest/tag/asset version mapping, SHA-256, file list, licenses, no secrets or unnecessary files; compare B-local regressions; report exact commands and candidate commits |

Use official [publishing guide](https://contributors.home-assistant.io/marketplace/guides/integrations/), [release guide](https://contributors.home-assistant.io/marketplace/guides/releases/) and pinned [research](../research/release-engineering.md) as starting points, not assumed final rules. B-local ZIP wraps custom_components/domain; Marketplace ZIP layout must be validated independently. Current manifest lacks issue_tracker and root hacs.json is absent; confirm actual requirements before edits. Verify whether custom-link consumes default branch metadata, release tags/assets, draft/prerelease selection and GitHub authentication. Never assume a draft release is installable. Record proposed exact versions/tags and public visibility before requesting approval. Do not use existing local 0.1.1 fixture as an already published artifact.

Stop after BM03 with readiness report, two local candidate artifacts and approval request. No public publication during preparation. If policy/brand authorization is unclear, mark publication BLOCKED, continue only safe local preparation if authorized.

## B-market.2 — real distribution (separate authorization)

| ID | Work | Acceptance |
|---|---|---|
| BM04 | Publish only explicitly approved test tags/releases/assets | Exact reviewed commit, version, filename and digest; no overwrite or misleading production claims; use verified supported channel |
| BM05 | Native Marketplace Add from link on clean isolated HA | Installed via Marketplace itself (not docker cp); actual downloaded version and bytes verified; config entry, admin panel and status API work |
| BM06 | Publish/offer approved second version and upgrade through Marketplace | Marketplace detects target version, installs correct artifact; record restart prompt and behavior; verify new manifest and module hash, reload browser as required |
| BM07 | Remove config entry/package through supported Marketplace flow | Follow actual order and restart requirement; panel/API removed; config entry deletion persisted, unrelated fixture files unchanged; no manual file removal substituted for Marketplace |
| BM08 | Evidence and review | Exact HA image/digest, app commits, release URLs/tags, hashes, commands, logs/screenshots, install/update/remove outcomes and limitations; PASS/FAIL/BLOCKED/NOT RUN each item |

Reuse isolated HA Container 2026.11.0 baseline if native Marketplace is present; verify image and current target version. If another version required, record reason and obtain approval for changed test baseline. Separate disposable config volume, loopback only, test accounts, GitHub authentication via supported UI; no production token logging. Verify non-admin direct status access is rejected, malformed request rejected, singleton preserved, no duplicate panel after reload, updated frontend served correctly and unrelated data survives. Record restart expectations; do not claim hot reload. Test failed package validation locally where possible; do not intentionally publish broken assets to public users. No silent fallback to manual copy counted as success.

## Gates and stop conditions

BM01–03 PASS means readiness only; not B-market PASS. BM04–08 require explicit owner publication authorization covering exact tags/assets, visibility, brand rights and policy. Public catalog inclusion and secondary executable-extension eligibility are distinct unresolved gates; custom-link success proves neither. No official endorsement claim. If publication blocked externally, owner may explicitly accept distribution risk and approve read-only C1; mark B-market BLOCKED/DEFERRED, never PASS.

Stop on unauthorized access, data loss, incorrect success, unexplained version/hash mismatch, unsupported distribution path, unapproved public exposure, missing evidence or need for core redesign. On failure preserve logs, record actual partial state and seek decision; do not force/delete/overwrite releases without authorization. After BM08 stop for owner acceptance and C1 decision. No automatic progression.

## Decisions requiring explicit approval

1. Start BM01–03 preparation and allowed metadata/build changes (no business feature changes).
2. Brand/name/publication rights and any necessary policy consultation; sending maintainer questions separately authorized.
3. Exact test release versions/tags, visibility, artifacts, target branch and publication of BM04–08; no implied approval.
4. Alternative C1-first if distribution blocked, with explicit risk acceptance.
5. Any runtime fix beyond packaging scope, catalog submission or executable-extension work.

No commands or tests executed in creating this contract.
