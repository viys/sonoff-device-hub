# Hub tests

Run these commands from the Hub repository root. Catalog projection tests build a schema 1 sample in `support/catalog_sample.py`. Unit tests live in `unit/`.

| Coverage | Command |
| --- | --- |
| Catalog refresh and cache, Blueprint import, Quirk configuration and lifecycle | `python -B -m unittest discover -s tests` in a Home Assistant environment with ZHA dependencies |
| Hub UI | `npm --prefix frontend ci`, `npm --prefix frontend run build`, then `npm --prefix frontend test` with Chrome installed |
| Dashboard card distribution and lifecycle | `pwsh -File tests/ha/run-dashboard-cards.ps1 -Mode storage` and `-Mode yaml`. Both modes await fixture migration. The runner refers to `dashboard/upstream/trv-schedule-card.json` and `devices/trv-zbl.json` from the previous Extensions layout. |
| Quirk install across Home Assistant restarts | `pwsh -File tests/ha/run-quirk-restart.ps1` with the pinned Home Assistant Docker image |

The runners in `ha/` are designed to start isolated Home Assistant containers. See the [development guide (Chinese)](../docs/development.md) for requirements and catalog integration checks.
