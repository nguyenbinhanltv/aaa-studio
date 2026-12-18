import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ build: { outDir: process.env.DIST || "dist" }, preview: { host: "127.0.0.1", port: 4181 } });
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  headless:true, args:["--mute-audio"],
});
try {
  const page = await browser.newPage({
    viewport: process.env.FULL_HD
      ? { width: 1920, height: 1080 }
      : { width: 1366, height: 768 },
  });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("response", (r) => {
    if (!r.ok() && r.status() >= 400) errors.push(r.url());
  });
  // Story off: the fight's automatic cutscenes have their own test (cutscenes.mjs).
  // studio-1: the smoke run uses dev keys (C, B, T, X), which live in the studio.
  await page.goto(server.resolvedUrls.local[0] + "?story=0&studio");
  await page.waitForSelector("canvas[data-ready]");
  const key = (k) => page.keyboard.press(k),
    delay = (t) => page.waitForTimeout(t);
  const waitText = (sel, txt) =>
    page.waitForFunction(
      ([s, t]) => document.querySelector(s).textContent === t,
      [sel, txt],
      { timeout: 8500 },
    );
  const shot = async (name) => {
    if (process.env.SCREENSHOTS)
      await page.screenshot({ path: "work/" + name + ".jpg", quality: 95 });
  };
  console.log(
    await page.evaluate(() => {
      const gl = document.querySelector("canvas").getContext("webgl2");
      return gl.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
      );
    }),
  );
  await delay(2200);
  await shot("arena");
  await key("m");
  await key("m");
  await key("c");
  await waitText("#theme span", "Glacio");
  await key("c");
  await key("c");
  await key("h");
  assert(await page.locator("#controls").isVisible());
  await key("h");
  await page.keyboard.down("w");
  await delay(350);
  await page.keyboard.up("w");
  await key("x");
  await key("Tab");
  await delay(90);
  assert(await page.locator("#lock").isVisible());
  // TRACE=1 lists every Skia/Dawn pipeline Chrome compiles during the run: a
  // stall that is not in the game's own code is usually one of these.
  if (process.env.TRACE)
    await browser.startTracing(page, {
      categories: ["disabled-by-default-skia.shaders", "gpu.dawn"],
    });
  await page.evaluate(() => {
    window.framesMs = [];
    window.stalls = [];
    let prev = performance.now();
    function update(now) {
      if (now - prev > 17 && window.framesMs.length)
        window.stalls.push({
          index: window.framesMs.length,
          ms: now - prev,
          notice: document.querySelector("#notice").textContent,
          skills: document.querySelector("#abilities").textContent,
        });
      window.framesMs.push(now - prev);
      prev = now;
      requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
  });
  // Boss intro: plays through, hides the HUD and hands control back; a second
  // run is skipped with Space.
  await key("b");
  await delay(400);
  assert(await page.locator("#hud.cinematic").count());
  await delay(2500);
  await shot("intro");
  await delay(2300);
  assert(!(await page.locator("#hud.cinematic").count()));
  await key("b");
  await delay(900);
  assert(await page.locator("#hud.cinematic").count());
  await key("Space");
  await delay(450);
  assert(!(await page.locator("#hud.cinematic").count()));
  await key("Tab");
  await delay(90);
  assert(await page.locator("#lock").isVisible());
  await key("e");
  await delay(240);
  await shot("rush");
  await delay(480);
  await key("q");
  // Rin04's kit fills the F gauge by 4-5 % a landed basic hit (src/rin04/kit.ts gain), so 14 clicks no longer
  // fill it as Rin 08G's 24 % did: the attacks only have to feed it, then the dev panel's Eclipse Strike fills it
  // and fires F, as the studio does.
  for (let i = 0; i < 14; i++) {
    await page.mouse.click(680, 380);
    await delay(420);
  }
  assert(await page.evaluate(() => parseFloat(document.getElementById("chargeFill").style.transform.slice(7)) > 0));
  await delay(1500);
  await page.evaluate(() => document.querySelector('[data-clip="forte"]').click());
  await delay(330);
  await shot("finisher");
  assert(!(await page.locator(".skill:nth-child(4).ready").count()));
  await delay(1380);
  await key("r");
  await delay(620);
  // Golden Eclipse plays its burst directly in the arena.
  assert(!(await page.locator("#hud.cinematic").count()));
  assert(await page.locator(".skill:nth-child(5) i").textContent());
  await shot("liberation");
  await delay(1110);
  await shot("waves");
  await delay(1970);
  assert(!(await page.locator("#hud.cinematic").count()));
  assert(await page.locator(".skill:nth-child(5) i").textContent());
  await key("x");
  await key("t");
  await waitText("#target em", "DODGE");
  await delay(590);
  await key("Shift");
  await waitText("#notice", "Perfect dodge");
  await delay(240);
  await page.mouse.click(640, 390);
  await waitText("#notice", "Dodge counter");
  await waitText("#target em", "PARRY");
  const t0 = Date.now();
  await delay(310);
  await shot("ring");
  await delay(Math.max(0, 580 - (Date.now() - t0)));
  await page.mouse.click(640, 390);
  await waitText("#notice", "Parry");
  await delay(132);
  await shot("resonance");
  console.log(
    await page.evaluate(() => {
      const d = window.framesMs.slice(1).sort((a, b) => a - b);
      return {
        frames: d.length,
        stalls: window.stalls,
        meanFps: Math.round((1000 * d.length) / d.reduce((a, b) => a + b)),
        p95ms: d[Math.floor(d.length * 0.95)],
        p99ms: d[Math.floor(d.length * 0.99)],
        worstMs: d.at(-1),
        over17ms: d.filter((t) => t > 17).length,
        over33ms: d.filter((t) => t > 33).length,
      };
    }),
  );
  if (process.env.TRACE) {
    const { traceEvents } = JSON.parse(
      (await browser.stopTracing()).toString(),
    );
    const made = traceEvents.filter((e) => e.name.startsWith("CreatePipeline"));
    const t0 = Math.min(...traceEvents.filter((e) => e.ts).map((e) => e.ts));
    for (const e of made)
      console.log(
        `${((e.ts - t0) / 1e6).toFixed(2)} s  ${((e.dur || 0) / 1000).toFixed(1)} ms  ${e.args?.label ?? ""}`,
      );
  }
  assert.deepEqual(errors, []);
  console.log("Combat smoke test passed, no browser errors.");
} finally {
  await browser.close();
  server.httpServer.close();
}
