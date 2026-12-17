import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import assert from "node:assert/strict";
import { createEffects } from "./effects.js";
const dir = process.argv[2] || "work/rin-fx";
const fx = createEffects();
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
  await p.goto(pathToFileURL(dir + "/index.html").href);
  await p.waitForFunction(
    () =>
      window.testRin &&
      [...document.querySelectorAll("video")].every(
        (v) => v.readyState >= 2 && !v.seeking,
      ),
  );
  for (const [i, t] of [
    19.48, 23.62, 32.46, 37.51, 45.12, 63.63, 75.48, 90.47,
  ].entries()) {
    await p.evaluate((t) => window.testRin.jump(t), t);
    await p.waitForFunction(() =>
      [...document.querySelectorAll("video")].every(
        (v) => !v.seeking && v.readyState >= 2,
      ),
    );
    await p.locator("#stage").screenshot({ path: dir + "/pair" + i + ".jpg" });
    const data = await p.evaluate(() =>
      document.querySelector("canvas").toDataURL("image/png"),
    );
    fs.writeFileSync(
      dir + "/fx" + i + ".png",
      Buffer.from(data.split(",")[1], "base64"),
    );
  }
  await p.click('[data-mode="1"]');
  await p.click("#play");
  await p.waitForTimeout(500);
  await p.click("#play");
  assert(
    await p.evaluate(() => document.getElementById("ref").currentTime > 90.5),
  );
  await p.keyboard.press("ArrowLeft");
  assert.deepEqual(errors, []);
  console.log("Silent playback, scrubbing and shader checks passed");
} finally {
  await browser.close();
}
