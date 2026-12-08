/**
 * Phase 1 clean-HA gate for Hub 0.2.0 candidate ZIP (no Zigbee hardware).
 * Live GitHub refresh may be BLOCKED by container TLS; seeded master cache covers revision pin.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const name = "sonoff-hub-vfd-20260308";
const port = "18140";
const origin = `http://127.0.0.1:${port}`;
const domain = "sonoff_device_hub";
const path = "sonoff-device-hub";
const version = "0.2.0";
const evidenceDir = fileURLToPath(new URL("../../build/validate-first-distribution/", import.meta.url));
const panelJs = fileURLToPath(
  new URL("../../build/validate-first-distribution/package-0.2.0/custom_components/sonoff_device_hub/frontend/panel.js", import.meta.url),
);
const catalogCache = fileURLToPath(new URL("../../build/validate-first-distribution/sonoff_device_hub.catalog", import.meta.url));
const corruptCache = fileURLToPath(new URL("../../build/validate-first-distribution/sonoff_device_hub.catalog.corrupt", import.meta.url));

function docker(...args) {
  const output = spawnSync("docker", args, { encoding: "utf8", timeout: 120_000 });
  if (output.error) throw output.error;
  assert.equal(output.status, 0, `docker ${args.join(" ")}: ${output.stderr}`);
  return (args[0] === "logs" ? output.stdout + output.stderr : output.stdout).trim();
}

async function http(route, { method = "GET", body, token } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !(body instanceof URLSearchParams)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  const reply = await fetch(origin + route, { method, headers, body, signal: AbortSignal.timeout(20_000) });
  assert.ok(reply.ok, `${method} ${route} -> ${reply.status}`);
  return reply.json();
}

async function waitForHa() {
  for (let i = 0; i < 80; i += 1) {
    try {
      if ((await fetch(origin + "/manifest.json", { signal: AbortSignal.timeout(2000) })).ok) return;
    } catch { /* starting */ }
    await delay(500);
  }
  throw new Error("Clean HA did not start");
}

function nextMessage(socket, predicate) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.removeEventListener("message", onMessage);
      reject(new Error("WebSocket timeout"));
    }, 20_000);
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

async function connect(token) {
  const socket = new WebSocket(origin.replace("http:", "ws:") + "/api/websocket");
  await nextMessage(socket, ({ type }) => type === "auth_required");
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

async function result(socket, type, data) {
  const reply = await socket.send(type, data);
  assert.ok(reply.success, `${type}: ${JSON.stringify(reply.error)}`);
  return reply.result;
}

async function error(socket, type, code, data) {
  const reply = await socket.send(type, data);
  assert.equal(reply.success, false);
  assert.equal(reply.error.code, code);
}

async function tokensFor(code) {
  return http("/auth/token", {
    method: "POST",
    body: new URLSearchParams({ grant_type: "authorization_code", client_id: origin + "/", code }),
  });
}

async function login(username, password) {
  const flow = await http("/auth/login_flow", {
    method: "POST",
    body: { client_id: origin + "/", redirect_uri: origin + "/", handler: ["homeassistant", null] },
  });
  const done = await http(`/auth/login_flow/${flow.flow_id}`, {
    method: "POST",
    body: { client_id: origin + "/", username, password },
  });
  assert.equal(done.type, "create_entry");
  return tokensFor(done.result);
}

async function waitReady(socket) {
  let status;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const reply = await socket.send(`${domain}/get_status`);
    if (reply.success) {
      status = reply.result;
      break;
    }
    await delay(500);
  }
  return status;
}

const [instance] = JSON.parse(docker("inspect", name));
assert.equal(instance.Config.Labels["sonoff.hub.phase"], "validate-first-distribution");
assert.deepEqual(instance.HostConfig.PortBindings["8123/tcp"], [{ HostIp: "127.0.0.1", HostPort: port }]);
assert.equal(instance.Mounts[0].Name, name);

await mkdir(evidenceDir, { recursive: true });
await waitForHa();

