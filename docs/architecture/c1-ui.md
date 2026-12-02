# C1 product UI and read-only API specification
2026-12-02 | Candidate implementation contract. Preserve one HA admin sidebar panel and Lit/Vite stack. No fake future functionality.

## Pages
Default My Devices: actual local eligible SONOFF devices, name/model/integration, match state and compatible blueprint count; search by name/model, details show match reasons and available blueprint list. Unknown evidence explained; no unrelated-brand independent recommendations. Blueprints: curated catalog list independent of inventory, search name/model, detail description, publisher, license, source, available version and compatibility; revoked/no compatible release clearly labelled. No install/update/uninstall controls; no Installed, Quirks, Panels or Settings placeholders. Registry status and Refresh action; show last checked, generated time, offline/stale/error and retry. Diagnostic download visible from status/header menu, not a new empty tab. Native HA theme, responsive mobile, keyboard focus and accessible status; English and Simplified Chinese UI labels, fallback English. Untrusted metadata as text; no remote images/scripts/HTML or external CDN.

## API
Reuse authenticated HA WebSocket native envelope, strict schema, admin decorators on every command. Preserve get_status existing fields, capabilities additive (status, catalog, discovery, diagnostics); frontend validates API version and shape. Proposed C1 API v1:
| suffix | request (besides id/type) | result |
|---|---|---|
| list_devices | cursor?, limit? | items, next_cursor, inventory_revision, catalog_revision |
| list_extensions | cursor?, limit?, device_id? | items, next_cursor, catalog_revision, inventory_revision |
| get_extension | extension_id, device_id? | detail, release selection, match reasons |
| refresh_catalog | none | outcome, revision, freshness, last_checked_at, generated_at, safe_error |
| get_catalog_status | none | same status without HTTP refresh |

Limit default 50 max 100; opaque cursors bound to inventory/catalog revisions and filter, stale cursor error then restart list. Search client-side only over complete bounded paginated results; otherwise server-side bounded query explicitly documented. DTO local device ID only for admin navigation, display name/model/integration, compatibility state/reasons, compatible count; no IEEE, tokens or raw registry dump. Inventory revision changes on relevant registry changes; read current snapshot on navigation/refresh, verify rename/remove reflected without stale references. Subscription optional, no generic event bus. Refresh single flight and rate limited (candidate 10 seconds manual cooldown); status read never causes device query. Error codes safe, not stack trace. Export uses native diagnostics or supported authenticated admin download, not arbitrary filesystem path or token URL; see diagnostics.md. If native integration diagnostics access cannot be confirmed, stop and document supported alternative before implementation.

## Acceptance
Real backend DTO, no fake counts; empty inventory/catalog, missing cache, stale cache, invalid refresh, unauthorized and expired cursor tested. Two synthetic models and negative non-SONOFF fixture; fixtures visibly test-only in isolated environment. Layout at 360px and desktop; dark/light, keyboard, localization, error/reconnect and unload regression. Diagnostic download works offline, with sanitized bounded data; no download by non-admin. No screenshots imply real device support without verified evidence.
