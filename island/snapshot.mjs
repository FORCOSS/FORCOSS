import { chromium } from "playwright-core";
import { readFile } from "node:fs/promises";
const local = new URL("../index.html", import.meta.url);
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 840 },
    reducedMotion: "reduce",
  });
  const counts = JSON.parse(
    await readFile(new URL("../atlas/weeks.json", import.meta.url), "utf8"),
  );
  const errors = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.goto(local.href);
  await page.evaluate(() => document.fonts.ready);
  const expected = counts.weeks.filter((n) => n > 0).length;
  await page.waitForFunction(
    (n) =>
      document.querySelector("#stats")?.textContent.startsWith(n + " cabins"),
    expected,
    { timeout: 10000 },
  );
  if (errors.length) throw errors[0];
  await page.screenshot({ path: "island/cover.png" });
} finally {
  await browser.close();
}
