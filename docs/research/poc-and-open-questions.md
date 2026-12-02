# Proposed PoC and research gates

Status: proposal; no business code or runtime tests performed. Baseline candidate HA Container 2026.11.0 for reproducible testing, not a committed minimum version. Also test current stable after confirming version.

## P0-A remaining research

- Retrieve full current Marketplace publisher rules and confirm secondary extension manager eligibility with maintainers.
- Trace HA panel_custom and static HTTP route lifecycles, config entry reload, WebSocket admin enforcement.
- Inspect Marketplace repository installation/validation/download and catalog implementation beyond __init__.py.
- Trace Blueprints Updater coordinator and HA blueprint importer, including input changes, references, atomic writes, rollback and reload.
- Inspect ZHA custom quirks loading and conflicts; Z2M external converter APIs/authentication; dynamic panel/card lifecycle. Do not assume hot loading or safe arbitrary executable plugins.
- Review Xiaomi Home and SonoffLAN source for device metadata and compatibility. Review dependencies and license notices before reusing any code.

## P0-B application PoC

Proposed stack: Python Custom Integration; minimal TypeScript/Lit frontend candidate, packaged build artifact; standard HA auth. Keep vendor-specific logic out of application. Verify API stability against baseline before selecting implementation.

Acceptance:
1. Valid release artifact can be installed by custom link in isolated HA, configured and opened as admin panel.
2. Non-admin requests to protected backend commands are rejected even if called directly.
3. Reload/setup twice does not duplicate panel or routes; uninstall removes panel and listeners; document static route limitations.
4. Upgrade renders new frontend asset without stale cache; missing build yields actionable error.
5. HA restart and removal tested; capture exact HA version, release tag, logs and pass/fail.

## P0-C catalog + first installer PoC

Keep registry data in sonoff-device-hub-extensions; application contains generic client only. Proposed synthetic blueprint fixture is not a production extension. Use original project source, not existing blueprint repository as runtime dependency.

Acceptance:
- Fetch versioned catalog with timeout, conditional refresh and last-valid cache; reject malformed or unsupported schema; offline use displays stale status.
- Publish compatible fixture version 2 while app version remains unchanged; discover update without application release.
- Match synthetic non-SONOFF device metadata without modifying application.
- Show provenance/version/hash, plan and confirmation; reject hash mismatch, unsafe path and unauthorized requests.
- Install into a test HA blueprint directory using validated mechanism; verify import, referenced automation compatibility and reload; document behavior when reload unavailable.
- Failure preserves prior file and installation record; remove only owned unreferenced files.
- Do not run Python/JS extension installation until policy and separate safety PoCs pass.

## Decisions and limitations

No final framework, manifest schema, release ZIP layout, minimum supported version or Marketplace submission decision has been made. Do not create extra repositories. No HA runtime, Zigbee hardware, builds or tests were exercised during this research batch. No release or upstream PR is requested. Existing PLAN.md remains authoritative; update only after evidence and owner review.
