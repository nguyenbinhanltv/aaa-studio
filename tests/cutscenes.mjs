// The four boss-fight cutscenes, end to end:  npm run build && node tests/cutscenes.mjs
// Plays each one through and skips each one mid-way, checks what they leave behind
// (phase, health, victory card, control handed back), then reaches the real
// triggers (half health, vibration break + F, the killing blow) with ?hp= / ?vib=.
//   SHOTS=dir   also film every sequence into dir (frame times are then not judged)
//   TRACE=1     list the Skia/Dawn pipelines Chrome compiled during the run
import { chromium } from "playwright-core";
import { preview } from "vite";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const server = await preview({ build: { outDir: process.env.DIST || "dist" }, preview: { host: "127.0.0.1", port: 4187 } });
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
});
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const errors = [];
async function open(query = "") {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("response", (r) => {
    if (!r.ok() && r.status() >= 400) errors.push(r.url());
  });
  // studio-1: the cutscene keys and buttons live in the studio.
  await page.goto(server.resolvedUrls.local[0] + (query ? query + "&studio" : "?studio"));
  await page.waitForSelector("canvas[data-ready]");
  // Frame times, tagged with the sequence on screen.
  await page.evaluate(() => {
    window.frames = [];
    let prev = performance.now();
    const canvas = document.querySelector("canvas");
    function update(now) {
      window.frames.push([now - prev, canvas.dataset.scene || "play"]);
      prev = now;
      requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
  });
  const key = (k) => page.keyboard.press(k),
    delay = (t) => page.waitForTimeout(t),
    data = (k) =>
      page.evaluate((k) => document.querySelector("canvas").dataset[k], k),
    cinematic = async () => !!(await page.locator("#hud.cinematic").count()),
    scene = (name, timeout = 3000) =>
      page.waitForFunction(
        (n) => document.querySelector("canvas").dataset.scene === n,
        name,
        { timeout },
      ),
    // Rin04's skill strikes where she stands, within 3 m; the fight starts 5 m from the construct. A second of
    // running (3 m/s) puts her 2 m away. (The 08G skill dashed in from anywhere.)
    approach = async () => {
      // Locked on, forward is towards the construct wherever a sequence left the camera.
      if (!(await page.locator("#lock").isVisible())) {
        await key("Tab");
        await delay(400);
      }
      await page.keyboard.down("w");
      await delay(1000);
      await page.keyboard.up("w");
      await delay(200);
    },
    // Control is back: the HUD has returned.
    returned = (timeout = 9000) =>
      page.waitForFunction(
        () => !document.querySelector("#hud.cinematic"),
        null,
        { timeout },
      ),
    life = () =>
      page.evaluate(() =>
        Number(
          document.querySelector("#life").style.transform.match(/[\d.]+/)[0],
        ),
      );
  const taken = {};
  // Film `seconds` of whatever is on screen, one frame every `every` ms.
  async function film(name, seconds, every = 180) {
    if (!SHOTS) return delay(seconds * 1000);
    const until = Date.now() + seconds * 1000;
    while (Date.now() < until) {
      const t0 = Date.now();
      await page.screenshot({
        path: `${SHOTS}/${name}_${String((taken[name] = (taken[name] ?? -1) + 1)).padStart(2, "0")}.jpg`,
        quality: 80,
      });
      await delay(Math.max(0, every - (Date.now() - t0)));
    }
  }
  return { page, key, delay, data, cinematic, scene, returned, life, film, approach };
}
try {
  // ---- 1. previews: play through, then skip ---------------------------------
  let g = await open();
  if (process.env.TRACE)
    await browser.startTracing(g.page, {
      categories: ["disabled-by-default-skia.shaders", "gpu.dawn"],
    });
  // The fight opens on the intro.
  await g.scene("intro");
  assert(await g.cinematic(), "intro hides the HUD");
  await g.page.waitForSelector("#title.on", { timeout: 4000 });
  await g.film("intro", 2.3);
  await g.returned();
  assert.equal(await g.page.locator("#title.on").count(), 0);
  assert.equal(await g.data("phase"), "1");
  // Rin can act again.
  await g.delay(300);
  await g.page.mouse.click(680, 380);
  await g.delay(500);

  // B replays it from the top.
  await g.key("b");
  await g.scene("intro");
  await g.film("opening", 4.4);
  await g.returned();

  // Phase 2, played through.
  await g.page.click('[data-scene="phase2"]');
  await g.scene("phase2");
  assert(await g.cinematic());
  await g.film("phase2", 4.1);
  await g.returned();
  assert.equal(
    await g.data("phase"),
    "2",
    "phase two holds after the sequence",
  );
  await g.film("eclipse", 0.7, 300);

  // Reset goes back to phase one through the intro; skip it.
  await g.key("x");
  await g.scene("intro");
  await g.delay(500);
  await g.key("Escape");
  await g.returned(700);
  assert.equal(await g.data("phase"), "1", "reset returns to phase one");
  // Phase 2 skipped before the shockwave still lands in phase two.
  await g.key("Shift+2");
  await g.scene("phase2");
  await g.delay(700);
  await g.key("Space");
  await g.returned(700);
  assert.equal(await g.data("phase"), "2", "a skipped phase two still applies");

  // Clash finisher: too short to skip, deals execution damage.
  const before = await g.life();
  await g.page.click('[data-scene="clash"]');
  await g.scene("clash");
  await g.key("Space");
  await g.film("clash", 0.7, 120);
  assert(await g.cinematic(), "the finisher cannot be skipped");
  await g.film("clash", 1.3, 120);
  await g.returned();
  const after = await g.life();
  assert(after < before - 0.1, `execution damage: ${before} -> ${after}`);

  // Victory, played through: the card appears and Rematch restarts the fight.
  await g.delay(2600);
  await g.page.click('[data-scene="victory"]');
  await g.scene("victory");
  await g.film("victory", 3.2);
  await g.page.waitForSelector("#victory.on", { timeout: 3000 });
  await g.delay(1500);
  await g.film("card", 0.3, 300);
  assert.equal(await g.data("won"), "true");
  assert(await g.cinematic(), "the HUD stays down under the victory card");
  await g.page.click("#rematch");
  await g.scene("intro");
  assert.equal(await g.page.locator("#victory.on").count(), 0);
  assert.equal(await g.data("won"), "false");
  assert.equal(await g.data("phase"), "1");
  await g.delay(400);
  await g.key("Space");
  await g.returned(700);
  assert.equal(await g.life(), 1, "rematch restores the construct");

  // Victory, skipped: the card is up at once, and Enter rematches.
  await g.key("4");
  await g.scene("victory");
  await g.delay(700);
  await g.key("Space");
  await g.page.waitForSelector("#victory.on", { timeout: 700 });
  await g.delay(900);
  await g.key("Enter");
  await g.scene("intro");
  await g.delay(300);
  await g.key("Space");
  await g.returned(700);

  const report = await g.page.evaluate(() => {
    const by = {};
    for (const [ms, tag] of window.frames.slice(5)) (by[tag] ??= []).push(ms);
    const out = {};
    for (const [tag, d] of Object.entries(by)) {
      d.sort((a, b) => a - b);
      out[tag] = {
        frames: d.length,
        fps: Math.round((1000 * d.length) / d.reduce((a, b) => a + b)),
        p99: +d[Math.floor(d.length * 0.99)].toFixed(1),
        worst: +d.at(-1).toFixed(1),
        over20: d.filter((t) => t > 20).length,
      };
    }
    return out;
  });
  console.table(report);
  if (process.env.TRACE) {
    const { traceEvents } = JSON.parse(
      (await browser.stopTracing()).toString(),
    );
    const t0 = Math.min(...traceEvents.filter((e) => e.ts).map((e) => e.ts));
    for (const e of traceEvents.filter((e) =>
      e.name.startsWith("CreatePipeline"),
    ))
      console.log(
        `${((e.ts - t0) / 1e6).toFixed(2)} s  ${((e.dur || 0) / 1000).toFixed(1)} ms  ${e.args?.label ?? ""}`,
      );
  }
  if (!SHOTS)
    for (const [tag, r] of Object.entries(report))
      assert(r.worst < 50, `${tag}: a ${r.worst} ms frame`);
  await g.page.close();

  // ---- 2. the real triggers --------------------------------------------------
  // Half health: one Resonance Skill takes the construct under 50%.
  g = await open("?hp=0.515");
  await g.scene("intro");
  await g.delay(300);
  await g.key("Space");
  await g.returned(700);
  await g.delay(250);
  await g.approach();
  await g.key("e");
  await g.scene("phase2", 4000);
  await g.delay(600);
  await g.key("Space");
  await g.returned(700);
  assert.equal(await g.data("phase"), "2", "phase two triggers at half health");
  await g.page.close();

  // Vibration break opens the finisher prompt; F answers it.
  g = await open("?vib=15");
  await g.scene("intro");
  await g.delay(300);
  await g.key("Space");
  await g.returned(700);
  await g.delay(250);
  await g.approach();
  await g.key("e");
  await g.page.waitForFunction(
    () => document.querySelector("#target em").textContent.includes("FINISHER"),
    null,
    { timeout: 4000 },
  );
  await g.film("prompt", 0.2, 200);
  await g.delay(300);
  await g.key("f");
  await g.scene("clash", 2000);
  await g.returned();
  await g.page.close();

  // The killing blow rolls straight into the victory sequence. (Starting this
  // low, the first hit sets off phase two; skip it and strike again.)
  // The skill's first cut takes 1,200 of the 4,500 left and sets phase two off; its second
  // cut is in flight and does not land. The next skill, off its cooldown, takes 4,200.
  g = await open("?hp=0.045");
  await g.scene("intro");
  await g.delay(300);
  await g.key("Space");
  await g.returned(700);
  await g.delay(250);
  await g.approach();
  await g.key("e");
  await g.scene("phase2", 4000);
  await g.delay(400);
  await g.key("Space");
  await g.returned(700);
  assert((await g.life()) > 0, "hits in flight do not land during a sequence");
  await g.delay(4200);
  // The sequence put her back where the fight starts.
  await g.approach();
  await g.key("e");
  await g.scene("victory", 4000);
  await g.film("kill", 1.3, 110);
  await g.page.waitForSelector("#victory.on", { timeout: 5000 });
  await g.page.waitForSelector('canvas[data-won="true"]', { timeout: 3000 });
  await g.page.close();

  assert.deepEqual(errors, []);
  console.log("Boss cutscene test passed, no browser errors.");
} finally {
  await browser.close();
  server.httpServer.close();
}
