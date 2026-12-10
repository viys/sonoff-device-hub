# SONOFF Device Hub

English · [简体中文](docs/README.zh-CN.md)

SONOFF Device Hub is a Home Assistant integration for finding compatible automation Blueprints, ZHA Quirks, and Dashboard cards for SONOFF devices connected through ZHA or Zigbee2MQTT. Use **My Devices** to view your matched devices and **Supported** to browse models from the active catalog.

## Requirements

- Home Assistant **2026.11.0** or later, as declared in [`hacs.json`](hacs.json).
- A Home Assistant administrator account to open and manage the Hub.
- To see a device in **My Devices**, connect it to Home Assistant through ZHA or Zigbee2MQTT. Hub lists it when its model and integration match the active catalog.

## Install from a ZIP

1. Open GitHub Releases, choose a version, and download `sonoff_device_hub.zip` from **Assets**. [GitHub Releases](https://github.com/viys/sonoff-device-hub/releases)
2. Extract the ZIP contents into `custom_components/sonoff_device_hub/` under your Home Assistant configuration directory. The integration manifest should be at `custom_components/sonoff_device_hub/manifest.json`.
3. Restart Home Assistant. Go to **Settings → Devices & Services → Add Integration**, search for **SONOFF Device Hub**, and add it.
4. Open **SONOFF Device Hub** in the sidebar.

### Other distribution channels

| Channel | Verification |
| --- | --- |
| HACS | ZIP metadata is present. Installation through HACS and default listing status are unverified. |
| Marketplace | Installation through **Add from link** and official listing status are unverified. |

## Use the Hub

- [User guide (Chinese)](docs/user-guide.md) · Find devices, manage extensions, switch catalog sources, and download diagnostics.
- [SONOFF Device Hub Extensions](https://github.com/viys/sonoff-device-hub-extensions) · Device catalog and extension sources.

## Development and release workflow

See the [development guide (Chinese)](docs/development.md) for local builds, tests, and catalog integration with Extensions. The [test index](tests/README.md) lists the available test entry points. Release, clean-install acceptance, and rollback procedures will follow once the workflow is finalized.

## License

[Apache License 2.0](LICENSE).
