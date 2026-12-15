// Rin's dual-form kit, end to end: the base rotation (basic four, heavy, skill),
// the plunge that recalls all three sigil blades, the transformation, the
// Sovereign moveset, the mid-form shift, and the Skyrend finisher. Inputs go
// through the game's own input path (?formQA exposes it), and frame times are
// recorded across the whole rotation.
//   npm run build && node tests/dualform.mjs
import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
// DIST: test a build made elsewhere (vite build --outDir), when another build owns dist/.
const server = await preview({
  build: { outDir: process.env.DIST || "dist" },
  preview: { host: "127.0.0.1", port: 4189 },
});
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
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
  page.on("response", (r) => {
    if (!r.ok() && r.status() >= 400) errors.push(r.url());
  });
  await page.addInitScript(() => {
    window.__frames = [];
    window.__stalls = [];
    let last = 0;
    const loop = (now) => {
      if (last) {
        window.__frames.push(now - last);
        // Long frames, with what the page was showing when each one happened.
        if (now - last > 25)
          window.__stalls.push(
            Math.round(now - last) +
              " ms · " +
              (document.getElementById("notice")?.textContent || "-") +
              " · " +
              (document.querySelector("canvas")?.dataset.form || "").slice(
                0,
                60,
              ),
          );
      }
      last = now;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  await page.goto(server.resolvedUrls.local[0] + "?story=0&formQA");
  await page.waitForSelector("canvas[data-ready]");
  const delay = (t) => page.waitForTimeout(t),
    form = () =>
      page.evaluate(() =>
        JSON.parse(document.querySelector("canvas").dataset.form),
      ),
    press = (a) => page.evaluate((a) => window.__form.press(a), a),
    // Rin's modelled bodies (src/rinforms.ts): which one is on show, and how
    // far each ankle of that body stands from the animated rig's ankle.
    body = () =>
      page.evaluate(() => {
        const k = window.__skins;
        if (!k) return null;
        const p = k.probe(),
          worn = k.mix >= 0.5 ? p.sovereign : p.base;
        return {
          mix: k.mix,
          slip: Math.max(
            ...["LeftFoot", "RightFoot"].map((n) =>
              Math.hypot(
                worn[n][0] - p.driver[n][0],
                worn[n][2] - p.driver[n][2],
              ),
            ),
          ),
        };
      }),
    space = () => page.evaluate(() => window.__form.space()),
    click = (id) =>
      page.evaluate((id) => document.getElementById(id).click(), id),
    // Poll until the kit's state satisfies `test`, or fail with the last state.
    until = async (what, test, timeout = 4000) => {
      const t0 = Date.now();
      let s;
      while (Date.now() - t0 < timeout) {
        s = await form();
        if (test(s)) return s;
        await delay(25);
      }
      assert.fail(what + ": " + JSON.stringify(s));
    },
    shot = async (name) => {
      if (process.env.SCREENSHOTS)
        await page.screenshot({
          path: "work/form-" + name + ".jpg",
          quality: 92,
        });
    };

  let s = await form();
  assert.equal(s.palette, "Azure Tempest", "Azure Tempest is the default");
  assert.equal(await page.locator("#hud.dual #formHud").count(), 1);
  // V toggles the walk: its own clip, until V is pressed again.
  await page.keyboard.press("v");
  await page.keyboard.down("w");
  await until("walk", (s) => s.state === "Walk" && s.pose === "Walk");
  await delay(500);
  assert.equal((await form()).state, "Walk", "she keeps walking");
  await page.keyboard.press("v");
  await until("run again", (s) => s.state === "Run_Loop");
  await page.keyboard.up("w");
  await until("at rest", (s) => s.state === "Idle_Graceful");
  // Close the distance, then drop the page's recorded frames: loading is over.
  await page.keyboard.down("w");
  await delay(700);
  await page.keyboard.up("w");
  await page.evaluate(
    () => (window.__frames.length = window.__stalls.length = 0),
  );

  // Base form. Basic four: one Gale Scar stack and the Vow blade.
  for (let i = 0; i < 4; i++) {
    await press("attack");
    await delay(520);
  }
  s = await until("basic four", (s) => s.blades[0] === 1 && s.scars === 1);
  assert.equal(await page.locator("#scar.on").textContent(), "GALE SCAR ×1");
  // Heavy: twenty stamina and the Rift blade.
  await press("F");
  s = await until("heavy", (s) => s.blades[1] === 1);
  assert(s.sta <= 85 && s.sta >= 78, "heavy costs 20 STA: " + s.sta);
  await delay(600);
  // Skill: two more stacks, the Tide blade, a fourteen second cooldown.
  await press("E");
  // In reach it is the kit's own two-beat clip, not the classic dash.
  await until("skill clip", (s) => s.state === "Katana_Skill");
  s = await until("skill", (s) => s.blades[2] === 1 && s.scars === 3);
  assert.equal(await page.locator("#formHud .sigils i.up").count(), 3);
  const cooldown = Number(
    await page
      .locator(".skill:nth-child(3)")
      .textContent()
      .then((t) => t.match(/[\d.]+/)?.[0]),
  );
  assert(cooldown > 12 && cooldown <= 14, "skill cooldown " + cooldown);
  await shot("blades");
  await delay(700);
  // Plunge from the air: all three blades recalled, all three buffs held.
  await space();
  await until("airborne", (s) => s.alt > 0.8);
  await press("attack");
  s = await until(
    "plunge recall",
    (s) =>
      s.buffs.join() === "1,1,1" && s.blades.join() === "0,0,0" && s.alt === 0,
  );
  assert.equal(
    await page.locator("#formHud .buffs").textContent(),
    "Covenant · Sunder · Stillwater",
  );
  await delay(600);
  const bodies = await body();
  if (bodies) {
    assert.equal(bodies.mix, 0, "the base body is on show");
    assert(
      bodies.slip < 0.004,
      "its ankles stand over the rig's: " + bodies.slip,
    );
  }
  // The transformation needs a full bar.
  await press("R");
  assert.equal((await form()).form, 0, "no transformation without energy");
  await click("kitEnergy");
  await press("R");
  s = await until("transform", (s) => s.form === 1 && s.stature > 1.17);
  assert.equal(s.hp, 6000, "the form costs her down to half health");
  assert.equal(s.zeal, 0);
  assert(s.left > 8.5 && s.left <= 12); // vfx-r52: she grows under the white star (0.5 s in); vfx-r47 allowed for 2.66 s
  await until("she hovers", (s) => Math.abs(s.alt - 0.16) < 0.02);
  // Wait until the transformation sequence is over: vfx-r55 (she grows at 0.5 s since r52, mid-sequence, and input waits for its end)
  await page.waitForSelector("#hud:not(.cinematic)", { timeout: 5000 });
  if (bodies) {
    await delay(500);
    const b = await body();
    assert.equal(b.mix, 1, "the Sovereign body is on show");
    assert(b.slip < 0.004, "its ankles stand over the rig's: " + b.slip);
  }
  await shot("sovereign");
  // Sovereign basic chain: five stages; four raises the dome, five spends a stack.
  const scars = s.scars;
  // Each stage is its own clip now: the third has two cuts, the fourth hangs
  // overhead before it comes down.
  for (let i = 0; i < 5; i++) {
    await press("attack");
    if (i === 3) await until("Stillwater dome", (s) => s.stasis === 1);
    await delay([620, 640, 900, 420, 760][i]);
  }
  s = await form();
  assert(s.zeal >= 60, "the chain builds Zeal: " + s.zeal);
  assert.equal(s.scars, scars - 1, "stage five spends one stack");
  // Mid-form shift: out to base holds the clock, back in resumes it.
  await press("R");
  s = await until("shift out", (s) => s.form === 0 && s.left > 0);
  const held = s.left;
  await delay(900);
  s = await form();
  assert.equal(s.left, held, "the clock is held in base form");
  assert.equal(s.stature, 1);
  await press("R");
  s = await until("shift in", (s) => s.form === 1 && s.left < held);
  // Skill, both stages.
  s = await form();
  await press("E");
  await delay(620);
  await press("E");
  s = await until(
    "skill stage two",
    (z) => z.zeal >= Math.min(120, s.zeal + 50) && z.scars < s.scars,
  );
  await delay(500);
  // Heavy and its rising second stage, then the glide and the air combo.
  await delay(450);
  await press("F");
  await delay(420);
  await press("attack");
  await until("rising cleave", (s) => s.alt > 1);
  await delay(900);
  await space();
  await until("glide start clip", (s) => s.pose === "Sov_Glide_Start");
  await until("glide", (s) => s.alt > 1.2);
  await press("attack");
  await delay(560);
  await press("attack");
  await until("air combo lands", (s) => s.alt < 0.4, 3000);
  // The finisher needs 120 Zeal.
  await click("kitZeal");
  // She may still be in the landing clip: R is then refused as busy and its
  // 0.18 s buffer can run out first. Tap again, as a player would.
  s = await form();
  for (const t0 = Date.now(); s.finisher !== 1 && Date.now() - t0 < 4000; ) {
    await press("R");
    for (const t1 = Date.now(); Date.now() - t1 < 300; await delay(25))
      if ((s = await form()).finisher === 1) break;
  }
  assert.equal(s.finisher, 1, "finisher starts: " + JSON.stringify(s));
  assert.equal(await page.locator("#hud.cinematic").count(), 1);
  s = await until("cleave", (s) => s.rift === 1, 5000);
  await shot("skyrend");
  s = await until(
    "back in base form",
    (s) => s.finisher === 0 && s.form === 0 && s.stature === 1 && s.alt === 0,
    6000,
  );
  assert.equal(s.zeal, 0);
  assert.equal(s.left, 0);
  assert.equal(await page.locator("#hud.cinematic").count(), 0);
  if (bodies) {
    await delay(700);
    assert.equal((await body()).mix, 0, "the base body is back on show");
  }
  await until("the floor rift dissolves", (s) => s.rift === 0, 4000);
  // Palette toggle.
  await click("kitPalette");
  await until("Havoc Crimson", (s) => s.palette === "Havoc");
  await click("kitPalette");
  assert.equal(
    (await until("palette", (s) => s.palette === "Azure Tempest")).palette,
    "Azure Tempest",
  );

  const timing = await page.evaluate(() => {
    const d = window.__frames.slice().sort((a, b) => a - b);
    return {
      frames: d.length,
      meanFps: Math.round((1000 * d.length) / d.reduce((a, b) => a + b)),
      p95ms: +d[Math.floor(d.length * 0.95)].toFixed(1),
      p99ms: +d[Math.floor(d.length * 0.99)].toFixed(1),
      worstMs: +d.at(-1).toFixed(1),
      over17ms: d.filter((t) => t > 17).length,
      over33ms: d.filter((t) => t > 33).length,
    };
  });
  console.log(timing);
  console.log((await page.evaluate(() => window.__stalls)).join("\n"));
  assert(timing.meanFps >= 60, "mean frame rate " + timing.meanFps);
  assert.equal(timing.over33ms, 0, "a frame took over 33 ms");
  assert.deepEqual(errors, []);
  console.log(
    "Dual-form kit test passed, no browser errors." +
      (bodies ? " Both bodies checked." : " (Classic body: no body checks.)"),
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
