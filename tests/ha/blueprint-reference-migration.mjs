import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { isolatedHA } from "./isolated-ha.mjs";

const name = "sonoff-hub-c2-migration-20261203";
const { origin, docker, http, socket, exchange, waitFor } = isolatedHA(name, "p0-c2-migration", 18132);
const base = origin + "/";
const extension_id = "test-sonoff.c1-automation";
const legacy = "sonoff/remote_temperature_link_trv_zbl.yaml";
const managed = "sonoff_device_hub/" + extension_id + ".yaml";
const hashes = [
  "5f6adfee8baf64a1619a5d1ad73eccf50c832671ea42409a0cb18f845a812363",
  "cbb19036f6ba92d3e1098a1b4290b16df4abd422c44ff4297dd61f47d055211e",
];

/** Check the precise source bytes at a fixed native blueprint path. */
function checkFile(path, expected) {
  const actual = docker("exec", name, "sha256sum", "/config/blueprints/automation/" + path);
  assert.equal(actual.slice(0, 64), expected);
}

await waitFor(async () => (await fetch(base + "manifest.json", { signal: AbortSignal.timeout(1500) })).ok,
  "isolated migration HTTP", 180);
const created = await http("/api/onboarding/users", { method: "POST", body: {
  name: "C2 Migration Fixture", username: "hub-c2-migration", password: randomBytes(24).toString("hex"),
  language: "en", client_id: base,
} });
const token = (await exchange(created.auth_code)).access_token;
for (const step of ["core_config", "analytics", "integration"]) {
  await http("/api/onboarding/" + step, { method: "POST", token, body: { client_id: base, redirect_uri: base } });
}
const admin = await socket(token);
const hub = (suffix, fields) => admin.send("sonoff_device_hub/" + suffix, fields);
const nativeList = () => admin.send("blueprint/list", { domain: "automation" });

/** Keep both automations disabled and point them at distinct source paths. */
async function writeReferences(paths) {
  const records = Object.entries(paths).map(([id, path]) => ({
    id, alias: id, initial_state: false,
    use_blueprint: {
      path, input: { target_device: "00000000000000000000000000000001", source_entity_1: "sensor.blueprint_lifecycle_fixture_temperature" },
    },
  }));
  const payload = JSON.stringify(records);
  docker("exec", name, "python", "-c",
    "from pathlib import Path; import sys; Path('/config/automations.yaml').write_text(sys.argv[1],encoding='utf-8')",
    payload);
  assert.deepEqual(JSON.parse(docker("exec", name, "cat", "/config/automations.yaml")), records);
  await admin.send("call_service", { domain: "automation", service: "reload", service_data: {} });
}

/** Confirm that an automation retains its native entity and has never run. */
async function state(id) {
  const states = await admin.send("get_states");
  const current = states.find((item) => item.attributes?.id === id);
  assert.ok(current, "Native automation missing: " + id + ". Observed: " +
    states.filter((item) => item.entity_id.startsWith("automation.")).map((item) => item.entity_id).join(", "));
  assert.equal(current.state, "off");
  assert.equal(current.attributes.last_triggered, null);
  return current.entity_id;
}

/** Run only a confirmed, hash-identified operation through the actual Hub API. */
async function operate(action, key, expected, references) {
  const plan = await hub("prepare_blueprint", { extension_id, action });
  assert.equal(plan.sha256, expected);
  assert.equal(plan.references, references);
  const result = await hub("approve_blueprint", { plan_id: plan.plan_id, idempotency_key: key.repeat(32) });
  assert.equal(result.state, "succeeded", result.error);
}

try {
  await waitFor(() => admin.send("blueprint_lifecycle_fixture/ready"), "local migration catalog");
  const entry = await http("/api/config/config_entries/flow", {
    method: "POST", token, body: { handler: "sonoff_device_hub" },
  });
  assert.equal(entry.type, "create_entry");
  await waitFor(async () => (await hub("get_catalog_status")).revision === 1, "legacy source revision");
  checkFile(legacy, hashes[0]);
  assert.ok(Object.hasOwn(await nativeList(), legacy));
  await writeReferences({ c2_legacy_reference: legacy });
  const oldEntity = await state("c2_legacy_reference");
  checkFile(legacy, hashes[0]);
  await operate("install", "1", hashes[0], 0);
  checkFile(managed, hashes[0]);
  assert.ok(Object.hasOwn(await nativeList(), managed));
  await writeReferences({ c2_legacy_reference: legacy, c2_managed_reference: managed });
  const managedEntity = await state("c2_managed_reference");
  const referencesBefore = docker("exec", name, "cat", "/config/automations.yaml");
  docker("exec", name, "python", "-c", "from pathlib import Path; Path('/config/c2-fixtures/mode.txt').write_text('v2')");
  await waitFor(async () => (await hub("refresh_catalog")).revision === 2, "updated source revision");
  await operate("update", "2", hashes[1], 1);
  checkFile(legacy, hashes[0]);
  checkFile(managed, hashes[1]);
  assert.equal(await state("c2_legacy_reference"), oldEntity);
  assert.equal(await state("c2_managed_reference"), managedEntity);
  assert.equal(docker("exec", name, "cat", "/config/automations.yaml"), referencesBefore);
  console.log("PASS local migration installs and updates exact SONOFF Git blobs and preserves the original blueprint and both inactive references");
  await operate("restore", "3", hashes[0], 1);
  checkFile(managed, hashes[0]);
  checkFile(legacy, hashes[0]);
  assert.equal(await state("c2_legacy_reference"), oldEntity);
  assert.equal(await state("c2_managed_reference"), managedEntity);
  assert.equal(docker("exec", name, "cat", "/config/automations.yaml"), referencesBefore);
  console.log("PASS local restore returns exact previous bytes without triggering automations or changing reference files");
} finally {
  admin.close();
}
await new Promise((resolve) => process.stdout.write("", resolve));
process.exit(0);
