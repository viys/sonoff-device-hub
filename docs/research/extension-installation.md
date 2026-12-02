# Extension installation — P0-A source tracing

Date: 2026-12-02. Static inspection, no runtime tests. Baseline HA Core 2026.11.0 ([74cf5a49](https://github.com/home-assistant/core/tree/74cf5a49c63ed8d4d87717844bf14f79c28c9cea)); Z2M snapshot is master, not a verified released version.

## Blueprint (first installer candidate)

[HA websocket_api.py](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/blueprint/websocket_api.py#L95-L238): admin-only import fetches remote YAML and returns raw data, suggested path, metadata, validation errors and existence; save parses YAML, constructs Blueprint with expected domain/schema, optionally updates source_url, and invokes DomainBlueprints.async_add_blueprint with explicit allow_override (default false). Delete delegates to DomainBlueprints. List and substitute are also admin-decorated.

[HA models.py](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/blueprint/models.py#L216-L393): per-domain cache, executor-based file access; deletion checks in-use callback; add writes YAML and updates cache, calls consumer reload on overwrite. Direct write_text is not an atomic replacement/rollback guarantee.

[Blueprints Updater coordinator.py](https://github.com/luuquangvu/blueprints-updater/blob/dc6c5c28c63c195c5584131cf1590807543504b5/custom_components/blueprints_updater/coordinator.py#L3440-L3710): per-real-path transaction, local file revision precondition, preparation, file store install and finalization. Rejects unsafe path and empty content; normalization/source_url changes semantic hashes. Some parsing failures retain a permissive fallback; do not copy that behavior. Actual file store atomicity and full reload/restore chain not yet inspected.

Proposal: strict validation, verify downloaded raw artifact SHA-256 before normalization, separately record installed bytes hash, owned stable path, compare local revision, backup before overwrite, consumer compatibility and reload status, recover on failure. Do not use a localhost privileged token or fabricate websocket connection to invoke HA handlers; choose supported backend adapter or explicit HA import UX after PoC. YAML can still perform powerful automation actions; show provenance and risk. Never remove a referenced blueprint.

## ZHA Quirk

[HA manifest](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/zha/manifest.json) pins zha 2.4.2 and zha-quirks 2.4.1. [HA setup](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/zha/__init__.py): YAML custom path validated as existing directory; async_setup captures YAML, entry setup builds gateway then resolves stored devices and trigger cache.

[ZHA gateway, 2.4.2/c048c4a8](https://github.com/zigpy/zha/blob/c048c4a82cd0b227778d553fe570aabf1e0fc10e/zha/application/gateway.py#L265-L286): async_from_config calls injected setup function in executor with custom_quirks_path when enabled. [registry](https://github.com/zigpy/zha/blob/c048c4a82cd0b227778d553fe570aabf1e0fc10e/zha/quirks.py#L421-L437) purges custom entries by source path.
[zha-quirks 2.4.1/e5040e81 setup](https://github.com/zigpy/zha-device-handlers/blob/e5040e816186df0e0408c8d41d928d385069f666/zhaquirks/__init__.py#L620): purges custom v1/v2 registrations, imports built-ins, drains pending registrations, imports custom Python modules with exec_module, drains custom pending registrations. Import exceptions are logged; file presence is not proof of registration. This is executable code within HA, not a sandbox.

Proposal: configured existing directory only, no silent YAML edits or direct registry mutation. Detect disabled quirks, unknown path, compatibility and ownership conflicts; stage verified package, backup and install; mark pending activation. Test full HA restart and ZHA reload separately, including stale registrations, existing paired devices, entity IDs and automations, official quirk conflicts, import failure and recovery. Do not assume re-pair or hot reload is required or sufficient. Prefer upstream support once available.

## Zigbee2MQTT external converter

[Official documentation](https://www.zigbee2mqtt.io/advanced/more/external_converters.html): new installs starting 2.11.0 disable external converters by default; enable_external_js must be explicitly enabled by operator. [Security guide](https://www.zigbee2mqtt.io/guide/installation/14_securing.html): external JS executes in Z2M process. No automatic enabling.

Default MQTT base topic zigbee2mqtt; use configured instance topic, never assume one bridge. Request bridge/request/converter/save with name/code; remove with name. Responses bridge/response/converter/save and remove. Retained bridge/converters contains file names and code; sensitive source should not be logged.

[externalJS.ts snapshot 11eb3b11ecf942e1668ffefa250dc039734e30c6](https://github.com/Koenkk/zigbee2mqtt/blob/11eb3b11ecf942e1668ffefa250dc039734e30c6/lib/extension/externalJS.ts): MQTT request dispatch, response on success/error, save writes file before dynamic import/load, no restoration in catch; startup failures rename invalid files. Remove imports existing file before removing registration/file. Dynamic import uses temporary copy for cache busting. [externalConverters.ts](https://github.com/Koenkk/zigbee2mqtt/blob/11eb3b11ecf942e1668ffefa250dc039734e30c6/lib/extension/externalConverters.ts): replaces external definitions and re-resolves device definitions, emits devices changed; remove also resolves definitions.

Proposal: HA MQTT adapter with explicit bridge selection, broker ACL, correlated responses (verify transaction field against target release), timeout, non-retained commands, per-bridge lock, owned safe basename, compare existing source/version, preserve old content, validate resulting response and device definition. A failed save may change file or registration; attempt explicitly authorized restore and report uncertain state if restore fails. Do not automatically retry ambiguous requests. Test disabled JS, disconnected bridge, multiple bridges, syntax failure, conflict, restart and existing entities. External converters are intended primarily for testing before upstream support; do not claim long-term official support.

## Frontend Panel and Card

[panel_custom](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/panel_custom/__init__.py#L80-L145): custom component registration accepts module URL, iframe flag, admin flag, sidebar and config panel domain. Use one main Device Hub panel; per-device extensions can use versioned internal navigation if security/SDK validated. Admin visibility and iframe do not establish sandbox or backend authorization. Do not dynamically import arbitrary code in MVP.

[Lovelace resources](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/lovelace/resources.py#L34-L209): YAML collection has list/info only; storage collection supports create/update/delete and websocket exposure. Do not directly edit .storage or silently convert YAML resources. Use managed resource IDs, versioned URLs, local artifact serving; verify admin enforcement, dashboard references and cached JS behavior. Removing registration does not unload JS already in browser; reload may be needed.

## Gates

Blueprint first; Quirk and JS installers remain gated by policy and isolated PoC. No firmware, preset, device-tool implementation in this batch. Source inspection does not establish API stability or actual supported minimum versions. No files installed, no broker commands sent, no hardware tested.
