# Release engineering — P0-A batch 3

Date: 2026-12-02. Source-backed proposal; no workflows added, releases published or builds run.

## Native Marketplace evidence

- [repositories/integration.py @74cf5a49](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/marketplace/repositories/integration.py): validates domain slug and installed manifest version/domain (45–123); prevents two marketplace repositories claiming same integration domain (171–190); reloads custom components after install, marks restart for already loaded or undiscovered integration (192–225); verifies written manifest (227–233). First install may avoid restart, not guaranteed.
- [repositories/base.py](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/marketplace/repositories/base.py): RepositoryData separates installed commit/version and available version; RepositoryManifest includes minimum HA, zip_release and persistent_directory; per-repository install lock. Full archive install/backup transaction not traced in this batch.
- [Spook release.yaml @fc4749bd4ce5b1a859276f8611dac26c39196dba](https://github.com/frenck/spook/blob/fc4749bd4ce5b1a859276f8611dac26c39196dba/.github/workflows/release.yaml): published release triggers read-only frontend job, npm ci --ignore-scripts, build:release, uploads artifacts; separate release job with write/id-token privileges retrieves build, adjusts manifest versions, packages integration, inspects required assets, signs package, uploads ZIP. Signature upload commented out due to compatibility; do not assume Marketplace verifies signatures. Upstream uses --clobber; our proposed immutable artifacts must not be silently overwritten.
- [Alarmo build.yaml @183f4e9b8f3e1d8a99b66ad641de28bce86fb645](https://github.com/nielsfaber/alarmo/blob/183f4e9b8f3e1d8a99b66ad641de28bce86fb645/.github/workflows/build.yaml): ZIP release packages integration and frontend dist. Previous research identified separate frontend check. Prefer explicit build and artifact inspection in release pipeline.

## Application release proposal

Only sonoff-device-hub is submitted to HA Marketplace. Candidate tag vX.Y.Z, matching manifest version X.Y.Z, root hacs.json declares ZIP and exact filename after validating current rules. ZIP root contains integration runtime contents (manifest, Python, translations, brand, built JS/CSS), not outer repository or node_modules. Verify actual archive layout on target Marketplace, not just upstream precedent.

```mermaid
flowchart LR
 A[Reviewed tag] --> B[Read-only lint test build]
 B --> C[Package and inspect ZIP]
 C --> D[Artifact hash and provenance]
 D --> E[Authorized release publication]
 E --> F[Marketplace install test]
```

Pin actions to reviewed commit SHA, pin Node/Python and dependencies, read-only PR checks, no secrets on untrusted code, protect release tags. Separate build from narrowly privileged publishing job; publisher does not execute untrusted build scripts. Use draft/staged release before public availability if supported by validated process; no overwrite of already published version. Record commit, package digest, manifest version, test results and release notes. Validate archive entries, size, package root and absence of test data/secrets. Store user configuration, installed extension files and transaction state outside replaceable integration package.

## Extensions release proposal

Same repository holds multiple independent extension IDs and registry source metadata; each extension has independent release version. Candidate tag scheme extension/<stable-id>/vX.Y.Z and asset name including ID/version. Do not select repository-wide latest release. GitHub Releases tag/asset handling and retention limits need practical verification. Third-party artifacts stay on authors' own releases. No copying legacy blueprint repo into runtime dependencies.

```mermaid
flowchart TD
 A[Extension-specific change] --> B[Validate pinned schema and test]
 B --> C[Build versioned artifact]
 C --> D[Publish artifact with SHA-256]
 D --> E[Verify downloadable artifact]
 E --> F[Generate validated catalog snapshot]
 F --> G[Publish registry commit]
 G --> H[Existing app refreshes catalog]
```

Separate catalog-only changes from extension builds using path filters plus explicit release dispatch. Shared component changes trigger dependent validation; never rely on path filters alone for security. Serialize registry publication (concurrency group plus fresh base/revision check) to prevent lost updates. Artifact must exist and hash-match before catalog points to it; failed publication leaves previous catalog valid. Version conflicts reject; revocation is new metadata, not destructive asset replacement. Keep generated catalog reproducible with stable ordering; revision/timestamp assigned at publication. No privileged workflow executes community code. Protect registry paths via review/CODEOWNERS where available; permissions remain repository-wide unless later split.

## Acceptance

Test packaged app install/upgrade/uninstall and restart handling; manifest/tag match, required frontend assets, invalid ZIP rejection. Publish two synthetic extension versions and confirm unchanged application detects update; catalog-only metadata update does not publish app; failed build or concurrent publication cannot produce invalid index. Test stable/beta, provenance and revocation. Minimum HA/Node/Python versions, exact archive format, tag convention, signing and release permissions remain proposals. No actual release or Marketplace submission made.
