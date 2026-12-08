import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

import { chromium } from "../../frontend/node_modules/playwright/index.mjs";
import { isolatedHA } from "./isolated-ha.mjs";

const name = "sonoff-hub-c4-20261203";
const { origin, docker, http, socket, exchange, login, waitFor } = isolatedHA(name, "p0-c4", 18129);
const prefix = "sonoff_device_hub/zbl_schedule/";
const nativePanel = "sonoff-device-hub-zbl";
const hubRoute = "/sonoff-device-hub";
const panelStatus = "sonoff_device_hub/get_device_panel";
const password = randomBytes(24).toString("hex");
const username = "hub-c4-admin";
const device_id = "fixture-zbl";
const screenshot = fileURLToPath(new URL("../../build/p0-c4/ha-hub-mobile.png", import.meta.url));
const darkScreenshot = fileURLToPath(new URL("../../build/p0-c4/ha-hub-dark-desktop.png", import.meta.url));

/** Wait for the fixture's own HTTP endpoint on initial start and after Docker restart. */
async function ready() {
  await waitFor(async () => (await fetch(origin + "/manifest.json", { signal: AbortSignal.timeout(1500) })).ok,
    "HA HTTP", 180);
}

await ready();
const onboarded = await http("/api/onboarding/users", { method: "POST", body: {
  name: "C4 Fixture Admin", username, password, language: "en", client_id: origin + "/",
} });
const token = (await exchange(onboarded.auth_code)).access_token;
for (const step of ["core_config", "analytics", "integration"]) {
  await http("/api/onboarding/" + step, { method: "POST", token, body: {
    client_id: origin + "/", redirect_uri: origin + "/",
  } });
}

