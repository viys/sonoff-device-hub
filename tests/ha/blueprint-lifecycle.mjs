import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

import { chromium } from "../../frontend/node_modules/playwright/index.mjs";
import { isolatedHA } from "./isolated-ha.mjs";

const name = "sonoff-hub-c2-20261202";
const {origin, docker, http, socket, exchange, login, waitFor} = isolatedHA(name, "p0-c2", 18128);
const domain = "sonoff_device_hub";
const extension = "test-sonoff.c1-automation";
const target = domain + "/" + extension + ".yaml";
const entity = "automation.hub_blueprint_lifecycle_fixture_automation";
const command = (suffix) => domain + "/" + suffix;
const password = randomBytes(24).toString("hex");
const username = "hub-c2-admin";
const evidence = new URL("../../build/p0-c2/", import.meta.url);

/** Write only a known fixture input file inside the verified C2 test volume. */
function fixtureFile(path, body) {
  assert.ok(["c2-fixtures/mode.txt", "automations.yaml"].includes(path));
  docker("exec", name, "python", "-c", "import sys; from pathlib import Path; Path('/config', sys.argv[1]).write_text(sys.argv[2])", path, body);
}

await waitFor(async () => (await fetch(origin + "/manifest.json", {signal: AbortSignal.timeout(1500)})).ok, "HA HTTP", 180);
const onboarded = await http("/api/onboarding/users", {method: "POST", body: {
  name: "C2 Fixture Admin", username, password, language: "en", client_id: origin + "/",
}});
const token = (await exchange(onboarded.auth_code)).access_token;
for (const step of ["core_config", "analytics", "integration"]) {
  await http("/api/onboarding/" + step, {method: "POST", token, body: {
    client_id: origin + "/", redirect_uri: origin + "/",
  }});
}

