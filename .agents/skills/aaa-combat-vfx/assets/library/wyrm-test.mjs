import { chromium } from "playwright-core";
import { bundle } from "./build.mjs";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { timing, compileGraph, graphDefault } from "./wyrm-art.mjs";
assert.throws(() => compileGraph({ ...graphDefault, source: "bad" }));
assert.equal(timing(2.25).frame, -1);
assert.equal(timing(2.75, true).frame, -1);
const dir = process.argv[2],
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--mute-audio", "--enable-unsafe-swiftshader"],
  });
try {
  const p = await browser.newPage({
      offline: true,
      viewport: { width: 1380, height: 915 },
    }),
    errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.setContent(await bundle("wyrm"));
  assert.deepEqual(errors, []);
  if (dir) {
    mkdirSync(dir, { recursive: true });
    await p.screenshot({ path: dir + "/preview.png", fullPage: true });
  }
  const result = await p.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    function snap(t) {
      $("seek").value = t;
      $("seek").dispatchEvent(new Event("input"));
      const c = $("view"),
        gl = c.getContext("webgl2"),
        a = new Uint8Array(c.width * c.height * 4);
      gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, a);
      return a;
    }
    function count(a, b) {
      let n = 0;
      for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 2) n++;
      return n;
    }
    const base = snap(2320),
      changes = [...$("layers").children].map((el, i) => {
        const t = [2320, 2360, 1900, 1850, 1700, 2270, 1700, 1100][i],
          a = snap(t);
        el.click();
        const changed = count(snap(t), a) > 60;
        el.click();
        return changed;
      });
    const repeat = count(base, snap(2320)) === 0;
    const unique = (images) =>
      images.every((a, i) => images.slice(i + 1).every((b) => count(a, b) > 60))
        ? images.length
        : 0;
    const frames = unique(
      [...$("tiles").children].map((el, i) => {
        el.click();
        return snap(2252 + 83.333 * i);
      }),
    );
    $("hit").click();
    let miss = snap(2320);
    $("layers").children[5].click();
    let gated = count(miss, snap(2320)) === 0;
    $("layers").children[5].click();
    $("hit").click();
    const modes = unique(
      ["veins", "rings", "storm"].map((v) => {
        $("source").value = v;
        $("source").dispatchEvent(new Event("input"));
        return snap(1760);
      }),
    );
    $("source").value = "veins";
    const mixes = unique(
      ["solo", "product", "add", "difference"].map((v) => {
        $("blend").value = v;
        $("blend").dispatchEvent(new Event("input"));
        return snap(1760);
      }),
    );
    $("blend").value = "solo";
    $("blend").dispatchEvent(new Event("input"));
    const tiers = ["low", "medium", "high"].map((v) => {
      $("quality").value = v;
      $("quality").dispatchEvent(new Event("change"));
      return $("stats").value;
    });
    return {
      changes,
      repeat,
      frames,
      gated,
      modes,
      mixes,
      tiers,
      gl: $("view").getContext("webgl2").getError(),
    };
  });
  console.log(result);
  assert.deepEqual(errors, []);
  assert.deepEqual(result.changes, Array(8).fill(true));
  assert(
    result.gated &&
      result.repeat &&
      result.frames === 6 &&
      result.modes === 3 &&
      result.mixes === 4 &&
      new Set(result.tiers).size === 3 &&
      result.gl === 0,
  );
  await p.selectOption("#source", "veins");
  await p.selectOption("#quality", "medium");
  await p.locator("#tiles button").nth(1).click();
  const pad = () =>
    p.evaluate(() => document.querySelector("#pad").toDataURL());
  const orig = await pad();
  await p.locator("#pad").click({ position: { x: 12, y: 9 } });
  assert.notEqual(orig, await pad());
  await p.click("#reset");
  assert.equal(orig, await pad());
  for (let id of ["png", "save"]) {
    const pending = p.waitForEvent("download");
    await p.click("#" + id);
    const d = await pending;
    assert.equal(await d.failure(), null);
    if (dir) await d.saveAs(dir + "/" + d.suggestedFilename());
    if (id === "save") {
      await p.selectOption("#source", "rings");
      await p.setInputFiles("#file", await d.path());
      await p.waitForFunction(
        () => document.querySelector("#source").value === "veins",
      );
    }
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.check("#lock");
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  if (dir) await p.screenshot({ path: dir + "/mobile.png", fullPage: true });
  await p.selectOption("#speed", "1");
  await p.click("#play");
  await p.waitForFunction(
    () => document.querySelector("#seek").value === "4000",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
