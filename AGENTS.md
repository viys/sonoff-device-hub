# AGENTS.md — SONOFF Device Hub

## Repository

- Hub is the Home Assistant integration for discovering SONOFF devices and managing compatible Blueprints and ZHA Quirks. Keep device-specific content and catalog data in [Extensions](https://github.com/viys/sonoff-device-hub-extensions). Hub owns the client and shared catalog schema.
- Neither this repository nor Extensions has been moved or officially released. Version 1.0.0 and later counts as released. Until then, do not keep compatibility with earlier catalog protocols, file layouts, cache shapes, or unpublished Pages snapshots, including drafts of this protocol. The catalog `schema_version` is 1. Hub reads one catalog URL.
- Verify behavior against the active branch, source, and tests. Keep the README focused on installation, usage, and commands that work with the current checkout.

## Changes

- Make the smallest change that addresses the root cause. Reuse existing code before adding helpers. Document new functions and comment important steps inline. Check applicable timing, state transitions, concurrency, and timeouts.
- Preserve Home Assistant authorization checks, user-owned files, and automation references. Keep the last valid catalog when refresh fails. Use an isolated HA instance and simulated devices for unattended tests.
- Get explicit approval for a release, a production catalog change, a destructive operation, or a write to a real device.

## Tests and CI

- Name tests, fixtures, and runners by behavior. Use names such as `test_quirk_config.py`, `test_blueprint_import.py`, and `standalone_zbl_panel_fixture`. A contributor should be able to tell what a test covers from its name and source.
- When reorganizing tests, preserve feature and regression coverage. Update imports, fixture paths, test discovery, and CI commands together. Remove checks whose behavior was retired or whose coverage is duplicated elsewhere after verifying the scope.
- Reuse a single set of checks for push, pull request, and manual runs. Use read-only permissions for normal CI. Run the relevant checks with `gh workflow run` and verify the result with `gh run watch --exit-status` or `gh pr checks --watch`. Report what passed and what remains unverified.
