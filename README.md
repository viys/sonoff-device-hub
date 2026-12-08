# SONOFF Device Hub

A Home Assistant integration for discovering, installing, and managing extensions for SONOFF devices.

> **Project status:** This branch contains the device-first Hub UI. The integration manifest declares version 0.1.2. Formal Marketplace listing is pending.

SONOFF Device Hub is dedicated to SONOFF devices in Home Assistant. Its modular, data-driven core avoids per-model application changes. Other brands may participate in SONOFF automations, but are not independent supported products.

## MVP 1.0 and future planning

Only Blueprint Manager, ZHA Quirk Manager and Device Panels (first: ZBL Weekly Schedule), with necessary discovery/catalog support, are in MVP 1.0. All other features in the table are long-term planning only. See [MVP scope](docs/architecture/mvp-scope.md).

| Feature | Scope |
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

The device list shows compatible Blueprints and ZHA Quirks.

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
| [sonoff-device-hub](https://github.com/viys/sonoff-device-hub) | Home Assistant integration, frontend, extension management and catalog schema |
| [sonoff-device-hub-extensions](https://github.com/viys/sonoff-device-hub-extensions) | Maintained SONOFF extensions and curated catalog |

## Development

See [AGENTS.md](AGENTS.md) for development conventions and [tests/README.md](tests/README.md) for the current test commands.

## Installation

Test releases 0.1.0 and 0.1.1 validated via Marketplace Add from link; these are technical test releases, not MVP. The intended distribution channel is Home Assistant Marketplace; listing approval has not been obtained.

## Contributing

Ideas and feedback are welcome through GitHub Issues. Contributions for SONOFF devices are welcome subject to review and licensing; no public extension marketplace is planned.

## License and affiliation

See [LICENSE](LICENSE). SONOFF brand usage and any official affiliation are subject to confirmation; this repository does not claim official endorsement.
