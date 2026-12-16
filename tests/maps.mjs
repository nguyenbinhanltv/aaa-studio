import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";

const server = await preview({ build: { outDir: process.env.DIST || "dist" }, preview: { host: "127.0.0.1", port: 4292 } });
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--mute-audio"],
  });
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" ||
      /shader error|invalid_operation/i.test(m.text())
    )
      errors.push(m.text());
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await page.goto(server.resolvedUrls.local[0] + "?story=0&teamQA&boss=fox");
  await page.waitForFunction(
    () =>
      document.querySelector("canvas[data-ready]") ||
      document.body.innerText.includes("Unable to load"),
    null,
    { timeout: 90000 },
  );
  assert.deepEqual(errors, []);
  console.log(
    await page.evaluate(() => {
      const gl = window.__qingQA.device.getContext();
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      window.latePrograms = 0;
      window.states = 0;
      window.lateShaders = 0;
      const compile = gl.compileShader;
      gl.compileShader = function (shader) {
        window.lateShaders++;
        return compile.call(this, shader);
      };
      const link = gl.linkProgram;
      gl.linkProgram = function (program) {
        window.latePrograms++;
        return link.call(this, program);
      };
      return [
        ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
        gl.drawingBufferWidth,
        gl.drawingBufferHeight,
      ];
    }),
  );
  const jump = (kind) => page.locator('[data-fox="' + kind + '"]').click();
  const phase = (stage, beat) =>
    page.waitForFunction(
      ([stage, beat]) => {
        const f = window.__qingQA.fox;
        return f.stage === stage && (!beat || f.chase.beat === beat);
      },
      [stage, beat],
      { timeout: 30000 },
    );
  const measure = async (name, ms) => {
    const stats = await page.evaluate(
      (ms) =>
        new Promise((resolve) => {
          const { device, fox } = window.__qingQA;
          const times = [],
            calls = [],
            start = performance.now();
          device.info.autoReset = false;
          device.info.reset();
          let last = 0;
          function frame(t) {
            if (last) {
              times.push(t - last);
              calls.push(device.info.render.calls);
            }
            if (fox.arena.active && window.states !== 15) {
              for (let k = 0; k < 324; k++)
                window.states |= 1 << fox.arena.grid.state(k);
            }
            last = t;
            device.info.reset();
            if (t - start < ms) return requestAnimationFrame(frame);
            device.info.autoReset = true;
            times.sort((a, b) => a - b);
            calls.sort((a, b) => a - b);
            const n = times.length,
              mean = times.reduce((s, v) => s + v, 0) / n;
            resolve({
              stage: fox.stage,
              beat: fox.chase.beat,
              fps: +(1000 / mean).toFixed(1),
              ms: +mean.toFixed(2),
              p99: +times[Math.floor(n * 0.99)].toFixed(2),
              worst: +times.at(-1).toFixed(2),
              calls: calls[n >> 1],
              links: window.latePrograms,
              width: device.domElement.width,
            });
          }
          requestAnimationFrame(frame);
        }),
      ms,
    );
    console.log(name, JSON.stringify(stats));
    assert.deepEqual(errors, []);
  };
  await phase("off");
  await measure("Torii", 2500);
  await jump("chase");
  await phase("chase", "bridge");
  await measure("Bridge", 3400);
  await page.waitForFunction(
    () => window.__qingQA.fox.chase.state().barrier === 2,
  );
  await page.keyboard.press("e");
  await page.waitForFunction(
    () => window.__qingQA.fox.chase.state().barrier === 3,
  );
  await phase("chase", "islands");
  await page.waitForTimeout(800);
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press(i === 1 ? "e" : "t");
    await page.waitForFunction(
      (k) => window.__qingQA.fox.chase.state().grapple === k,
      i,
    );
    if (!i) await measure("Grapple", 1450);
    await page.waitForFunction((k) => {
      const c = window.__qingQA.fox.chase.state();
      return c.island === k + 1 && c.grapple === -1;
    }, i);
  }
  await page.keyboard.down("w");
  await phase("colossal");
  await page.keyboard.up("w");
  await measure("Colossal", 5100);
  await measure("Grid hazards", 11400);
  await phase("lockdown");
  assert.equal(
    await page.evaluate(() => window.states),
    15,
    "did not observe all four tile states",
  );
  await measure("Duel", 3700);
  await jump("islands");
  await phase("chase", "islands");
  await jump("colossal");
  await phase("colossal");
  await jump("duel");
  await phase("lockdown");
  await jump("torii");
  await phase("off");
  await page.click("#mapQuality");
  await page.click("#mapQuality");
  await page.click("#mapBloom");
  await page.waitForFunction(
    () => window.__qingQA.device.domElement.width === 1440,
  );
  assert.equal(await page.getAttribute("#mapBloom", "aria-pressed"), "false");
  await page.click("#mapQuality");
  await page.click("#mapBloom");
  await page.waitForTimeout(320);
  console.log(
    "After jumps and toggles",
    await page.evaluate(() => ({
      links: window.latePrograms,
      width: window.__qingQA.device.domElement.width,
    })),
  );
  assert.equal(
    await page.evaluate(() => window.lateShaders + window.latePrograms),
    0,
    "unexpected shader compilation after load",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.httpServer.close();
}
