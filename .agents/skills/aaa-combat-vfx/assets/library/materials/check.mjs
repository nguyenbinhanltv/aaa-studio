import { chromium } from "playwright-core";
import { compile } from "./build.mjs";
import { writeFileSync, readFileSync } from "node:fs";
const b = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--mute-audio", "--enable-gpu", "--ignore-gpu-blocklist"],
});
try {
  const p = await b.newPage({ viewport: { width: 1040, height: 670 } });
  const errors = [];
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 500));
  });
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push("Unexpected network request");
  });
  await p.setContent(await compile());
  await p.waitForFunction(
    () => document.querySelector("#status").textContent.includes("lệnh"),
    null,
    { timeout: 8000 },
  );
  await p.click("#play");
  const results = await p.evaluate(async () => {
    const el = (id) => document.getElementById(id);
    const rows = [];
    const gl = document.querySelector("canvas").getContext("webgl2");
    const wait = () => new Promise((r) => requestAnimationFrame(r));
    const capture = () => {
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight,
        data = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
      return data;
    };
    const stats = () => {
      const data = capture();
      const colors = new Set();
      for (let i = 0; i < data.length; i += 32)
        colors.add(data[i] * 65536 + data[i + 1] * 256 + data[i + 2]);
      return colors.size;
    };
    for (const id of [...el("list").children].map((b) => b.dataset.id)) {
      document.querySelector('[data-id="' + id + '"]').click();
      el("play").click();
      await wait();
      el("play").click();
      const colors = stats();
      if (id === "custom-distortion") {
        el("grid").click();
        await wait();
        const off = capture();
        el("grid").click();
        await wait();
        const on = capture();
        if (!on.some((v, i) => Math.abs(v - off[i]) > 6))
          throw Error("No refraction over grid");
      }
      if (!el("tint").hidden) {
        el("tint").value = "#ffeeaa";
        el("tint").oninput();
        await wait();
      }
      const anim = el("anim"),
        clips = Array.from(anim.options);
      for (const opt of clips) {
        anim.value = opt.value;
        anim.onchange();
        await wait();
      }
      if (!el("view").hidden) {
        el("view").value = "before";
        el("view").onchange();
        await wait();
        if (!el("view").options[2].disabled) {
          el("view").value = "split";
          el("view").onchange();
          await wait();
        }
        el("view").value = "after";
        el("view").onchange();
      }
      el("play").click();
      await wait();
      await wait();
      el("play").click();
      const after = stats();
      rows.push({
        id,
        colors,
        after,
        clips: clips.length,
        status: el("status").textContent,
        gl: gl.getError(),
      });
    }
    return rows;
  });
  const manifest = JSON.parse(
    readFileSync(new URL("./manifest.json", import.meta.url)),
  );
  const bad = results.filter(
    (r, i) =>
      r.gl ||
      !r.status.includes("lệnh") ||
      Math.max(r.colors, r.after) < 3 ||
      r.clips !== (manifest.assets[i].animations || []).length,
  );
  console.log(
    "Samples",
    results.length,
    "clip selections",
    results.reduce((s, r) => s + r.clips, 0),
    "errors",
    errors.length,
    "weak frames",
    bad,
  );
  console.log(errors.slice(0, 4));
  await p.setViewportSize({ width: 390, height: 844 });
  await p.fill("#search", "rong");
  if ((await p.locator("#list button").count()) !== 2)
    throw Error("Dragon search");
  await p.locator("#list button").first().click();
  await p.waitForFunction(() =>
    document.querySelector("#title").textContent.includes("Dragon"),
  );
  await p.click("#reset");
  await p.waitForTimeout(250);
  await p.selectOption("#anim", "cast_fireball");
  await p.click("#play");
  await p.waitForFunction(
    () =>
      document.getElementById("event").textContent.includes("fireball_release"),
    null,
    { timeout: 9000 },
  );
  console.log("Live signal", await p.locator("#event").textContent());
  await p.click("#play");
  if (await p.evaluate(() => document.body.scrollWidth > innerWidth))
    throw Error("Narrow layout overflow");
  if (process.argv[2])
    writeFileSync(
      process.argv[2],
      JSON.stringify({ results, errors }, null, 2),
    );
  if (errors.length || bad.length || results.length !== 66)
    throw Error("Inspect the failing samples");
} finally {
  await b.close();
}
