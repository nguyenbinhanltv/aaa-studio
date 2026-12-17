// Rin04 kit in the arena (milestone 7): chain, cancel gates, Thực, Hồi Thực, Toàn Thực,
// Huyết Nhật long/short, hit-stop tiers, step rates 30/60/120. Headless and muted.
// Run from the project root: node tests/rin04-kit.mjs
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "vite";
import { chromium } from "playwright-core";
const out = "work/rin-kit04/game/qa";
mkdirSync(out, { recursive: true });
const server = await createServer({ server: { host: "127.0.0.1", port: 5242, strictPort: true }, logLevel: "error" });
const errors = [];
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--mute-audio", "--enable-gpu", "--use-angle=d3d11"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (e) => errors.push(e.stack));
  page.on("console", (m) => {
    if (m.type() === "error" || /THREE.*(binding|GL_INVALID|shader error)/i.test(m.text())) errors.push(m.text().slice(0, 600));
  });
  page.on("response", (r) => r.status() >= 400 && errors.push(r.status() + " " + r.url()));
  await page.addInitScript(() => localStorage.setItem("vesper_audio_mix_v1", JSON.stringify({ muted: true })));
  await page.goto(server.resolvedUrls.local[0] + "?qa&story=0");
  await page.waitForSelector("canvas[data-ready]", { timeout: 120000 });
  await page.waitForFunction(() => window.__qa);
  const r = await page.evaluate(() => {
    const q = __qa,
      S = q.fight;
    const log = {};
    // Keep the construct out of it: the kit is measured on its own.
    const calm = () => {
      S.attackTime = 0;
      S.hp = 12000;
      S.invincible = 1;
    };
    const place = (d) => {
      q.hero.position.set(0, 0, -1.6 + d);
      S.heading = q.hero.rotation.y = Math.PI;
    };
    const settle = () => {
      q.preview("idle");
      for (let i = 0; i < 40; i++) {
        calm();
        q.tick(1 / 60);
      }
    };
    // Run n frames; collect takes held, hits (boss life drops), hit-stop peaks, yaw jumps.
    function run(n, dt = 1 / 60, each) {
      const rec = { takes: [], hits: 0, damage: 0, stops: [], jump: 0, states: [] };
      let life = S.life,
        yaw = q.hero.rotation.y,
        stop = 0;
      for (let i = 0; i < n; i++) {
        calm();
        each?.(i);
        q.tick(dt);
        if (S.life < life) {
          rec.hits++;
          rec.damage += life - S.life;
          life = S.life;
        }
        if (S.stop > stop + 1e-4) rec.stops.push(+S.stop.toFixed(3));
        stop = S.stop;
        let d = q.hero.rotation.y - yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        rec.jump = Math.max(rec.jump, Math.abs(d));
        yaw = q.hero.rotation.y;
        for (const [name, w] of q.blend()) if (w > 0.8 && rec.takes[rec.takes.length - 1] !== name) rec.takes.push(name);
        if (rec.states[rec.states.length - 1] !== S.state) rec.states.push(S.state);
        if (!q.hero.matrixWorld.elements.every(Number.isFinite)) throw Error("non-finite hero");
      }
      rec.jump = +rec.jump.toFixed(3);
      return rec;
    }
    // 1. Basic chain A1–A5 at 2.2 m, at 30/60/120 Hz.
    for (const hz of [60, 30, 120]) {
      settle();
      place(2.2);
      S.life = 100000;
      S.charge = 0;
      S.marks = 0;
      q.preview("chain");
      const c = run(Math.round(5.2 * hz), 1 / hz);
      log["chain" + hz] = { ...c, charge: S.charge, marks: S.marks };
    }
    // 2. Cancel gate: A1 then a second press k frames before / at / after A1 ends.
    log.gate = {};
    for (const early of [20, 10, 2, 0, -4]) {
      settle();
      place(2.2);
      q.press("attack");
      const total = Math.round(q.clips.Combo_1.duration * 60);
      let started = -1;
      run(total + 30, 1 / 60, (i) => {
        if (i === total - early) q.press("attack");
        if (started < 0 && S.state === "Combo_2") started = i;
      });
      log.gate[early] = { pressedAt: total - early, a1Ends: total, a2Starts: started };
    }
    // 3. Hồi Thực: pull back the clusters left by the chain.
    settle();
    place(2.2);
    S.life = 100000;
    S.marks = 4;
    S.charge = 10;
    S.cd.F = 0;
    q.press("F");
    const rc = run(80);
    log.recall = { ...rc, charge: S.charge, marks: S.marks };
    // 4. Khai Thực → Toàn Thực, then the eclipse chain B1–B4 and Nhật Quỹ.
    settle();
    place(2.2);
    S.charge = 100;
    S.cd.F = 0;
    q.press("F");
    const k = run(100);
    log.open = { ...k, eclipse: +S.eclipse.toFixed(2), charge: S.charge };
    S.life = 100000;
    q.preview("chain");
    log.eclipseChain = run(420);
    S.cd.E = 0;
    q.press("E");
    log.nhat = run(90);
    log.eclipseLeft = +S.eclipse.toFixed(2);
    // 5. Huyết Nhật: long take first, short (Held_Burst) after; +3000 inside Toàn Thực.
    settle();
    place(4);
    S.life = 100000;
    S.cd.R = 0;
    S.eclipse = 0;
    q.press("R");
    log.ultLong = run(Math.round(7.8 * 60));
    settle();
    place(4);
    S.life = 100000;
    S.cd.R = 0;
    S.eclipse = 5;
    q.press("R");
    log.ultShort = { ...run(Math.round(3.8 * 60)), eclipseAfter: S.eclipse };
    // 6. Viền Lửa (counter) and Bán Ảnh (dodge).
    settle();
    place(2.2);
    S.life = 100000;
    q.preview("counter");
    log.counter = run(90);
    settle();
    q.preview("dodge");
    log.dodge = run(70);
    // 7. Frame cost: 240 ticks with rendering.
    settle();
    q.preview("chain");
    const t0 = performance.now();
    for (let i = 0; i < 240; i++) {
      calm();
      q.tick(1 / 60);
    }
    log.msPerTick = +((performance.now() - t0) / 240).toFixed(2);
    return log;
  });
  writeFileSync(out + "/kit-report.json", JSON.stringify(r, null, 1));
  await page.screenshot({ path: out + "/kit-arena.png" });
  console.log(JSON.stringify(r, null, 1));
  // Checks.
  for (const hz of [60, 30, 120]) {
    const c = r["chain" + hz];
    for (const t of ["A1", "A2", "A3", "A4", "A5"]) assert(c.takes.includes(t), hz + " Hz missing " + t);
    assert.equal(c.hits, r.chain60.hits, hz + " Hz hit count");
  }
  assert.equal(r.chain60.hits, 13, "chain hits");
  assert.equal(r.chain60.charge, 22, "chain Thực");
  assert.equal(r.chain60.marks, 4, "chain clusters");
  assert(r.recall.takes.includes("F") && r.recall.marks === 0, "recall");
  assert.equal(r.recall.charge, 10 + 12, "recall Thực");
  assert(r.open.takes.includes("K") && r.open.eclipse > 10, "Khai Thực");
  for (const t of ["B1", "B2", "B3", "B4"]) assert(r.eclipseChain.takes.includes(t), "eclipse " + t);
  assert(r.nhat.takes.includes("N"), "Nhật Quỹ");
  assert(r.ultLong.takes.includes("R"), "long ult");
  assert.equal(r.ultLong.hits, 17, "long ult hits");
  // hit() adds its own crits and bonuses on top of the kit power.
  assert(r.ultLong.damage >= 15000, "long ult damage");
  assert(r.ultShort.takes.includes("Held_Burst"), "short ult");
  assert.equal(r.ultShort.damage, 18000, "short ult in Toàn Thực");
  assert.equal(r.ultShort.eclipseAfter, 0, "ult ends Toàn Thực");
  assert(r.counter.takes.includes("C") && r.counter.hits === 2, "Viền Lửa");
} finally {
  await browser?.close();
  await server.close();
}
assert.deepEqual(errors, []);
console.log("rin04-kit ok");
