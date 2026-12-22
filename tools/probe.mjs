import '../tests/lib/vietnamese.mjs';
import { chromium } from "playwright-core";
import { preview } from "vite";
import { cliProject, orExit } from "./project-cli.mjs";
// The project (tools/project-cli.mjs): --project <id> or AAA_PROJECT, which must declare "practice"; with neither, the
// legacy package (said on stderr).
const project = orExit(() => cliProject({ tool: "probe", needs: ["practice"], fallback: "legacy" }));
const server = await preview({ preview: { host: "127.0.0.1", port: 4184 } });
const browser = await chromium.launch({ channel: "chrome", args: ["--mute-audio"] });
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  await page.goto(
    server.resolvedUrls.local[0] + (process.env.QUERY || "?practice") + "&project=" + project.id,
  );
  await page.waitForSelector("canvas[data-ready]");
  if (process.env.CSS) await page.addStyleTag({ content: process.env.CSS });
  const delay = (t) => page.waitForTimeout(t);
  await delay(2500);
  await page.evaluate(() => {
    window.ms = [];
    let prev = performance.now();
    const tick = (now) => {
      window.ms.push(now - prev);
      prev = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const phase = async (name, fn, wait = 900) => {
    await delay(300);
    await page.evaluate(() => (window.ms.length = 0));
    await fn();
    await delay(wait);
    const d = await page.evaluate(() =>
      window.ms.slice(1).map((x) => +x.toFixed(1)),
    );
    const big = d.map((x, i) => [i, x]).filter(([, x]) => x > 12);
    console.log(
      name.padEnd(22),
      "max",
      Math.max(...d),
      "slow",
      JSON.stringify(big),
    );
  };
  for (const k of (process.env.PRE || "").split(",").filter(Boolean)) {
    if (k === "click") await page.mouse.click(700, 400);
    else await page.keyboard.press(k);
    await delay(700);
  }
  if (process.env.FIRST === "ult")
    await phase("ult R (first action)", () => page.keyboard.press("r"), 3200);
  if (process.env.FIRST === "intro")
    await phase("intro B (first action)", () => page.keyboard.press("b"), 4800);
  for (let round = 0; round < (process.env.ONLY ? 0 : 2); round++) {
    await phase("idle", async () => {});
    await phase("hud class on", () =>
      page.evaluate(() =>
        document.getElementById("hud").classList.add("cinematic"),
      ),
    );
    await phase("hud class off", () =>
      page.evaluate(() =>
        document.getElementById("hud").classList.remove("cinematic"),
      ),
    );
    await phase("reset X", () => page.keyboard.press("x"));
    await phase("intro B", () => page.keyboard.press("b"), 4800);
    await phase("intro B + skip", async () => {
      await page.keyboard.press("b");
      await delay(700);
      await page.keyboard.press("Space");
    });
    await phase("ult R", () => page.keyboard.press("r"), 3200);
  }
} finally {
  await browser.close();
  server.httpServer.close();
}
