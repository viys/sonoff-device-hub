import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { chromium } from "../frontend/node_modules/playwright/index.mjs";

const panelPath = fileURLToPath(
  new URL("../custom_components/sonoff_device_hub/frontend/panel.js", import.meta.url),
);

test("status panel uses HA auth, allows keyboard retry, and discards stale responses", async () => {
  const browser = await chromium.launch({ channel: "chrome" });

  try {
    const page = await browser.newPage();
    await page.setContent("<sonoff-device-hub></sonoff-device-hub>");
    await page.addScriptTag({ path: panelPath, type: "module" });
    await page.evaluate(() => {
      const panel = document.querySelector("sonoff-device-hub");
      const connection = Object.assign(new EventTarget(), { connected: true });
      const requests = [];
      const state = { connection, requests, missing: false };
      window.hubTest = state;
      panel.hass = {
        connection,
        language: "zh-CN",
        callWS: (message) => {
          if (message.type === "sonoff_device_hub/get_status") {
            return new Promise((resolve, reject) => requests.push({ message, resolve, reject }));
          }
          if (message.type === "sonoff_device_hub/get_catalog_status") {
            if (state.missing) return Promise.resolve({
              revision: null, freshness: "missing", outcome: "error",
              last_checked_at: null, generated_at: null, safe_error: "offline",
            });
            return Promise.resolve({
              revision: 1, freshness: "fresh", outcome: "updated",
              last_checked_at: null, generated_at: null, safe_error: null,
            });
          }
          return Promise.resolve({ items: [], next_cursor: null, inventory_revision: "fixture", catalog_revision: 1 });
        },
      };
    });
    await page.waitForFunction(() => window.hubTest.requests.length === 1);
    assert.deepEqual(await page.evaluate(() => window.hubTest.requests[0].message), {
      type: "sonoff_device_hub/get_status",
    });

    await page.evaluate(() => window.hubTest.requests[0].reject(new Error("Test failure")));
    const retry = page.getByRole("button", { name: "Retry" });
    await retry.waitFor();
    assert.match(await page.getByRole("status").innerText(), /Unable to load/);
    await page.keyboard.press("Tab");
    assert.equal(await retry.evaluate((button) => button.matches(":focus-visible")), true);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => window.hubTest.requests.length === 2);

    await page.evaluate(() => {
      const { connection, requests } = window.hubTest;
      connection.connected = false;
      connection.dispatchEvent(new Event("disconnected"));
      requests[1].resolve({ app_version: "stale", readiness: "ready" });
    });
    await page.getByText("Reconnecting to Home Assistant…").waitFor();

    await page.evaluate(() => {
      const { connection, requests } = window.hubTest;
      connection.connected = true;
      connection.dispatchEvent(new Event("ready"));
      requests[2].resolve({
        api_version: 1, app_version: "0.1.0", readiness: "ready",
        capabilities: ["status", "catalog", "discovery", "diagnostics"],
      });
    });
    await page.getByText("0.1.0", { exact: true }).waitFor();
    await page.getByText("Catalog up to date", { exact: true }).waitFor();
    await page.getByRole("button", { name: "My Devices", exact: true }).waitFor();
    await page.getByText("No eligible SONOFF devices found.", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Blueprints", exact: true }).click();
    await page.getByText("No blueprints in the verified catalog.", { exact: true }).waitFor();

    await page.evaluate(() => {
      const state = window.hubTest;
      state.missing = true;
      state.connection.connected = false;
      state.connection.dispatchEvent(new Event("disconnected"));
      state.connection.connected = true;
      state.connection.dispatchEvent(new Event("ready"));
      state.requests[3].resolve({
        api_version: 1, app_version: "0.1.0", readiness: "ready",
        capabilities: ["status", "catalog", "discovery", "diagnostics"],
      });
    });
    await page.getByText("No verified catalog", { exact: true }).waitFor();

    const count = await page.evaluate(() => {
      document.querySelector("sonoff-device-hub").remove();
      window.hubTest.connection.dispatchEvent(new Event("ready"));
      return window.hubTest.requests.length;
    });
    assert.equal(count, 4);
  } finally {
    await browser.close();
  }
});

test("coalesced same-revision remount discards the previous editor and its capability", async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const revision = "a".repeat(64);
  const tag = "sonoff-hub-device-panel-" + revision;
  try {
    const page = await browser.newPage();
    let imports = 0;
    await page.route("http://hub.test/**", async (route) => {
      if (new URL(route.request().url()).pathname === "/") {
        await route.fulfill({ contentType: "text/html", body: "<sonoff-device-hub></sonoff-device-hub>" });
      } else {
        imports += 1;
        await route.fulfill({
          contentType: "text/javascript",
          body: `customElements.define("${tag}", class extends HTMLElement {
            connectedCallback() {
              this.append(document.createElement("input"));
            }
          });`,
        });
      }
    });
    await page.goto("http://hub.test/");
    await page.addScriptTag({ path: panelPath, type: "module" });
    await page.evaluate((digest) => {
      const host = document.querySelector("sonoff-device-hub");
      const state = { mountId: "1".repeat(32), calls: [] };
      window.mountTest = state;
      const connection = Object.assign(new EventTarget(), {
        connected: true,
        subscribeEvents: async (listener) => {
          state.changed = listener;
          return async () => {};
        },
      });
      host.hass = { connection, callWS: async (message) => {
        switch (message.type) {
          case "sonoff_device_hub/get_status":
            return { api_version: 1, app_version: "0.1.1", readiness: "ready",
              capabilities: ["status", "catalog", "discovery", "diagnostics"] };
          case "sonoff_device_hub/get_catalog_status":
            return { revision: 1, freshness: "fresh", outcome: "updated",
              last_checked_at: null, generated_at: null, safe_error: null };
          case "sonoff_device_hub/get_device_panel":
            return { panel: { revision: digest, device_id: "test-valve", command_scope: "zbl_schedule", mount_id: state.mountId } };
          case "sonoff_device_hub/zbl_schedule/read":
            state.calls.push(message);
            return {};
          default:
            return { items: [], next_cursor: null, inventory_revision: "fixture", catalog_revision: 1 };
        }
      } };
    }, revision);
    await page.getByRole("button", { name: "Device Panels" }).click();
    const editor = page.locator(tag);
    await editor.locator("input").fill("unsaved draft");

    const observed = await editor.evaluate(async (oldEditor) => {
      const host = document.querySelector("sonoff-device-hub");
      const state = window.mountTest;
      state.mountId = "2".repeat(32);
      // The browser's first response already describes the replacement, so it never sees a null mount.
      await state.changed();
      await host.updateComplete;
      await new Promise(requestAnimationFrame);
      let staleRejected = false;
      try {
        await oldEditor.context.invoke("read", { group: 0 });
      } catch {
        staleRejected = true;
      }
      const replacement = host.shadowRoot.querySelector(oldEditor.localName);
      if (replacement !== oldEditor) await replacement?.context.invoke("read", { group: 1 });
      return { disconnected: !oldEditor.isConnected, staleRejected,
        draft: replacement?.querySelector("input")?.value, calls: state.calls.map((call) => call.group) };
    });
    assert.deepEqual(observed, {
      disconnected: true, staleRejected: true, draft: "", calls: [1],
    });
    assert.equal(imports, 1, "same asset digest should reuse the module");
  } finally {
    await browser.close();
  }
});
