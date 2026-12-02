# P0-B development contract

2026-12-02 | Ready for owner authorization; not an instruction to start automatically.

## Objective and exclusions

Prove a locally installed HA Custom Integration can configure, show one admin panel, answer one authenticated read-only status command, package and survive lifecycle operations. No Registry HTTP, device discovery, MQTT, installers, storage journal, extension SDK, production schema, background refresh, new repository, public release or production HA changes. Extensions repository stays documentation-only. Do not create empty future directories or abstraction layers.

## Candidate baseline

HA Container 2026.11.0 (verify actual image and digest locally; not minimum supported version), Python version compatible with pinned HA, TypeScript/Lit/Vite and a single npm package with lockfile. Select supported Node version during preflight and record it; no arbitrary dependency upgrades. Use temporary isolated config volume and bind/copy only built integration. Verify Docker availability and port conflict, use a non-production instance and test accounts. Do not expose test HA publicly or use production credentials. Use existing HA authentication/connection; no additional login or token storage. Review dependency and asset license notices; use neutral placeholder artwork until branding authorized.

## Minimal intended layout

```text
custom_components/sonoff_device_hub/
  __init__.py
  manifest.json
  config_flow.py
  const.py
  panel.py
  websocket.py
  translations/en.json
  frontend/                 # built assets only
frontend/
  package.json
  package-lock.json
  tsconfig.json
  vite.config.ts
  src/                      # minimal panel and status request
tests/                      # relevant Python/frontend tests
```

Only add files needed for real behavior; runtime.py optional if lifecycle complexity warrants it. No generic interfaces/ports or dependency injection framework for a single endpoint. No persistent data except HA-managed config entry. Local package inspection can be a documented command rather than elaborate CI. Root hacs.json and brand assets only if required for authorized B-market prep; not needed for local install. Do not bundle node_modules, test fixtures, secrets or source maps with sensitive content.

## Status API contract (PoC only)

HA WebSocket type: sonoff_device_hub/get_status. Request contains HA id and type only. Admin authorization checked server-side, before returning data. Resolve active config entry at request time; never hold stale runtime reference. Use HA native result/error envelope and framework-supported validation. Result fields:

| Field | Type | Meaning |
|---|---|---|
| api_version | integer | 1 for experimental P0-B API |
| app_version | string | actual loaded manifest version |
| readiness | string | ready when active panel runtime initialized |
| capabilities | string array | exactly ["status"] in P0-B |

No user/device IDs, host details, filesystem paths or secrets. Non-admin -> framework authorization error; malformed -> framework validation error; unloaded/not ready -> stable integration error not_ready if handler remains registered, or native unknown_command if absent. Do not promise a specific native error string before verifying upstream behavior. UI shows version, readiness, reconnect/error and no unavailable feature controls. Use HA theme and keyboard navigation, no external CDN. API v1 is experimental until approved; no public SDK guarantee.

## Lifecycle

Single entry candidate; duplicate config flow rejected. Register process-wide WS/static path at most once; entry panel registration owned by active runtime. Verify assets exist before activation; partial setup failure removes newly added panel/listeners and clears active state. Unload removes panel and entry callbacks, rejects further status calls. If static routes/WS cannot be unregistered, leave only public bundled assets and inert authenticated handler; never serve arbitrary config or extension files. Version/content-based cache key changes between builds. Check reload and re-add in same process; loaded Python upgrade may require restart, do not fake hot reload. App removal never recursively deletes HA config.

## B-local acceptance matrix

| Test | Expected evidence |
|---|---|
| B01 clean setup + duplicate | Config flow success, second entry rejected, exact HA version |
| B02 admin and non-admin | UI renders status; direct non-admin call rejected; malformed request rejected |
| B03 build | clean lockfile install, typecheck/lint/test and build commands/results; inspect package files and actual version |
| B04 reload | two reloads, remove/re-add, no duplicate panel/routes, no stale runtime |
| B04 failures | missing asset and injected partial setup failure leave actionable error and no leaked active panel |
| B04 upgrade/restart | two local versions, correct UI/version after documented restart, no stale asset |
| B04 removal | remove config entry and manually remove package in disposable instance; no unrelated files deleted |
| B05 report | commit, environment/image digest, tool versions, commands, logs/screenshots, PASS/FAIL/BLOCKED/NOT RUN |

No production device or integration config changes. Test manual local package install first; test Marketplace custom-link only under separate B-market authorization. B-local pass requires all mandatory local scenarios pass; inability to run HA means BLOCKED, not success. B-market pending reported separately. No release, upstream issue or PR automatically created.

## Handoff

After explicit start approval, Codex reads AGENTS, PLAN, ADR index, this contract and relevant source research. Preflight environment, then implement B01–B03, run B04 and document B05. Do not start C1 or change extensions repo until owner reviews evidence. If actual HA API conflicts with design, document minimal deviation and seek decision for consequential change. No fixed delivery date.
