# Registry and extension protocol — RFC v1

2026-12-02 | Proposed wire contract; canonical schema will be authored in application repository only after approval. Based on [registry research](../research/registry.md) and [device matching](../research/device-discovery.md).

## Product boundary

SONOFF-only product: discover and recommend extensions for supported SONOFF devices, using curated model/fingerprint rules rather than manufacturer display text alone. Non-SONOFF devices may participate in a SONOFF automation (e.g. a remote temperature source) but are not independent supported products. Keep shared implementation modular and data-driven; do not build a cross-brand marketplace, public extension intake or arbitrary custom sources. Any future change of product scope requires an explicit new owner decision.

## C1 implementation subset

[c1-registry-schema.md](c1-registry-schema.md) specifies the exact candidate C1 subset and supersedes broader RFC fields where different. Actual JSON Schema created only after authorization. C1 does not fetch artifacts.

## Documents and authority

One generated self-contained registry/index.json for initial scale. Human-authored publisher, device, extension and release manifests feed it. Source manifests and generated wire records are distinct: generator normalizes source metadata; clients consume only the snapshot. Extensions repository references pinned schema revision, not floating master; no duplicate hand-maintained schema. Device associations reference catalog device IDs; local instances never leave HA.

| Record | Required logical fields |
|---|---|
| Catalog | schema_version integer (1), revision positive integer, generated_at UTC RFC3339, publishers[], devices[], extensions[], releases[], revocations[] |
| Publisher | id, display_name, repository/account provenance, trust classification |
| Device | id, display manufacturer/model, match_rules[] |
| Extension | id publisher.slug, publisher_id, name, type, description, repository, license, scope, device_ids[] |
| Release | extension_id, version strict SemVer, channel stable/beta, source commit, release tag, compatibility, dependencies[], artifact (except pack) |
| Artifact | HTTPS version-specific URL, sha256 lowercase 64 hex, size_bytes positive integer, format, entrypoint/file list where applicable |
| Revocation | extension_id, version and/or digest, reason, revoked_at |
| Rule | id, integration, explicit predicates on raw model/manufacturer/model_id or fingerprint, optional version constraints |

MVP allowlist by authorized phase: C1/C2 blueprint only, C3 adds zha_quirk after contract, C4 adds panel after contract and trust gate. All other listed types are reserved planning-only, no schema branches or installers in MVP. Types: blueprint, zha_quirk, z2m_converter, panel, card, device_pack, preset, tool, firmware. Only blueprint artifact shape is proposed for installer PoC: single YAML file, declared automation/script domain (start automation only); safe managed filename derived from ID, not arbitrary path. Device packs are dependency-only and require a separate schema branch; do not require or invent an artifact for a pack. Other type-specific payloads remain unspecified and cannot install. Scope is devices or universal within SONOFF-focused extensions; universal must be explicit, not inferred from empty list. Non-SONOFF linked automation entities are not independent extension targets. Stable IDs immutable once published; display names may change without changing identity. example namespace for synthetic data is test, not claimed SONOFF ownership.

## Rules and versioning

Within a match rule all predicates must hold; alternative rules OR. Preserve raw case/whitespace, use explicit aliases. Within AND, any definite mismatch -> incompatible, all true -> compatible, otherwise unknown. Across OR, any compatible -> compatible, all incompatible -> incompatible, otherwise unknown; conflicting identities surface and block automatic selection. Missing optional values not required by a predicate do not fail the rule. Firmware comparison requires declared scheme; exact match or supported range only, never lexical fallback. Separate HA calendar versions, app/extension SemVer and upstream adapter versions. Proposed constraints are inclusive/exclusive min/max or exact values with explicit scheme; no arbitrary expressions. Stable channel excludes prereleases; beta opt-in. Dependencies resolve within same source initially; cross-source resolution deferred. C1/C2 fixture subset requires empty dependencies, stable channel, one blueprint artifact; no solver, beta UI or multi-source merge until needed. Future protocol rejects cycles, duplicate identities and ambiguous sources. Only the curated SONOFF catalog is in scope; custom catalogs and cross-source resolution are not product targets. Release identity includes source, extension ID, version and artifact digest; same source/extension/version with changed digest rejected against durable observed/installed history; persistence scope and publisher transfer rules need review.

## Catalog validation and cache

Check schema, duplicate JSON keys, referential integrity, unique records, nonempty valid rules, safe URLs, known type/channel, artifact sizes and hash syntax, dependencies and revocations. For initial v1 reject malformed whole snapshot, retain last valid cache; supported metadata for not-yet-implemented types may be displayed as unavailable. Unknown incompatible schema rejected. Cache ETag by exact URL and only after successful validation and durable save; 304 without cache -> unconditional fetch. Reject lower revision or same revision/different bytes; intentional restoration published with a new monotonic revision. Single flight, timeout, retry/backoff, size limits. Candidate cadence 24h; for PoC browsing freshness means successful validated response or valid 304 within 24h. Track last_checked_at separately from generated_at; 304 does not renew generation age. C2 install/update requires online validated refresh or valid 304 before mutation, failure blocks even within 24h; no production replay protection claim. Stale browsing and owned local recovery allowed. Revocation delivery and production freshness/security thresholds require separate decision.

Default planned URL: https://raw.githubusercontent.com/viys/sonoff-device-hub-extensions/master/registry/index.json (not yet created). HTTPS trust plus reviewed catalog and hashes is initial test model; signing/key rotation and production executable trust are unresolved.

## Publication

Release artifacts available and digest verified before catalog update. Catalog-only revision changes never force app release for supported protocol. Preserve prior valid catalog on failure. No overwrite same version; revocation does not delete installed user files. Registry-generated snapshots deterministic apart from publication revision/time; serialize publication and validate fresh base.

## Open issues

Exact JSON Schema syntax, optional-field policy, constraints grammar, signature format, device fingerprint representation, production limits and multi-source trust are not finalized. No production catalog or schema file in this phase. C1 defines exact field syntax only for blueprint fixture; non-blueprint types may remain unimplemented and are not required in test catalog. Companion [authoring guide](https://github.com/viys/sonoff-device-hub-extensions/blob/master/docs/architecture/extension-authoring.md) follows this RFC.

## v0.8 precedence

ADR-013/014 (PLAN v0.8) govern the target design: Hub is an extension manager only. Home lists SONOFF devices; only device detail shows applicable Blueprint, ZHA Quirk and Panel categories, no empty groups or top-level type tabs. Panels have independent HA UI and device operations, never embedded in Hub; Hub manages installation/update/removal and optional navigation. Each Quirk script has exactly one current upstream PR, no duplicate maintained Python source. Full reviewed Git commit SHA is its revision identity (short SHA displayed); compare approved artifact content/digest and catalog publication order for updates, not commit lexical order or SemVer. No bug/feature categorization or mandatory changelog. Historical source PR remains provenance only. See [v0.8 design](../architecture/v0.8-product-design.md) and [revision contract](../poc/v0.8-revision-contract.md) where relative paths apply.
Historical C1 specs/reports remain evidence of previous implementation, not new target. No business code or release authorized.
