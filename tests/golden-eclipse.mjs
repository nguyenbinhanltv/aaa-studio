// Run from the project root with headless Chrome. No build or live server required.
import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
import { createServer } from "vite";
import { chromium } from "playwright-core";
// Rin04 + W04 replaced 08G in the arena (milestone 7); the clocks are its clips.
const clocks = JSON.parse(readFileSync("src/rin04/clips.json"));
const server = await createServer({
  server: { host: "127.0.0.1", port: 5198, strictPort: true },
  logLevel: "error",
});
const errors = [];
let browser;
mkdirSync("work/golden-qa", { recursive: true });
try {
  await server.listen();
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--mute-audio", "--enable-gpu", "--use-angle=d3d11"],
  });
  for (const dest of ["studio", "?qa&story=0", "?story=0"]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const shot = (name) => page.screenshot({ path: "work/golden-qa/" + name + ".png" });
    const error = (e) => {
      console.error(e);
      errors.push(e);
    };
    page.on("pageerror", (e) => error(e.stack));
    page.on("console", (m) => {
      if (m.type() === "error" || /THREE.*(binding|GL_INVALID|shader error)/i.test(m.text()))
        error(m.text().slice(0, 1000));
    });
    page.on("request", (r) => {
      if (/\/assets\/(hero\.glb|blade\.glb|rin\/|weapons\/rin_|anim-events)/.test(r.url()))
        error(r.url());
      // The game itself is Qingxiao's alone: it asks for none of Rin's model, code or effect data.
      if (dest === "?story=0" && /Rin04[^/]*\.glb|rin04\/(player|shade|vfx)/.test(r.url())) error("Rin in the game: " + r.url());
    });
    page.on("response", (r) => {
      if (r.status() >= 400) error(r.status() + " " + r.url());
    });
    await page.addInitScript(() =>
      localStorage.setItem("vesper_audio_mix_v1", JSON.stringify({ muted: true })),
    );
    await page.goto(server.resolvedUrls.local[0] + dest);
    await page.waitForSelector("canvas[data-ready]", { timeout: 60000 });
    await page.waitForTimeout(500);
    assert.match(await page.locator("#mute").innerHTML(), /M31 19L42 30/);
    console.log("Ready", dest);
    if (dest === "studio") {
      await page.waitForFunction(() => window.__studio);
      const choose = (id) => page.evaluate((id) => __studio.choose(id), id);
      await choose("rin");
      await shot("studio");
      for (const [name, m] of Object.entries(clocks)) {
        const time = m.beats ? m.beats[2] / 60 : m.duration * 0.36;
        assert(
          await page.evaluate(
            ({ name, time }) => {
              const ok = __studio.tl.pick(name);
              __studio.tl.seek(time);
              return ok;
            },
            { name, time },
          ),
          name,
        );
        await page.waitForTimeout(name.startsWith("Held_") ? 620 : 95);
        const now = await page.evaluate(() => __studio.now());
        assert.equal(now.name, name);
        assert(Math.abs(now.t - time) < 0.02, name + " seek " + now.t);
        if (["RL", "Held_Ready", "A3", "Held_Burst", "E", "DodgeL"].includes(name))
          await shot(name);
      }
      await page.evaluate(() => __studio.shot("portrait"));
      await page.waitForTimeout(700);
      await shot("portrait");
      for (const id of ["w:eclipse", "w:scythe", "qing", "rin"]) {
        await choose(id);
        await page.waitForTimeout(450);
        assert.equal(await page.evaluate(() => __studio.state().item), id);
        if (id === "w:eclipse") await shot("relic");
      }
      console.log("Studio verified", Object.keys(clocks).length, "takes");
    } else if (dest.includes("qa")) {
      const result = await page.evaluate(() => {
        const q = __qa,
          arm = q.hero.getObjectByName("W04_Eclipse"),
          hand = q.hero.getObjectByName("Socket_Hand_R"),
          fx = q.hero.getObjectByName("Rin04 effects");
        // W04 is its own skin, keyed beside her hand: in the basic chain it stays in the grip.
        let grip = 0;
        const a = new q.hero.position.constructor(),
          b = new q.hero.position.constructor();
        const states = new Set();
        const frames = (n) => {
          for (let i = 0; i < n; i++) {
            q.tick(1 / 60);
            for (const [name, w] of q.blend()) if (w > 0.8) states.add(name);
            if (
              !q.camera.matrixWorld.elements.every(Number.isFinite) ||
              !arm.matrixWorld.elements.every(Number.isFinite)
            )
              throw Error("non-finite transform");
          }
        };
        q.preview("chain");
        for (let i = 0; i < 240; i++) {
          frames(1);
          grip = Math.max(grip, arm.getWorldPosition(a).distanceTo(hand.getWorldPosition(b)));
        }
        q.preview("dodge");
        frames(65);
        q.preview("resonance");
        frames(165);
        q.preview("liberation");
        frames(101);
        let visible = 0;
        fx.traverseVisible((o) => {
          if (o.isMesh) visible++;
        });
        return { states: [...states], grip: +grip.toFixed(3), visible, burst: q.frame() };
      });
      console.log(result);
      await shot("combat");
      assert(result.grip < 0.3, "grip " + result.grip);
      assert(result.visible > 1);
      for (const key of ["A1", "A2", "A3", "E", "R", "S"])
        assert(result.states.includes(key), key);
    } else {
      await page.keyboard.down("w");
      await page.waitForTimeout(540);
      await shot("run-game");
      await page.keyboard.up("w");
      await page.waitForTimeout(250);
      await page.mouse.click(725, 454);
      await page.waitForTimeout(440);
      await shot("game");
      // No Rin to swap to: both swap keys leave Qingxiao on stage, alone on the roster.
      for (const key of ["1", "2"]) {
        await page.keyboard.press(key);
        await page.waitForTimeout(1250);
        assert.equal(await page.locator("#fighter").textContent(), "Qingxiao");
      }
      assert.equal(await page.locator("#roster .member").count(), 1);
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
