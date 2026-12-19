// The four boss cutscenes as Studio items (s:intro, s:phase2, s:clash, s:victory), Studio v2 G3.
//   npx vite build --outDir work/x --emptyOutDir && node tests/cinema.mjs work/x   (or DIST=work/x)
// Each item plays to its last frame with no page errors; skipping it mid-way (a seek to the end) leaves the same
// state as watching it through; a seek to 50 % and then back to 10 % lands within one frame of a seek straight to
// 10 %; leaving the item leaves the stage clean. Then the fight itself: bringing the construct to half health or
// to 0 opens no cutscene, and at 0 it is back to full health within 2.5 s.
//   SHOTS=dir   also save the last frame of each item into dir
//   SLOW=1      list every timed frame over 30 ms, with the scene time it fell on
import { chromium } from "playwright-core";
import { preview } from "vite";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";

const outDir = process.argv[2] || process.env.DIST;
if (!outDir) {
  console.error("usage: node tests/cinema.mjs <build dir>   (or DIST=<build dir> node tests/cinema.mjs)");
  process.exit(2);
}
const SCENES = ["intro", "phase2", "clash", "victory"];
const FRAME = 1 / 60;
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const server = await preview({ build: { outDir }, preview: { host: "127.0.0.1", port: 14212 } });
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || "chrome", headless: true, args: ["--mute-audio"] });
const errors = [];
async function open(query) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  page.on("pageerror", (e) => errors.push(query + " " + e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(query + " " + m.text());
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(query + " " + r.status() + " " + r.url());
  });
  await page.addInitScript(() => localStorage.setItem("vesper_audio_mix_v1", JSON.stringify({ muted: true })));
  await page.goto(server.resolvedUrls.local[0] + query);
  await page.waitForSelector("canvas[data-ready]", { timeout: 120000 });
  return page;
}

