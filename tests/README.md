# Hub tests

Run these commands from the Hub repository root. Catalog projection tests build a schema 1 sample in `support/catalog_sample.py`. Unit tests live in `unit/`.

| Coverage | Command |
| --- | --- |
| Catalog refresh and cache, Blueprint import, Quirk configuration and lifecycle | `python -B -m unittest discover -s tests` in a Home Assistant environment with ZHA dependencies |
| Hub UI | `npm --prefix frontend ci`, `npm --prefix frontend run build`, then `npm --prefix frontend test` with Chrome installed |
| Dashboard card distribution and lifecycle | `pwsh -File tests/ha/run-dashboard-cards.ps1 -Mode storage` and `-Mode yaml` with the HA 2026.11.1 Docker image and Chrome |
| Quirk install across Home Assistant restarts | `pwsh -File tests/ha/run-quirk-restart.ps1` with the pinned Home Assistant Docker image |

The runners in `ha/` start an isolated Home Assistant container. They need Docker and the image named in each script.
