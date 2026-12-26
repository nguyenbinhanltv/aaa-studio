// Local Studio only. Import the media with node tools/studio/import-skills.mjs first.
import { demoURL } from '../../../../tests/lib/demo-url.mjs'
import assert from "node:assert/strict";
import '../../../../tests/lib/vietnamese.mjs';
import { chromium } from "playwright-core";
import { existsSync } from "node:fs";
import { createServer } from "vite";

if (!existsSync("assets/studio-skills")) {
  console.log("studio-skills: skipped, no assets/studio-skills on this machine (tools/studio/import-skills.mjs)");
  process.exit(0);
}

const server = await createServer({
  server: { host: "127.0.0.1", port: 5367, strictPort: true },
  optimizeDeps: { entries: ["index.html"] },
  cacheDir: "node_modules/.vite-studio-skills",
  logLevel: "error",
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--mute-audio"] });
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  page.on("pageerror", (error) => { console.error(error.message); errors.push(error.message); });
  page.on("response", r => { if (r.status() >= 400) console.error(r.status(), r.url()); });
  await page.addInitScript(() => localStorage.setItem("vesper_audio_mix_v1", JSON.stringify({ muted: true })));
  await page.goto(demoURL(server.resolvedUrls.local[0] + "studio?item=skill:umbra"), { waitUntil: "commit" });
  const modal = page.locator("[data-dialog='skill'][open]");
  await modal.waitFor({ timeout: 120000 });
  console.log("Studio opened");
  const playing = (frames) => page.waitForFunction((total) => {
    const v = document.querySelector("[data-dialog='skill'] video");
    return v.muted && !v.paused && v.currentTime > .04 && Math.round(v.duration * 60) === total;
  }, frames);
  await playing(1200);
  const nav = modal.locator("nav button");
  assert.equal(await nav.count(), 10);
  const frames = [348, 456, 1200, 780, 172, 122, 120, 141, 105, 120];
  for (const [i, total] of frames.entries()) {
    await nav.nth(i).click();
    await playing(total);
  }
  await modal.locator("select").selectOption(".5");
  await modal.locator("input").uncheck();
  await modal.locator('[aria-label="Frame trước"]').click();
  const video = modal.locator("video");
  const before = await video.evaluate(v => v.currentTime);
  await modal.locator('[aria-label="Frame sau"]').click();
  const state = await video.evaluate(v => [v.paused, v.loop, v.playbackRate, v.currentTime]);
  assert.deepEqual(state.slice(0, 3), [true, false, .5]);
  assert(Math.abs(state[3] - before - 1/60) < .0001);
  await page.keyboard.press("Escape");
  await modal.waitFor({ state: "hidden" });
  await page.waitForFunction(() => !document.querySelector("[data-dialog='skill'] video").hasAttribute("src"));
  // UX10: Kỹ năng VFX has no item tree; the button over its move list opens the viewer on the video shown last.
  const mine = page.locator("[data-hook='moves-head'] button", { hasText: "Skill của tôi" });
  await page.locator('[data-ui="ws:vfx"]').click();
  await mine.click();
  await playing(frames.at(-1));
  await nav.nth(1).click();
  await playing(456);
  await modal.locator("header button").click();
  await mine.click();
  await playing(456);
  assert(await video.evaluate(v => v.getBoundingClientRect().bottom <= v.nextElementSibling.nextElementSibling.getBoundingClientRect().top));
  if (process.argv[2]) {
    await video.evaluate(v => { v.pause(); v.currentTime = 3.7; });
    await page.waitForFunction(() => !document.querySelector("[data-dialog='skill'] video").seeking);
    await page.screenshot({ path: process.argv[2] });
  }
  assert.deepEqual(errors, []);
  console.log("Studio skills OK");
} finally {
  await browser?.close();
  await server.close();
}
