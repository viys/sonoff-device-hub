import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { chromium } from "../../frontend/node_modules/playwright/index.mjs";

const panelPath = fileURLToPath(new URL(
  "../../../sonoff-device-hub-extensions/extensions/sonoff_zbl_schedule/panel.js", import.meta.url,
));
const mobileEvidence = fileURLToPath(new URL("../../build/p0-c4/panel-mobile.png", import.meta.url));

test("ZBL editor copies days and requires explicit activation before saving", async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: 375, height: 950 } });
    await page.setContent('<main style="font-family: system-ui"><sonoff-zbl-week-panel></sonoff-zbl-week-panel></main>');
    const source = await readFile(panelPath, "utf8");
    await page.addScriptTag({ content: source + "\nwindow.bindZbl = createZblControls;", type: "module" });
    const read = page.getByRole("button", { name: "Read schedule" });
    await read.waitFor();
    assert.equal(await read.isDisabled(), true);
    await page.evaluate(() => {
      const calls = [];
      window.scheduleFixture = { calls, result: "verified" };
      const panel = document.querySelector("sonoff-zbl-week-panel");
      panel.controls = window.bindZbl(async (message) => {
        calls.push(message);
        if (message.type.endsWith("/read")) {
          return { api: 1, snapshot_id: "original", group: message.group, active_group: 0,
            week: Array.from({ length: 7 }, () => [[0, 1600], [420, 2000]]) };
        }
        if (message.type.endsWith("/prepare")) {
          return { api: 1, approval_id: "preview", group: 1, requires_activation: true,
            changed_days: [1, 2, 3, 4, 5] };
        }
        return { api: 1, state: window.scheduleFixture.result };
      }, "test-valve");
    });
    const calls = () => page.evaluate(() => window.scheduleFixture.calls);
    assert.deepEqual(await calls(), []);
    await page.getByLabel("Schedule group").selectOption("1");
    await read.click();
    const firstHeat = page.getByRole("spinbutton", { name: "Setpoint (°C)" }).first();
    await firstHeat.waitFor();
    await firstHeat.fill("31");
    const review = page.getByRole("button", { name: "Review changes" });
    assert.equal(await review.isDisabled(), true);
    await firstHeat.fill("19.50");
    await page.getByRole("button", { name: "Copy day", exact: true }).click();
    await page.getByRole("button", { name: "Friday" }).click();
    assert.equal(await firstHeat.inputValue(), "19.5");
    await page.getByRole("button", { name: "Sunday" }).click();
    assert.equal(await firstHeat.inputValue(), "16");
    await page.getByRole("button", { name: "Friday" }).click();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    await page.screenshot({ path: mobileEvidence });
    assert.deepEqual(await calls(), [{ type: "sonoff_device_hub/zbl_schedule/read", device_id: "test-valve", group: 1 }]);
    await review.click();
    const save = page.getByRole("button", { name: "Save and verify" });
    await save.waitFor();
    assert.equal(await save.isDisabled(), true);
    const payload = (await calls())[1];
    assert.equal(payload.type, "sonoff_device_hub/zbl_schedule/prepare");
    assert.equal(payload.snapshot_id, "original");
    assert.equal(payload.device_id, "test-valve");
    assert.deepEqual(payload.week.map((day) => day[0][1]), [1600, 1950, 1950, 1950, 1950, 1950, 1600]);
    await page.getByRole("checkbox", { name: /Activate this group/ }).check();
    await save.click();
    await page.getByText(/The valve confirmed the saved schedule/).waitFor();
    assert.deepEqual((await calls())[2], { type: "sonoff_device_hub/zbl_schedule/approve", device_id: "test-valve",
      approval_id: "preview", activate: true });

    await page.evaluate(() => { window.scheduleFixture.result = "unconfirmed"; });
    await read.click();
    await firstHeat.fill("18.75");
    await page.getByRole("button", { name: "Discard changes" }).click();
    assert.equal(await firstHeat.inputValue(), "16");
    assert.equal(await review.isDisabled(), true);
    await firstHeat.fill("18.75");
    await review.click();
    await page.getByRole("checkbox", { name: /Activate this group/ }).check();
    await save.click();
    await page.getByText(/may have applied part of the change/).waitFor();
    assert.equal(await page.getByText(/The valve confirmed/).count(), 0);
    assert.equal(await review.isVisible(), false);
  } finally {
    await browser.close();
  }
});

test("rebinding the selected valve drops a previous pending read", async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage();
    await page.setContent("<sonoff-zbl-week-panel></sonoff-zbl-week-panel>");
    await page.addScriptTag({ path: panelPath, type: "module" });
    await page.evaluate(() => {
      const panel = document.querySelector("sonoff-zbl-week-panel");
      panel.controls = { api: 1, read: () => new Promise((resolve) => { window.resolveSchedule = resolve; }) };
    });
    await page.getByRole("button", { name: "Read schedule" }).click();
    await page.evaluate(() => {
      const panel = document.querySelector("sonoff-zbl-week-panel");
      panel.controls = undefined;
      window.resolveSchedule({ api: 1, snapshot_id: "previous", group: 0, active_group: 0,
        week: Array.from({ length: 7 }, () => [[0, 2100]]) });
    });
    await page.getByText("No compatible valve is available.").waitFor();
    assert.equal(await page.getByRole("spinbutton").count(), 0);
  } finally {
    await browser.close();
  }
});
