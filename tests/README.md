# Hub tests

Run these commands from the Hub repository root. Keep the `sonoff-device-hub-extensions` checkout next to this repository for the Quirk identity tests.

| Coverage | Command |
| --- | --- |
| Catalog refresh and cache, Blueprint import, Quirk configuration and lifecycle | `python -B -m unittest discover -s tests` in a Home Assistant environment with ZHA dependencies |
| Hub UI | `npm --prefix frontend ci`, then `npm --prefix frontend test` with Chrome installed |
| Dashboard card distribution and lifecycle | `pwsh -File tests/ha/run-dashboard-cards.ps1 -Mode storage` and `-Mode yaml` with the HA 2026.11.1 Docker image and Chrome |

The HA runners in `ha/` use a pinned Docker image and simulated devices. The catalog discovery, Blueprint recovery, Quirk restart, and installation scenarios were written for earlier catalog, lifecycle, or package contracts. Their source and fixtures remain available for migrating coverage. The scripts that require previous package builds or a staged HA instance cannot run from a fresh checkout alone.

`legacy/` contains earlier catalog protocol and Marketplace candidate checks. Normal Python test discovery excludes that directory. The device-first catalog refresh tests cover the current index and device record format.
