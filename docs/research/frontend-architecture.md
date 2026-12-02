# Frontend architecture — P0-A batch 3

Date: 2026-12-02. Proposed stack, not a final ADR.

## Source evidence

- [Alarmo package.json @183f4e9b8f3e1d8a99b66ad641de28bce86fb645](https://github.com/nielsfaber/alarmo/blob/183f4e9b8f3e1d8a99b66ad641de28bce86fb645/custom_components/alarmo/frontend/package.json): TypeScript 5.9.3 range, Lit 3.3.1 range, Rollup 4, Babel, home-assistant-js-websocket, intl-messageformat, ESLint; produces dist/alarm-panel.js. Scripts include lint --fix in build, which we should avoid for reproducible release checks. Repository Apache-2.0; package.json declares ISC, so verify component-level licensing before reuse.
- [Spook frontend/package.json @fc4749bd4ce5b1a859276f8611dac26c39196dba](https://github.com/frenck/spook/blob/fc4749bd4ce5b1a859276f8611dac26c39196dba/frontend/package.json): npm workspaces shared/dashboard/panel; TypeScript, Vite, Vitest, ESLint, Prettier, size checks. Root workspace does not establish every child framework; do not infer Lit from this file.
- [Alarmo panel.py](https://github.com/nielsfaber/alarmo/blob/183f4e9b8f3e1d8a99b66ad641de28bce86fb645/custom_components/alarmo/panel.py): custom admin panel with bundled module and version/mtime cache key.
- [Spook static_files.py](https://github.com/frenck/spook/blob/fc4749bd4ce5b1a859276f8611dac26c39196dba/custom_components/spook/static_files.py) and [panel.py](https://github.com/frenck/spook/blob/fc4749bd4ce5b1a859276f8611dac26c39196dba/custom_components/spook/panel.py): separate source and packaged assets, guard static registration once per process, panel cleanup, release/hash cache key, optional iframe. Iframe is not proof of sandbox.
- [HA panel_custom](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/panel_custom/__init__.py#L80-L145): module URL, web component, sidebar, admin visibility, configuration. No guarantee of stable private HA frontend components.

## Proposed initial stack

Python backend, TypeScript + Lit + Vite, npm with committed lockfile and npm ci; no workspace initially. Root frontend/src for editable code; compiled distributable assets under custom_components/sonoff_device_hub/frontend. This is a candidate modification of PLAN.md's pnpm workspace suggestion, not an approved decision. Verify bundle output, browser compatibility and dependency licenses before ADR. Avoid importing private HA frontend modules; use standard web components and supported HA context/connection where possible. Do not create a second login/token.

```mermaid
flowchart TD
 P[Single HA custom panel] --> R[Internal navigation]
 R --> D[Discover / My Devices]
 R --> I[Installed / Updates]
 R --> S[Settings]
 R --> X[Device detail / extension detail]
 D --> C[Typed frontend API client]
 I --> C
 S --> C
 X --> C
 C --> W[Authenticated HA WebSocket]
 W --> B[Backend services]
```

Backend owns validation, permissions, matching and install state; browser displays explicit states and confirms risky actions. API RFC: list catalog, list device matches, refresh, get install plan, approve install, query operation status, subscribe to operation updates. Names, schemas and authorization rules are not frozen. Plan includes fixed artifact identity; avoid trusting arbitrary client URLs/paths. PoC only read-only endpoint and one admin panel; do not build installers or remote plugin loader yet.

## UI and extension SDK direction

One main sidebar entry; device panels later open inside Hub via versioned extension interface. Separate extension build from application build. Do not rely on host internal DOM or unversioned UI imports. HA theme variables, localization, responsive layout, keyboard navigation, empty/loading/error/stale states. Render registry content as untrusted text/sanitized Markdown; never inject arbitrary HTML or remote scripts. Device extension JS may access HA privileges and must remain gated by policy, explicit approval and separate trust model.

## Validation

Test first load, setup/reload, unload, static assets missing, stale browser cache, admin/non-admin backend calls, dark/light theme, desktop/mobile, API reconnect, localization, no extra token, build artifact contents and no external CDN dependency. Inspect actual frontend registration behavior in test HA. No frontend source files, package manifests or builds created in this batch.
