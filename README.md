# SONOFF Device Hub

A Home Assistant integration for discovering, installing, and managing device extensions.

> **Project status:** B-local application PoC accepted by project owner. Marketplace distribution not yet tested; no public release or catalog listing.

SONOFF Device Hub aims to provide a device-centric experience inside Home Assistant, with long-term support for SONOFF devices and an open, vendor-agnostic extension architecture. It complements Home Assistant, ZHA and Zigbee2MQTT rather than replacing them.

## Planned features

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

All features are planned, not implemented. Installation mechanisms and supported versions require technical validation.

## Architecture

```mermaid
flowchart TD
    M[Home Assistant Marketplace] -->|Application distribution| H[SONOFF Device Hub]
    H -->|Runtime catalog refresh| R[Extensions repository: registry]
    R --> E[SONOFF extensions]
    R --> C[Community repositories]
    E -. Versioned artifacts .-> H
    C -. Versioned artifacts .-> H
    H --> A[Home Assistant / ZHA / Zigbee2MQTT]
```

The application and extension content are released independently. The core is vendor-agnostic; the remote registry is maintained in the extensions repository.

## Repositories

| Repository | Purpose |
| --- | --- |
| [sonoff-device-hub](https://github.com/viys/sonoff-device-hub) | Application, frontend, backend, installers, SDK and schemas |
| [sonoff-device-hub-extensions](https://github.com/viys/sonoff-device-hub-extensions) | SONOFF extensions and community extension catalog |

## Development

The minimal local PoC (configuration, admin panel, read-only status API and lifecycle) is implemented and owner-accepted. Next recommended milestone is B-market readiness, awaiting start authorization. Registry and installers remain unimplemented. See [acceptance record](docs/poc/p0-b-acceptance.md) and [B-market contract](docs/poc/b-market-development-contract.md).

See [PLAN.md](PLAN.md) for the full design, functional architecture and acceptance criteria, and [AGENTS.md](AGENTS.md) for development instructions. See the [architecture review](docs/architecture/review.md), [ADR register](docs/decisions/README.md) and [P0-B contract](docs/poc/p0-b-development-contract.md).

## Installation

Installation instructions will be published once a working prototype is validated. The intended distribution channel is Home Assistant Marketplace; listing approval has not been obtained.

## Contributing

Ideas and feedback are welcome through GitHub Issues. Implementation and community extension submission guidelines will be established after technical validation.

## License and affiliation

See [LICENSE](LICENSE). SONOFF brand usage and any official affiliation are subject to confirmation; this repository does not claim official endorsement.
