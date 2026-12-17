// Rin04 VFX in the arena (milestone 7 step 4): the approved effects show during the hit windows of E, C, K, B4 and R,
// nothing goes NaN, no console errors; prints the layer's cost per tick and its draw calls. Saves game-camera frames round
// each move's hits to work/rin-kit04/game/qa/vfx/frames (tools: work/rin-kit04/game/vfxsheet.py builds the contact sheets).
// Headless and muted. Run from the project root: node tests/rin04-vfx.mjs   (add --no-shots to skip the frames)
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "vite";
import { chromium } from "playwright-core";
const out = "work/rin-kit04/game/qa/vfx";
const shots = !process.argv.includes("--no-shots");
mkdirSync(out + "/frames", { recursive: true });
const server = await createServer({ server: { host: "127.0.0.1", port: 5243, strictPort: true }, logLevel: "error" });
const errors = [];
let browser;
// move: how to start it, the take it plays, hits (clip frames) and which frames to keep as pictures
const MOVES = [
  { take: "A1", start: "combo1", shots: [14, 18, 26] },
  { take: "A2", start: "combo2", shots: [17, 31, 34] },
  { take: "A3", start: "combo3", shots: [24, 42, 46] },
  { take: "A4", start: "combo4", shots: [30, 44, 48] },
  { take: "A5", start: "combo5", shots: [54, 78, 84] },
  { take: "E", start: "resonance", shots: [27, 31, 66, 70], check: true },
  { take: "S", start: "dodge", shots: [4, 9] },
  { take: "C", start: "counter", shots: [14, 20, 29], check: true },
  { take: "P", start: "parry", shots: [4, 10] },
  { take: "K", start: "forte", shots: [44, 48, 54], check: true },
  { take: "B1", start: "eclipse", shots: [16, 28] },
  { take: "B2", start: "eclipse", shots: [18, 30] },
  { take: "B3", start: "eclipse", shots: [30, 53] },
  { take: "B4", start: "eclipse", shots: [56, 62, 80], check: true },
  { take: "N", start: "nhat", shots: [40, 46] },
  { take: "R", start: "liberation", shots: [60, 116, 160, 225, 244, 270, 301, 314, 350], check: true },
];
try {
  await server.listen();
  browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--mute-audio", "--enable-gpu", "--use-angle=d3d11"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (e) => errors.push(e.stack));
  page.on("console", (m) => {
    if (m.type() === "error" || /THREE.*(binding|GL_INVALID|shader error)|Rin04 VFX/i.test(m.text())) errors.push(m.text().slice(0, 600));
  });
  page.on("response", (r) => r.status() >= 400 && errors.push(r.status() + " " + r.url()));
  await page.addInitScript(() => localStorage.setItem("vesper_audio_mix_v1", JSON.stringify({ muted: true })));
  await page.goto(server.resolvedUrls.local[0] + "?qa&story=0");
  await page.waitForSelector("canvas[data-ready]", { timeout: 120000 });
  await page.waitForFunction(() => window.__qa);
  // helpers in the page
  const ready = await page.evaluate(async () => {
    const q = __qa, S = q.fight;
    const W = q.scene.getObjectByName("Rin04 VFX world"), V = W.userData.vfx;
    const model = q.scene.getObjectByName("Rin04 Golden Eclipse · W04");
    const tipNode = model.getObjectByName("Socket_Weapon_Tip"), headNode = model.getObjectByName("Socket_Head");
    const calm = () => { S.attackTime = 0; S.hp = 12000; S.invincible = 1; S.life = Math.max(S.life, 50000); };
    const place = (d) => { q.hero.position.set(0, 0, -1.6 + d); S.heading = q.hero.rotation.y = Math.PI; };
    const finite = () => {
      let bad = 0;
      W.traverseVisible((o) => {
        if (!o.isMesh) return;
        if (!o.matrixWorld.elements.every(Number.isFinite)) bad++;
        const p = o.geometry.attributes.position;
        if (p && p.usage === 35048) { const n = Math.min(p.count, (o.geometry.drawRange.count === Infinity ? p.count : o.geometry.drawRange.count) * 3); for (let i = 0; i < n * 3 && i < p.array.length; i++) if (!Number.isFinite(p.array[i])) { bad++; break; } }
        if (o.isInstancedMesh) for (let i = 0; i < o.count * 16; i++) if (!Number.isFinite(o.instanceMatrix.array[i])) { bad++; break; }
      });
      return bad;
    };
    const dev = q.device; dev.info.autoReset = false;
    let tickN = 0;
    function tick() {
      calm(); dev.info.reset(); q.tick(1 / 60); tickN++;
      const st = V.stats;
      return { take: st.take, f: +st.f.toFixed(2), vis: V.visible(), live: st.live, v2: st.v2, gh: st.ghosts, verts: st.verts, br: st.brushes, ms: +st.ms.toFixed(3), calls: dev.info.render.calls, bad: tickN % 3 === 0 ? finite() : 0 };
    }
    window.__v = {
      V, place, calm, tick,
      settle() { q.preview("idle"); for (let i = 0; i < 40; i++) tick(); },
      start(kind) {
        if (kind === "eclipse") { S.eclipse = 12; S.combo = 0; S.chain = 0; q.preview("chain"); return; }
        if (kind === "nhat") { S.eclipse = 12; S.cd.E = 0; q.press("E"); return; }
        if (kind === "forte") { S.charge = 100; S.cd.F = 0; q.press("F"); return; }
        if (kind === "liberation") { S.cd.R = 0; S.eclipse = 0; q.press("R"); return; }
        if (kind === "resonance") { S.cd.E = 0; S.eclipse = 0; q.press("E"); return; }
        q.preview(kind);
      },
      // tick until the take plays at clip frame >= f (or n ticks); returns the per-tick records
      until(take, f, n = 900) { const rec = []; for (let i = 0; i < n; i++) { const r = tick(); rec.push(r); if (r.take === take && r.f >= f) break; } return rec; },
      run(n) { const rec = []; for (let i = 0; i < n; i++) rec.push(tick()); return rec; },
      // the clip-frame data put on the live model against the bones themselves
      probe() {
        const st = V.stats, a = V.probe(st.take, st.f, "Socket_Weapon_Tip"), b = tipNode.getWorldPosition(new tipNode.position.constructor()).toArray();
        const c = V.probe(st.take, st.f, "Socket_Head"), d = headNode.getWorldPosition(new tipNode.position.constructor()).toArray();
        const full = q.blend().every(([, w]) => w > 0.999 || w < 0.001);
        return { take: st.take, f: st.f, full, tip: Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), head: Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]) };
      },
    };
    for (let i = 0; i < 300 && !V.stats.ready; i++) { q.tick(1 / 60); await new Promise((r) => setTimeout(r, 10)); }
    return V.stats.ready;
  });
  assert(ready, "VFX data did not load");
  const log = { moves: {}, probe: [] };
  for (const mv of MOVES) {
    await page.evaluate((m) => { __v.settle(); __v.place(m.take === "R" ? 4 : 2.2); __v.start(m.start); }, mv);
    const rec = [];
    // eclipse chain B1-B4 plays in order from one start; N needs E in eclipse
    for (const f of mv.shots) {
      const r = await page.evaluate(([t, ff]) => __v.until(t, ff), [mv.take, f]);
      rec.push(...r);
      const last = r[r.length - 1];
      if (last.take !== mv.take) { log.moves[mv.take] = { error: "never played " + mv.take + " (last " + last.take + ")" }; break; }
      if (shots) await page.screenshot({ path: `${out}/frames/${mv.take}_${String(f).padStart(3, "0")}.png` });
      log.probe.push(await page.evaluate(() => __v.probe()));
    }
    if (log.moves[mv.take]?.error) continue;
    rec.push(...(await page.evaluate(() => __v.run(20))));
    const mine = rec.filter((r) => r.take === mv.take);
    log.moves[mv.take] = {
      frames: mine.length,
      maxVis: Math.max(...rec.map((r) => r.vis)),
      maxCalls: Math.max(...rec.map((r) => r.calls)),
      maxVerts: Math.max(...rec.map((r) => r.verts)),
      maxBrushes: Math.max(...rec.map((r) => r.br)),
      maxGhosts: Math.max(...rec.map((r) => r.gh)),
      msMean: +(mine.reduce((a, r) => a + r.ms, 0) / Math.max(1, mine.length)).toFixed(3),
      msMax: Math.max(...mine.map((r) => r.ms)),
      bad: rec.reduce((a, r) => a + r.bad, 0),
      hitVis: mv.shots.map((f) => { const r = mine.filter((x) => Math.abs(x.f - f) <= 3); return r.length ? Math.max(...r.map((x) => x.vis)) : -1; }),
    };
  }
  // cost: the chain with the layer on and off (240 ticks each, rendering)
  const cost = await page.evaluate(() => {
    const out = {};
    for (const on of [true, false, true]) {
      __v.settle(); __v.place(2.2); __v.V.enabled = on; __v.start("chain");
      let calls = 0; const t0 = performance.now();
      for (let i = 0; i < 240; i++) calls += __v.tick().calls;
      out[on ? "on" : "off"] = { msPerTick: +((performance.now() - t0) / 240).toFixed(2), calls: +(calls / 240).toFixed(1) };
    }
    __v.V.enabled = true;
    return out;
  });
  log.cost = cost;
  writeFileSync(out + "/vfx-report.json", JSON.stringify(log, null, 1));
  for (const [k, m] of Object.entries(log.moves)) console.log(k.padEnd(3), JSON.stringify(m));
  { const c = log.probe.filter((p) => p.full), ints = c.filter((p) => Math.abs(p.f - Math.round(p.f)) < 0.01);
    console.log(`probe vs bones (m): ${c.length} frames, worst tip ${Math.max(...c.map((p) => p.tip)).toFixed(4)} head ${Math.max(...c.map((p) => p.head)).toFixed(4)}; on whole frames (${ints.length}) tip ${Math.max(0, ...ints.map((p) => p.tip)).toFixed(4)}`); }
  console.log("cost", JSON.stringify(cost));
  // checks
  for (const t of ["E", "C", "K", "B4", "R"]) {
    const m = log.moves[t];
    assert(m && !m.error, t + ": " + (m?.error ?? "missing"));
    assert(m.hitVis.some((v) => v > 0), t + " shows no effect mesh round its hits " + JSON.stringify(m.hitVis));
  }
  for (const [k, m] of Object.entries(log.moves)) if (!m.error) assert.equal(m.bad, 0, k + " has non-finite effect data");
  // mapping: head (slow) within 2 cm, sword tip within 8 cm (between frames the game slerps each bone, the layer runs a
  // Catmull-Rom through the 60 fps points); frames inside a crossfade mix two takes and are not compared
  const cmp = log.probe.filter((p) => p.full);
  assert(cmp.length > 20 && cmp.every((p) => p.tip < 0.08 && p.head < 0.02), "clip-frame mapping is off the bones: " + JSON.stringify(cmp.filter((p) => p.tip >= 0.08 || p.head >= 0.02).slice(0, 4)));
  assert.deepEqual(errors, [], "console errors");
  console.log("PASS rin04-vfx");
} catch (e) {
  console.error(e);
  if (errors.length) console.error("errors:", errors.slice(0, 8));
  process.exitCode = 1;
} finally {
  await browser?.close();
  await server.close();
}
