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
      window.hubTest = { connection, requests };
      panel.hass = {
        connection,
        callWS: (message) => new Promise((resolve, reject) => {
          requests.push({ message, resolve, reject });
        }),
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
      requests[2].resolve({ app_version: "0.1.0", readiness: "ready" });
    });
    await page.getByText("0.1.0", { exact: true }).waitFor();
    await page.getByText("ready", { exact: true }).waitFor();

    const count = await page.evaluate(() => {
      document.querySelector("sonoff-device-hub").remove();
      window.hubTest.connection.dispatchEvent(new Event("ready"));
      return window.hubTest.requests.length;
    });
    assert.equal(count, 3);
  } finally {
    await browser.close();
  }
});
