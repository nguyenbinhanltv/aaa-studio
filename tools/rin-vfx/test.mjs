import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import assert from "node:assert/strict";
import { createStudy } from "./brushes.js";
const dir = process.argv[2] || "work/rin-pure";
const fx = createStudy(JSON.parse(fs.readFileSync(dir + "/motion.json")));
for (const fps of [30, 60, 120]) {
  let max = 0;
  for (let i = 13 * fps; i < 93 * fps; i++)
    max = Math.max(max, fx.update(i / fps));
  console.log(fps, max);
}
fx.dispose();
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--mute-audio", "--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 760 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const requests = [];
  p.on("request", (r) => requests.push(r.url()));
  await p.goto(pathToFileURL(dir + "/index.html").href);
  assert.equal(await p.locator("video").count(), 0);
  for (const [i, t] of [
    19.48, 23.62, 32.46, 37.51, 45.12, 63.63, 75.48, 90.47,
  ].entries()) {
    await p.evaluate((t) => window.testRin.jump(t), t);
    const data = await p.evaluate(() =>
      document.querySelector("canvas").toDataURL("image/png"),
    );
    fs.writeFileSync(
      dir + "/fx" + i + ".png",
      Buffer.from(data.split(",")[1], "base64"),
    );
  }
  assert.equal(requests.length, 1);
  const replay = await p.evaluate(() => {
    const { jump, renderer } = window.testRin;
    const sample = (t) => {
      jump(t);
      return renderer.domElement.toDataURL();
    };
    const first = sample(19.48);
    const quiet = sample(1);
    const second = sample(19.48);
    jump(90.47);
    return [
      first === second,
      quiet !== first,
      renderer.info.memory.textures,
      renderer.info.render.calls,
    ];
  });
  assert.deepEqual(replay, [true, true, 0, 2]);
  await p.click("#play");
  await p.waitForTimeout(500);
  await p.click("#play");
  assert(await p.evaluate(() => +document.getElementById("seek").value > 5430));
  await p.keyboard.press("ArrowLeft");
  assert.equal(requests.length, 1);
  assert.deepEqual(errors, []);
  console.log("Silent playback, scrubbing and shader checks passed");
} finally {
  await browser.close();
}
