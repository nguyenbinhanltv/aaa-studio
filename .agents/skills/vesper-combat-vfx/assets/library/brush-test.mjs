import { chromium } from "playwright-core";
import { bundle } from "./build.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const dir = process.argv[2],
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--mute-audio", "--enable-unsafe-swiftshader"],
  });
try {
  const p = await browser.newPage({
    offline: true,
    viewport: { width: 1280, height: 960 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.setContent(await bundle("brush"));
  assert.deepEqual(errors, []);
  if (dir) {
    mkdirSync(dir + "/assets", { recursive: true });
    await p.screenshot({ path: dir + "/preview.png", fullPage: true });
    const masks = await p.evaluate(() => window.exportMasks());
    assert.equal(new Set(Object.values(masks)).size, 6);
    for (const [k, url] of Object.entries(masks))
      writeFileSync(
        dir + "/assets/" + k + ".png",
        Buffer.from(url.split(",")[1], "base64"),
      );
  }
  const result = await p.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    function snap() {
      $("glow").onchange();
      return $("view").toDataURL();
    }
    const variants = new Set(
      [...$("inks").children].map((b) => {
        b.click();
        return snap();
      }),
    );
    const tiles = [...$("tiles").children].map((b) => {
      b.click();
      return (
        b.classList.contains("active") && b.querySelector("canvas").toDataURL()
      );
    });
    $("tiles").children[1].click();
    const modes = new Set(
      ["hit", "miss", "cancel"].map((v) => {
        $("state").value = v;
        return snap();
      }),
    );
    return [
      variants.size,
      new Set(tiles).size,
      tiles.every(Boolean),
      modes.size,
      $("tiles").querySelectorAll(".active").length,
    ];
  });
  assert.deepEqual(result, [4, 8, true, 3, 0]);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator("#tiles button").nth(2).click();
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log("Brush preview OK", result);
} finally {
  await browser.close();
}
