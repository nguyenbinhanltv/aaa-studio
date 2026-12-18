import { chromium } from "playwright-core";
import { bundle } from "./build.mjs";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { flow, lightning, ripple, sigil, direct } from "./tempest.mjs";
import * as T from "three";
const bolt = lightning(),
  p = flow(12),
  pass = ripple(),
  cam = new T.PerspectiveCamera(),
  ring = sigil();
p.seek(1.3);
const copy = p.instanceMatrix.array.slice();
p.seek(0.4);
p.seek(1.3);
assert.deepEqual(copy, p.instanceMatrix.array);
bolt.seek(1.3, false);
assert(!bolt.visible);
ring.seek(1.3, false);
assert.equal(ring.material.uniforms.hit.value, 0);
direct(cam, 1.3, 2);
pass.seek(1.3, cam, new T.Vector3());
assert(pass.enabled);
pass.seek(1.3, cam, new T.Vector3(200, 0, 0));
assert(!pass.enabled);
pass.dispose();
const dir = process.argv[2],
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--mute-audio", "--enable-unsafe-swiftshader"],
  });
try {
  const page = await browser.newPage({
      offline: true,
      viewport: { width: 1200, height: 870 },
    }),
    errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.setContent(await bundle("tempest"));
  assert.deepEqual(errors, []);
  if (dir) {
    mkdirSync(dir, { recursive: true });
    await page.screenshot({ path: dir + "/preview.png", fullPage: true });
  }
  const result = await page.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    function snap(ms = 1360) {
      $("seek").value = ms;
      $("seek").dispatchEvent(new Event("input"));
      return $("view").toDataURL();
    }
    const base = snap(),
      changes = [...$("layers").children].map((el) => {
        el.click();
        let diff = snap() !== base;
        el.click();
        return diff;
      });
    const phases = new Set([0, 650, 1050, 1350, 1680, 2200].map(snap));
    $("hit").click();
    let miss = snap();
    $("layers").children[2].click();
    let suppressed = miss === snap();
    $("layers").children[2].click();
    $("hit").click();
    return [
      changes,
      phases.size,
      suppressed,
      miss !== base,
      snap() === base,
      $("view").getContext("webgl2").getError(),
    ];
  });
  console.log(result);
  assert.deepEqual(result, [
    [true, true, true, true, true],
    6,
    true,
    true,
    true,
    0,
  ]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.check("#motion");
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  if (dir) await page.screenshot({ path: dir + "/mobile.png", fullPage: true });
  await page.selectOption("#speed", "1");
  await page.click("#play");
  await page.waitForFunction(
    () => document.querySelector("#seek").value === "2500",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
