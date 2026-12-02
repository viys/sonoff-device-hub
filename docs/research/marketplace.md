# Marketplace distribution — P0-A

Date: 2026-12-02. Status: preliminary source-verified research; runtime and policy eligibility open.

## Evidence

- [2026.11 release announcement, 2026-11-04](https://www.home-assistant.io/blog/2026/11/04/release-202611/): HACS is integrated into HA as Marketplace.
- [New integration policy, 2026-12-01](https://contributors.home-assistant.io/blog/2026/12/01/new-integrations-go-to-the-marketplace/).
- [Publisher overview](https://contributors.home-assistant.io/marketplace/), [catalog](https://contributors.home-assistant.io/marketplace/guides/catalog/), [custom integrations](https://contributors.home-assistant.io/marketplace/guides/integrations/), [releases](https://contributors.home-assistant.io/marketplace/guides/releases/), [repository structure](https://contributors.home-assistant.io/marketplace/reference/repository-structure/), [runtime behavior](https://contributors.home-assistant.io/marketplace/how-it-works/).
- Full-page retrieval of several contributor guides failed; their indexed excerpts were available. Treat precise submission requirements, review timelines and optional fields as pending full-document verification.

The native integration is distinct from HA OS apps/add-ons. It retains the HACS catalog and hacs.json. Catalog guidance calls for description, topics, issues, README and type requirements; release guidance requires manifest version and reports six-hour catalog checks. Custom-link installation requires GitHub connection according to the indexed runtime guide. Do not infer that catalog inclusion certifies safety.

## Actual catalog snapshot

[hacs/default integration list at 8d8d745fc824f5b03bf0fb7cf1de9e857ad49ca5](https://github.com/hacs/default/blob/8d8d745fc824f5b03bf0fb7cf1de9e857ad49ca5/integration), commit dated 2026-11-30, read through GitHub. Exact entries verified: nielsfaber/alarmo, frenck/spook, luuquangvu/blueprints-updater, XiaoMi/ha_xiaomi_home, AlexxIT/SonoffLAN. This establishes catalog membership, not live UI availability for every HA version/region. HACS itself is a historical implementation reference, not a candidate new marketplace integration.

## Core source evidence

Baseline HA 2026.11.0, commit 74cf5a49c63ed8d4d87717844bf14f79c28c9cea:
- [manifest.json](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/marketplace/manifest.json): native system integration, single config entry, config flow, frontend/http/lovelace/repairs/websocket dependencies.
- [__init__.py](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/marketplace/__init__.py): async_setup registers websocket commands and built-in admin panel (around lines 89–104); static legacy path (135–150); setup entry (182); restore interrupted backups during preparation (216–225); unload (329 onward). Built-in panel mechanism is not automatically appropriate for a custom integration.

## Proposed release path

1. Confirm policy and brand authorization, minimum HA version, custom-link path.
2. Build a conventional custom_components/sonoff_device_hub package with manifest, config flow, compiled assets, root hacs.json and repository metadata.
3. Validate HACS action and hassfest requirements; inspect exact current rules before choosing workflows. Publish test release only with owner approval.
4. Test add-from-link, configuration, update, restart, removal in isolated HA Container.
5. Once qualified, apply through hacs/default integration catalog following current guidelines. Verify actual search/install after acceptance.

## Eligibility gate (unresolved)

Ask maintainers whether a custom integration can fetch and install independently released YAML, Python quirks and JavaScript panels, and whether different restrictions apply to each type. Describe admin consent, no unattended executable updates, pinned hashes, provenance and revocation. Do not submit on the owner's behalf without authorization. If executable installation is prohibited, evaluate discovery plus user-directed installation or a narrower supported scope; do not bypass policy. No approval or runtime verification has been obtained.
