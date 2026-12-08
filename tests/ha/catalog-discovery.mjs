import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import { chromium } from "../../frontend/node_modules/playwright/index.mjs";

const name = "sonoff-hub-c1-20261202";
const origin = "http://127.0.0.1:18127";
const domain = "sonoff_device_hub";
const app = `${origin}/sonoff-device-hub`;
const ws = (suffix) => domain + "/" + suffix;
const evidence = new URL("../../build/p0-c1/", import.meta.url);
const modulePath = "/config/custom_components/sonoff_device_hub/frontend/panel.js";

/** Restrict Docker operations to this script's known isolated target. */
function docker(...args) {
  const command = spawnSync("docker", args, { encoding: "utf8", timeout: 60000 });
  assert.equal(command.status, 0, command.stderr || "Docker test command failed");
  return (command.stdout + (args[0] === "logs" ? command.stderr : "")).trim();
}

/** Wait for ready state without failing on normal startup transients. */
async function waitFor(check, description, attempts = 55) {
  for (let i = 0; i < attempts; i += 1) {
    try { if (await check()) return; } catch { /* Retry startup races. */ }
    await delay(500);
  }
  throw new Error("Timed out: " + description);
}

/** Request HA JSON while keeping test credentials out of logs. */
async function http(path, { method = "GET", body, token } = {}) {
  const headers = {};
  if (token) headers.Authorization = "Bearer " + token;
  if (body && !(body instanceof URLSearchParams)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  const reply = await fetch(origin + path, { method, body, headers, signal: AbortSignal.timeout(15000) });
  assert.ok(reply.ok, `${method} ${path}: ${reply.status}`);
  return reply.json();
}

/** Exchange an onboarding/login code using the native HA token API. */
function exchange(code) {
  return http("/auth/token", { method: "POST", body: new URLSearchParams({
    grant_type: "authorization_code", client_id: origin + "/", code,
  }) });
}

/** Open the disposable user's native password login flow. */
async function login(username, password) {
  const flow = await http("/auth/login_flow", { method: "POST", body: {
    client_id: origin + "/", redirect_uri: origin + "/", handler: ["homeassistant", null],
  } });
  const result = await http("/auth/login_flow/" + flow.flow_id, { method: "POST", body: {
    client_id: origin + "/", username, password,
  } });
  assert.equal(result.type, "create_entry");
  return (await exchange(result.result)).access_token;
}

/** Authenticate the native WS and match one reply per command ID. */
async function socket(token) {
  const channel = new WebSocket(origin.replace("http:", "ws:") + "/api/websocket");
  let id = 0;
  function next(predicate) {
    return new Promise((resolve, reject) => {
      function receive(event) {
        const message = JSON.parse(event.data);
        if (!predicate(message)) return;
        clearTimeout(timeout);
        channel.removeEventListener("message", receive);
        resolve(message);
      }
      const timeout = setTimeout(() => {
        channel.removeEventListener("message", receive);
        reject(new Error("C1 WebSocket response timeout"));
      }, 20000);
      channel.addEventListener("message", receive);
    });
  }
  const greeting = await next(({type}) => type === "auth_required");
  assert.equal(greeting.ha_version, "2026.11.1");
  const auth = next(({type}) => type === "auth_ok" || type === "auth_invalid");
  channel.send(JSON.stringify({type: "auth", access_token: token}));
  assert.equal((await auth).type, "auth_ok");
  const raw = async (type, fields = {}) => {
    const request = ++id;
    const received = next((message) => message.id === request);
    channel.send(JSON.stringify({type, id: request, ...fields}));
    return received;
  };
  return {
    raw,
    async send(type, fields) {
      const reply = await raw(type, fields);
      assert.ok(reply.success, `${type}: ${reply.error?.code}`);
      return reply.result;
    },
    close: () => channel.close(),
  };
}

/** Switch only the isolated fixture source, without touching Hub files or settings. */
function mode(value) {
  assert.ok(["v1", "v2", "offline", "malformed"].includes(value));
  docker("exec", name, "python", "-c", 'from pathlib import Path; import sys; Path("/config/c1-fixtures/mode.txt").write_text(sys.argv[1])', value);
}

// Never run this harness against a production or previously named HA volume.
const [target] = JSON.parse(docker("inspect", name));
assert.equal(target.Config.Labels["sonoff.hub.phase"], "p0-c1");
assert.equal(target.Config.Labels["io.hass.version"], "2026.11.1");
assert.deepEqual(target.HostConfig.PortBindings["8123/tcp"], [{HostIp: "127.0.0.1", HostPort: "18127"}]);
assert.equal(target.Mounts.length, 1);
assert.equal(target.Mounts[0].Name, name);
assert.equal(target.Mounts[0].Destination, "/config");
const initialHash = docker("exec", name, "sha256sum", modulePath).split(" ")[0];
await waitFor(async () => (await fetch(origin + "/manifest.json", {signal: AbortSignal.timeout(1500)})).ok, "HA HTTP", 180);
const password = randomBytes(24).toString("hex");
const onboarded = await http("/api/onboarding/users", { method: "POST", body: {
  name: "C1 Fixture Admin", username: "hub-c1-admin", password, language: "en", client_id: origin + "/",
} });
const token = (await exchange(onboarded.auth_code)).access_token;
for (const step of ["core_config", "analytics", "integration"]) {
  await http("/api/onboarding/" + step, {method: "POST", token, body: {
    client_id: origin + "/", redirect_uri: origin + "/",
  } });
}
let admin = await socket(token);
const browser = await chromium.launch({ channel: "chrome" });
const boot = () => http("/api/config/config_entries/flow", {method: "POST", token, body: {handler: domain}});
const entryRoute = "/api/config/config_entries/entry";

try {
  await waitFor(() => admin.send("catalog_discovery_fixture/ready"), "synthetic adapter readiness");
  const flow = await boot();
  assert.equal(flow.type, "create_entry");
  let entry = flow.result.entry_id;
  assert.equal((await boot()).reason, "already_configured");
  await waitFor(async () => (await admin.send(ws("get_catalog_status"))).revision === 1, "v1 catalog");
  await waitFor(async () => (await admin.send(ws("list_devices"))).items.length === 3, "synthetic HA device entries");
  const first = await admin.send(ws("list_devices"), {limit: 1});
  assert.ok(first.next_cursor);
  const all = await admin.send(ws("list_devices"));
  assert.equal(all.items.filter((item) => item.state === "compatible").length, 2);
  assert.equal(all.items.filter((item) => item.state === "unknown").length, 1);
  assert.ok(all.items.every((item) => !/unrelated|disabled|group/i.test(item.name)));
  assert.equal((await admin.send(ws("list_extensions"))).items[0].selection.version, "1.0.0");
  assert.deepEqual((await admin.send(ws("get_status"))).capabilities, ["status", "catalog", "discovery", "diagnostics"]);
  for (const [command, fields] of [
    ["list_devices", {extra: {value: "C1_SYNTHETIC_SECRET_MARKER"}}],
    ["list_devices", {limit: true}], ["list_devices", {limit: 101}], ["get_extension", {}],
  ]) {
    assert.deepEqual((await admin.raw(ws(command), fields)).error, {
      code: "invalid_format", message: "Invalid SONOFF Device Hub request",
    });
  }
  const user = await admin.send("config/auth/create", {name: "C1 user", group_ids: ["system-users"]});
  await admin.send("config/auth_provider/homeassistant/create", {
    user_id: user.user.id, username: "hub-c1-user", password,
  });
  const otherToken = await login("hub-c1-user", password);
  const other = await socket(otherToken);
  try {
    for (const command of ["get_status", "get_catalog_status", "list_devices", "list_extensions", "refresh_catalog"]) {
      assert.equal((await other.raw(ws(command))).error.code, "unauthorized");
    }
    assert.equal((await other.raw(ws("get_extension"), {extension_id: "test-sonoff.c1-automation"})).error.code, "unauthorized");
    const denied = await fetch(origin + "/api/" + domain + "/diagnostics", {headers: {Authorization: "Bearer " + otherToken}});
    assert.ok([401, 403].includes(denied.status), `denied HTTP status: ${denied.status}`);
    const deniedNative = await fetch(origin + "/api/diagnostics/config_entry/" + entry, {headers: {Authorization: "Bearer " + otherToken}});
    assert.ok([401, 403].includes(deniedNative.status));
  } finally { other.close(); }
  console.log("PASS singleton, expiry-aware pages, synthetic HA registry, malformed inputs and non-admin denial");

  const page = await browser.newPage({viewport: {width: 1360, height: 900}, colorScheme: "light"});
  page.setDefaultTimeout(16000);
  await page.goto(app);
  await page.locator('input[name="username"]').fill("hub-c1-admin");
  await page.locator('input[name="password"]').fill(password);
  await page.locator('input[name="password"]').press("Enter");
  const panel = page.locator("sonoff-device-hub");
  const devicesTab = panel.getByRole("button", {name: "My Devices", exact: true});
  await devicesTab.waitFor();
  await panel.getByText("C1 Fixture A", {exact: true}).waitFor();
  const day = await panel.evaluate((element) => getComputedStyle(element).backgroundColor);
  await page.screenshot({path: fileURLToPath(new URL("my-devices-light.png", evidence))});
  const search = panel.getByRole("searchbox");
  await search.fill("no such fixture");
  await panel.getByText("No results for this search.", {exact: true}).waitFor();
  await search.fill("");
  await panel.getByRole("button", {name: /C1 Fixture Unknown/i}).press("Enter");
  await panel.getByText("The device record is missing required matching evidence.", {exact: true}).waitFor();
  await panel.getByRole("button", {name: "Blueprints", exact: true}).click();
  await search.fill("C1-FIXTURE-B");
  await panel.getByRole("button", {name: /C1 Synthetic Automation/}).press("Enter");
  await panel.getByText("Synthetic metadata. No real model compatibility or installable artifact.").waitFor();
  assert.equal(await panel.getByRole("button", {name: /^install$/i}).count(), 0);

  mode("v2");
  await panel.getByRole("button", {name: "Refresh catalog"}).click();
  await waitFor(async () => (await admin.send(ws("get_catalog_status"))).revision === 2, "independent v2 discovery");
  await panel.getByText("1.1.0", {exact: true}).waitFor();
  assert.equal((await admin.raw(ws("list_devices"), {limit: 1, cursor: first.next_cursor})).error.code, "stale_cursor");
  assert.equal(docker("exec", name, "sha256sum", modulePath).split(" ")[0], initialHash);
  const stableCursor = await admin.send(ws("list_devices"), {limit: 1});
  await admin.send("catalog_discovery_fixture/rename_remove");
  const edited = await admin.send(ws("list_devices"));
  assert.equal(edited.items.length, 2);
  assert.ok(edited.items.some((item) => item.name === "C1 Fixture Renamed"));
  assert.equal((await admin.raw(ws("list_devices"), {limit: 1, cursor: stableCursor.next_cursor})).error.code, "stale_cursor");
  console.log("PASS v1 to v2, revised available version, unchanged module SHA-256", initialHash);

  await page.emulateMedia({colorScheme: "dark"});
  await waitFor(async () => await panel.evaluate((element) => getComputedStyle(element).backgroundColor) !== day, "HA dark theme");
  await page.setViewportSize({width: 360, height: 810});
  assert.equal(await panel.evaluate((element) => element.scrollWidth <= 360), true);
  await page.screenshot({path: fileURLToPath(new URL("blueprints-dark-360.png", evidence))});
  console.log("PASS English UI, keyboard details, search and HA light/dark at desktop and 360px");

  // The manual cooldown is covered by unit tests. Wait on the real cooldown here.
  await delay(10200);
  mode("malformed");
  const invalid = await admin.send(ws("refresh_catalog"));
  assert.equal(invalid.revision, 2);
  assert.equal(invalid.safe_error, "invalid_json");
  assert.equal(invalid.freshness, "stale");

  mode("offline");
  const reload = () => http(`${entryRoute}/${entry}/reload`, {method: "POST", token});
  for (let i = 0; i < 2; i += 1) {
    await reload();
    await waitFor(async () => (await admin.send(ws("get_catalog_status"))).safe_error === "offline", "offline after reload");
    assert.equal((await admin.send(ws("list_extensions"))).items[0].selection.version, "1.1.0");
    const panels = await admin.send("get_panels");
    assert.equal(Object.keys(panels).filter((key) => key === "sonoff-device-hub").length, 1);
  }

  console.log("PASS malformed refresh and two offline config-entry reloads retain v2");
  // HA may navigate away when its panel is removed during entry reload.
  await page.goto(app);
  await panel.getByText("Cached catalog · stale", {exact: true}).waitFor();
  await page.screenshot({path: fileURLToPath(new URL("offline-catalog.png", evidence))});
  const download = page.waitForEvent("download");
  await panel.getByRole("button", {name: "Download diagnostics"}).click();
  const file = await download;
  assert.match(file.suggestedFilename(), /^sonoff-device-hub-diagnostics-[0-9]{8}T[0-9]{6}Z\.json$/);
  await file.saveAs(fileURLToPath(new URL("diagnostics-example.json", evidence)));
  const raw = await readFile(new URL("diagnostics-example.json", evidence), "utf8");
  assert.ok(Buffer.byteLength(raw) < 256 * 1024);
  assert.doesNotMatch(raw, /C1_SYNTHETIC_SECRET_MARKER|Fixture Renamed|00:00:|\/config\/|\/workspace\/|home_assistant|custom_components/i);
  const diag = JSON.parse(raw);
  assert.equal(diag.catalog.safe_error_code, "offline");
  assert.equal(diag.catalog.revision, 2);
  assert.equal(diag.discovery.eligible_count, 2);
  const native = await http("/api/diagnostics/config_entry/" + entry, {token});
  assert.equal(native.data.schema_version, 1);
  assert.equal(native.data.catalog.safe_error_code, "offline");
  const serviceLogs = docker("logs", name);
  assert.doesNotMatch(serviceLogs.split("\n").filter((line) => /Device Hub {/.test(line)).join("\n"), /C1_SYNTHETIC_SECRET_MARKER/);
  console.log("PASS native and bounded Hub diagnostics while offline");

  // Exercise the actual entry teardown and the existing missing/partial panel failures.
  docker("exec", name, "mv", modulePath, "/config/c1-held-panel.js");
  try {
    await reload();
    assert.equal((await admin.raw(ws("get_status"))).error.code, "not_ready");
    assert.ok(!Object.hasOwn(await admin.send("get_panels"), "sonoff-device-hub"));
  } finally {
    docker("exec", name, "mv", "/config/c1-held-panel.js", modulePath);
  }
  docker("exec", name, "touch", "/config/c1-fixtures/fail-panel");
  try {
    await reload();
    assert.equal((await admin.raw(ws("get_status"))).error.code, "not_ready");
    assert.ok(!Object.hasOwn(await admin.send("get_panels"), "sonoff-device-hub"));
  } finally {
    docker("exec", name, "rm", "/config/c1-fixtures/fail-panel");
  }
  await reload();
  assert.equal((await admin.send(ws("get_status"))).readiness, "ready");
  await http(`${entryRoute}/${entry}`, {method: "DELETE", token});
  assert.equal((await admin.raw(ws("get_status"))).error.code, "not_ready");
  assert.ok(!Object.hasOwn(await admin.send("get_panels"), "sonoff-device-hub"));
  entry = (await boot()).result.entry_id;
  assert.equal((await admin.send(ws("get_status"))).readiness, "ready");
  assert.equal((await admin.send(ws("list_extensions"))).items[0].selection.version, "1.1.0");
  const lifecycleLogs = docker("logs", name).replace(/\x1b\[[0-9;]*m/g, "");
  assert.match(lifecycleLogs, /Cannot read frontend\/panel\.js/);
  assert.match(lifecycleLogs, /Could not register the SONOFF Device Hub panel/);
  assert.ok(!/C1 fixture post-registration failure|C1_SYNTHETIC_SECRET_MARKER|\/config\/custom_components\/sonoff_device_hub\/panel\.py/.test(lifecycleLogs),
    "An injected marker or Hub traceback appeared in the container log");
  console.log("PASS missing asset, partial panel rollback, two reloads, unload and re-add on original connection");

  await writeFile(new URL("hub-native.log", evidence), lifecycleLogs.split("\n").filter((line) =>
    /Device Hub \{|Cannot read frontend\/panel\.js|Could not register the SONOFF Device Hub panel/.test(line)).join("\n") + "\n");
  await writeFile(new URL("verified-build.sha256", evidence), initialHash + "  panel.js\n");
} finally {
  admin.close();
  await browser.close();
}
