"""Check selection against production without network access."""

from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch

from tools.catalog.tests.diagnostics import CatalogTestCase

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from generate_catalog import build_from_sources, validate_catalog
from publication import KINDS, production_devices, publication_plan


class PublicationTests(CatalogTestCase):
    """Exercise mixed publication actions for official resources."""

    def test_platform_correction(self):
        """Only verified retained files can acquire corrected bindings."""
        old = dict(id="panel", blueprints={"link": ["zha"]})
        new = dict(id="panel", blueprints={"link": ["zha", "mqtt"]})
        plan = dict(blueprints={"link": "keep"}, quirks={}, dashboard={})
        # A source-only change or downgrade cannot expose unreleased features.
        self.assertEqual(production_devices([old], [new], plan), [old])
        self.assertEqual(production_devices([old], [new], plan, {"link"}), [new])
        plan["blueprints"]["link"] = "hold-downgrade"
        self.assertEqual(production_devices([old], [new], plan, {"link"}), [old])

    def test_mixed_actions_and_retry(self):
        """Every resource type uses numeric version ordering and logs its decision."""
        old = {kind: {key: {"version": "1.0.9"} for key in ("same", "up", "down", "gone")} for kind in KINDS}
        versions = {"same": "1.0.9", "up": "1.0.10", "down": "1.0.8", "first": "1.0.0"}
        new = {kind: {key: {"version": value} for key, value in versions.items()} for kind in KINDS}
        log = StringIO()
        with redirect_stdout(log), redirect_stderr(log):
            plan = publication_plan(old, new)
        for kind in KINDS:
            self.assertEqual(plan[kind], dict(same="keep", up="upgrade", down="hold-downgrade",
                                              first="add", gone="remove"))
            for key, action in plan[kind].items():
                before = old[kind].get(key, {}).get("version", "-")
                self.assertIn(f"{kind}/{key} {before} -> {versions.get(key, '-')} {action}", log.getvalue())
            # A repeat still warns on downgrade but cannot overwrite production.
            old[kind].pop("gone")
            old[kind].update(up=new[kind]["up"], first=new[kind]["first"])
        for kind, actions in publication_plan(old, new).items():
            self.assert_diagnostic(f"{kind}/down 1.0.9 -> 1.0.8 hold-downgrade")
            self.assertEqual(set(actions.values()), {"keep", "hold-downgrade"})

    def test_artwork_changes_without_unlocking_associations(self):
        """Allow a picture to change or disappear while the extension version is held."""
        old = dict(id="shared", model="X", blueprints={"held": ["zha"]}, image="https://example.org/v1.png")
        new = dict(id="shared", model="X", image="devices/images/v2.png")
        plan = dict(blueprints={"held": "keep"}, quirks={}, dashboard={})
        self.assertEqual(production_devices([old], [new], plan), [dict(old, image=new["image"])])
        del new["image"]
        self.assertNotIn("image", production_devices([old], [new], plan)[0])

    def test_rename_and_device_conflicts(self):
        """Retire empty devices and reject incompatible changes to shared rules."""
        old = dict(id="shared", model="X", blueprints={"old": ["zha"]}, quirks=["held"])
        new = dict(id="shared", model="X", blueprints={"new": ["zha"]}, quirks=[])
        plan = dict(blueprints={"old": "remove", "new": "add"}, quirks={"held": "keep"}, dashboard={})
        self.assertEqual(production_devices([old], [new], plan), [dict(old, blueprints={"new": ["zha"]})])
        self.assertEqual(production_devices([dict(old, quirks=[])], [], plan), [])
        with self.assertRaisesRegex(ValueError, "conflicting"):
            production_devices([old], [dict(new, model="Y")], plan)

    def test_group_published_models(self):
        """Regroup identical held bindings without widening any match or changing the backup."""
        from generate_catalog import migrate_blueprint_bindings
        original = {"devices": [
            dict(id=model.lower(), manufacturer="SONOFF", model=model, blueprints={}, quirks=["held"],
                 match_rules=[dict(id=model.lower(), integration="zha", predicates={"model": model})])
            for model in ("A", "B")
        ]}
        # The old site has scalar models and unrelated rule IDs.
        old = migrate_blueprint_bindings(original, {})["devices"]
        group = dict(old[0], id="group", model=["A", "B"],
                     match_rules=[dict(d["match_rules"][0], id="group-" + d["id"]) for d in old])
        plan = {"quirks": {"held": "keep"}, "blueprints": {}, "dashboard": {}}
        self.assertEqual(production_devices(old, [group], plan), [group])
        self.assertEqual(original["devices"][0]["model"], "A")
        old[1]["quirks"] = []
        with self.assertRaisesRegex(ValueError, "conflicting device"):
            production_devices(old, [group], plan)

    def test_official_card_during_blueprint_upgrade(self):
        """A same-version official card stays published while a Blueprint upgrades."""
        base = "https://owner.github.io/repo"
        devices = [dict(id="demo", manufacturer="SONOFF", model=["Demo"], quirks=[], blueprints={"demo": ["zha"]},
                        dashboard=["card"], match_rules=[dict(id="zha-demo", integration="zha",
                        predicates=dict(manufacturer="SONOFF", model="Demo"))])]
        old_bp = dict(version="1.0.0", import_url=base + "/blueprints/automation/sonoff/demo.yaml")
        root = Path(self.enterContext(TemporaryDirectory()))
        blueprint = root / "blueprints/automation/sonoff/demo.yaml"
        module = root / "dashboard/sonoff/card.js"
        blueprint.parent.mkdir(parents=True)
        module.parent.mkdir(parents=True)
        blueprint.write_text('blueprint: {description: "version: 1.1.0"}')
        module.write_text("/**\n * @name Card\n * @version 1.0.0\n * @description Demo card.\n */\nexport {};\n")
        self.enterContext(patch("generate_catalog.REPO_ROOT", root))
        self.enterContext(patch("generate_catalog.BLUEPRINTS_ROOT", root / "blueprints"))
        self.enterContext(patch("generate_catalog.verify_remote_file"))
        source = dict(title="Card", description="Demo card.", integrations=["zha"], version="1.0.0", asset="card.js")
        card = dict(title="Card", description="Demo card.", integrations=["zha"], version="1.0.0",
                    download_url=base + "/dashboard/sonoff/card.js")
        old = dict(schema_version=1, devices=devices, quirks={}, blueprints={"demo": old_bp},
                   dashboard={"card": card})
        validate_catalog(old)
        with patch("generate_catalog.load_sources", return_value=(devices, {}, {"card": source})):
            result, blobs = build_from_sources(old, repository="owner/repo", pages=base,
                                               publish=True, host_on_pages=True, live={
                                                   "blueprints/automation/sonoff/demo.yaml": blueprint.read_bytes(),
                                                   "dashboard/sonoff/card.js": module.read_bytes(),
                                               })
        self.assertEqual(result["blueprints"]["demo"]["version"], "1.1.0")
        self.assertEqual(result["dashboard"]["card"]["version"], "1.0.0")
        self.assertEqual(result["dashboard"]["card"]["download_url"], card["download_url"])
        self.assertEqual(blobs["dashboard/sonoff/card.js"], module.read_bytes())
        self.assert_diagnostic("WARNING: demo/demo blueprint.input uncertain integration")
