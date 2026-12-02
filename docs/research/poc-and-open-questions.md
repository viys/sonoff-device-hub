# Proposed PoC and research gates

Status: historical research proposal; [reviewed phase plan](../poc/implementation-plan.md) and [P0-B contract](../poc/p0-b-development-contract.md) govern implementation; no business code or runtime tests performed. Baseline candidate HA Container 2026.11.0 for reproducible testing, not a committed minimum version. Also test current stable after confirming version.

## P0-A research status after batch 3

- Catalog membership, selected native Marketplace catalog/download/integration paths and reference application architecture inspected; full policy and secondary executable-extension eligibility unresolved.
- Blueprint, Quirk, Z2M converter, Panel/Card source paths traced; complete file-store/restore and reload behavior still needs verification.
- Registry, device discovery, frontend and release candidates documented in [research index](README.md). ADR candidates consolidated and reviewed in [architecture review](../architecture/review.md).
- Remaining gaps: native archive/backup transaction, ZHA raw signature access, Z2M discovery identity and released-version compatibility, frontend API stability, dependency licensing. Xiaomi Home and SonoffLAN detailed source review is optional unless needed to resolve a design question.
- Obtain owner approval for minimal non-installing application PoC; executable extension installation remains gated by policy and separate safety tests.

## P0-B application PoC

Proposed stack: Python Custom Integration; minimal TypeScript/Lit frontend candidate, packaged build artifact; standard HA auth. Keep vendor-specific logic out of application. Verify API stability against baseline before selecting implementation.

Acceptance:
1. Local package can be manually installed in isolated HA, configured and opened as admin panel. Custom-link distribution is B-market, separately authorized.
2. Non-admin requests to protected backend commands are rejected even if called directly.
3. Reload/setup twice does not duplicate panel or routes; uninstall removes panel and listeners; document static route limitations.
4. Upgrade renders new frontend asset without stale cache; missing build yields actionable error.
5. HA restart and removal tested; capture exact HA version, release tag, logs and pass/fail.

## P0-C catalog + first installer PoC

Keep registry data in sonoff-device-hub-extensions; application contains generic client only. Proposed synthetic blueprint fixture is not a production extension. Use original project source, not existing blueprint repository as runtime dependency.

Acceptance:
- Fetch versioned catalog with timeout, conditional refresh and last-valid cache; reject malformed or unsupported schema; offline use displays stale status.
- Simulate compatible fixture version 2 while app version remains unchanged (remote publication only if separately authorized); discover update without application release.
- Match synthetic non-SONOFF device metadata without modifying application.
- Show provenance/version/hash, plan and confirmation; reject hash mismatch, unsafe path and unauthorized requests.
- Install into a test HA blueprint directory using validated mechanism; verify import, referenced automation compatibility and reload; document behavior when reload unavailable.
- Failure preserves prior file and installation record; remove only owned unreferenced files.
- Do not run Python/JS extension installation until policy and separate safety PoCs pass.

## Decisions and limitations

No final framework, manifest schema, release ZIP layout, minimum supported version or Marketplace submission decision has been made. Do not create extra repositories. No HA runtime, Zigbee hardware, builds or tests were exercised during this research batch. No release or upstream PR is requested. PLAN v0.3 retains product authority; phase contract governs current work. No production decision or runtime verification implied.
