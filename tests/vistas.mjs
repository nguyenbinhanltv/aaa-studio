import { demoURL } from './lib/demo-url.mjs'
import './lib/vietnamese.mjs';
import { chromium } from "playwright-core";
import { preview } from "vite";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
mkdirSync("work/vistas", { recursive: true });
const server = await preview({
  build: { outDir: process.env.DIST || "dist" },
  preview: { host: "127.0.0.1", port: 4186, strictPort: true },
});
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 810 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") {
      if (errors.length < 4) console.log(m.text().slice(0, 1100));
      if (m.type() === "error") errors.push(m.text());
    }
  });
  await p.goto(demoURL(server.resolvedUrls.local[0] + "?practice"));
  await p.waitForSelector("canvas[data-ready]", { timeout: 18000 });
  const shot = async (name, ms = 700) => {
    await p.waitForTimeout(ms);
    await p.screenshot({ path: "work/vistas/" + name + ".jpg", quality: 95 });
    console.log(name, await p.locator("#fps").textContent());
  };
  await shot("gate", 2150);
  await p.keyboard.down("Alt");
  await p.mouse.move(300, 360);
  await p.keyboard.up("Alt");
  await p.keyboard.press("x");
  await p.keyboard.down("Alt");
  await p.mouse.move(928, 360, { steps: 12 });
  await p.keyboard.up("Alt");
  await shot("reverse");
  await p.keyboard.down("Alt");
  await p.mouse.move(1242, 360, { steps: 10 });
  await p.keyboard.up("Alt");
  await shot("valley");
  await p.keyboard.press("x");
  await p.keyboard.down("w");
  await p.waitForTimeout(2550);
  await p.keyboard.up("w");
  await shot("approach");
  await p.keyboard.down("Alt");
  await p.mouse.move(614, 360, { steps: 8 });
  await p.keyboard.up("Alt");
  await shot("return");
  await p.keyboard.press("x");
  await p.keyboard.press("Tab");
  await p.waitForTimeout(360);
  await p.keyboard.press("e");
  await shot("combat", 290);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.httpServer.close();
}
