# Hub tests

Run these commands from the Hub repository root. Keep the `sonoff-device-hub-extensions` checkout next to this repository for the Quirk identity, Panel packaging, and ZBL editor tests.

| Coverage | Command |
| --- | --- |
| Catalog refresh and cache, Blueprint import, Quirk configuration and lifecycle, Panel artifacts | `python -B -m unittest discover -s tests` in a Home Assistant environment with ZHA dependencies |
| Hub UI | `npm --prefix frontend ci`, then `npm --prefix frontend test` with Chrome installed |
| ZBL Weekly Schedule editor | `node --test tests/browser/zbl-schedule-editor.test.mjs` with the same browser setup |

The HA runners in `ha/` use a pinned Docker image and simulated devices. `run-managed-zbl-panel.ps1` checks the Hub-managed package and `run-standalone-zbl-panel.ps1` checks the independent integration. The catalog discovery, Blueprint recovery, Quirk restart, and installation scenarios were written for earlier catalog, lifecycle, or package contracts. Their source and fixtures remain available for migrating coverage. The scripts that require previous package builds or a staged HA instance cannot run from a fresh checkout alone.

`legacy/` contains earlier catalog protocol and Marketplace candidate checks. Normal Python test discovery excludes that directory. The device-first catalog refresh tests cover the current index and device record format.
