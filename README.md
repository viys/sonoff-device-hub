# SONOFF Device Hub

A Home Assistant integration for discovering, installing, and managing extensions for SONOFF devices.

> **Project status:** B-market accepted; C1–C4 acceptance preview 0.1.2 exists. v0.8 design revision pending implementation; no formal listing.

SONOFF Device Hub is dedicated to SONOFF devices in Home Assistant. Its modular, data-driven core avoids per-model application changes. Other brands may participate in SONOFF automations, but are not independent supported products.

## MVP 1.0 and future planning

Only Blueprint Manager, ZHA Quirk Manager and Device Panels (first: ZBL Weekly Schedule), with necessary discovery/catalog support, are in MVP 1.0. All other features in the table are long-term planning only. See [MVP scope](docs/architecture/mvp-scope.md).

| Feature | Planned capability |
| --- | --- |
| Device discovery | Recommend compatible extensions for existing devices |
| ZHA Quirks | Install and manage device support extensions |
| Blueprints | Discover, import and update automation templates |
| Device panels | Advanced device configuration, including schedule editors |
| Z2M converters | Manage supported external converters |
| Dashboard cards | Device-specific visualization and controls |
| Device packs | Group compatible extensions |
| Presets and tools | Configuration templates and diagnostics |
| Firmware resources | Authorized OTA discovery and management, subject to validation |

Device management features are planned, not implemented. The minimal application is implemented and distribution tested. Installation mechanisms and supported versions require technical validation.

## Architecture

```mermaid
flowchart TD
    M[Home Assistant Marketplace] -->|Application distribution| H[SONOFF Device Hub]
    H -->|Runtime catalog refresh| R[Extensions repository: registry]
    R --> E[SONOFF extensions]
    E -. Versioned artifacts .-> H
    H --> A[Home Assistant / ZHA / Zigbee2MQTT]
```

The application and extension content are released independently. The core is modular and data-driven; the remote registry is maintained in the extensions repository.

## Repositories

| Repository | Purpose |
| --- | --- |
| [sonoff-device-hub](https://github.com/viys/sonoff-device-hub) | Application, frontend, backend, installers, SDK and schemas |
| [sonoff-device-hub-extensions](https://github.com/viys/sonoff-device-hub-extensions) | Maintained SONOFF extensions and curated catalog |

## Development

See [v0.8 design](docs/architecture/v0.8-product-design.md) and [revision contract](docs/poc/v0.8-revision-contract.md).

See [PLAN.md](PLAN.md) for the full design, functional architecture and acceptance criteria, and [AGENTS.md](AGENTS.md) for development instructions. See the [architecture review](docs/architecture/review.md), [ADR register](docs/decisions/README.md) and [P0-B contract](docs/poc/p0-b-development-contract.md).

## Installation

Test releases 0.1.0 and 0.1.1 validated via Marketplace Add from link; these are technical test releases, not MVP. The intended distribution channel is Home Assistant Marketplace; listing approval has not been obtained.

## Contributing

Ideas and feedback are welcome through GitHub Issues. Contributions for SONOFF devices are welcome subject to review and licensing; no public extension marketplace is planned.

## License and affiliation

See [LICENSE](LICENSE). SONOFF brand usage and any official affiliation are subject to confirmation; this repository does not claim official endorsement.

## v0.8 governing design

See [product design](docs/architecture/v0.8-product-design.md) and [revision contract](docs/poc/v0.8-revision-contract.md). Device-first management, independent Panels and single-PR Commit SHA Quirk revisions supersede earlier conflicting design. No implementation authorization.
