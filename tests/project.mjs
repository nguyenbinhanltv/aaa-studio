// A project from its page to the editor and back, on harbour, headless and muted: the page of projects and what it loads, Tài nguyên
// (notes, levels, files, two windows, reset, backups), a saved model on stage, presets and the view kept, ten openings broken off.
//   node tests/project.mjs <buildDir>
import './lib/harbour.mjs';
import './lib/tmp.mjs';
import assert from "node:assert/strict";
import { mkdtempDisposableSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { launch, buildDir, still } from "./lib/studio-page.mjs";
import { riggedGlb } from "./lib/rigged-glb.mjs";

// A plain GLB with a skeleton and a clip; harbour's own model is a VRM.
const MODEL = Buffer.from(riggedGlb((name) => name)), modelFile = (name) => ({ name, mimeType: "model/gltf-binary", buffer: MODEL });
// harbour lists its models alone. The page gets them with two sounds and with two clips of one name: three kinds of two cards, and a name to tell apart.
const LIST = '[{id:"harbour-harbourmaster-glb"';
const MORE = [["audio", "bell/bell.ogg"], ["audio", "rope/rope.ogg"], ["animations", "quay/motion.bin.gz"], ["animations", "tower/motion.bin.gz"]].map(([category, file]) => ({ id: "harbour-" + file.replace(/\W/g, "-"), category, source: "public/assets/" + file, bytes: 1, sha256: "" }));
const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
using tmp = mkdtempDisposableSync(join(tmpdir(), "project-e2e-"));
process.env.AAA_HOME = join(tmp.path, "store");
process.env.STUDIO_NOTES_DIR = join(tmp.path, "notes");
const { preview } = await import("vite");
const outDir = buildDir("node tests/project.mjs <buildDir>", true);
const server = await preview({
  build: { outDir },
  preview: { host: "127.0.0.1", port: 14271 },
});
const base = server.resolvedUrls.local[0];
let browser;
try {
  browser = await launch();
  const ctx = await browser.newContext({
    viewport: { width: 1366, height: 768 },
    serviceWorkers: "block",
  });
  let offline = false;
  const leaks = [],
    errors = [],
    requests = [];
  let listed = 0;
  const more = async (route) => {
    const answer = await route.fetch(), text = await answer.text();
    if (text.includes(LIST)) listed++;
    return route.fulfill({ response: answer, body: text.replace(LIST, "[" + MORE.map((t) => JSON.stringify(t) + ",").join("") + LIST.slice(1)) });
  };
  await ctx.route("**/*", (route) => {
    const url = route.request().url();
    if (!url.startsWith(base) && /^https?:/.test(url)) {
      leaks.push(url);
      return route.abort();
    }
    if (offline && url.endsWith("/harbour/editor")) return route.abort();
    return url.endsWith(".js") ? more(route) : route.continue();
  });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => requests.push(r.url().slice(base.length)));
  await p.addInitScript(() => {
    window.activity = [];
    for (const k of [
      "AudioContext",
      "Worker",
      "WebGLRenderingContext",
      "WebGL2RenderingContext",
    ]) {
      if (window[k])
        window[k] = new Proxy(window[k], {
          construct(t, args) {
            window.activity.push(k);
            return Reflect.construct(t, args);
          },
        });
    }
    const raf = window.requestAnimationFrame;
    window.requestAnimationFrame = (cb) => {
      window.activity.push("frame");
      return raf(cb);
    };
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (...args) {
      window.activity.push(args[0]);
      return get.apply(this, args);
    };
  });
  const el = (name) => p.locator("[data-dialog='project'] [data-" + name + "]");
  const click = async (name) => el(name).click();
  const check = async (message) => {
    try {
      await p.waitForFunction(
        (msg) =>
          document.querySelector("[data-dialog='project'] [data-status]")?.textContent.includes(msg),
        message,
        { timeout: 10000 },
      );
    } catch {
      throw Error(
        message +
          " expected, got " +
          (await el("status").textContent()) +
          " " +
          errors.join(","),
      );
    }
  };
  const panel = async () => {
    await p.click("#manage-project");
    await el("note").waitFor({ timeout: 10000 });
  };
  const save = async () => {
    await click("save");
    await check("Đã lưu");
  };
  // axe-core on what is on screen, in both themes: these pages are outside the Studio that studio-ui a11y scans.
  const accessible = async (where) => {
    if (!(await p.evaluate(() => !!window.axe))) await p.addScriptTag({ path: AXE });
    const was = await p.evaluate(() => document.documentElement.dataset.theme);
    for (const theme of ["light", "dark"]) {
      await p.evaluate((t) => { document.documentElement.dataset.theme = t }, theme);
      await p.waitForTimeout(250);
      await still(p);
      const bad = await p.evaluate(async () =>
        (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })).violations
          .flatMap((v) => v.nodes.map((n) => v.id + " " + n.target + " " + (n.any[0]?.message ?? ""))));
      assert.deepEqual(bad, [], where + " " + theme);
    }
    await p.evaluate((t) => { document.documentElement.dataset.theme = t }, was);
  };
  offline = true;
  await p.goto(base + "studio");
  await new Promise((r) => setTimeout(r, 5100));
  assert.deepEqual(await p.evaluate(() => window.activity), []);
  if (process.env.STUDIO_PROJECT_SHOTS) await p.screenshot({path:"work/project-home.png"});
  assert.equal(await p.locator("[data-project]:visible").count(), 1);
  for (const path of [
    "studio",
    "?item=keeper",
    "?practice",
    "?project=tutien3d",
  ]) {
    await p.goto(base + path);
    assert.equal(await p.locator("canvas,#studio").count(), 0);
    assert.equal(await p.locator("[data-project]:visible").count(), 1);
  }
  // Rollup names the chunk of the words and the import helper after apps/studio/lang/index.ts: known by what it holds.
  const words = (x) => /^assets\/index-[\w-]+\.js$/.test(x) && ((js) => js.length < 4096 && js.includes("studioWords"))(readFileSync(join(outDir, x), "utf8"));
  assert.deepEqual(
    requests.filter(
      (x) => !words(x) && !/^($|studio$|\?|__studio\/projects$|assets\/(home-|icon-|theme-|page-theme-|opened-|shared-|lang-|vi-|preload-helper-|modulepreload-polyfill-))/.test(x),
    ),
    [],
  );
  console.log("Cold launch and legacy URLs passed");
  await p.goto(base + "studio");
  await accessible("Dự án");
  await p.click("#manage-project");
  await check("Chưa kết nối");
  offline = false;
  await click("save");
  await check("Sẵn sàng");
  if (process.env.STUDIO_PROJECT_SHOTS) await p.screenshot({path:"work/project-local.png"});
  await accessible("Tài nguyên");
  const stale = await ctx.newPage();
  await stale.goto(base + "studio");
  await stale.click("#manage-project");
  await stale.waitForSelector("[data-note]");
  await stale.fill("[data-note]", "khác");
  await el("note").fill("Bài kiểm local");
  await el("gain").press("ArrowLeft");
  // The grid: the first asset is chosen, the arrows walk the cards, a kind's tab shows only that kind (UX6).
  const picked = () => p.evaluate(() => document.querySelector('[data-asset][aria-selected="true"]')?.dataset.asset);
  const first = await picked();
  await p.locator('[data-asset][aria-selected="true"]').focus();
  await p.keyboard.press("ArrowRight");
  assert.notEqual(await picked(), first, "the right arrow does not choose the next card");
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Home");
  assert.equal(await picked(), first);
  // Each kind begins a row of its own; down goes to the card under this one, at the end of a kind's short row too, and up back.
  const places = await p.locator("[data-asset]").evaluateAll((n) => n.map((e) => ({ id: e.dataset.asset, kind: e.dataset.kind, x: e.offsetLeft, y: e.offsetTop })));
  assert(places.every((c, i) => c.kind === places[i - 1]?.kind || c.x === places[0].x), "a kind begins in the middle of a row");
  assert(new Set(places.map((c) => c.y)).size === new Set(places.map((c) => c.kind + c.y)).size, "two kinds in one row");
  const second = places.find((c) => c.y > places[0].y);
  assert.notEqual(second.kind, places[0].kind);
  await p.keyboard.press("ArrowRight");
  const beside = await picked();
  await p.keyboard.press("ArrowDown");
  assert.equal(await picked(), places.find((c) => c.y === second.y && c.x === places[1].x).id, "down from the second card");
  await p.keyboard.press("ArrowUp");
  assert.equal(await picked(), beside);
  await p.keyboard.press("Home");
  const total = await p.locator("[data-asset]").count();
  await p.getByRole("tab", { name: /^Âm thanh/ }).click();
  const sounds = await p.locator("[data-asset]").evaluateAll((n) => n.map((e) => e.dataset.kind));
  assert(sounds.length > 0 && sounds.length < total && sounds.every((k) => k === "audio"), "the tab Âm thanh");
  await p.getByRole("tab", { name: /^Tất cả/ }).click();
  assert.equal(await p.locator("[data-asset]").count(), total);
  // Two files of one name: the folder tells them apart on the card and beside the name; the others say their kind only.
  assert(listed > 0, "the list of harbour's files is not where this test adds to it");
  const lines = () => p.locator("[data-asset]").evaluateAll((n) => n.map((e) => [e.querySelector("[data-label]").textContent, e.lastElementChild.textContent]));
  const cards = await lines(), named = (label) => cards.filter(([l]) => l === label);
  assert(cards.every(([label, line]) => new Set(named(label).map(([, l]) => l)).size === named(label).length && line.includes(" · ") === named(label).length > 1), "cards that look the same: " + JSON.stringify(cards));
  assert.deepEqual(named("motion.bin.gz").map(([, l]) => l), ["quay · Hoạt ảnh", "tower · Hoạt ảnh"]);
  const box = p.locator("[data-dialog='project'] input[type=search]");
  await box.fill("tower motion");
  assert.deepEqual(await lines(), [["motion.bin.gz", "tower · Hoạt ảnh"]], "a file is not found by its folder");
  await p.getByText("Tệp gốc: tower/motion.bin.gz").waitFor({ timeout: 3000 });
  await box.fill("");
  await p.locator("[data-asset]").first().click();
  await el("remove").click();
  // Files dropped on the panel wait for the save; one that is no model is refused by name.
  await p.evaluate(async () => {
    const bytes = await (await fetch("/assets/harbour/keeper.glb")).arrayBuffer();
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File([bytes], "tha-vao.glb"));
    dataTransfer.items.add(new File(["x"], "ghi-chu.txt"));
    const at = document.querySelector("[data-dialog='project']");
    for (const type of ["dragover", "drop"]) at.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }));
  });
  await check("Không nhận ghi-chu.txt");
  assert.equal(await el("upload").textContent(), "Sẽ thêm tha-vao.glb×");
  await p.getByRole("button", { name: "Bỏ tha-vao.glb" }).click();
  assert.equal(await el("upload").textContent(), "");
  await el("file").setInputFiles(modelFile("mau.glb"));
  await click("done");
  await click("cancel");
  offline = true;
  await click("save");
  await check("Chưa kết nối");
  offline = false;
  await save();
  // U4.5: the second window is told at once, keeps its edit, and its save asks about the note both changed.
  await stale.getByText(/cửa sổ khác.*Thay đổi của bạn vẫn còn/).waitFor({ timeout: 6000 });
  await stale.click("[data-save]");
  await stale.locator('[data-dialog="project-conflicts"] [data-conflict="note"]').waitFor({ timeout: 6000 });
  await stale.click("[data-dialog='project-conflicts'] [data-cancel]");
  await stale.getByText(/Chưa lưu\. Thay đổi của bạn vẫn còn/).waitFor({ timeout: 6000 });
  assert.equal(await stale.inputValue("[data-note]"), "khác");
  await stale.close();
  await p.reload();
  await panel();
  assert.equal(await el("note").inputValue(), "Bài kiểm local");
  assert.equal(await el("gain").inputValue(), "99");
  await click("bin");
  assert.equal(await p.getByText("Đưa lại", { exact: true }).count(), 1);
  await p.getByRole("tab", { name: /^Tất cả/ }).click();
  assert.equal(await p.getByText("Xem 3D", { exact: true }).count(), 1);
  await p.click("[data-dialog='project'] details:has([data-reset]) > summary");
  await click("reset");
  await click("stay");
  await click("reset");
  await click("proceed");
  await check("Đã lưu");
  assert.equal(await el("note").inputValue(), "");
  // The one before the reset stands right below it.
  const backup = el("saves").locator("li").nth(1);
  await backup.getByText(/bản sao lưu khi đặt lại/).waitFor();
  assert.match(await backup.innerText(), /\d{1,2}:\d{2}/, "a backup says when it was made");
  await backup.locator("button").first().click();
  await p.click("[data-save-restore]");
  await click("proceed");
  await check("Đã lưu");
  assert.equal(await el("note").inputValue(), "Bài kiểm local");
  await click("done");
  console.log("Offline, stale, asset edit, reset and restore passed");
  await p.click("#open-project");
  await p.waitForFunction(() => !!window.__studio?.ready, null, {
    timeout: 180000,
  });
  await p.evaluate(() => window.__studio.ready);
  await p.click("[data-cmd='project.edit']");
  await el("note").waitFor();
  assert.equal(await el("note").inputValue(), "Bài kiểm local");
  await p.getByText("Xem 3D", { exact: true }).click();
  await p.locator("[data-dialog='project']").waitFor({state:"detached"});
  // U2.3: the saved model is the project item model:<id> on stage (no longer a transient "Model từ máy").
  await p.waitForFunction(
    () => {
      const item = window.__studio.state().item;
      return item.startsWith("model:") && window.__studio.characters.saved.probe(item)?.kind === "glb" && window.__studio.characters.local().length === 0;
    },
    null,
    { timeout: 30000 },
  );
  await p.evaluate(async () => {
    const api = window.__studio;
    await api.choose("crane");
    await api.ui.show("ws:vfx");
    await api.ui.show("tab:skill");
    await api.fx("drop");
  });
  await p.waitForFunction(() => !!window.__studio.skill?.current());
  await p.evaluate(() => window.__studio.skill.save("local-test"));
  assert.ok(await p.locator('[data-ui="rail"] [data-cmd="project.edit"]').evaluate(button=>{
    const rect=button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
  }),"VFX controls must not cover the project menu");
  await p.click("[data-cmd='project.edit']");
  assert.equal(await el("remove").textContent(), "Xóa");
  await el("remove").click();
  await save();
  const state = await p.evaluate(
    async () =>
      (
        await (
          await fetch("/__studio/projects/harbour/editor", {
            headers: { "X-Studio": "1" },
          })
        ).json()
      ).state,
  );
  assert.ok(JSON.parse(state.presets)["local-test"]);
  assert.ok(JSON.parse(state.view).item);
  await click("done");
  // A ready handler can save immediately. No pending restoration may overwrite its first edit.
  await p.goto(base + "?project=harbour&ws=vfx&item=crane&fx=drop");
  await p.waitForFunction(() => !!window.__studio?.ready, null, {timeout:120000});
  await p.evaluate(() => window.__studio.ready.then(() => window.__studio.skill.save("first-edit")));
  await p.click("[data-cmd='project.edit']");
  await el("note").waitFor();
  await save();
  await click("done");
  await p.reload();
  await p.waitForFunction(() => !!window.__studio?.ready, null, {timeout:120000});
  assert.ok(await p.evaluate(async () => {
    await window.__studio.ready;
    return !!JSON.parse(localStorage.getItem("harbour:studio_skill_presets_v1") || "{}")["first-edit"];
  }));
  await p.click("[data-cmd='project.edit']");
  await el("note").waitFor();
  await click("home");
  await p.waitForURL(base + "studio");
  assert.equal(await p.locator("canvas").count(), 0);
  for (let i = 0; i < 10; i++) {
    await p.goto(base + "?project=harbour", { waitUntil: "commit" });
    await p.goto(base + "studio");
    assert.equal(
      await p.evaluate(
        () => Boolean(window.__studio) || !!document.querySelector("canvas"),
      ),
      false,
    );
  }
  assert.match(await p.locator("[data-about]").first().innerText(), /^\d+ tài nguyên · Mở hôm nay \d{2}:\d{2}$/);
  await panel();
  assert.equal(await p.getByText("Xem 3D", { exact: true }).count(), 0);
  // Two files at once: each is saved, one after the other.
  await el("file").setInputFiles(["a.glb", "b.glb"].map(modelFile));
  await save();
  assert.equal(await p.locator('[data-asset][data-kind="local"]').count(), 2, "two files, two models");
  assert.equal(await el("note").inputValue(), "Bài kiểm local");
  assert.deepEqual(leaks, []);
  assert.deepEqual(errors, []);
  console.log(
    "3D editor, 10 interrupted opens, durable edits and loopback-only passed",
  );
} finally {
  await browser?.close();
  await server.close();
}