const admin = await socket(token);
let browser;
try {
  await waitFor(() => admin.send("blueprint_lifecycle_fixture/ready"), "the inert C2 adapter");
  const entry = await http("/api/config/config_entries/flow", {method: "POST", token, body: {handler: domain}});
  assert.equal(entry.type, "create_entry");
  await waitFor(async () => (await admin.send(command("get_catalog_status"))).revision === 1, "C2 v1 catalog");

  const tester = await admin.send("config/auth/create", {name: "C2 User", group_ids: ["system-users"]});
  await admin.send("config/auth_provider/homeassistant/create", {user_id: tester.user.id, username: "hub-c2-user", password});
  const other = await socket(await login("hub-c2-user", password));
  try {
    for (const [suffix, fields] of [
      ["get_blueprint_lifecycle", {extension_id: extension}],
      ["list_blueprint_installations", {}],
      ["prepare_blueprint", {extension_id: extension, action: "install"}],
      ["approve_blueprint", {plan_id: "1".repeat(32), idempotency_key: "2".repeat(32)}],
      ["recover_blueprint", {operation_id: "1".repeat(32)}],
    ]) assert.equal((await other.raw(command(suffix), fields)).error.code, "unauthorized");
  } finally { other.close(); }

  const status = () => admin.send(command("get_blueprint_lifecycle"), {extension_id: extension});
  assert.equal((await status()).installed_version, null);
  const v1 = await admin.send(command("prepare_blueprint"), {extension_id: extension, action: "install"});
  fixtureFile("c2-fixtures/mode.txt", "offline");
  assert.equal((await admin.raw(command("approve_blueprint"), {plan_id: v1.plan_id, idempotency_key: "1".repeat(32)})).error.code, "stale_catalog");
  assert.equal((await status()).installed_version, null);
  fixtureFile("c2-fixtures/mode.txt", "v1");
  await admin.send(command("refresh_catalog"));

  browser = await chromium.launch({channel: "chrome"});
  const page = await browser.newPage({viewport: {width: 1360, height: 900}});
  page.setDefaultTimeout(20000);
  await page.goto(origin + "/sonoff-device-hub");
  await page.locator('input[name="username"]').fill(username);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('input[name="password"]').press("Enter");
  const panel = page.locator("sonoff-device-hub");
  await panel.getByRole("button", {name: "Blueprints", exact: true}).click();
  const row = panel.getByRole("button", {name: /C1 Synthetic Automation/});
  await row.click();
  await panel.getByRole("button", {name: "Install blueprint", exact: true}).click();
  await panel.getByRole("heading", {name: "Review blueprint changes"}).waitFor();
  assert.equal((await status()).installed_version, null);
  await panel.screenshot({path: fileURLToPath(new URL("review-blueprint-install.png", evidence))});
  await panel.getByRole("button", {name: "Confirm changes", exact: true}).click();
  await panel.getByText("Home Assistant verified the blueprint change.", {exact: true}).waitFor();
  assert.equal((await status()).installed_version, "1.0.0");
  const nativeList = () => admin.send("blueprint/list", {domain: "automation"});
  assert.ok(Object.hasOwn(await nativeList(), target));
  console.log("PASS admin enforcement, offline plan failure, explicit browser approval and native blueprint visibility");

  fixtureFile("automations.yaml", JSON.stringify([{
    id: "hub_blueprint_lifecycle_fixture_automation", alias: "Hub C2 Fixture Automation", initial_state: false,
    use_blueprint: {path: target, input: {note: "isolated reference"}},
  }]));
  const reload = () => admin.send("call_service", {domain: "automation", service: "reload", service_data: {}});
  await reload();
  const entityState = () => http("/api/states/" + entity, {token});
  await waitFor(async () => (await entityState()).state === "off", "inert native automation");
  const removeBlocked = await admin.raw(command("prepare_blueprint"), {extension_id: extension, action: "remove"});
  assert.equal(removeBlocked.error.code, "blueprint_in_use");

  fixtureFile("c2-fixtures/mode.txt", "v2");
  await waitFor(async () => (await admin.send(command("refresh_catalog"))).revision === 2, "C2 v2 catalog");
  const operate = async (action, key) => {
    const plan = await admin.send(command("prepare_blueprint"), {action, extension_id: extension});
    const apply = {plan_id: plan.plan_id, idempotency_key: key.repeat(32)};
    const result = await admin.send(command("approve_blueprint"), apply);
    assert.equal(result.state, "succeeded");
    assert.deepEqual(await admin.send(command("approve_blueprint"), apply), result);
    return plan;
  };
  assert.equal((await operate("update", "2")).references, 1);
  assert.equal((await status()).installed_version, "1.1.0");
  assert.equal((await entityState()).state, "off");
  await http("/api/config/config_entries/entry/" + entry.result.entry_id + "/reload", {method: "POST", token});
  await waitFor(async () => (await status()).installed_version === "1.1.0", "HA Store ownership after entry reload");
  assert.equal((await operate("restore", "3")).references, 1);
  assert.equal((await status()).installed_version, "1.0.0");
  assert.equal((await entityState()).state, "off");
  console.log("PASS independent update, native disabled automation reference preserved, idempotent approval and restore");

  fixtureFile("automations.yaml", "[]");
  await reload();
  fixtureFile("c2-fixtures/mode.txt", "empty");
  await waitFor(async () => (await admin.send(command("refresh_catalog"))).revision === 3, "catalog without the owned blueprint");
  assert.equal((await admin.raw(command("get_extension"), {extension_id: extension})).error.code, "not_found");
  fixtureFile("c2-fixtures/mode.txt", "offline");
  await page.goto(origin + "/sonoff-device-hub");
  await panel.getByRole("button", {name: "Blueprints", exact: true}).click();
  await panel.getByRole("button", {name: new RegExp(extension.replace(".", "\\."))}).click();
  await panel.getByRole("button", {name: "Remove blueprint", exact: true}).click();
  await panel.getByRole("button", {name: "Confirm changes", exact: true}).click();
  await panel.getByText("Home Assistant verified the blueprint change.", {exact: true}).waitFor();
  assert.equal((await status()).installed_version, null);
  assert.ok(!Object.hasOwn(await nativeList(), target));
  console.log("PASS removes only its owned unused blueprint with no catalog entry and transport offline");
} finally {
  admin.close();
  await browser?.close();
}
