# Reference applications — source inspection

Date: 2026-12-02. Fixed source snapshots, not claims about latest published release. Catalog membership recorded in [marketplace.md](marketplace.md). No upstream code copied, built or executed.

## Alarmo — primary custom panel reference

Commit [183f4e9b8f3e1d8a99b66ad641de28bce86fb645](https://github.com/nielsfaber/alarmo/tree/183f4e9b8f3e1d8a99b66ad641de28bce86fb645).
- [hacs.json](https://github.com/nielsfaber/alarmo/blob/183f4e9b8f3e1d8a99b66ad641de28bce86fb645/hacs.json): zip_release, alarmo.zip, minimum HA 2026.5.0.
- custom_components/alarmo/manifest.json: config flow, http and panel_custom dependencies, version 1.10.20 in inspected source.
- custom_components/alarmo/__init__.py: async_setup_entry registers panel/card/websockets (89–93); unload removes panel and unloads coordinator (101–113).
- [panel.py](https://github.com/nielsfaber/alarmo/blob/183f4e9b8f3e1d8a99b66ad641de28bce86fb645/custom_components/alarmo/panel.py): registers a static module path, adds version/mtime query to URL, calls panel_custom.async_register_panel with sidebar title/icon, require_admin and config_panel_domain; removes panel using frontend.async_remove_panel.
- websockets.py: subscriptions, command registration (510 onward), HTTP views and config data access. Inspect individual authorization checks before reuse; admin panel visibility alone is insufficient.
- .github/workflows/frontend-build.yaml: Node 24, npm install, lint and build on frontend changes.
- .github/workflows/build.yaml: published-release trigger, patches manifest and uploads alarmo.zip containing frontend/dist. This workflow alone does not demonstrate reproducible frontend compilation within release job; our release should build and validate assets explicitly.
- LICENSE: Apache-2.0.

Recommendation: borrow the architectural pattern of a custom admin panel and packaged frontend; not the application-specific code.

## Spook — lifecycle and static assets

Commit [fc4749bd4ce5b1a859276f8611dac26c39196dba](https://github.com/frenck/spook/tree/fc4749bd4ce5b1a859276f8611dac26c39196dba).
- hacs.json: minimum HA 2026.11.0, zip_release, spook.zip.
- custom_components/spook/__init__.py: modular setup, entry unload callbacks, separate static files, panel, websocket setup.
- [panel.py](https://github.com/frenck/spook/blob/fc4749bd4ce5b1a859276f8611dac26c39196dba/custom_components/spook/panel.py): optional Labs feature, admin iframe panel without sidebar entry, detects missing build, version/content-hash cache key, guards repeated registration, removes panel and unsubscribes on stop.
- [static_files.py](https://github.com/frenck/spook/blob/fc4749bd4ce5b1a859276f8611dac26c39196dba/custom_components/spook/static_files.py): built assets in static directory, registers routes once per process, uses cache headers; route removal limitations motivate idempotent setup.
- .github/workflows/hacs.yaml: read-only contents permission, checkout without persisted credentials, pinned HACS action, integration category.
- LICENSE.md: MIT.

Recommendation: use idempotent registration and explicit cleanup, missing-asset checks, versioned resource URLs. Do not assume Labs preview APIs are stable or needed for Device Hub.

## Blueprints Updater — extension lifecycle reference

Commit [dc6c5c28c63c195c5584131cf1590807543504b5](https://github.com/luuquangvu/blueprints-updater/tree/dc6c5c28c63c195c5584131cf1590807543504b5).
- hacs.json: HA 2024.12.0 minimum; no zip_release field in inspected file.
- custom_components/blueprints_updater/manifest.json: single config entry, blueprint dependency, automation/script/template after_dependencies, version 2.19.0 in source.
- [update.py](https://github.com/luuquangvu/blueprints-updater/blob/dc6c5c28c63c195c5584131cf1590807543504b5/custom_components/blueprints_updater/update.py): BlueprintUpdateEntity extends CoordinatorEntity and UpdateEntity; INSTALL/BACKUP/RELEASE_NOTES flags (149–155); async_install (458 onward) passes backup and reload_services to coordinator (503–504). Full coordinator write/backup/reload implementation remains to inspect; do not infer atomicity.
- blueprint_validation.py: selector checks, dummy input generation, target/action input validation; substantive validation code, not evidence of complete security.
- LICENSE: MIT.

Recommendation: consider HA-native update entities after the first installer PoC; validate existing automation references and backup/reload behavior before adoption.

## HACS — historical reference only

Commit [79c9f2a436a03dc38e5ed91defa1b8421bacd396](https://github.com/hacs/integration/tree/79c9f2a436a03dc38e5ed91defa1b8421bacd396).
- custom_components/hacs/frontend.py: static icon registration guarded against reload duplication.
- [websocket/repository.py](https://github.com/hacs/integration/blob/79c9f2a436a03dc38e5ed91defa1b8421bacd396/custom_components/hacs/websocket/repository.py): admin-decorated repository operations; download handler (216–236) delegates to repository download with requested version; refresh, removal and release notes handlers.
- LICENSE: MIT.
- Do not import legacy HACS runtime or assume its WebSocket commands exist in native Marketplace. Further download/storage source tracing is pending.

## Comparison and design implications

| Concern | Source reference | Device Hub proposal |
|---|---|---|
| Custom sidebar UI | Alarmo panel.py | Admin custom panel, bundled JS |
| Lifecycle | Spook panel.py/static_files.py | Idempotent setup, cleanup, asset versioning |
| Backend API | Alarmo websockets; HACS admin decorators | Authenticated typed API with backend admin checks |
| Extension updates | Blueprints Updater update.py | Independent versions, optional native update entities |
| Distribution | Alarmo/Spook hacs.json | Validated ZIP packaging candidate |
| CI | Spook hacs.yaml | Read-only validation, pinned actions |

Apache-2.0 and MIT are permissive but require appropriate notices/conditions if code is reused. Check dependency and asset licenses separately; brand rights are separate. No source reuse is authorized here. Xiaomi Home and SonoffLAN were verified in the catalog but are not source-reviewed in this batch.
