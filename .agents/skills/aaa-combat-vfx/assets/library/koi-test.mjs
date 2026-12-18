import { chromium } from "playwright-core";
import { bundle } from "./build.mjs";
import { mkdirSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import {
  catalog,
  validate,
  phase,
  createPool,
  eventCursor,
  markers,
} from "./koi-runtime.mjs";
import { koi, tide } from "./koi-stage.mjs";
import * as T from "three";
const pool = createPool(
  2,
  () => ({ n: 0 }),
  (o) => (o.n = 0),
  () => {},
);
let a = pool.acquire(),
  b = pool.acquire();
assert(!pool.acquire());
a.value.n = 1;
a.release();
const c = pool.acquire();
assert.equal(c.value.n, 0);
assert(!a.release());
assert.equal(pool.used, 2);
pool.dispose();
assert(!pool.acquire());
const events = eventCursor(markers);
assert.equal(events.advance(1.2).length, 2);
assert.equal(events.advance(1.2).length, 0);
assert.equal(events.advance(0.91).length, 0);
assert.equal(events.advance(1.07).length, 1);
assert.throws(() => validate({ ...catalog[0], force: 23 }));
const fish = koi();
assert.equal(fish.skeleton.bones.length, 7);
for (let i = 0; i < fish.geometry.attributes.position.count; i++) {
  const w = fish.geometry.attributes.skinWeight;
  assert(Math.abs(w.getX(i) + w.getY(i) - 1) < 1e-6);
}
const fx = tide(new T.Texture());
for (let i = 0; i < 100; i++) {
  for (const mode of ["hit", "miss", "cancel"]) {
    let q = fx.seek(1.12, catalog[0], { mode });
    assert.equal(q.active, mode === "hit" ? 1 : 0);
  }
  assert.equal(fx.seek(2.4, catalog[0], { mode: "hit" }).active, 0);
}
fx.seek(1.06, catalog[0], { mode: "hit" });
const trace = fx.root.children.find(
  (o) => o.geometry?.type === "PlaneGeometry",
);
const actual = new T.Vector3();
fx.root.getObjectByName("arm").children.at(-1).getWorldPosition(actual);
assert(actual.distanceTo(fx.origin) < 0.001);
assert(
  new T.Vector3()
    .fromBufferAttribute(trace.geometry.attributes.position, 80)
    .distanceTo(actual) < 0.001,
);
console.log("contact", actual.toArray());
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
      viewport: { width: 1350, height: 940 },
    }),
    errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.setContent(await bundle("koi"));
  assert.deepEqual(errors, []);
  if (dir) {
    mkdirSync(dir, { recursive: true });
    await p.screenshot({ path: dir + "/preview.png", fullPage: true });
  }
  async function download(id) {
    const pending = p.waitForEvent("download");
    await p.click("#" + id);
    const d = await pending;
    assert.equal(await d.failure(), null);
    if (dir) await d.saveAs(dir + "/" + d.suggestedFilename());
    return await d.path();
  }
  for (const [i, preset] of catalog.entries()) {
    await p.locator("#list button").nth(i).click();
    const json = await download("save");
    assert.deepEqual(JSON.parse(readFileSync(json)), preset);
    if (dir)
      await p
        .locator("#view")
        .screenshot({ path: dir + "/" + preset.id + ".png" });
  }
  let json = await download("save");
  await p.click("#load");
  await p.setInputFiles("#file", json);
  await p.waitForFunction(() =>
    document.querySelector("#note").textContent.startsWith("Đã nạp"),
  );
  const file = await download("png");
  await p.click("#upload");
  await p.setInputFiles("#file", {
    name: "flow.png",
    mimeType: "image/png",
    buffer: readFileSync(file),
  });
  await p.waitForFunction(() =>
    document.querySelector("#note").textContent.endsWith("flow.png"),
  );
  const result = await p.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    function snap(t) {
      $("seek").value = t;
      $("seek").dispatchEvent(new Event("input"));
      return $("view").toDataURL();
    }
    const base = snap(1130),
      changes = [...$("layers").children].map((el, i) => {
        let t = i === 3 ? 750 : 1130,
          a = snap(t);
        el.click();
        const diff = snap(t) !== a;
        el.click();
        return diff;
      });
    let modes = new Set(
      [...$("modes").children].map((el) => {
        el.click();
        return snap(1130);
      }),
    );
    $("modes").firstChild.click();
    return [
      changes,
      modes.size,
      snap(1130) === base,
      $("view").getContext("webgl2").getError(),
    ];
  });
  console.log(result);
  assert.deepEqual(result, [Array(6).fill(true), 3, true, 0]);
  const map = () =>
    p.evaluate(() => document.querySelector("#map").toDataURL());
  const initial = await map(),
    box = await p.locator("#map").boundingBox();
  await p.mouse.move(box.x + 12, box.y + 11);
  await p.mouse.down();
  await p.mouse.move(box.x + 102, box.y + 35, { steps: 4 });
  await p.mouse.up();
  assert.notEqual(initial, await map());
  await p.click("#undo");
  assert.equal(initial, await map());
  await p.fill("#find", "Hồng");
  assert.equal(await p.locator("#list button:visible").count(), 1);
  await p.fill("#find", "");
  await p.setViewportSize({ width: 390, height: 844 });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  if (dir) await p.screenshot({ path: dir + "/mobile.png", fullPage: true });
  await p.selectOption("#speed", "1");
  await p.click("#play");
  await p.waitForFunction(
    () => document.querySelector("#seek").value === "2400",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
