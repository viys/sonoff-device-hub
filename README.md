# SONOFF Device Hub

SONOFF Device Hub is a Home Assistant integration that helps you find and manage Blueprints, ZHA Quirks, and curated Dashboard cards for your SONOFF devices. Select a device to see the extensions that apply to it.

## What you can do

- **Find compatible extensions.** Browse SONOFF devices already connected through ZHA or Zigbee2MQTT. Availability depends on the device and integration.
- **Import Blueprints.** Open a compatible automation template from the device page and import it into Home Assistant. Create automations and manage imported Blueprints in **Settings → Automations & Scenes → Blueprints**.
- **Manage ZHA Quirks.** Install, update, or uninstall Hub-managed custom Quirks for matched ZHA devices. Follow any restart instructions shown in the Hub.
- **Install Dashboard cards.** Install the weekly schedule card from a Zigbee2MQTT TRV-ZBL device page. Hub verifies the approved file and registers it for UI-managed resources. For YAML-managed resources, follow the instructions shown in Hub. Reload your browser and add the card to a dashboard. Use **Manage installed cards** in the Hub menu to remove a card after its device is gone.
- **Refresh the catalog and download diagnostics.** Both actions are available from the Hub menu.

## Open the Hub

After installing the integration, go to **Settings → Devices & Services → Add Integration** and select **SONOFF Device Hub**. Then open **SONOFF Device Hub** from the sidebar using an administrator account.

Hub reads the device catalog and extension files from the [SONOFF Device Hub Extensions repository](https://github.com/viys/sonoff-device-hub-extensions).

## Development

See [AGENTS.md](AGENTS.md) for contributor conventions and the [test guide](tests/README.md) for test commands.

### Preview a local catalog

Generate `catalog.json` in an Extensions checkout with
`python scripts/generate_catalog.py --output build/catalog.json`. Copy the
result into `sonoff_device_hub/catalogs/` under the Home Assistant configuration
directory. In the Device Hub integration options, select **local** and enter
`catalog.json`. Use **Refresh catalog** to reload subsequent builds. Select
**official** to return to the published catalog.

Local preview shows device matches and available updates. Catalog-based
installation and updates are available from the official catalog.

## License

[Apache License 2.0](LICENSE).
