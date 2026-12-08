import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { chromium } from "../../frontend/node_modules/playwright/index.mjs";
import { isolatedHA } from "./isolated-ha.mjs";

const name = "sonoff-hub-r4-independent";
const { origin, docker, http, socket, exchange, login, waitFor } = isolatedHA(name, "r4-independent", 18135);
const device_id = "fixture-zbl";
const domain = "sonoff_zbl_schedule";
const route = "sonoff-zbl-schedule";
const password = randomBytes(24).toString("hex");
const username = "r4-owner";
const flow = "/api/config/config_entries/flow";
const readiness = () => waitFor(async () => (await fetch(origin + "/manifest.json")).ok, "native HA HTTP", 180);
await readiness();
const account = await http("/api/onboarding/users", { method: "POST", body: {
  name: "R4 Fixture Admin", username, password, language: "en", client_id: origin + "/",
} });
const token = (await exchange(account.auth_code)).access_token;
for (const step of ["core_config", "analytics", "integration"]) {
  await http("/api/onboarding/" + step, { method: "POST", token, body: {
    client_id: origin + "/", redirect_uri: origin + "/",
  } });
}

let admin = await socket(token);
let browser;
let regular;

/** Obtain the native standalone route and its revisioned module. */
async function panel() {
  const entry = (await admin.send("get_panels"))[route];
  assert.equal(entry.require_admin, true);
  return entry.config._panel_custom.module_url;
}

/** Require a separate authenticated restart to activate a new Python package. */
async function restart(waitForFixture = true) {
  admin.close();
  docker("restart", name);
  await readiness();
  admin = await socket(token);
  if (waitForFixture) await waitFor(() => admin.send("standalone_zbl_panel_fixture/status"), "synthetic radio after restart", 180);
}

/** Read through the independent namespace, using the actual editor backend. */
function read() {
  return admin.send(domain + "/read", { device_id, group: 0 });
}

try {
  await waitFor(() => admin.send("standalone_zbl_panel_fixture/status"), "synthetic radio");
  assert.equal((await admin.raw("sonoff_device_hub/get_status")).error.code, "unknown_command");
  assert.equal(Object.hasOwn(await admin.send("get_panels"), route), false);
  const start = await http(flow, { method: "POST", token, body: { handler: domain } });
  assert.equal(start.type, "form");
  const created = await http(flow + "/" + start.flow_id, { method: "POST", token, body: { device_id } });
  assert.equal(created.type, "create_entry");
  await waitFor(panel, "standalone registered");
  const v1 = await panel();
  assert.equal((await read()).week.length, 7);

  const tester = await admin.send("config/auth/create", { name: "R4 Fixture User", group_ids: ["system-users"] });
  await admin.send("config/auth_provider/homeassistant/create", {
    user_id: tester.user.id, username: "r4-user", password,
  });
  regular = await socket(await login("r4-user", password));
  assert.equal(Object.hasOwn(await regular.send("get_panels"), route), false);
  assert.equal((await regular.raw(domain + "/read", { device_id, group: 0 })).error.code, "unauthorized");
  assert.equal((await admin.raw(domain + "/read", { device_id: "wrong-valve", group: 0 })).error.code, "device_unavailable");
  regular.close();
  regular = undefined;

  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(origin + "/" + route);
  await page.locator('input[name="username"]').fill(username);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('input[name="password"]').press("Enter");
  await page.getByRole("button", { name: "Read schedule", exact: true }).click({ timeout: 45000 });
  await page.getByText("Active on valve: Group 1").waitFor();
  await page.screenshot({ path: fileURLToPath(new URL("../../build/v0.8/r4-independent.png", import.meta.url)) });
  assert.deepEqual((await admin.send("standalone_zbl_panel_fixture/status")).mutations, []);
  console.log("PASS installed standalone ZIP, native config flow, administrator-only route and browser read without Hub");

  const initial = await read();
  const oldApproval = await admin.send(domain + "/prepare", { device_id, snapshot_id: initial.snapshot_id, week: initial.week });
  console.log(docker("exec", name, "python", "/config/r4-assets/install.py", "0.1.1"));
  assert.equal(await panel(), v1);
  await restart();
  await waitFor(panel, "upgraded native panel");
  const v2 = await panel();
  assert.notEqual(v2, v1);
  assert.equal((await fetch(origin + v1)).status, 404);
  assert.match(await (await fetch(origin + v2.replace("standalone.js", "panel.js"))).text(), /Weekly schedule \(R4 update\)/);
  await read();
  assert.equal((await admin.raw(domain + "/approve", {
    device_id, approval_id: oldApproval.approval_id, activate: false,
  })).error.code, "invalid_approval");
  console.log(docker("exec", name, "python", "/config/r4-assets/install.py", "0.1.0"));
  await restart();
  await waitFor(panel, "rolled back native panel");
  assert.equal(await panel(), v1);
  assert.equal((await fetch(origin + v2)).status, 404);
  assert.equal((await read()).week.length, 7);
  console.log("PASS restart-based upgrade and rollback; resources and approvals are revision-bound");

  docker("exec", name, "cp", "-a", "/config/r4-hub/sonoff_device_hub", "/config/custom_components/");
  await restart();
  const hub = await http(flow, { method: "POST", token, body: { handler: "sonoff_device_hub" } });
  assert.equal(hub.type, "create_entry");
  await waitFor(() => admin.send("sonoff_device_hub/get_status"), "installed Hub");
  assert.equal(await panel(), v1);
  await http("/api/config/config_entries/entry/" + hub.result.entry_id, { method: "DELETE", token });
  await waitFor(async () => !(await admin.raw("sonoff_device_hub/get_status")).success, "Hub removed");
  assert.equal((await read()).week.length, 7);
  assert.equal(await panel(), v1);
  console.log("PASS standalone panel remains active after removing the Hub entry");

  assert.deepEqual((await admin.send("standalone_zbl_panel_fixture/status")).mutations, []);
  await http("/api/config/config_entries/entry/" + created.result.entry_id, { method: "DELETE", token });
  await waitFor(async () => !Object.hasOwn(await admin.send("get_panels"), route), "native panel removed");
  assert.equal((await fetch(origin + v1)).status, 404);
  assert.equal((await admin.raw(domain + "/read", { device_id, group: 0 })).error.code, "device_unavailable");
  docker("exec", name, "python", "/config/r4-assets/install.py", "remove");
  docker("exec", name, "python", "-c",
    "from pathlib import Path; p=Path('/config/configuration.yaml'); p.write_text(p.read_text().replace('standalone_zbl_panel_fixture: {}', ''))");
  await restart(false);
  assert.equal(Object.hasOwn(await admin.send("get_panels"), route), false);
  assert.equal((await admin.raw(domain + "/read", { device_id, group: 0 })).error.code, "unknown_command");
  console.log("PASS uninstall removes native entry and packaged files; no live route, assets or device commands");
} finally {
  admin.close();
  regular?.close();
  await browser?.close();
}

await new Promise((resolve) => process.stdout.write("", resolve));
process.exit(0);
