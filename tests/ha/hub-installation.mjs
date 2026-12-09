import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import { chromium } from "../../frontend/node_modules/playwright/index.mjs";

const marketCandidates = process.env.HUB_TEST_PHASE === "b-market.1";
const port = marketCandidates ? "18124" : "18123";
const phase = marketCandidates ? "b-market.1" : "p0-b-local";
const base = `http://127.0.0.1:${port}`;
const container = marketCandidates ? "sonoff-hub-bmarket1-20261202" : "sonoff-hub-p0b-20261202";
const domain = "sonoff_device_hub";
const path = "sonoff-device-hub";
const command = `${domain}/get_status`;
const component = `/config/custom_components/${domain}`;
const manifestPath = `${component}/manifest.json`;
const panelPath = `${component}/frontend/panel.js`;
const evidenceDir = new URL(marketCandidates ? "../../build/b-market.1/" : "../../build/p0-b/", import.meta.url);
const evidence = fileURLToPath(evidenceDir);
// Locate the versioned fixture under the ignored B-local build directory.
const packageFile = (version, file) =>
  fileURLToPath(new URL(`package-${version}/custom_components/${domain}/${file}`, evidenceDir));

/** Run Docker without a shell and retain both streams for log assertions. */
function docker(...args) {
  const output = spawnSync("docker", args, { encoding: "utf8", timeout: 60_000 });
  if (output.error) throw output.error;
  assert.equal(output.status, 0, `docker ${args[0]}: ${output.stderr}`);
  return (args[0] === "logs" ? output.stdout + output.stderr : output.stdout).trim();
}

/** Call the disposable HA HTTP API without logging credentials. */
async function request(route, { method = "GET", body, token } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !(body instanceof URLSearchParams)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  const reply = await fetch(base + route, { method, headers, body, signal: AbortSignal.timeout(15_000) });
  assert.ok(reply.ok, `${method} ${route} returned ${reply.status}`);
  return reply.json();
}

/** Wait for the test port to begin serving HA after a start or restart. */
async function waitForHa() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      if ((await fetch(base + "/manifest.json", { signal: AbortSignal.timeout(1500) })).ok) return;
    } catch {
      // The loopback listener may be absent while the disposable instance starts.
    }
    await delay(500);
  }
  throw new Error("Disposable HA did not start");
}

/** Read a matching WebSocket message with a bounded wait. */
function nextMessage(socket, predicate) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.removeEventListener("message", onMessage);
      reject(new Error("Timed out waiting for HA WebSocket"));
    }, 8000);

    // HA can send unrelated messages on an existing connection.
    function onMessage(event) {
      const message = JSON.parse(event.data);
      if (!predicate(message)) return;
      clearTimeout(timeout);
      socket.removeEventListener("message", onMessage);
      resolve(message);
    }

    socket.addEventListener("message", onMessage);
  });
}

/** Authenticate a direct WebSocket client and check the running HA version. */
async function connect(token) {
  const socket = new WebSocket(base.replace("http:", "ws:") + "/api/websocket");
  const greeting = await nextMessage(socket, ({ type }) => type === "auth_required");
  assert.equal(greeting.ha_version, "2026.11.0");
  const auth = nextMessage(socket, ({ type }) => type === "auth_ok" || type === "auth_invalid");
  socket.send(JSON.stringify({ type: "auth", access_token: token }));
  assert.equal((await auth).type, "auth_ok");
  let id = 0;

  return {
    async send(type, extra = {}) {
      const requestId = ++id;
      const result = nextMessage(socket, (message) => message.type === "result" && message.id === requestId);
      socket.send(JSON.stringify({ id: requestId, type, ...extra }));
      return result;
    },
    close: () => socket.close(),
  };
}

/** Exchange a temporary login code through the native HA token endpoint. */
async function tokensFor(code) {
  return request("/auth/token", {
    method: "POST",
    body: new URLSearchParams({ grant_type: "authorization_code", client_id: base + "/", code }),
  });
}

