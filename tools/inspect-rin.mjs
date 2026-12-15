// Films Rin through the Anim Inspector for visual review, at quarter speed:
//   npm run build && node tools/inspect-rin.mjs <out dir> [scenario,scenario]
// Frames are written as <scenario>_NN.jpg (stitch with tools/blender/stitch.py
// or any contact-sheet tool). Also reports the frame rate and any console error.
import { chromium } from "playwright-core";
import { preview } from "vite";
import { mkdirSync } from "node:fs";
const out = process.argv[2] || "work/inspect",
  only = process.argv[3]?.split(","),
  RATE = 0.25;
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 4183 } });
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
});
let errors = 0;
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  page.on("pageerror", (e) => (errors++, console.log("pageerror", e.message)));
  page.on(
    "console",
    (m) => m.type() === "error" && (errors++, console.log(m.text())),
  );
  await page.goto(server.resolvedUrls.local[0] + "?story=0");
  await page.waitForSelector("canvas[data-ready]");
  const wait = (t) => page.waitForTimeout(t),
    game = (s) => wait((s * 1000) / RATE),
    press = (sel) =>
      page.evaluate((s) => document.querySelector(s).click(), sel),
    clip = (id) => press(`[data-clip="${id}"]`);
  await press("#inspector summary");
  await press("#inspect");
  await press('[data-rate="0.25"]');
  let name = "",
    n = 0;
  const shot = () =>
    page.screenshot({
      path: `${out}/${name}_${String(n++).padStart(2, "0")}.jpg`,
      quality: 84,
    });
  const film = async (seconds, count) => {
    const gap = (seconds * 1000) / RATE / count;
    for (let i = 0; i < count; i++) {
      const t0 = Date.now();
      await shot();
      await wait(Math.max(0, gap - (Date.now() - t0)));
    }
  };
  const scenarios = {
    async run() {
      await clip("run");
      await film(2.3, 16);
    },
    async sprint() {
      await clip("sprint");
      await film(3.0, 16);
    },
    async pivot() {
      await clip("pivot");
      await game(0.85);
      await film(0.9, 12);
      await game(0.4);
      await film(0.8, 8);
    },
    async eight() {
      await clip("eight");
      await film(6.6, 20);
    },
    async chain() {
      await clip("chain");
      await film(3.4, 30);
    },
    async dodge() {
      for (let i = 0; i < 4; i++) {
        await clip("dodge");
        await film(0.42, 5);
        await game(0.5);
      }
    },
    // Each skill from idle: Resonance (E), Echo (Q), Forte (F), parry, Liberation (R).
    async skills() {
      for (const [id, seconds, count] of [
        ["resonance", 0.75, 12],
        ["echo", 0.8, 10],
        ["forte", 1.35, 14],
        ["parry", 0.6, 8],
        ["liberation", 2.9, 22],
      ]) {
        await clip(id);
        await film(seconds, count);
        await game(0.6);
      }
    },
    // A dodge that cuts into each strike of the chain just after it starts.
    async cancel() {
      for (const id of ["combo1", "combo2", "combo3", "combo4", "resonance"]) {
        await clip(id);
        await game(0.14);
        await page.keyboard.press("ShiftLeft");
        await film(0.5, 8);
        await game(0.5);
      }
    },
    // Head and shoulders favour the construct only while locked on.
    async look() {
      await page.keyboard.down("d");
      await game(0.9);
      await page.keyboard.up("d");
      await game(1.2);
      await shot();
      await page.keyboard.press("Tab");
      await game(1.2);
      await shot();
      await page.keyboard.down("a");
      await game(0.7);
      await shot();
      await page.keyboard.up("a");
      await page.keyboard.press("Tab");
    },
    async face() {
      await clip("idle");
      await clip("face");
      await wait(700);
      // Idle long enough to catch blinks, then the eyes narrowing for Forte.
      await film(7, 28);
      await clip("forte");
      await film(1.2, 8);
      await clip("face");
    },
  };
  for (const [id, play] of Object.entries(scenarios)) {
    if (only && !only.includes(id)) continue;
    name = id;
    n = 0;
    await clip("idle");
    await game(0.3);
    await play();
    console.log(id, n, "frames");
  }
  console.log("fps", await page.textContent("#fps"), "errors", errors);
} finally {
  await browser.close();
  server.httpServer.close();
}