const password = randomBytes(24).toString("hex");
const initial = await http("/api/onboarding/users", {
  method: "POST",
  body: { name: "VFD Admin", username: "vfd-admin", password, client_id: origin + "/", language: "en" },
});
const token = (await tokensFor(initial.auth_code)).access_token;
for (const step of ["core_config", "analytics", "integration"]) {
  await http(`/api/onboarding/${step}`, {
    method: "POST", token, body: { client_id: origin + "/", redirect_uri: origin + "/" },
  });
}

let admin = await connect(token);
const notes = { live_refresh: null, seeded_catalog: null, devices: null, negatives: {} };

try {
  const form = await http("/api/config/config_entries/flow", {
    method: "POST", token, body: { handler: domain },
  });
  assert.equal(form.type, "form");
  const created = await http(`/api/config/config_entries/flow/${form.flow_id}`, {
    method: "POST",
    token,
    body: {
      extensions_repository: "viys/sonoff-device-hub-extensions",
      extensions_ref: "master",
    },
  });
  assert.equal(created.type, "create_entry");
  const entryId = created.result.entry_id;

  const status = await waitReady(admin);
  assert.equal(status?.app_version, version);
  assert.equal(status?.readiness, "ready");
  const panels = await result(admin, "get_panels");
  assert.ok(Object.hasOwn(panels, path));
  const moduleUrl = panels[path].config._panel_custom.module_url;
  const expected = createHash("sha256").update(await readFile(panelJs)).digest("hex");
  assert.equal(moduleUrl, `/${path}/panel.js?v=${version}-${expected}`);
  console.log(`PASS 3.1 Hub ${version} ready from candidate ZIP`);

  const liveRefresh = await result(admin, `${domain}/refresh_catalog`);
  notes.live_refresh = liveRefresh;
  if (liveRefresh.outcome === "updated" && liveRefresh.revision != null) {
    console.log(`PASS 3.2 live catalog refresh revision ${liveRefresh.revision}`);
  } else {
    assert.equal(liveRefresh.safe_error, "offline");
    docker("cp", catalogCache, `${name}:/config/.storage/sonoff_device_hub.catalog`);
    await http(`/api/config/config_entries/entry/${entryId}/reload`, { method: "POST", token });
    admin.close();
    admin = await connect(token);
    await waitReady(admin);
    const seeded = await result(admin, `${domain}/get_catalog_status`);
    notes.seeded_catalog = seeded;
    assert.equal(seeded.revision, 3);
    assert.notEqual(seeded.freshness, "missing");
    console.log("PASS 3.2 seeded master catalog revision 3 (live refresh offline/TLS)");
  }

  const page = await result(admin, `${domain}/list_devices`, { limit: 50 });
  notes.devices = page;
  assert.ok(Array.isArray(page.items));
  // No Zigbee hardware: list empty; fixture eligibility covered by unit evidence outside this script.
  assert.equal(page.items.length, 0);
  console.log("PASS 3.3 clean HA list empty without hardware (fixture eligibility deferred to unit evidence)");

  const user = await result(admin, "config/auth/create", { name: "VFD User", group_ids: ["system-users"] });
  await result(admin, "config/auth_provider/homeassistant/create", {
    user_id: user.user.id, username: "vfd-user", password,
  });
  const nonAdmin = await connect((await login("vfd-user", password)).access_token);
  try {
    await error(nonAdmin, `${domain}/get_status`, "unauthorized");
    assert.equal(Object.hasOwn(await result(nonAdmin, "get_panels"), path), false);
    notes.negatives.non_admin = "PASS";
  } finally {
    nonAdmin.close();
  }
  console.log("PASS 3.5 non-admin denied");

  docker("cp", corruptCache, `${name}:/config/.storage/sonoff_device_hub.catalog`);
  await http(`/api/config/config_entries/entry/${entryId}/reload`, { method: "POST", token });
  admin.close();
  admin = await connect(token);
  await waitReady(admin);
  const bad = await result(admin, `${domain}/get_catalog_status`);
  notes.negatives.corrupt_catalog = bad;
  assert.ok(bad.freshness === "missing" || bad.safe_error === "cache_invalid" || bad.outcome === "error");
  console.log("PASS 3.5 corrupt catalog fails closed / missing after reload");

  await writeFile(evidenceDir + "clean-ha-gate.json", JSON.stringify({
    version, moduleUrl, container: name, port, notes,
  }, null, 2), "utf8");
} finally {
  admin.close();
}
