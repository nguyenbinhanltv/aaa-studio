import { bundle } from "./build.mjs";
import { chromium } from "playwright-core";
import { join } from "node:path";
import assert from "node:assert/strict";
import { spells } from "./arts.mjs";
const b = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--mute-audio", "--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    viewport: { width: 920, height: 540 },
    offline: true,
  });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.error(m.text().slice(0, 500));
    }
  });
  await p.setContent(await bundle("arts"));
  const found = [];
  for (let i = 0; i < 6; i++) {
    await p
      .locator("aside button")
      .nth(i)
      .evaluate((e) => e.click());
    const ids = await p
      .locator("nav button")
      .evaluateAll((bs) => bs.map((b) => b.id));
    for (const id of ids) {
      found.push(id);
      const metrics = await p.evaluate(
        ({ id, contact }) => {
          const $ = (s) => document.querySelector(s);
          $("#mode").value = "hit";
          document.getElementById(id).click();
          const gl = $("canvas").getContext("webgl2"),
            w = gl.drawingBufferWidth,
            h = gl.drawingBufferHeight,
            pixels = new Uint8Array(w * h * 4);
          const initial = $("#time").value;
          function frame(t, mode = "hit") {
            $("#mode").value = mode;
            $("#time").value = t;
            $("#time").dispatchEvent(new Event("input"));
            gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
            if (gl.getError()) throw Error("WebGL " + id);
            let hash = 1,
              bright = 0,
              white = 0;
            for (let k = 0; k < pixels.length; k += 4) {
              hash = Math.imul(
                hash ^
                  ((pixels[k] << 16) | (pixels[k + 1] << 8) | pixels[k + 2]),
                16777619,
              );
              if (Math.max(pixels[k], pixels[k + 1], pixels[k + 2]) > 180)
                bright++;
              if (Math.min(pixels[k], pixels[k + 1], pixels[k + 2]) > 249)
                white++;
            }
            return { hash, bright, white: white / (w * h) };
          }
          const baseline = frame(0);
          const end = frame($("#time").max),
            cancel = frame(contact, "cancel");
          const hit = frame(contact + 0.04),
            miss = frame(contact + 0.04, "miss"),
            preview = frame(initial);
          return {
            exit: baseline.hash === end.hash && cancel.hash === end.hash,
            impact: hit.hash !== miss.hash,
            ...preview,
          };
        },
        { id, contact: spells[id][2] },
      );
      console.log(
        id,
        metrics.bright,
        metrics.white.toFixed(4),
        metrics.exit,
        metrics.impact,
      );
      if (
        !metrics.exit ||
        !metrics.impact ||
        metrics.bright < 50 ||
        metrics.white > 0.12
      )
        errors.push(id);
      if (process.argv[2])
        await p.screenshot({ path: join(process.argv[2], id + ".png") });
    }
  }
  assert.equal(new Set(found).size, 14);
  await p.setViewportSize({ width: 390, height: 800 });
  await p.locator("#contact").click();
  if (process.argv[2])
    await p.screenshot({ path: join(process.argv[2], "mobile.png") });
  assert.equal(errors.length, 0, errors.join(" ").slice(0, 300));
} finally {
  await b.close();
}