/** Log in a disposable user through the HA username/password flow. */
async function login(username, password) {
  const flow = await request("/auth/login_flow", {
    method: "POST",
    body: { client_id: base + "/", redirect_uri: base + "/", handler: ["homeassistant", null] },
  });
  const result = await request(`/auth/login_flow/${flow.flow_id}`, {
    method: "POST",
    body: { client_id: base + "/", username, password },
  });
  assert.equal(result.type, "create_entry");
  return tokensFor(result.result);
}

/** Return a successful HA WebSocket result. */
async function result(socket, type, data) {
  const reply = await socket.send(type, data);
  assert.ok(reply.success, `${type}: ${JSON.stringify(reply.error)}`);
  return reply.result;
}

/** Require a native WebSocket error envelope and its expected code. */
async function error(socket, type, code, data) {
  const reply = await socket.send(type, data);
  assert.equal(reply.success, false);
  assert.equal(reply.error.code, code);
}

/** Verify the live status DTO, admin panel, and exact served module bytes. */
async function assertReady(socket, version) {
  let status;
  // The HA HTTP listener can answer before config entries finish starting.
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const reply = await socket.send(command);
    if (reply.success) {
      status = reply.result;
      break;
    }
    assert.ok(["not_ready", "unknown_command"].includes(reply.error.code));
    await delay(500);
  }
  assert.deepEqual(status, {
    api_version: 1,
    app_version: version,
    readiness: "ready",
    capabilities: ["status"],
  });
  const panels = await result(socket, "get_panels");
  assert.equal(Object.keys(panels).filter((key) => key === path).length, 1);
  const panel = panels[path];
  assert.equal(panel.require_admin, true);
  const module = panel.config._panel_custom.module_url;
  const expected = createHash("sha256").update(await readFile(packageFile(version, "frontend/panel.js"))).digest("hex");
  assert.equal(module, `/${path}/panel.js?v=${version}-${expected}`);
  const response = await fetch(base + module, { signal: AbortSignal.timeout(5000) });
  assert.equal(response.status, 200);
  const actual = createHash("sha256").update(Buffer.from(await response.arrayBuffer())).digest("hex");
  assert.equal(actual, expected);
  return module;
}

/** Verify an inactive runtime has no exposed panel or status data. */
async function assertInactive(socket, expected = "not_ready") {
  await error(socket, command, expected);
  assert.equal(Object.hasOwn(await result(socket, "get_panels"), path), false);
}

const entryRoute = "/api/config/config_entries/entry";
// Exercise the same user config flow as the HA settings UI.
const create = (token) => request("/api/config/config_entries/flow", {
  method: "POST", token, body: { handler: domain },
});

// Refuse to execute mutations against an instance other than the disposable test container.
const [instance] = JSON.parse(docker("inspect", container));
assert.equal(instance.Config.Labels["sonoff.hub.phase"], phase);
assert.equal(instance.Config.Labels["io.hass.version"], "2026.11.0");
assert.deepEqual(instance.HostConfig.PortBindings["8123/tcp"], [{ HostIp: "127.0.0.1", HostPort: port }]);
assert.equal(instance.Mounts.length, 1);
assert.equal(instance.Mounts[0].Type, "volume");
assert.equal(instance.Mounts[0].Name, container);
assert.equal(instance.Mounts[0].Destination, "/config");

await mkdir(evidence, { recursive: true });
await waitForHa();
const password = randomBytes(24).toString("hex");
const initial = await request("/api/onboarding/users", {
  method: "POST",
  body: { name: "P0-B Admin", username: "p0b-admin", password, client_id: base + "/", language: "en" },
});
const tokens = await tokensFor(initial.auth_code);
const token = tokens.access_token;
for (const step of ["core_config", "analytics", "integration"]) {
  await request(`/api/onboarding/${step}`, {
    method: "POST", token, body: { client_id: base + "/", redirect_uri: base + "/" },
  });
}

let admin = await connect(token);
const browser = await chromium.launch({ channel: "chrome" });
let entryId;

