import { chromium } from "playwright-core";
import { bundle } from "./build.mjs";
import { mkdirSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { validate, timeline, presets } from "./trinity-art.mjs";
for (let p of presets) {
  assert.deepEqual(validate(p), p);
  assert(!timeline(p.strike + 0.2, p).hit);
  assert.throws(() => validate({ ...p, strike: -1 }));
}
const dir = process.argv[2],
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--mute-audio", "--enable-unsafe-swiftshader"],
  });
try {
  const p = await browser.newPage({
      offline: true,
      viewport: { width: 1366, height: 930 },
    }),
    errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.setContent(await bundle("trinity"));
  assert.deepEqual(errors, []);
  if (dir) {
    mkdirSync(dir, { recursive: true });
    await p.screenshot({ path: dir + "/preview.png", fullPage: true });
  }
  async function download(id) {
    const promise = p.waitForEvent("download");
    await p.click("#" + id);
    const d = await promise;
    assert.equal(await d.failure(), null);
    if (dir) await d.saveAs(dir + "/" + d.suggestedFilename());
    return await d.path();
  }
  for (let [i, v] of presets.entries()) {
    await p.locator("#names button").nth(i).click();
    if (dir)
      await p
        .locator("#view")
        .screenshot({ path: dir + "/" + v.style + ".png" });
    const json = await download("save");
    assert.deepEqual(JSON.parse(readFileSync(json)), v);
    await p.click("#review");
    const stats = JSON.parse(readFileSync(await download("export")));
    assert.equal(stats.samples.length, 3);
    assert(stats.samples.every((s) => s.mean > 0 && s.mean < 0.95));
    console.log(v.style, stats.samples);
    await p.locator("#spread").fill(".7");
    await p.setInputFiles("#file", json);
    await p.waitForFunction(
      (x) => Number(document.getElementById("spread").value) === x,
      v.spread,
    );
  }
  const actual = await p.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    function snap(t) {
      $("seek").value = t;
      $("seek").dispatchEvent(new Event("input"));
      return $("view").toDataURL();
    }
    const toggles = [...$("layers").children].map((b, i) => {
      let t = i === 4 ? 935 : 1320,
        a = snap(t);
      b.click();
      const diff = a !== snap(t);
      b.click();
      return diff;
    });
    let base = snap(1400);
    $("hit").click();
    const miss = snap(1400);
    $("hit").click();
    return [
      toggles,
      base !== miss,
      base === snap(1400),
      $("view").getContext("webgl2").getError(),
    ];
  });
  console.log(actual);
  assert.deepEqual(actual, [Array(6).fill(true), true, true, 0]);
  const masks = new Set();
  let lastPNG;
  for (let name of ["wing", "tail", "petal", "feather", "flame", "spark"]) {
    await p.selectOption("#mask", name);
    lastPNG = await download("png");
    masks.add(readFileSync(lastPNG).toString("base64"));
  }
  assert.equal(masks.size, 6);
  const pad = () =>
    p.evaluate(() => document.querySelector("#pad").toDataURL());
  let a = await pad();
  await p.locator("#pad").click({ position: { x: 14, y: 7 } });
  assert.notEqual(a, await pad());
  await p.click("#undo");
  assert.equal(a, await pad());
  await p.setInputFiles("#asset", {
    name: "spark.png",
    mimeType: "image/png",
    buffer: readFileSync(lastPNG),
  });
  await p.waitForFunction(
    () => document.getElementById("stamp").textContent === "Đã nạp PNG.",
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.check("#lock");
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  if (dir) await p.screenshot({ path: dir + "/mobile.png", fullPage: true });
  await p.click("#bench");
  const stats = JSON.parse(readFileSync(await download("export")));
  assert.equal(stats.times.length, 30);
  console.log(stats.median, stats.p95);
  await p.selectOption("#speed", "1");
  await p.click("#play");
  await p.waitForFunction(
    () => document.querySelector("#seek").value === "3800",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
