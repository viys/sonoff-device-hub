import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

import { isolatedHA } from "./isolated-ha.mjs";

const name = "sonoff-hub-c2-crash-20261203";
const { origin, docker, http, socket, exchange, waitFor } = isolatedHA(name, "p0-c2-crash", 18131);
const command = (name) => "sonoff_device_hub/" + name;
const extension_id = "test-sonoff.c1-automation";
const relative = "sonoff_device_hub/" + extension_id + ".yaml";
const target = "/config/blueprints/automation/" + relative;
const entity = "/api/states/automation.hub_blueprint_lifecycle_fixture_automation";
const base = origin + "/";

/** Wait for the disposable HA to answer before opening its native connection. */
async function ready() {
  await waitFor(async () => (await fetch(base + "manifest.json", { signal: AbortSignal.timeout(1500) })).ok,
    "fixture HTTP", 180);
}

/** Replace only this fixture's mode or automation input inside its own config volume. */
function fixtureFile(filename, data) {
  assert.ok(["c2-fixtures/mode.txt", "automations.yaml"].includes(filename));
  docker("exec", name, "python", "-c",
    "import sys; from pathlib import Path; Path('/config',sys.argv[1]).write_text(sys.argv[2],encoding='utf-8')", filename, data);
}

/** Compare known persisted blueprint bytes inside the verified container. */
function digest(path) {
  const output = docker("exec", name, "sha256sum", path);
  const match = /^[a-f0-9]{64}(?= )/.exec(output);
  assert.ok(match, "SHA-256 digest missing from fixture output");
  return match[0];
}

await ready();
const onboarded = await http("/api/onboarding/users", { method: "POST", body: {
  name: "C2 Crash Fixture Admin", username: "hub-c2-crash", password: randomBytes(24).toString("hex"),
  language: "en", client_id: base,
} });
const token = (await exchange(onboarded.auth_code)).access_token;
for (const step of ["core_config", "analytics", "integration"]) {
  await http("/api/onboarding/" + step, { method: "POST", token, body: { client_id: base, redirect_uri: base } });
}
let admin = await socket(token);
const plan = (action) => admin.send(command("prepare_blueprint"), { extension_id, action });
const status = () => admin.send(command("get_blueprint_lifecycle"), { extension_id });
const checkpoint = (fields) => admin.send("blueprint_lifecycle_fixture/checkpoint", fields);
const entityState = () => http(entity, { token });

/** Confirm that the original automation and its native blueprint are still visible. */
async function assertNativeReference() {
  await waitFor(async () => (await entityState()).state === "off", "disabled native automation restored");
  assert.ok(Object.hasOwn(await admin.send("blueprint/list", { domain: "automation" }), relative));
}

/** Reconnect to a new HA process using the same isolated volume and native account. */
async function reconnect(previous) {
  await ready();
  admin = await socket(token);
  await waitFor(async () => (await checkpoint()).boot !== previous, "new fixture HA process");
  await waitFor(status, "Hub restored from disk");
  // HA can restore the Hub entry before the fixture registers its catalog transport.
  await admin.send("blueprint_lifecycle_fixture/ready");
}

try {
  await waitFor(() => admin.send("blueprint_lifecycle_fixture/ready"), "local blueprint fixture");
  const entry = await http("/api/config/config_entries/flow", {
    method: "POST", token, body: { handler: "sonoff_device_hub" },
  });
  assert.equal(entry.type, "create_entry");
  await waitFor(async () => (await admin.send(command("get_catalog_status"))).revision === 1, "fixture release v1");
  const installed = await plan("install");
  assert.equal((await admin.send(command("approve_blueprint"), {
    plan_id: installed.plan_id, idempotency_key: "1".repeat(32),
  })).state, "succeeded");
  const oldDigest = digest("/config/c2-fixtures/v1.yaml");
  const newDigest = digest("/config/c2-fixtures/v2.yaml");
  assert.equal(digest(target), oldDigest);
  assert.notEqual(newDigest, oldDigest);

  fixtureFile("automations.yaml", JSON.stringify([{
    id: "hub_blueprint_lifecycle_fixture_automation", alias: "Hub C2 Fixture Automation", initial_state: false,
    use_blueprint: { path: relative, input: { note: "isolated reference" } },
  }]));
  await admin.send("call_service", { domain: "automation", service: "reload", service_data: {} });
  await assertNativeReference();
  fixtureFile("c2-fixtures/mode.txt", "v2");
  const firstBoot = (await checkpoint()).boot;
  // Commit HA's own account and config-entry saves before injecting sudden failures.
  admin.close();
  docker("restart", name);
  await reconnect(firstBoot);
  await waitFor(async () => (await admin.send(command("refresh_catalog"))).revision === 2, "fixture release v2");

  for (const [point, during, key] of [["before", oldDigest, "2"], ["after", newDigest, "3"]]) {
    const update = await plan("update");
    assert.equal(update.references, 1);
    const armed = await checkpoint({ arm: point });
    const approval = { plan_id: update.plan_id, idempotency_key: key.repeat(32) };
    // The approval is interrupted deliberately, so no reply is expected on its old socket.
    void admin.raw(command("approve_blueprint"), approval).catch(() => {});
    await waitFor(async () => (await checkpoint()).reached === point, "durable " + point + " checkpoint");
    assert.equal(digest(target), during);
    docker("kill", name);
    admin.close();
    docker("start", name);
    await reconnect(armed.boot);
    const pending = await status();
    assert.equal(pending.installed_version, "1.0.0");
    assert.equal(pending.recovery_required, true);
    assert.match(pending.recovery_operation, /^[a-f0-9]{32}$/);
    assert.equal(digest(target), during);
    assert.equal((await admin.raw(command("prepare_blueprint"), {
      action: "update", extension_id,
    })).error.code, "recovery_required");
    const recovered = await admin.send(command("recover_blueprint"), { operation_id: pending.recovery_operation });
    assert.equal(recovered.state, "rolled_back");
    assert.equal(digest(target), oldDigest);
    assert.equal((await status()).recovery_required, false);
    assert.deepEqual(await admin.send(command("approve_blueprint"), approval), recovered);
    await assertNativeReference();
    console.log("PASS process kill", point, "blueprint write: durable recovery, exact old SHA and preserved native reference");
  }

  fixtureFile("c2-fixtures/mode.txt", "required");
  await waitFor(async () => (await admin.send(command("refresh_catalog"))).revision === 3, "required-input fixture release");
  const incompatible = await plan("update");
  assert.equal(incompatible.version, "1.2.0");
  assert.equal(incompatible.references, 1);
  const refused = await admin.raw(command("approve_blueprint"), {
    plan_id: incompatible.plan_id, idempotency_key: "4".repeat(32),
  });
  assert.equal(refused.error.code, "incompatible_inputs");
  assert.equal(digest(target), oldDigest);
  assert.equal((await status()).recovery_required, false);
  await assertNativeReference();
  console.log("PASS new required input is rejected before mutation while the existing automation still references v1");
} finally {
  admin.close();
}
// Completed WebSocket timers may outlive the intentionally killed connections.
await new Promise((resolve) => process.stdout.write("", resolve));
process.exit(0);
