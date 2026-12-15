import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { landscape } from "./land.js";
const map = JSON.parse(
  await readFile(new URL("terrain.json", import.meta.url)),
);
const levels = landscape(map);
await levels.unpack();
for (let week = 0; week < 53; week++) {
  const x = -10.64 + week * 0.41;
  let z = 13;
  while (z > -13 && levels.h(x, z) < 0.012) z -= 0.022;
  for (const k of [0, 1, 2])
    assert(levels.h(x, z, k) > 0, "Cabin no longer on land: " + week + " " + k);
}
for (let j = 0; j < 192; j += 13)
  for (let i = 0; i < 192; i += 7) {
    const x = 28 * (i / 192 - 0.5),
      z = 28 * (j / 192 - 0.5);
    for (const k of [1, 2])
      assert(Math.abs(levels.h(x, z) - levels.h(x, z, k)) < 1e-6);
  }
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: 840 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.goto(new URL("../index.html", import.meta.url).href);
    const lod = (n) =>
      page.waitForSelector('canvas[data-lod="' + n + '"]', { timeout: 15000 });
    await lod(0);
    if (width > 740) {
      for (let i = 0; i < 3; i++) await page.locator("#plus").click();
    } else {
      await page.mouse.move(width / 2, 420);
      await page.mouse.wheel(0, -1600);
    }
    await lod(1);
    if (width > 740) {
      for (let i = 0; i < 3; i++) await page.locator("#plus").click();
    } else {
      await page.mouse.move(width / 2, 420);
      await page.mouse.wheel(0, -1600);
    }
    await lod(2);
    await page.locator("#styles button").nth(1).click();
    await page.locator("#reset").click();
    await lod(0);
    await page.locator("#demo").click();
    await page.locator("#visit").click();
    await lod(2);
    await page.locator("#styles button").last().click();
    if (process.env.SHOTS)
      await page.screenshot({
        path: process.env.SHOTS + "/near" + width + ".png",
      });
    await page.locator("#reset").click();
    await lod(0);
    assert(
      await page.evaluate(() => document.body.scrollWidth <= window.innerWidth),
    );
    assert.deepEqual(errors, []);
    await page.close();
    console.log(width, "px: all levels, cabin, themes and reset OK");
  }
} finally {
  await browser.close();
}
