import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { chromium } from "../../frontend/node_modules/playwright/index.mjs";

const panelPath = fileURLToPath(
  new URL("../../custom_components/sonoff_device_hub/frontend/panel.js", import.meta.url),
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
    await page.getByText("v0.1.0", { exact: true }).waitFor();
    await page.getByText("Catalog up to date", { exact: true }).waitFor();
    await page.getByRole("heading", { name: "My Devices", exact: true }).waitFor();
    await page.getByText("No eligible SONOFF devices found.", { exact: true }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Blueprints", exact: true }).count(), 0);
    assert.equal(await page.getByRole("button", { name: "ZHA Quirks", exact: true }).count(), 0);
    assert.equal(await page.getByRole("button", { name: "Device Panels", exact: true }).count(), 0);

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
    const catalogFooter = page.locator("footer[data-state=missing]");
    await catalogFooter.waitFor();
    assert.match(await catalogFooter.innerText(), /No verified catalog/);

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

test("device-first home opens a managed device detail without top-level extension tabs", async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage();
    await page.setContent("<sonoff-device-hub></sonoff-device-hub>");
    await page.addScriptTag({ path: panelPath, type: "module" });
    await page.evaluate(() => {
      const host = document.querySelector("sonoff-device-hub");
      const connection = Object.assign(new EventTarget(), { connected: true });
      host.hass = {
        connection,
        callWS: async (message) => {
          switch (message.type) {
            case "sonoff_device_hub/get_status":
              return { api_version: 1, app_version: "0.1.2", readiness: "ready",
                capabilities: ["status", "catalog", "discovery", "diagnostics"] };
            case "sonoff_device_hub/get_catalog_status":
              return { revision: 3, freshness: "fresh", outcome: "updated",
                last_checked_at: null, generated_at: null, safe_error: null };
            case "sonoff_device_hub/list_devices":
              return { items: [{
                id: "dev-1", name: "TP-WGZBA", model: "TP-WGZBA", integration: "zha",
                state: "compatible", reasons: ["supported"], compatible_count: 2, update_available: true,
              }], next_cursor: null, inventory_revision: "fixture", catalog_revision: 3 };
            case "sonoff_device_hub/list_extensions":
              if (message.device_id === "dev-1") {
                return { items: [{
                  id: "sonoff.average-temperature", name: "Remote temperature average",
                  models: ["TP-WGZBA"], publisher: "SONOFF", repository: "sonoff-device-hub-extensions",
                  test_only: false, selection: { version: null, state: "available" },
                }], next_cursor: null, inventory_revision: "fixture", catalog_revision: 3 };
              }
              return { items: [], next_cursor: null, inventory_revision: "fixture", catalog_revision: 3 };
            case "sonoff_device_hub/list_blueprint_installations":
              return { items: [] };
            case "sonoff_device_hub/get_blueprint_lifecycle":
              return { imported: false, path: null,
                source_url: "https://example.test/blueprint.yaml", remove_in_settings: true };
            case "sonoff_device_hub/get_quirk":
              return { quirk: {
                extension_id: "sonoff.tp-wgzba", installed_version: null,
                available_version: "a".repeat(40), legacy_installed: false, update_available: false,
                device_id: "dev-1", device_model: "TP-WGZBA", state: "idle",
                operation_id: null, pending_action: null,
              } };
            default:
              return { items: [], next_cursor: null, inventory_revision: "fixture", catalog_revision: 3 };
          }
        },
      };
    });
    await page.getByRole("heading", { name: "My Devices", exact: true }).waitFor();
    await page.getByText("1 devices · 1 updates available", { exact: true }).waitFor();
    await page.getByRole("button", { name: /TP-WGZBA/ }).click();
    await page.getByRole("button", { name: "← My Devices", exact: true }).waitFor();
    await page.getByRole("heading", { name: "Blueprints", exact: true }).waitFor();
    await page.getByRole("button", { name: "Import", exact: true }).waitFor();
    await page.getByRole("heading", { name: "ZHA Quirks", exact: true }).waitFor();
    await page.getByRole("button", { name: "Install", exact: true }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Uninstall", exact: true }).count(), 0);
    await page.getByRole("button", { name: "← My Devices", exact: true }).click();
    await page.getByRole("heading", { name: "My Devices", exact: true }).waitFor();
  } finally {
    await browser.close();
  }
});

test("Dashboard card lifecycle stays on the device and handles external, failed and YAML installs", async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage();
    page.on("dialog", (dialog) => dialog.accept());
    await page.setContent("<sonoff-device-hub></sonoff-device-hub>");
    await page.addScriptTag({ path: panelPath, type: "module" });
    await page.evaluate(() => {
      const panel = document.querySelector("sonoff-device-hub");
      const pageOf = (items) => ({ items, next_cursor: null, inventory_revision: "fixture", catalog_revision: 1 });
      const connection = Object.assign(new EventTarget(), { connected: true });
      const state = { card: "external", failure: true };
      window.dashboardFixture = state;
      panel.hass = {
        connection,
        callWS: async (message) => {
          switch (message.type) {
            case "sonoff_device_hub/get_status": return {
              api_version: 1, app_version: "0.2.0", readiness: "ready",
              capabilities: ["status", "catalog", "discovery", "diagnostics"],
            };
            case "sonoff_device_hub/get_catalog_status": return {
              revision: 1, freshness: "fresh", outcome: "updated", last_checked_at: null, generated_at: null, safe_error: null,
            };
            case "sonoff_device_hub/list_devices": return pageOf([{
              id: "fixture-mqtt", name: "Bedroom valve", model: "TRV-ZBL", integration: "mqtt",
              state: "compatible", reasons: [], compatible_count: 1,
            }]);
            case "sonoff_device_hub/list_dashboard_cards": return {
              items: [{
                id: "fixture-card", title: "Fixture schedule", element: "fixture-card",
                author: "Fixture author", repository: "fixture/cards", state: state.card,
                candidate_tag: state.card === "available" ? "v1" : null,
                candidate_digest: state.card === "available" ? "a".repeat(64) : null,
                installed_tag: null, previous_url: null, withdrawn: false,
                owned: state.card === "yaml_pending",
                resource_url: state.card === "yaml_pending" ? "/sonoff_device_hub_cards/fixture-card/fixture-card.js" : null,
              }],
              entity: "climate.bedroom_valve",
            };
            case "sonoff_device_hub/install_dashboard_card":
              if (state.failure) throw new Error("Fixture download failure");
              if (message.sha256 !== "a".repeat(64) || message.device_id !== "fixture-mqtt") {
                throw new Error("Lost reviewed release binding");
              }
              state.card = "yaml_pending";
              return { success: true };
            case "sonoff_device_hub/get_quirk": return { quirk: null };
            default: return pageOf([]);
          }
        },
      };
    });
    await page.getByRole("button", { name: /Bedroom valve/ }).click();
    await page.getByText("This card is already managed outside Hub.").waitFor();
    assert.equal(await page.getByRole("button", { name: "Install", exact: true }).count(), 0);
    await page.getByRole("button", { name: "← My Devices" }).click();
    await page.evaluate(() => { window.dashboardFixture.card = "available"; });
    await page.getByRole("button", { name: /Bedroom valve/ }).click();
    await page.getByRole("button", { name: "Install", exact: true }).click();
    await page.getByRole("status").getByText("The card operation could not be completed.").waitFor();
    await page.evaluate(() => { window.dashboardFixture.failure = false; });
    await page.getByRole("button", { name: "Install", exact: true }).click();
    await page.getByText(/Add this module under lovelace.resources/).waitFor();
    assert.match(await page.locator("pre").innerText(), /type: module/);
  } finally {
    await browser.close();
  }
});