let admin = await socket(token);
let browser;
let other;
try {
  await waitFor(() => admin.send("managed_zbl_panel_fixture/state"), "the inert C4 adapter");
  const entry = await http("/api/config/config_entries/flow", { method: "POST", token, body: { handler: "sonoff_device_hub" } });
  assert.equal(entry.type, "create_entry");
  assert.equal((await admin.raw("managed_zbl_panel_fixture/mount", { revision: "invalid" })).error.code, "unverified_panel");
  assert.equal((await admin.send("managed_zbl_panel_fixture/state")).code_loaded, false);
  assert.deepEqual(await admin.send(panelStatus), { panel: null });
  assert.equal(Object.hasOwn(await admin.send("get_panels"), nativePanel), false);
  const initial = await admin.send("managed_zbl_panel_fixture/mount", { revision: "v1" });
  assert.equal(initial.version, "0.1.0");
  assert.match(initial.sha256, /^[0-9a-f]{64}$/);
  assert.equal((await admin.send("managed_zbl_panel_fixture/state")).code_loaded, true);
  const hubBytes = docker("exec", name, "sha256sum", "/config/custom_components/sonoff_device_hub/frontend/panel.js");
  console.log("PASS changed Python archive rejected before import; pinned ZIP installed for baseline", initial.version);
  const panels = await admin.send("get_panels");
  assert.equal(Object.hasOwn(panels, nativePanel), false);
  assert.equal(panels[hubRoute.slice(1)].require_admin, true);
  const firstPanel = (await admin.send(panelStatus)).panel;
  assert.deepEqual(firstPanel, {
    device_id, revision: initial.revision, command_scope: "zbl_schedule", mount_id: firstPanel.mount_id,
  });
  assert.match(firstPanel.mount_id, /^[0-9a-f]{32}$/);
  const asset = (revision) => origin + "/api/sonoff_device_hub/device-panel/" + revision + "/panel.js";
  assert.ok((await fetch(asset(initial.revision))).ok);
  assert.equal((await admin.raw(prefix + "read", { device_id: "another-valve", group: 1 })).error.code, "device_unavailable");

  const tester = await admin.send("config/auth/create", { name: "C4 User", group_ids: ["system-users"] });
  await admin.send("config/auth_provider/homeassistant/create", { user_id: tester.user.id, username: "hub-c4-user", password });
  other = await socket(await login("hub-c4-user", password));
  assert.equal(Object.hasOwn(await other.send("get_panels"), hubRoute.slice(1)), false);
  assert.equal((await other.raw(panelStatus)).error.code, "unauthorized");
  for (const [command, fields] of [
    ["read", { group: 1 }],
    ["prepare", { snapshot_id: "1".repeat(32), week: [] }],
    ["approve", { approval_id: "2".repeat(32), activate: true }],
  ]) assert.equal((await other.raw(prefix + command, { device_id, ...fields })).error.code, "unauthorized");

  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 375, height: 950 }, colorScheme: "light" });
  page.setDefaultTimeout(25000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.stack ?? error.message));
  await page.goto(origin + hubRoute);
  await page.locator('input[name="username"]').fill(username);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('input[name="password"]').press("Enter");
  const panelTab = page.getByRole("button", { name: "Device Panels", exact: true });
  await panelTab.click();
  await page.getByRole("heading", { name: "Weekly schedule", exact: true }).waitFor();
  await page.getByLabel("Schedule group").selectOption("1");
  await page.getByRole("button", { name: "Read schedule" }).click();
  await page.getByText("Active on valve: Group 1").waitFor();
  assert.deepEqual((await admin.send("managed_zbl_panel_fixture/state")).mutations, []);

  const heading = page.getByRole("heading", { name: "Weekly schedule", exact: true });
  const light = await heading.evaluate((element) => getComputedStyle(element).color);
  await page.setViewportSize({ width: 1280, height: 950 });
  await page.emulateMedia({ colorScheme: "dark" });
  // Wait for HA to apply its dark theme variables to the already mounted editor.
  await waitFor(async () => (await heading.evaluate((element) => getComputedStyle(element).color)) !== light,
    "HA dark theme on the ZBL editor");
  assert.ok(await page.getByRole("spinbutton").first().isVisible());
  await page.screenshot({ path: darkScreenshot });
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 375, height: 950 });
  await waitFor(async () => (await heading.evaluate((element) => getComputedStyle(element).color)) === light,
    "HA light theme on the ZBL editor");
  console.log("PASS native HA theme changes and desktop/mobile layouts without losing the loaded schedule");

  await page.getByRole("spinbutton").first().fill("18.5");
  await page.getByRole("button", { name: "Review changes" }).click();
  await page.getByRole("heading", { name: "Confirm schedule change" }).waitFor();
  const save = page.getByRole("button", { name: "Save and verify" });
  assert.equal(await save.isDisabled(), true);
  await page.screenshot({ path: screenshot });
  await page.getByRole("checkbox", { name: /Activate this group/ }).check();
  await save.click();
  await page.getByText(/The valve confirmed the saved schedule/).waitFor();
  assert.deepEqual((await admin.send("managed_zbl_panel_fixture/state")).mutations, [["activate", 1], ["write", 2]]);
  console.log("PASS native HA browser login, administrator access, safe read, explicit activation, and verified Zigpy fixture save");

  const snapshot = await admin.send(prefix + "read", { device_id, group: 1 });
  const approval = await admin.send(prefix + "prepare", { device_id, snapshot_id: snapshot.snapshot_id, week: snapshot.week });
  // Remove the active embedded editor while this browser remains on the Hub route.
  await admin.send("managed_zbl_panel_fixture/unmount");
  await heading.waitFor({ state: "detached" });
  await panelTab.waitFor({ state: "detached" });
  assert.equal(await page.getByRole("button", { name: "My Devices", exact: true }).getAttribute("aria-pressed"), "true");
  assert.equal(new URL(page.url()).pathname, hubRoute);
  assert.equal((await fetch(asset(initial.revision))).status, 404);
  assert.equal((await admin.raw(prefix + "approve", { device_id, approval_id: approval.approval_id, activate: false })).error.code,
    "device_unavailable");

  assert.equal((await admin.raw("managed_zbl_panel_fixture/mount", { revision: "stale" })).error.code, "unverified_panel");
  const update = await admin.send("managed_zbl_panel_fixture/mount", { revision: "v2" });
  const firstV2 = (await admin.send(panelStatus)).panel;
  assert.equal(update.version, "0.1.1");
  assert.notEqual(update.sha256, initial.sha256);
  assert.equal(docker("exec", name, "sha256sum", "/config/custom_components/sonoff_device_hub/frontend/panel.js"), hubBytes);
  assert.notEqual(update.revision, initial.revision);
  assert.equal((await fetch(asset(initial.revision))).status, 404);
  assert.match(await (await fetch(asset(update.revision))).text(), /Weekly schedule test revision 2/);
  await panelTab.click();
  await page.getByRole("heading", { name: "Weekly schedule test revision 2", exact: true }).waitFor();
  const refreshed = await admin.send(prefix + "read", { device_id, group: 1 });
  assert.equal(refreshed.week[1][0][1], 1850);
  assert.equal((await admin.raw(prefix + "approve", { device_id, approval_id: approval.approval_id, activate: false })).error.code,
    "invalid_approval");
  await admin.send("managed_zbl_panel_fixture/unmount");
  await panelTab.waitFor({ state: "detached" });
  assert.equal(new URL(page.url()).pathname, hubRoute);
  assert.equal((await fetch(asset(update.revision))).status, 404);
  assert.deepEqual(errors, []);
  console.log("PASS single Hub route, active editor unload, independent fixture update, stale approval rejection, and asset removal");

  await admin.send("managed_zbl_panel_fixture/mount", { revision: "v2" });
  const secondV2 = (await admin.send(panelStatus)).panel;
  assert.equal(secondV2.revision, firstV2.revision);
  assert.notEqual(secondV2.mount_id, firstV2.mount_id);
  assert.ok((await fetch(asset(update.revision))).ok);
  // Close the browser after its assertions before reloading the entire Hub entry.
  await browser.close();
  browser = undefined;
  const entryId = entry.result.entry_id;
  await http("/api/config/config_entries/entry/" + entryId + "/reload", { method: "POST", token });
  await waitFor(async () => (await admin.send(panelStatus)).panel === null, "Hub reload cleared extension mount");
  assert.equal((await fetch(asset(update.revision))).status, 404);
  assert.equal((await admin.raw(prefix + "read", { device_id, group: 1 })).error.code, "device_unavailable");
  console.log("PASS Hub entry reload revokes the embedded extension without reactivating reviewed code automatically");

  await admin.send("managed_zbl_panel_fixture/mount", { revision: "v2" });
  const beforeRestart = await admin.send(prefix + "read", { device_id, group: 1 });
  const oldApproval = await admin.send(prefix + "prepare", {
    device_id, snapshot_id: beforeRestart.snapshot_id, week: beforeRestart.week,
  });
  assert.equal((await admin.raw("managed_zbl_panel_fixture/mount", { revision: "v3" })).error.code, "panel_restart_required");
  assert.equal((await admin.send(panelStatus)).panel.revision, update.revision);
  assert.equal((await admin.send("managed_zbl_panel_fixture/state")).backend_revision, null);
  assert.ok((await fetch(asset(update.revision))).ok);
  console.log("PASS changed Python ZIP cannot hot-replace the active backend");

  // Restart this disposable HA, leaving the Hub app and reviewed fixture ZIPs unchanged.
  admin.close();
  other.close();
  other = undefined;
  docker("restart", name);
  await ready();
  admin = await socket(token);
  await waitFor(() => admin.send("managed_zbl_panel_fixture/state"), "restarted C4 fixture");
  await waitFor(() => admin.send(panelStatus), "restarted Hub entry");
  assert.deepEqual(await admin.send(panelStatus), { panel: null });
  assert.equal((await admin.send("managed_zbl_panel_fixture/state")).code_loaded, false);
  assert.equal((await fetch(asset(update.revision))).status, 404);
  const restarted = await admin.send("managed_zbl_panel_fixture/mount", { revision: "v3" });
  assert.equal(restarted.version, "0.1.2");
  assert.notEqual(restarted.revision, update.revision);
  assert.equal((await admin.send("managed_zbl_panel_fixture/state")).backend_revision, 3);
  assert.match(await (await fetch(asset(restarted.revision))).text(), /Weekly schedule test revision 3/);
  await admin.send(prefix + "read", { device_id, group: 1 });
  assert.equal((await admin.raw(prefix + "approve", {
    device_id, approval_id: oldApproval.approval_id, activate: false,
  })).error.code, "invalid_approval");
  assert.deepEqual((await admin.send("managed_zbl_panel_fixture/state")).mutations, []);
  assert.equal(docker("exec", name, "sha256sum", "/config/custom_components/sonoff_device_hub/frontend/panel.js"), hubBytes);
  await admin.send("managed_zbl_panel_fixture/unmount");
  assert.equal((await fetch(asset(restarted.revision))).status, 404);
  console.log("PASS explicit ZIP mounting after HA restart loads the new Python backend and revokes old approvals");
} finally {
  admin.close();
  other?.close();
  await browser?.close();
}

// The disposable client's native WebSocket close can remain pending after an entry reload.
// Flush the evidence before exiting so the runner can remove the test container.
await new Promise((resolve) => process.stdout.write("", resolve));
process.exit(0);
