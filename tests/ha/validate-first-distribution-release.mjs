/** Verify Hub 0.2.0 installed from the GitHub Release ZIP on a clean HA. */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const name = "sonoff-hub-vfd-0.2.0-release";
const port = "18141";
const origin = `http://127.0.0.1:${port}`;
const domain = "sonoff_device_hub";
const evidence = fileURLToPath(new URL("../../build/validate-first-distribution/phase2-release-install.json", import.meta.url));

function docker(...args) {
  const output = spawnSync("docker", args, { encoding: "utf8", timeout: 60_000 });
  assert.equal(output.status, 0, output.stderr);
  return output.stdout.trim();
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

const [instance] = JSON.parse(docker("inspect", name));
assert.equal(instance.Config.Labels["sonoff.hub.phase"], "validate-first-distribution-release");
assert.deepEqual(instance.HostConfig.PortBindings["8123/tcp"], [{ HostIp: "127.0.0.1", HostPort: port }]);

for (let i = 0; i < 80; i += 1) {
  try {
    if ((await fetch(origin + "/manifest.json", { signal: AbortSignal.timeout(2000) })).ok) break;
  } catch { /* wait */ }
  await delay(500);
}

const password = randomBytes(16).toString("hex");
const initial = await http("/api/onboarding/users", {
  method: "POST",
  body: { name: "Rel Admin", username: "rel-admin", password, client_id: origin + "/", language: "en" },
});
const token = (await http("/auth/token", {
  method: "POST",
  body: new URLSearchParams({ grant_type: "authorization_code", client_id: origin + "/", code: initial.auth_code }),
})).access_token;
for (const step of ["core_config", "analytics", "integration"]) {
  await http(`/api/onboarding/${step}`, {
    method: "POST", token, body: { client_id: origin + "/", redirect_uri: origin + "/" },
  });
}

const form = await http("/api/config/config_entries/flow", { method: "POST", token, body: { handler: domain } });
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

const socket = new WebSocket(origin.replace("http:", "ws:") + "/api/websocket");
await nextMessage(socket, ({ type }) => type === "auth_required");
const auth = nextMessage(socket, ({ type }) => type === "auth_ok" || type === "auth_invalid");
socket.send(JSON.stringify({ type: "auth", access_token: token }));
assert.equal((await auth).type, "auth_ok");
let id = 0;
let status;
for (let attempt = 0; attempt < 40; attempt += 1) {
  const requestId = ++id;
  const pending = nextMessage(socket, (message) => message.type === "result" && message.id === requestId);
  socket.send(JSON.stringify({ id: requestId, type: `${domain}/get_status` }));
  const reply = await pending;
  if (reply.success) {
    status = reply.result;
    break;
  }
  await delay(500);
}
assert.equal(status?.app_version, "0.2.0");
assert.equal(status?.readiness, "ready");
await writeFile(evidence, JSON.stringify({
  source: "github-release-0.2.0-download",
  release: "https://github.com/viys/sonoff-device-hub/releases/tag/0.2.0",
  sha256: "7fe76fd7ff03012386ba0198b74c3c23931a41d0577bc61d44c1447507440bfa",
  status,
  marketplace_custom_link: "NOT RUN — GitHub device OAuth requires interactive owner session; equivalent path used Release asset install",
}, null, 2));
console.log("PASS 5.2 Release asset install:", status.app_version, status.readiness);
socket.close();
