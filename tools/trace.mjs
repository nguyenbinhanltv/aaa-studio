import '../tests/lib/vietnamese.mjs';
import { chromium } from "playwright-core";
import { preview } from "vite";
import { cliProject, orExit } from "./project-cli.mjs";
// The project (tools/project-cli.mjs): --project <id> or AAA_PROJECT, which must declare "practice"; with neither, the
// legacy package (said on stderr).
const project = orExit(() => cliProject({ tool: "trace", needs: ["practice"], fallback: "legacy" }));
const server = await preview({ preview: { host: "127.0.0.1", port: 4186 } });
const browser = await chromium.launch({ channel: "chrome", args: ["--mute-audio"] });
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  await page.goto(
    server.resolvedUrls.local[0] + (process.env.QUERY || "?practice") + "&project=" + project.id,
  );
  await page.waitForSelector("canvas[data-ready]");
  await page.waitForTimeout(2500);
  await page.keyboard.press("m");
  await page.waitForTimeout(800);
  await browser.startTracing(page, {
    categories: [
      "gpu",
      "viz",
      "cc",
      "blink",
      "devtools.timeline",
      "toplevel",
      "disabled-by-default-gpu.service",
      "skia",
      "skia.gpu",
      "skia.shaders",
      "disabled-by-default-skia",
      "disabled-by-default-skia.gpu",
      "disabled-by-default-skia.shaders",
      "gpu.dawn",
      "disabled-by-default-gpu.dawn",
      "disabled-by-default-gpu.graphite.dawn",
    ],
  });
  await page.keyboard.press(process.env.KEY || "r");
  await page.waitForTimeout(Number(process.env.WAIT || 700));
  const buf = await browser.stopTracing();
  const data = JSON.parse(buf.toString());
  const ev = (data.traceEvents || data).filter(
    (e) => e.ph === "X" && e.dur > 20000,
  );
  const names = new Map();
  for (const e of data.traceEvents || data)
    if (e.ph === "M" && e.name === "thread_name")
      names.set(e.pid + ":" + e.tid, e.args.name);
  const all = data.traceEvents || data;
  const big = all.filter(
    (e) => e.ph === "X" && e.dur > 100000 && e.name.includes("DoEndRaster"),
  )[0];
  if (big) {
    console.log("stall", (big.dur / 1000).toFixed(1), "ms");
    const inside = all.filter(
      (e) =>
        e.ts >= big.ts - 2000 &&
        e.ts <= big.ts + big.dur &&
        /skia|dawn|graphite/i.test(e.cat) &&
        (e.dur || 0) > 3000,
    );
    inside.sort((a, b) => a.ts - b.ts);
    for (const e of inside.slice(0, 40))
      console.log(
        "  ",
        ((e.ts - big.ts) / 1000).toFixed(1).padStart(6),
        ((e.dur || 0) / 1000).toFixed(1).padStart(6),
        (names.get(e.pid + ":" + e.tid) || "?").slice(0, 18).padEnd(18),
        e.cat.slice(0, 30).padEnd(30),
        e.name,
        JSON.stringify(e.args || {}).slice(0, 900),
      );
  }
  if (process.env.BRIEF) process.exit(0);
  ev.sort((a, b) => a.ts - b.ts);
  const t0 = ev.length ? ev[0].ts : 0;
  for (const e of ev.slice(0, 60))
    console.log(
      ((e.ts - t0) / 1000).toFixed(0).padStart(6),
      (e.dur / 1000).toFixed(1).padStart(7) + " ms",
      (names.get(e.pid + ":" + e.tid) || "?").padEnd(22),
      e.cat.slice(0, 28).padEnd(28),
      e.name,
      JSON.stringify(e.args || {}).slice(0, 110),
    );
} finally {
  await browser.close();
  server.httpServer.close();
}