try {
  // ---- 1. The four Studio items ------------------------------------------------
  const page = await open("studio?teamQA");
  await page.waitForFunction(() => window.__studio, null, { timeout: 30000 });
  await page.waitForTimeout(1200);
  const wait = (ms) => page.waitForTimeout(ms);
  const choose = async (id, ms = 300) => {
    await page.evaluate((id) => window.__studio.choose(id), id);
    await wait(ms);
  };
  const now = () => page.evaluate(() => window.__studio.now());
  const seek = async (t) => {
    await page.evaluate((t) => window.__studio.tl.seek(t), t);
    await wait(250);
  };
  const ended = () => page.waitForFunction(() => window.__studio.tl.stopped, null, { timeout: 12000 });
  // Everything a scene leaves on the stage that a test can read.
  const snap = () =>
    page.evaluate(() => {
      const c = document.querySelector("canvas"),
        s = window.__studio;
      return {
        scene: c.dataset.scene || "",
        won: c.dataset.won,
        title: !!document.querySelector("#title.on"),
        victory: !!document.querySelector("#victory.on"),
        cinematic: !!document.querySelector("#hud.cinematic"),
        life: JSON.parse(c.dataset.team || "{}").life,
        lens: s.lens(),
        pos: s.state().pos,
        backdrop: s.state().backdrop,
        item: s.state().item,
        now: s.now(),
      };
    });
  const lensOff = (a, b) => Math.hypot(a.lens[0] - b.lens[0], a.lens[1] - b.lens[1], a.lens[2] - b.lens[2]);
  // Frame times while each item plays on its own (seeks replay a scene in one frame and are not timed).
  await page.evaluate(() => {
    window.frames = [];
    window.timing = "";
    let prev = performance.now();
    const tick = (t) => {
      if (window.timing) window.frames.push([t - prev, window.timing, window.__studio.now().t]);
      prev = t;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const timing = (tag) => page.evaluate((tag) => (window.timing = tag), tag);

  const start = await snap();
  for (const id of SCENES) {
    // Watched through.
    await choose("s:" + id);
    await timing(id);
    const first = await snap();
    assert.equal(first.scene, id, id + " does not play");
    assert.equal(first.backdrop, "arena", id + " is not in the arena");
    assert(first.cinematic, id + " leaves the fight HUD up");
    if (id === "intro") {
      await page.waitForSelector("#title.on", { timeout: 4000 });
    }
    await ended();
    await timing("");
    const watched = await snap();
    assert(watched.now.t > watched.now.dur - 0.02, `${id} stops at ${watched.now.t} of ${watched.now.dur}`);
    assert.equal(watched.scene, id, id + " hands back to the fight before its last frame");
    assert.equal(watched.won, "false", id + " ends the fight in the Studio");
    assert(!watched.title, id + ": the title card is still up at the end");
    assert.equal(watched.victory, id === "victory", id + ": victory card " + watched.victory);
    if (id === "clash") assert(watched.life <= 90000, "the clash deals no execution damage: " + watched.life);
    else if (id !== "victory") assert.equal(watched.life, 100000, id + " hurts the construct");
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/cinema-${id}.jpg`, quality: 80 });

    // Skipped mid-way: from 40 % straight to where watching stopped.
    await choose("rin", 400);
    await choose("s:" + id);
    await page.waitForFunction((t) => window.__studio.now().t >= t, watched.now.dur * 0.4, { timeout: 9000 });
    await seek(watched.now.t);
    const skipped = await snap();
    for (const k of ["scene", "won", "title", "victory", "cinematic", "life", "backdrop", "item"])
      assert.deepEqual(skipped[k], watched[k], `${id}: ${k} skipped ${JSON.stringify(skipped[k])}, watched ${JSON.stringify(watched[k])}`);
    assert(Math.abs(skipped.now.t - watched.now.t) < 0.01, `${id}: skipped to ${skipped.now.t}, watched to ${watched.now.t}`);
    assert(lensOff(skipped, watched) < 0.3 && Math.abs(skipped.lens[3] - watched.lens[3]) < 4, `${id}: the camera is ${lensOff(skipped, watched).toFixed(2)} m off after a skip`);
    assert(Math.hypot(skipped.pos[0] - watched.pos[0], skipped.pos[1] - watched.pos[1]) < 0.15, `${id}: Rin at ${skipped.pos} skipped, ${watched.pos} watched`);

    // 10 % straight, and 10 % by way of 50 %.
    const dur = watched.now.dur;
    await seek(dur * 0.1);
    const direct = await snap();
    await seek(dur * 0.5);
    await seek(dur * 0.1);
    const back = await snap();
    assert(Math.abs(back.now.t - dur * 0.1) <= FRAME, `${id}: sought ${dur * 0.1}, at ${back.now.t}`);
    assert(Math.abs(back.now.t - direct.now.t) <= FRAME, `${id}: ${back.now.t} by way of 50 %, ${direct.now.t} straight`);
    // The camera as tests/studio.mjs judges a sought frame: its shake is not replayed exactly.
    assert(lensOff(back, direct) < 0.3 && Math.abs(back.lens[3] - direct.lens[3]) < 4, `${id} at 10 %: the camera is ${lensOff(back, direct).toFixed(3)} m off by way of 50 %`);
    for (const k of ["scene", "title", "victory", "life"]) assert.deepEqual(back[k], direct[k], `${id} at 10 %: ${k}`);

    // Left: the stage is as the Studio opened it.
    await choose("rin", 700);
    const left = await snap();
    assert.deepEqual(
      [left.scene, left.won, left.title, left.victory, left.backdrop, left.item, left.life],
      ["", "false", false, false, start.backdrop, "rin", 100000],
      `after ${id}: ${JSON.stringify(left)}`,
    );
  }
  const report = await page.evaluate(() => {
    const by = {};
    for (const [ms, tag] of window.frames.slice(5)) (by[tag] ??= []).push(ms);
    const out = {};
    for (const [tag, d] of Object.entries(by)) {
      d.sort((a, b) => a - b);
      out[tag] = { frames: d.length, p99: +d[Math.floor(d.length * 0.99)].toFixed(1), worst: +d.at(-1).toFixed(1) };
    }
    return out;
  });
  console.table(report);
  if (process.env.SLOW) console.log(await page.evaluate(() => JSON.stringify(window.frames.filter((f) => f[0] > 30))));
  if (!SHOTS) for (const [tag, r] of Object.entries(report)) assert(r.worst < 50, `${tag}: a ${r.worst} ms frame`);
  await page.close();

  // ---- 2. The fight opens no cutscene ------------------------------------------
  // ?qa steps the game itself: Rin's basic chain at 2.2 m, against a construct on its last points.
  const qa = await open("?qa");
  await qa.waitForFunction(() => window.__qa);
  const fight = await qa.evaluate(() => {
    const q = window.__qa,
      S = q.fight,
      canvas = document.querySelector("canvas");
    const out = {};
    for (const [name, from] of [["half", 50500], ["kill", 300]]) {
      for (let i = 0; i < 40; i++) {
        S.attackTime = 0;
        q.tick(1 / 60);
      }
      q.hero.position.set(0, 0, 0.6);
      S.heading = q.hero.rotation.y = Math.PI;
      S.life = from;
      S.respawn = 0;
      q.preview("chain");
      const r = { scenes: [], hit: -1, full: -1, low: from };
      for (let i = 0; i < 600; i++) {
        S.attackTime = 0;
        S.hp = 12000;
        q.tick(1 / 60);
        const scene = canvas.dataset.scene || "";
        if (scene && !r.scenes.includes(scene)) r.scenes.push(scene);
        r.low = Math.min(r.low, S.life);
        if (r.hit < 0 && S.life < from) r.hit = i;
        if (name === "kill" && r.hit >= 0 && r.full < 0 && S.life === 100000) r.full = i;
        if (name === "half" && r.hit >= 0 && i > r.hit + 60) break;
        if (r.full >= 0) break;
      }
      out[name] = r;
    }
    return out;
  });
  console.log("fight", JSON.stringify(fight));
  assert(fight.half.hit >= 0 && fight.half.low < 50000, "the chain does not take the construct under half: " + JSON.stringify(fight.half));
  assert.deepEqual(fight.half.scenes, [], "half health opens a cutscene");
  assert(fight.kill.hit >= 0 && fight.kill.low === 0, "the chain does not defeat the construct: " + JSON.stringify(fight.kill));
  assert.deepEqual(fight.kill.scenes, [], "the killing blow opens a cutscene");
  assert(fight.kill.full >= 0 && (fight.kill.full - fight.kill.hit) / 60 <= 2.5, "health is not full again within 2.5 s: " + JSON.stringify(fight.kill));
  await qa.close();

  assert.deepEqual(errors, []);
  console.log("Cinema test passed: four Studio cutscenes, no fight cutscene, no browser errors.");
} finally {
  await browser.close();
  server.httpServer.close();
}
