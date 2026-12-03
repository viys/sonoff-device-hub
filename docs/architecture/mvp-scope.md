# MVP 1.0 scope — owner decision

2026-12-02 | Confirmed product scope, not implementation authorization. See [PLAN](../../PLAN.md), [ADR-010](../decisions/architecture-decisions.md), [phase plan](../poc/implementation-plan.md).

MVP 1.0 is limited to Blueprint Manager (blueprint), ZHA Quirk Manager (zha_quirk), and Device Panels (panel; first real panel ZBL Weekly Schedule), with only the shared registry, discovery, compatibility, UI, security and lifecycle capabilities required by those three. Z2M external converters, dashboard cards, packs, presets, tools, firmware, general SDK, public community intake and custom sources are planning-only; do not implement or scaffold them. Modular, data-driven core, two repositories and independent extension releases remain required. Each phase requires owner authorization; this scope decision does not authorize implementation or publication.

## Product boundary

SONOFF-only product: discover and recommend extensions for supported SONOFF devices, using curated model/fingerprint rules rather than manufacturer display text alone. Non-SONOFF devices may participate in a SONOFF automation (e.g. a remote temperature source) but are not independent supported products. Keep shared implementation modular and data-driven; do not build a cross-brand marketplace, public extension intake or arbitrary custom sources. Any future change of product scope requires an explicit new owner decision.

## Cross-cutting diagnostics

MVP requires native HA logging and downloadable sanitized diagnostics from C1, extended per feature in C2–C4. See [diagnostics](diagnostics.md). No remote telemetry or generic Device Tools.

## User experience

Single Hub admin sidebar entry, device list only at home; device detail shows applicable nonempty extension sections. Panels run in independent HA UI, Hub manages lifecycle only. Match, installed/pending state and diagnostics retained; desktop/mobile, theme and localization validated.

## First real extensions

Blueprint: select one existing authorized, verified remote-temperature automation blueprint after synthetic PoC; preserve original user links and provenance; import/update, reference safety, backup and recovery. Quirk: choose one existing authorized SONOFF ZHA driver based on confirmed device signature and firmware; install once per owned file, detect official/custom conflicts, configured directory only, no silent YAML edits; restart/reload and existing paired device/identities verified. Panel: ZBL weekly schedule.

C4 first inspects the existing ZBL editor source, ownership/license, actual protocol, device/firmware match, read/write and group activation semantics. Screenshot-derived UX target: three groups, seven-day timelines, up to 12 points per day, time/temperature editing, copy day to weekdays/weekend/all days, read whole week, discard, explicit save and read-back verification. These limits are ZBL UI observations, not verified protocol constants. Reading may activate a group: classify any such command as a mutation, disclose and require explicit consent; do not silently switch schedules on opening. Use a narrow versioned panel context and allowlisted operations bound to the selected device, admin checks and validated ranges; no arbitrary command or raw cluster write endpoint, no broad SDK. Keep ZBL logic in extension content, not core. Validate existing implementation before deciding reuse or adaptation. Downloaded JS/Python execution requires policy/trust gate; if disallowed, propose supported user-directed handoff or reviewed bundled panel alternative for explicit owner approval (independent panel updates not proven in bundled alternative). No bypass.

## MVP acceptance

Native Marketplace custom-link distribution and supported lifecycle demonstrated; formal catalog inclusion remains separately approved and required before claiming searchable listing. Actual HA inventory and two distinct SONOFF model fixtures match without core changes; unrelated non-SONOFF devices receive no independent recommendation. Cross-brand automation source selection remains permitted. Real blueprint import/update and real Quirk install/update/activation verified, not just file placement. ZBL reads, edits, copies, saves and reads back actual device schedule with explicit error/partial-write handling and no unintended activation. Independent release discovery and compatible updates without app release demonstrated for the supported types; any exception requires owner decision, not silent scope reduction. Admin authorization, compatibility, hashes, ownership, backup/recovery, no lost user data, regression and responsive UI checked. If a policy or rights gate blocks a core feature, report MVP BLOCKED and seek decision. Other functions remain planning-only. No release or code authorized by this record.

## v0.8 precedence

ADR-013/014 (PLAN v0.8) govern the target design: Hub is an extension manager only. Home lists SONOFF devices; only device detail shows applicable Blueprint, ZHA Quirk and Panel categories, no empty groups or top-level type tabs. Panels have independent HA UI and device operations, never embedded in Hub; Hub manages installation/update/removal and optional navigation. Each Quirk script has exactly one current upstream PR, no duplicate maintained Python source. Full reviewed Git commit SHA is its revision identity (short SHA displayed); compare approved artifact content/digest and catalog publication order for updates, not commit lexical order or SemVer. No bug/feature categorization or mandatory changelog. Historical source PR remains provenance only. See [v0.8 design](../architecture/v0.8-product-design.md) and [revision contract](../poc/v0.8-revision-contract.md) where relative paths apply.
Historical C1 specs/reports remain evidence of previous implementation, not new target. No business code or release authorized.
