import { chromium } from "playwright-core";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from "node:fs";
import { studio, tabs } from "./studio-build.mjs";
import { budget, validate, adaptPalette, recipes } from "./prism.mjs";
import { mkdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
for (let n = 1; n < 8; n++)
  for (let m of [0, 1, 31, 1000, 1400])
    assert.equal(
      budget(n, m).reduce((a, b) => a + b),
      m,
    );
assert.throws(() => validate({ ...recipes[0], seed: -1 }));
let temp;
for (const source of [
  { style: "fire", tint: "#ff1023", accent: "#11de34" },
  { id: "jade", tint: "#ff1023", edge: "#fff2bf" },
  { source: "storm", color: "#ff1023" },
])
  assert.equal(adaptPalette(source).tone, "#ff1023");
assert.throws(() => adaptPalette({ style: "fire", tint: "invalid" }));
const dir = process.argv[2],
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--mute-audio", "--enable-unsafe-swiftshader"],
  });
try {
  const p = await browser.newPage({
      offline: true,
      viewport: { width: 1480, height: 965 },
    }),
    errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  if (process.argv[3]) await p.goto(pathToFileURL(process.argv[3]).href);
  else {
    temp = mkdtempSync(join(tmpdir(), "vesper-"));
    let path = join(temp, "studio.html");
    writeFileSync(path, await studio());
    await p.goto(pathToFileURL(path).href);
  }
  assert.deepEqual(errors, []);
  const f = p.frameLocator("iframe[data-lab=prism]");
  await f
    .locator("#stats")
    .filter({ hasText: "hạt" })
    .waitFor({ timeout: 6000 })
    .catch(() => assert.fail(errors.join("\n") || "missing stats"));
  if (dir) {
    mkdirSync(dir, { recursive: true });
    await p.screenshot({ path: dir + "/preview.png", fullPage: true });
  }
  const probe = await f.locator("#view").evaluate((c) => {
    const $ = (id) => document.getElementById(id);
    function snap(t) {
      $("seek").value = t;
      $("seek").dispatchEvent(new Event("input"));
      return c.toDataURL();
    }
    const changes = [...$("layers").children].map((b, i) => {
      let a = snap(1580);
      b.click();
      let ok = snap(1580) !== a;
      b.click();
      return ok;
    });
    const variants = new Set(
      [...$("themes").children].map((b) => {
        b.click();
        return snap(1100);
      }),
    );
    $("themes").firstChild.click();
    return [changes, variants.size, c.getContext("webgl2").getError()];
  });
  console.log(probe);
  assert.deepEqual(errors, []);
  assert.deepEqual(probe, [Array(6).fill(true), 3, 0]);
  await f.locator("#count").selectOption("7");
  await f.locator("#seek").fill("1640");
  console.log(await f.locator("#stats").textContent());
  if (dir) await f.locator("#view").screenshot({ path: dir + "/seven.png" });
  await f.locator("#count").selectOption("1");
  async function download(id) {
    const a = p.waitForEvent("download");
    await f.locator("#" + id).click();
    const d = await a;
    assert.equal(await d.failure(), null);
    if (dir) await d.saveAs(dir + "/" + d.suggestedFilename());
    return await d.path();
  }
  const ink = await download("ink");
  await download("texture");
  await f
    .locator("#image")
    .setInputFiles({
      name: "slash.png",
      mimeType: "image/png",
      buffer: readFileSync(ink),
    });
  await f
    .locator("#msg")
    .filter({ hasText: "Đã nạp mặt nạ" })
    .waitFor({ timeout: 5000 });
  const pad = f.locator("#mask"),
    get = () => pad.evaluate((c) => c.toDataURL());
  const orig = await get();
  await pad.click({ position: { x: 14, y: 7 } });
  assert.notEqual(orig, await get());
  await f.locator("#undo").click();
  assert.equal(await get(), orig);
  for (let i = 0; i < 3; i++) {
    await f.locator("#themes button").nth(i).click();
    await f.locator("#add").click();
    if (dir)
      await f
        .locator("#view")
        .screenshot({ path: dir + "/theme" + i + ".png" });
  }
  const json = await download("export");
  assert.equal(JSON.parse(readFileSync(json)).items.length, 3);
  await f
    .locator("#file")
    .setInputFiles({
      name: "fire.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({ style: "fire", tint: "#ff1023", accent: "#11de34" }),
      ),
    });
  await f
    .locator("#msg")
    .filter({ hasText: "Đã chuyển màu" })
    .waitFor({ timeout: 5000 });
  assert.equal(await f.locator("#tone").inputValue(), "#ff1023");
  await f.locator("#file").setInputFiles(json);
  await f
    .locator("#msg")
    .filter({ hasText: "Đã nạp" })
    .waitFor({ timeout: 5000 });
  await p.fill("#search", "tan bien");
  assert(await p.locator("button[data-id=prism]").isVisible());
  await p.fill("#search", "");
  for (let [id] of tabs.slice(1)) {
    await p.locator("button[data-id=" + id + "]").click();
    let frame = p.frameLocator("iframe[data-lab=" + id + "]");
    await frame
      .locator("canvas")
      .first()
      .waitFor({ state: "attached", timeout: 10000 })
      .catch(() => assert.fail(id + " " + errors.join("\n")));
    await frame
      .locator("body")
      .evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r(1))),
          ),
      );
    console.log(id);
    assert.deepEqual(errors, []);
  }
  await p.locator("button[data-id=prism]").click();
  assert.equal(await f.locator("#shelf option").count(), 7);
  await p.setViewportSize({ width: 390, height: 844 });
  assert(
    await f
      .locator("body")
      .evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await f.locator("#export").scrollIntoViewIfNeeded();
  assert(await f.locator("#msg").evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
  await p.evaluate(() => window.scrollTo(0,0));
  await p.waitForFunction(() => window.scrollY === 0);
  if (dir) await p.screenshot({ path: dir + "/mobile.png", fullPage: true });
  await f.locator("#rate").selectOption("1");
  await f.locator("#play").click();
  await f
    .locator("#time")
    .filter({ hasText: "3000 ms" })
    .waitFor({ timeout: 12000 });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  if (temp) {
    unlinkSync(join(temp, "studio.html"));
    rmdirSync(temp);
  }
}
