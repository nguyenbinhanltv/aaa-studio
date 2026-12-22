// Slow-motion capture of every move for visual review:
//   npm run build && node tools/capture.mjs [--project <id>] [<out dir>] [scenario,scenario]
// The project (tools/project-cli.mjs) must declare "practice"; with no --project or AAA_PROJECT, the legacy package
// (said on stderr). Frames go to work/<id>/capture unless an out dir is given.
// Frames are written as <scenario>_NN.jpg; stitch them with pipelines/blender/stitch.py
// or any contact-sheet tool. Uses the ?rate= debug switch in src/main.ts.
import '../tests/lib/vietnamese.mjs';
import { chromium } from "playwright-core";
import { preview } from "vite";
import { mkdirSync } from "node:fs";
import { cliProject, orExit } from "./project-cli.mjs";
const project = orExit(() => cliProject({ tool: "capture", needs: ["practice"], fallback: "legacy" }));
const out = project.out(project.args[0], "capture"),
  only = project.args[1]?.split(","),
  RATE = 0.2;
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 4182 } });
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  args: ["--mute-audio"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  page.on("console", (m) => m.type() === "error" && console.log(m.text()));
  await page.goto(
    server.resolvedUrls.local[0] +
      "?project=" + project.id + "&practice&rate=" +
      RATE +
      (process.env.QUERY || ""),
  );
  await page.waitForSelector("canvas[data-ready]");
  const key = (k) => page.keyboard.press(k),
    wait = (t) => page.waitForTimeout(t),
    click = () => page.mouse.click(640, 380);
  // game seconds -> real milliseconds
  const game = (s) => wait((s * 1000) / RATE);
  let name = "",
    n = 0;
  const shot = async () =>
    page.screenshot({
      path: `${out}/${name}_${String(n++).padStart(2, "0")}.jpg`,
      quality: 82,
    });
  // Take `count` frames spread over `seconds` of game time.
  const film = async (seconds, count) => {
    const gap = (seconds * 1000) / RATE / count;
    for (let i = 0; i < count; i++) {
      const t0 = Date.now();
      await shot();
      await wait(Math.max(0, gap - (Date.now() - t0)));
    }
  };
  const approach = async (seconds = 0.62) => {
    await key("x");
    await page.keyboard.down("w");
    await game(seconds);
    await page.keyboard.up("w");
    await game(0.2);
  };
  const scenarios = {
    async combo() {
      await approach();
      for (const [len, frames] of [
        [0.3, 6],
        [0.4, 6],
        [0.45, 6],
        [0.75, 9],
      ]) {
        await click();
        await film(len, frames);
      }
    },
    async run() {
      await key("x");
      await page.keyboard.down("d");
      await film(0.6, 6);
      await page.keyboard.down("Shift");
      await game(0.5);
      await film(0.5, 6);
      await page.keyboard.up("Shift");
      await page.keyboard.up("d");
    },
    async dodge() {
      await key("x");
      await page.mouse.click(640, 380, { button: "right" });
      await film(0.4, 6);
    },
    async resonance() {
      await key("x");
      await game(0.1);
      await key("e");
      await film(0.75, 12);
    },
    async echo() {
      await approach(0.3);
      await key("q");
      await film(1.3, 12);
    },
    async forte() {
      await approach();
      await key("e");
      await game(0.7);
      for (let i = 0; i < 8; i++) {
        await click();
        await game(0.5);
      }
      await game(0.4);
      await shot();
      await key("f");
      await film(1.4, 17);
    },
    async liberation() {
      await approach(0.3);
      await key("r");
      await film(3.1, 24);
    },
    async intro() {
      await key("b");
      await film(4.8, 30);
    },
    async counter() {
      await key("x");
      await key("t");
      await page.waitForFunction(
        () => document.querySelector("#target em").textContent === "NÉ",
        null,
        { timeout: 60000 },
      );
      await game(0.56);
      await key("Shift");
      await film(0.3, 5);
      await click();
      await film(0.55, 8);
      await page.waitForFunction(
        () => document.querySelector("#target em").textContent === "ĐỠ",
        null,
        { timeout: 60000 },
      );
      await game(0.56);
      await click();
      await film(0.5, 8);
      await key("t");
    },
  };
  for (const [id, play] of Object.entries(scenarios)) {
    if (only && !only.includes(id)) continue;
    name = id;
    n = 0;
    await play();
    console.log(id, n, "frames");
  }
} finally {
  await browser.close();
  server.httpServer.close();
}
