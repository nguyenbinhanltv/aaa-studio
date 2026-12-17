import { chromium } from "playwright-core";
import { gallery } from "./gallery-build.mjs";
import { join } from "node:path";
import assert from "node:assert/strict";
const html = await gallery();
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--mute-audio", "--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 980, height: 510 },
    offline: true,
  });
  let errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message.slice(0, 200));
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.error(m.text().slice(0, 300));
    }
  });
  await p.setContent(html);
  const ids = await p
    .locator("nav button")
    .evaluateAll((bs) => bs.map((b) => b.id));
  assert.equal(new Set(ids).size, 98);
  await p.fill("#search", "impact-frame");
  assert.equal(await p.locator("nav button:visible").count(), 2);
  await p.fill("#search", "");
  await p.selectOption("#category", "screen");
  assert.equal(await p.locator("nav button:visible").count(), 2);
  await p.selectOption("#category", "");
  for (const id of ids) {
    const result = await p.evaluate((id) => {
      const el = document.getElementById(id),
        time = document.getElementById("time");
      el.click();
      document.getElementById("grid").checked = id !== "comic-ink-arcs";
      document.getElementById("replay").click();
      const t = time.value;
      const gl = document.querySelector("canvas").getContext("webgl2");
      function seek(value) {
        time.value = value;
        time.dispatchEvent(new Event("input"));
        return gl.getError();
      }
      const codes = [
        seek(0),
        seek(Number(time.max) * 0.36),
        seek(Number(time.max) * 0.94),
        seek(time.max),
        seek(t),
      ];
      const pixels = new Uint8Array(
        gl.drawingBufferWidth * gl.drawingBufferHeight * 4,
      );
      gl.readPixels(
        0,
        0,
        gl.drawingBufferWidth,
        gl.drawingBufferHeight,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        pixels,
      );
      let bright = 0;
      for (let i = 0; i < pixels.length; i += 4)
        if (
          id === "comic-ink-arcs"
            ? pixels[i] < 100
            : Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) > 99
        )
          bright++;
      return {
        t,
        bright,
        codes,
        stats: document.getElementById("info").textContent,
      };
    }, id);
    console.log(id, JSON.stringify(result));
    if (result.codes.some(Boolean) || !result.bright) errors.push(id);
    if (process.argv[2])
      await p.screenshot({ path: join(process.argv[2], id + ".png") });
  }
  await p.setViewportSize({ width: 390, height: 780 });
  await p.locator("#watercolor-rose").click();
  await p.locator("#replay").click();
  await p.waitForFunction(
    () => Number(document.querySelector("#time").value) > 0.02,
  );
  await p.locator("#play").click();
  await p.locator("#mono").check();
  await p.locator("#home").click();
  await p.locator("#thousand-slashes").click();
  if (process.argv[2])
    await p.screenshot({ path: join(process.argv[2], "mobile.png") });
  assert.equal(errors.length, 0, errors.map((e) => e.slice(0, 120)).join("; "));
} finally {
  await browser.close();
}
