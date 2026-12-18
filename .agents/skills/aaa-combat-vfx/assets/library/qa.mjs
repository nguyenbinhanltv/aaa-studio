import { chromium } from "playwright-core";
import { bundle } from "./build.mjs";
import assert from "node:assert/strict";
import { join } from "node:path";
const browser = await chromium.launch({
  channel: process.env.VFX_BROWSER || "chrome",
  headless: true,
  args: ["--mute-audio", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") {
      console.error(m.text());
      errors.push(m.text());
    }
  });
  await page.setContent(await bundle());
  assert.deepEqual(errors, []);
  const frame = async (ms, mode = "hit", off = "") =>
    page.evaluate(
      ({ ms, mode, off }) => {
        const $ = (id) => document.getElementById(id);
        $("mode").value = mode;
        for (const el of document.querySelectorAll("aside input"))
          el.checked = el.id !== off;
        $("seek").value = ms;
        $("seek").dispatchEvent(new Event("input"));
        const canvas = document.querySelector("canvas"),
          gl = canvas.getContext("webgl2"),
          w = canvas.width,
          h = canvas.height;
        const pixels = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        let sum = 0,
          white = 0,
          changed = 0,
          hash = 2166136261;
        for (let i = 0; i < pixels.length; i += 4) {
          const y =
            0.2126 * pixels[i] +
            0.7152 * pixels[i + 1] +
            0.0722 * pixels[i + 2];
          sum += y;
          white += y > 250;
          changed += y > 65;
          hash = Math.imul(
            hash ^ ((pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2]),
            16777619,
          );
        }
        return {
          hash,
          mean: sum / (w * h),
          white: white / (w * h),
          bright: changed,
          glError: gl.getError(),
        };
      },
      { ms, mode, off },
    );
  const duel = await frame(817);
  console.log("Duel", duel);
  assert.equal(duel.glError, 0);
  if (process.argv[2])
    await page.screenshot({ path: join(process.argv[2], "eclipse.png") });
  for (const layer of ["energy", "slash", "dust", "hit", "post"])
    assert.notEqual((await frame(817, "hit", layer)).hash, duel.hash, layer);
  assert.equal(
    (await frame(817, "miss")).hash,
    (await frame(817, "hit", "hit")).hash,
  );
  assert.equal((await frame(817)).hash, duel.hash);
  assert.equal(
    (await frame(900, "cancel")).hash,
    (await frame(900, "cancel", "slash")).hash,
  );
  assert.equal((await frame(0)).hash, (await frame(2200)).hash);
  for (const ms of [520, 1100]) {
    const f = await frame(ms);
    assert.equal(f.glError, 0);
    assert(f.white < 0.1);
    if (process.argv[2])
      await page.screenshot({
        path: join(process.argv[2], "beat-" + ms + ".png"),
      });
  }
  await page.selectOption("#scene", "orbit");
  const ref = await frame(817);
  console.log(ref);
  assert.equal(ref.glError, 0);
  assert(ref.bright > 100 && ref.white < 0.12);
  if (process.argv[2])
    await page.screenshot({ path: join(process.argv[2], "vesper-lab.png") });
  for (const layer of ["energy", "slash", "dust", "hit", "post"])
    assert.notEqual((await frame(817, "hit", layer)).hash, ref.hash, layer);
  assert.equal(
    (await frame(817, "miss")).hash,
    (await frame(817, "hit", "hit")).hash,
  );
  assert.equal(
    (await frame(900, "cancel")).hash,
    (await frame(900, "cancel", "slash")).hash,
  );
  assert.equal((await frame(817)).hash, ref.hash);
  const hashes = new Set();
  for (const preset of ["0", "1", "2", "3"]) {
    await page.selectOption("#variant", preset);
    hashes.add((await frame(460)).hash);
  }
  assert.equal(hashes.size, 4);
  assert.equal((await frame(0)).hash, (await frame(2200)).hash);
  await page.setViewportSize({ width: 390, height: 800 });
  assert((await frame(860)).bright > 100);
  if (process.argv[2])
    await page.screenshot({ path: join(process.argv[2], "vesper-mobile.png") });
  await page.selectOption("#scene", "duel");
  await frame(805);
  if (process.argv[2])
    await page.screenshot({
      path: join(process.argv[2], "eclipse-mobile.png"),
    });
  assert.deepEqual(errors, []);
  console.log("WebGL2 checks passed");
} finally {
  await browser.close();
}
