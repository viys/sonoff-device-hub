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

### Package a local build

From the Hub repository root:

```sh
python tools/package/package_local.py
```

The command builds the panel, then writes `dist/<version>/sonoff_device_hub.zip` using the version in `manifest.json`. `dist/` and the generated panel files are ignored by Git. The first run installs frontend dependencies when `frontend/node_modules` is missing.

### Release package

Set `version` in `custom_components/sonoff_device_hub/manifest.json` to `X.Y.Z`, then push the tag `vX.Y.Z`. The package workflow builds the panel and attaches `sonoff_device_hub.zip` to that GitHub release. Pull requests and `master` upload the same zip as an Actions artifact.

### Preview a local catalog

Generate `catalog.json` in an Extensions checkout with
`python tools/catalog/generate_catalog.py --repository OWNER/REPO --ref master --output build/catalog.json`.
In Hub, open **⋮ → Catalog source** and select **Paste JSON** to save the
generated content, or **Custom URL** to follow a public HTTPS catalog. Select
**Official** to return to the published catalog. A pasted catalog is updated by
pasting a new copy. The refresh command updates the selected remote source.

Development sources preview device matches and updates. After selecting a source,
open its settings again to enable installation from that source. When you change
the URL or paste new content, installation approval resets.

## License

[Apache License 2.0](LICENSE).
