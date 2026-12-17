import { chromium } from "playwright-core";
import { bundle } from "./build.mjs";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import {
  scarf,
  snapshot,
  cut,
  unpackVAT,
  shotAt,
  defaultShot,
} from "./moon-motion.mjs";
import * as T from "three";
const decoded = unpackVAT({
  pixels: [1, 0.5, 0, 0, 0.5, 1],
  channels: 3,
  width: 1,
  height: 2,
  frames: 1,
  indices: [1, 0],
  bounds: { min: [-2, 0, 1], max: [2, 4, 5] },
  flipY: true,
});
assert.deepEqual([...decoded.image.data], [2, 2, 1, 1, -2, 2, 5, 1]);
decoded.dispose();
assert.throws(() =>
  unpackVAT({
    pixels: [1, 2, 3, 4],
    width: 1,
    height: 1,
    frames: 1,
    indices: [1],
  }),
);
assert.equal(shotAt(defaultShot, 0.93)[0], 32);
assert.equal(shotAt(defaultShot, 5)[0], 37);
const cloth = scarf();
assert.deepEqual([cloth.vat.image.width, cloth.vat.image.height], [270, 48]);
cloth.seek(48 / 36);
assert.equal(cloth.material.uniforms.frame.value, 0);
assert(!cut(1.7, false).confirmed);
const obj = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial());
obj.position.x = 4;
const frozen = snapshot(obj);
obj.position.x = 0;
assert(frozen.children[0].geometry.attributes.position.getX(0) > 3);
frozen.dispose();
const dir = process.argv[2],
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--mute-audio", "--enable-unsafe-swiftshader"],
  });
try {
  const p = await browser.newPage({
      offline: true,
      viewport: { width: 1320, height: 890 },
    }),
    errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.setContent(await bundle("moon"));
  assert.deepEqual(errors, []);
  if (dir) {
    mkdirSync(dir, { recursive: true });
    await p.screenshot({ path: dir + "/preview.png", fullPage: true });
    for (let i of [0, 1, 3]) {
      await p.locator("#tools button").nth(i).click();
      await p.locator("#view").screenshot({ path: dir + "/shot" + i + ".png" });
    }
  }
  const result = await p.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    function snap(t) {
      $("seek").value = t;
      $("seek").dispatchEvent(new Event("input"));
      return $("view").toDataURL();
    }
    const base = snap(1520),
      changes = [...$("layers").children].map((el, i) => {
        const t = [1420, 1210, 1520, 1130, 1920, 1420, 1420, 1310, 1920, 910][
            i
          ],
          a = snap(t);
        el.click();
        const changed = snap(t) !== a;
        el.click();
        return changed;
      });
    const repeat = snap(1520) === base;
    $("hit").click();
    const miss = snap(1920);
    $("layers").children[4].click();
    const suppressed = miss === snap(1920);
    $("layers").children[4].click();
    $("hit").click();
    return [
      changes,
      repeat,
      suppressed,
      miss !== snap(1920),
      $("view").getContext("webgl2").getError(),
    ];
  });
  console.log(result);
  assert.deepEqual(errors, []);
  assert.deepEqual(result, [Array(10).fill(true), true, true, true, 0]);
  await p.locator("#fov").fill("40");
  assert.equal(await p.locator("#angle").textContent(), "40°");
  await p.locator("#fov").fill("32");
  for (const id of ["png", "vat", "track"]) {
    const pending = p.waitForEvent("download");
    await p.click("#" + id);
    const d = await pending;
    assert.equal(await d.failure(), null);
    if (id === "track")
      assert.deepEqual(
        JSON.parse(readFileSync(await d.path(), "utf8")).keys,
        defaultShot,
      );
    if (id === "vat")
      assert.equal(
        JSON.parse(readFileSync(await d.path(), "utf8")).data.length,
        270 * 48 * 4,
      );
    if (dir) await d.saveAs(dir + "/" + d.suggestedFilename());
  }
  const mask = () =>
    p.evaluate(() => document.getElementById("paint").toDataURL());
  let a = await mask();
  await p.locator("#paint").click({ position: { x: 10, y: 8 } });
  assert.notEqual(a, await mask());
  await p.click("#reset");
  assert.equal(a, await mask());
  await p.setViewportSize({ width: 390, height: 844 });
  await p.check("#fixed");
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  if (dir) await p.screenshot({ path: dir + "/mobile.png", fullPage: true });
  await p.selectOption("#rate", "1");
  await p.click("#play");
  await p.waitForFunction(
    () => document.querySelector("#seek").value === "3200",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
