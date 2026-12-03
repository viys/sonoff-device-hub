# Security and Marketplace eligibility

Date: 2026-12-02. Policy research, not approval.

## Verified guidance

[Marketplace custom integration publishing](https://contributors.home-assistant.io/marketplace/guides/integrations/): one integration per repository, required manifest version and catalog issue tracker, all runtime files inside integration folder, complete en.json for translations, brand assets under brand/. Updates replace integration directory; persistent_directory can preserve an explicitly named subfolder. First installation with config flow can load without restart; loaded integration update/removal needs restart. No built-in domain replacement for catalog admission. This was available in indexed full-text search; direct page open returned cache miss.

[Marketplace overview](https://contributors.home-assistant.io/marketplace/) and [catalog guide](https://contributors.home-assistant.io/marketplace/guides/catalog/): catalog categories and distribution mechanisms. [HA security](https://contributors.home-assistant.io/security/) and [secure integrations](https://contributors.home-assistant.io/security/guides/integrations/): integration runs inside Core; security-sensitive config changes need admin authorization. No explicit policy granting or prohibiting this project's secondary executable-extension manager was established. Catalog membership of Blueprint Updater is precedent for blueprint management only, not approval for Quirk or arbitrary JS installation.

## Proposed trust model

- Separate user approval, publisher identity, catalog review and artifact integrity. Hash is not a signature or guarantee of safety.
- Keep core app immutable during extension install; persist ownership/transactions/cache via appropriate HA storage and managed paths outside replaceable package folder.
- HTTPS with approved sources, bounded download/redirects, SSRF checks; strict schema and file/path rules, no arbitrary command execution, no dynamic executable updates by default.
- Version pin, raw artifact hash, installed bytes hash, trusted catalog/revocation, backup/rollback. Review dependencies and permissions before any code execution.
- Admin checks at backend, not just sidebar. Z2M external JS stays operator-controlled; broker ACL limits access.
- No use of official SONOFF branding assets or claims without authorization. No publication of private device data or firmware without rights.

## Maintainer question — draft only

SONOFF Device Hub is a SONOFF-only Home Assistant custom integration. It manages blueprints and is evaluating two additional features: a curated ZHA Quirk placed in the user-configured native Quirk directory, and a device panel with independently versioned Python and JavaScript. An administrator would confirm each operation. Release artifacts would be restricted to the project's Extensions repository and verified against independently reviewed SHA-256 pins. The app would leave executable updates disabled until explicitly confirmed. Does Marketplace allow these two secondary delivery mechanisms? What review or packaging requirements apply to each? If executable delivery is restricted, can the integration offer blueprint management and link users to native setup for the other two features?

Suggested venue: HA developer Discord for integration policy, HACS Discord or hacs/integration for catalog questions as directed by the Marketplace overview. Do not publish the question or open upstream issues without approval. No maintainer answer obtained.

## Release gate

Read full current catalog/validation rules and confirm eligibility before enabling executable downloads or requesting inclusion. A minimal non-installing app PoC can be considered separately after owner review. No bypass of policy; if restricted, retain discovery and supported user-directed installation paths.
