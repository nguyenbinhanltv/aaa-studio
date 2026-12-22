// Worst case for the VFX pools: Echo, Forte and Liberation fired on top of each
// other. Reports frame times for that window:  npm run build && node tests/stress.mjs
import { demoURL } from './lib/demo-url.mjs'
import './lib/vietnamese.mjs';
import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ build: { outDir: process.env.DIST || "dist" }, preview: { host: "127.0.0.1", port: 4183 } });
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  args: ["--mute-audio"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.goto(demoURL(server.resolvedUrls.local[0] + "?practice&teamQA"));
  await page.waitForSelector("canvas[data-ready]");
  const key = (k) => page.keyboard.press(k),
    delay = (t) => page.waitForTimeout(t);
  await delay(1500);
  await page.keyboard.down("w");
  await delay(350);
  await page.keyboard.up("w");
  await key("Tab");
  const rounds = [];
  for (let round = 0; round < 3; round++) {
    await key("x");
    await key("e");
    await delay(700);
    for (let i = 0; i < 8; i++) {
      await page.mouse.click(680, 380);
      await delay(420);
    }
    await page.waitForSelector(".skill:nth-child(4).ready", { timeout: 4000 });
    await delay(450);
    await page.evaluate(() => {
      window.ms = [];
      let prev = performance.now();
      const tick = (now) => {
        if (!window.ms) return;
        window.ms.push(now - prev);
        prev = now;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await key("q");
    await delay(120);
    await key("f");
    // Liberation as the plunge lands (it cannot interrupt the Forte itself), while
    // the Echo is still slamming.
    await delay(1050 + round * 130);
    // The Forte's last frames still refuse it, so press until it starts.
    let liberation = false;
    for (let i = 0; i < 5 && !liberation; i++) {
      await key("r");
      await delay(320);
      liberation = await page.evaluate(() => JSON.parse(document.querySelector("canvas").dataset.team || "{}").move === "liberation");
    }
    await delay(3300);
    rounds.push({ liberation });
    Object.assign(
      rounds.at(-1),
      await page.evaluate(() => {
        const d = window.ms.slice(2).sort((a, b) => a - b);
        window.ms = null;
        return {
          frames: d.length,
          p99ms: +d[Math.floor(d.length * 0.99)].toFixed(1),
          worstMs: +d.at(-1).toFixed(1),
          over17ms: d.filter((t) => t > 17).length,
        };
      }),
    );
    // Wait out the Liberation cooldown before the next round.
    await delay(16500);
  }
  console.log(JSON.stringify(rounds));
  assert.deepEqual(errors, []);
  assert(
    rounds.every((r) => r.over17ms === 0),
    "frame spike under VFX load",
  );
  console.log("VFX stress test passed.");
} finally {
  await browser.close();
  server.httpServer.close();
}