try {
  const first = await create(token);
  assert.equal(first.type, "create_entry");
  entryId = first.result.entry_id;
  const baselineModule = await assertReady(admin, "0.1.0");
  const duplicate = await create(token);
  assert.equal(duplicate.type, "abort");
  assert.equal(duplicate.reason, "already_configured");
  assert.equal((await result(admin, "config_entries/get", { domain })).length, 1);
  console.log("PASS B01 — exact HA 2026.11.0, clean config flow, duplicate already_configured");

  const user = await result(admin, "config/auth/create", { name: "P0-B User", group_ids: ["system-users"] });
  await result(admin, "config/auth_provider/homeassistant/create", {
    user_id: user.user.id, username: "p0b-user", password,
  });
  const nonAdmin = await connect((await login("p0b-user", password)).access_token);
  try {
    await error(nonAdmin, command, "unauthorized");
    assert.equal(Object.hasOwn(await result(nonAdmin, "get_panels"), path), false);
  } finally {
    nonAdmin.close();
  }
  await error(admin, command, "invalid_format", { extra: "schema probe" });

  const page = await browser.newPage();
  await page.goto(base + "/" + path);
  await page.locator('input[name="username"]').fill("p0b-admin");
  await page.locator('input[name="password"]').fill(password);
  await page.locator('input[name="password"]').press("Enter");
  await page.getByRole("heading", { name: "SONOFF Device Hub" }).waitFor();
  await page.getByText("0.1.0", { exact: true }).waitFor();
  await page.getByRole("status").getByText("ready", { exact: true }).waitFor();
  await page.screenshot({ path: evidence + "panel-0.1.0.png" });
  console.log("PASS B02 — real HA panel, non-admin unauthorized, malformed invalid_format");
  console.log(`0.1.0 module ${baselineModule}`);

  for (let count = 0; count < 2; count += 1) {
    await request(`${entryRoute}/${entryId}/reload`, { method: "POST", token });
    assert.equal(await assertReady(admin, "0.1.0"), baselineModule);
  }
  await request(`${entryRoute}/${entryId}`, { method: "DELETE", token });
  await assertInactive(admin);
  const concurrent = await Promise.all([create(token), create(token)]);
  const [again, blocked] = concurrent.sort((left, right) => right.type.localeCompare(left.type));
  assert.equal(again.type, "create_entry");
  assert.equal(blocked.type, "abort");
  assert.ok(["already_configured", "already_in_progress"].includes(blocked.reason));
  assert.notEqual(again.result.entry_id, entryId);
  entryId = again.result.entry_id;
  assert.equal(await assertReady(admin, "0.1.0"), baselineModule);
  console.log("PASS B04 reload — two reloads; remove and re-add on the original WebSocket; concurrent duplicate aborted");

  // Reconnect the API client after the disposable process restarts.
  const restart = async () => {
    admin.close();
    docker("restart", container);
    await waitForHa();
    admin = await connect(token);
  };

  // Faulted entries must finish setup and expose neither runtime nor panel.
  const assertSetupError = async () => {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const [entry] = await result(admin, "config_entries/get", { domain });
      if (entry?.state === "setup_error") {
        await assertInactive(admin);
        return;
      }
      await delay(250);
    }
    throw new Error("Config entry did not enter setup_error");
  };

  docker("exec", container, "mv", panelPath, "/config/p0b-held-panel.js");
  try {
    await restart();
    await assertSetupError();
    assert.equal((await fetch(base + baselineModule)).status, 404);
    assert.match(docker("logs", container), /Cannot read frontend\/panel\.js/);
    console.log("PASS B04 missing asset — setup_error, no panel, no asset route, not_ready");
  } finally {
    docker("exec", container, "mv", "/config/p0b-held-panel.js", panelPath);
  }

  const cleanPanel = packageFile("0.1.0", "panel.py");
  const original = await readFile(cleanPanel, "utf8");
  const injected = original.replace(
    /^( +)except Exception as err:/m,
    '        raise RuntimeError("P0-B injected failure after registration")\n$1except Exception as err:',
  );
  assert.notEqual(injected, original);
  const faultFile = evidence + "fault-panel.py";
  await writeFile(faultFile, injected);
  docker("cp", faultFile, `${container}:${component}/panel.py`);
  try {
    await restart();
    await assertSetupError();
    assert.equal((await fetch(base + baselineModule)).status, 200);
    assert.match(docker("logs", container), /P0-B injected failure after registration/);
    assert.match(docker("logs", container), /Could not register the SONOFF Device Hub panel/);
    console.log("PASS B04 partial setup — injected post-registration error rolled back the panel; handler inert");
  } finally {
    docker("cp", cleanPanel, `${container}:${component}/panel.py`);
  }
  await restart();
  assert.equal(await assertReady(admin, "0.1.0"), baselineModule);
  await page.goto(base + "/" + path);
  await page.getByText("0.1.0", { exact: true }).waitFor();

  // Stop before replacing files to exercise the documented local upgrade procedure.
  docker("stop", container);
  await page.getByText("Reconnecting to Home Assistant…").waitFor();
  docker("cp", packageFile("0.1.1", "manifest.json"), `${container}:${manifestPath}`);
  docker("cp", packageFile("0.1.1", "frontend/panel.js"), `${container}:${panelPath}`);
  docker("cp", packageFile("0.1.1", "frontend/THIRD_PARTY_LICENSES.md"), `${container}:${component}/frontend/THIRD_PARTY_LICENSES.md`);
  docker("start", container);
  admin.close();
  await waitForHa();
  admin = await connect(token);
  const upgradedModule = await assertReady(admin, "0.1.1");
  assert.notEqual(upgradedModule, baselineModule);

  const loadedModule = page.waitForResponse((response) => response.url() === base + upgradedModule);
  await page.reload();
  const browserModule = await loadedModule;
  assert.equal(browserModule.status(), 200);
  assert.deepEqual(await browserModule.body(), await readFile(packageFile("0.1.1", "frontend/panel.js")));
  await page.getByText("0.1.1", { exact: true }).waitFor();
  // The original B-local fixture changed a label. Marketplace candidates
  // use the same runtime bundle and exercise cache invalidation by version.
  await page.getByText(marketCandidates ? "Application version" : "Installed version", { exact: true }).waitFor();
  await page.screenshot({ path: evidence + "panel-0.1.1.png" });
  console.log("PASS B04 upgrade/restart — 0.1.1 bundle bytes and marker verified in same browser context");
  console.log(`0.1.1 module ${upgradedModule}`);

  docker("exec", container, "touch", "/config/p0b-unrelated-marker");
  const protectedFiles = docker("exec", container, "sha256sum", "/config/configuration.yaml", "/config/p0b-unrelated-marker");
  await request(`${entryRoute}/${entryId}`, { method: "DELETE", token });
  await assertInactive(admin);
  assert.equal((await result(admin, "config_entries/get", { domain })).length, 0);

  // Config entry changes are saved asynchronously by HA. Before stopping
  // Docker, confirm HA persisted the deletion in this test volume.
  let persisted = false;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const storage = JSON.parse(docker("exec", container, "cat", "/config/.storage/core.config_entries"));
    if (!storage.data.entries.some((entry) => entry.domain === domain)) {
      persisted = true;
      break;
    }
    await delay(250);
  }
  assert.ok(persisted, "HA did not persist the entry removal");
  docker("stop", container);
  // Remove the integration manually via a disposable helper mounting only the dedicated volume.
  docker("run", "--rm", "--pull", "never", "--network", "none",
    "--mount", `source=${container},target=/config`, "--entrypoint", "rm",
    instance.Image, "-r", component);
  docker("start", container);
  admin.close();
  await waitForHa();
  admin = await connect(token);
  await assertInactive(admin, "unknown_command");
  assert.equal((await result(admin, "config_entries/get", { domain })).length, 0);
  assert.equal((await fetch(base + upgradedModule)).status, 404);
  assert.equal(docker("exec", container, "sha256sum", "/config/configuration.yaml", "/config/p0b-unrelated-marker"), protectedFiles);
  console.log("PASS B04 removal — package absent after restart, unrelated files byte-identical");
} finally {
  admin.close();
  await browser.close();
}
