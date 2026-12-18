import { chromium } from "playwright-core";
import { bundle } from "./build.mjs";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { fracture, cue } from "./bloom.mjs";
import { regalia } from "./bloom-stage.mjs";
import * as T from "three";
const debris = fracture();
debris.seek(0, false);
const first = debris.instanceMatrix.array.slice();
debris.seek(0.32, false);
assert.deepEqual(first, debris.instanceMatrix.array);
debris.seek(0.32, true);
assert.notDeepEqual(first, debris.instanceMatrix.array);
assert.equal(cue(1.4, false).burst, 0);
const fx = regalia(new T.Texture());
fx.seek(1.4);
fx.dispose();
const dir = process.argv[2],
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--mute-audio", "--enable-unsafe-swiftshader"],
  });
try {
  const p = await browser.newPage({
      offline: true,
      viewport: { width: 1320, height: 850 },
    }),
    errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.setContent(await bundle("bloom"));
  assert.deepEqual(errors, []);
  if (dir) {
    mkdirSync(dir, { recursive: true });
    await p.screenshot({ path: dir + "/preview.png", fullPage: true });
    for (let i = 0; i < 4; i++) {
      await p.locator("#elements button").nth(i).click();
      await p
        .locator("#view")
        .screenshot({
          path: dir + "/" + ["fire", "water", "ice", "wind"][i] + ".png",
        });
    }
    await p.locator("#elements button").first().click();
  }
  const result = await p.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    function snap(t = 1340) {
      $("seek").value = t;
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
    const modes = new Set(
      [...$("elements").children].map((el) => {
        el.click();
        return snap();
      }),
    );
    $("elements").firstChild.click();
    return [
      changes,
      modes.size,
      new Set([0, 700, 1130, 1500, 2250, 2800].map(snap)).size,
      base === snap(),
      $("view").getContext("webgl2").getError(),
    ];
  });
  console.log(result);
  assert.deepEqual(result, [Array(7).fill(true), 4, 6, true, 0]);
  const sample = () =>
    p.evaluate(() => document.getElementById("ink").toDataURL());
  const original = await sample();
  if (dir)
    writeFileSync(
      dir + "/mask.png",
      Buffer.from(original.split(",")[1], "base64"),
    );
  await p.locator("#ink").click({ position: { x: 12, y: 10 } });
  assert.notEqual(original, await sample());
  const downloading = p.waitForEvent("download");
  await p.click("#save");
  const png = await downloading;
  assert.equal(png.suggestedFilename(), "vesper-mask.png");
  assert.equal(await png.failure(), null);
  await p.click("#erase");
  await p.locator("#ink").click({ position: { x: 12, y: 10 } });
  assert.equal(
    await p.evaluate(
      () =>
        document
          .getElementById("ink")
          .getContext("2d")
          .getImageData(24, 20, 1, 1).data[0],
    ),
    0,
  );
  await p.click("#reset");
  assert.equal(original, await sample());
  await p.setViewportSize({ width: 390, height: 844 });
  await p.check("#reduce");
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  if (dir) await p.screenshot({ path: dir + "/mobile.png", fullPage: true });
  await p.selectOption("#rate", "1");
  await p.click("#play");
  await p.waitForFunction(
    () => document.querySelector("#seek").value === "2800",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
