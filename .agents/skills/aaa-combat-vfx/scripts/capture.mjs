// Steps 01 and 19 of references/workflow.md: plays one move in the game twice, effects off and on, and writes both takes
// indexed by clip frame (video frame n is clip frame n; ticks held by hit-stop are dropped and listed).
// Usage, from the project root, under the test lock:
//   bash tools/test/locked.sh node .agents/skills/aaa-combat-vfx/scripts/capture.mjs --character <name> --move <move> --out work/vfx-ref/<name>/<move>
//     [--frames 14,27,66] [--pass both|clean|take] [--take-name take] [--distance 2.2] [--design "x,y,z,tx,ty,tz,fov"] [--no-video]
//     [--config capture.json] [--port 5263] [--width 1280] [--height 720]
// Writes clean.mp4, take.mp4, pose-<frame>.png, take-<frame>.png, camera.json and capture.json into --out. --take-name old
// names the effect pass old.mp4 and old-<frame>.png, for the effect that is in the game before a rebuild. capture.json keeps
// one record per pass name, so a later pass under another name adds to it. camera.json follows the clean pass. With --design the
// pictures come from that fixed world camera and every name gets the prefix design-. Headless and muted. It starts its own
// server on --port and closes it. Exit 0: written, 1: the game or ffmpeg failed, 2: bad input.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";

/** Chooses, for each clip frame 0..last, the tick that shows it: the first tick at or past that frame. */
export function byClipFrame(ticks, last) {
  const pick = [];
  let i = 0;
  for (let f = 0; f <= last; f++) {
    while (i < ticks.length - 1 && ticks[i].f < f - 0.5) i++;
    pick.push(i);
  }
  return pick;
}

/** Ticks the picture did not use, because the clip stood still (hit-stop) or the game stepped faster than the clip. */
export const dropped = (ticks, pick) => ticks.map((_, i) => i).filter((i) => !pick.includes(i));

/** Summary of draw calls and triangles for one pass. */
export function cost(ticks) {
  const calls = ticks.map((t) => t.calls), tris = ticks.map((t) => t.tris);
  const mean = (a) => +(a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)).toFixed(1);
  return { ticks: ticks.length, callsMean: mean(calls), callsMax: Math.max(0, ...calls), trianglesMax: Math.max(0, ...tris) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  let server, browser, failed = 1;
  try {
    failed = 2;
    const need = (name) => flag(name) ?? (() => { throw Error("Missing " + name + ". Usage: node capture.mjs --character <name> --move <move> --out work/vfx-ref/<name>/<move>"); })();
    const here = dirname(fileURLToPath(import.meta.url));
    const config = JSON.parse(readFileSync(flag("--config") ?? join(here, "../assets/capture.json"), "utf8"));
    const who = config[need("--character")];
    if (!who) throw Error("No character \"" + flag("--character") + "\" in the capture config. It has: " + Object.keys(config).join(", "));
    const move = who.moves[need("--move")];
    if (!move) throw Error("No move \"" + flag("--move") + "\" for this character. It has: " + Object.keys(who.moves).join(", "));
    const out = need("--out"), passes = { both: ["clean", "take"], clean: ["clean"], take: ["take"] }[flag("--pass") ?? "both"];
    if (!passes) throw Error("--pass must be both, clean or take");
    const design = flag("--design")?.split(",").map(Number);
    if (design && !(design.length === 7 && design.every(Number.isFinite))) throw Error("--design needs x,y,z,tx,ty,tz,fov");
    const stills = (flag("--frames") ?? "").split(",").filter(Boolean).map(Number);
    const width = +(flag("--width") ?? 1280), height = +(flag("--height") ?? 720), pre = design ? "design-" : "";
    const distance = +(flag("--distance") ?? move.distance ?? 2.2), takeName = flag("--take-name") ?? "take";
    const file = (pass) => (pass === "take" ? takeName : pass);
    failed = 1;
    const { createServer } = await import("vite");
    const { chromium } = await import("playwright-core");
    mkdirSync(join(out, "_tmp"), { recursive: true });
    server = await createServer({ server: { host: "127.0.0.1", port: +(flag("--port") ?? 5263), strictPort: true }, logLevel: "error" });
    await server.listen();
    browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--mute-audio", "--enable-gpu", "--use-angle=d3d11"] });
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e.stack).slice(0, 400)));
    await page.addInitScript(() => localStorage.setItem("vesper_audio_mix_v1", JSON.stringify({ muted: true })));
    await page.goto(server.resolvedUrls.local[0] + "?qa&story=0");
    await page.waitForSelector("canvas[data-ready]", { timeout: 120000 });
    await page.waitForFunction(() => window.__qa);
    await page.addStyleTag({ content: "body > :not(canvas) { visibility: hidden !important; }" });
    await page.evaluate(async ({ who, move, distance, design }) => {
      const q = __qa, S = q.fight;
      // "cd.skill": 0 in the config sets S.cd.skill = 0 (cooldowns go by the fighter's action names)
      const put = (values) => { for (const [path, value] of Object.entries(values ?? {})) { const keys = path.split("."), end = keys.pop(); keys.reduce((o, k) => o[k], S)[end] = value; } };
      const calm = () => { S.attackTime = 0; S.hp = q.fighter().data.hp; S.invincible = 1; S.life = Math.max(S.life, 50000); put(who.hold); };
      const V = q.camera.position.constructor, fwd = new V();
      const layer = () => q.scene.getObjectByName(who.layer);
      // the effect layer: its own switch when it has one (userData.vfx.enabled), else its visibility
      const effects = (on) => { const l = layer(); if (!l) throw Error("No object named \"" + who.layer + "\" in the scene"); if (l.userData.vfx && "enabled" in l.userData.vfx) l.userData.vfx.enabled = on; else l.visible = on; };
      for (let i = 0; i < 400 && !(layer() && (layer().userData.vfx?.stats?.ready ?? true)); i++) { q.tick(1 / 60); await new Promise((r) => setTimeout(r, 10)); }
      q.device.info.autoReset = false;
      window.__cap = {
        begin(on) {
          effects(on);
          q.preview("idle");
          for (let i = 0; i < 60; i++) { calm(); q.tick(1 / 60); }
          q.hero.position.set(0, 0, -1.6 + distance); S.heading = q.hero.rotation.y = Math.PI;
          for (let i = 0; i < 20; i++) { calm(); q.tick(1 / 60); }
          const idle = q.frame().clip;
          calm(); put(move.set); q.press(move.press);
          return idle;
        },
        step() {
          calm(); q.device.info.reset(); q.tick(1 / 60);
          const fr = q.frame(), c = q.camera, info = q.device.info.render;
          const rec = { state: fr.clip, f: +(fr.p * fr.dur * 60).toFixed(2), frames: Math.round(fr.dur * 60), calls: info.calls, tris: info.triangles };
          if (design) {
            const keep = [c.position.clone(), c.quaternion.clone(), c.fov];
            c.position.set(design[0], design[1], design[2]); c.lookAt(design[3], design[4], design[5]); c.fov = design[6]; c.updateProjectionMatrix(); c.updateMatrixWorld();
            q.render(S.pulse, 0, S.flash, S.flashKind);
            rec.cam = { position: design.slice(0, 3), target: design.slice(3, 6), fov: design[6] };
            c.position.copy(keep[0]); c.quaternion.copy(keep[1]); c.fov = keep[2]; c.updateProjectionMatrix();
          } else {
            c.getWorldDirection(fwd);
            const d = c.position.distanceTo(q.hero.position);
            rec.cam = { position: c.position.toArray().map((x) => +x.toFixed(4)), target: c.position.clone().addScaledVector(fwd, d).toArray().map((x) => +x.toFixed(4)), fov: +c.fov.toFixed(3) };
          }
          return rec;
        },
      };
    }, { who, move, distance, design });

    const record = {};
    for (const pass of passes) {
      const dir = join(out, "_tmp", pre + pass);
      rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
      const idle = await page.evaluate((fx) => __cap.begin(fx), pass === "take");
      const ticks = [];
      let state = move.state ?? null;
      for (let i = 0; i < 1500; i++) {
        const r = await page.evaluate(() => __cap.step());
        if (!state && r.state !== idle) state = r.state;
        if (r.state !== state) { if (ticks.length) break; if (i > 240) throw Error("The move never started: the game stayed in \"" + r.state + "\""); continue; }
        await page.screenshot({ path: join(dir, "t" + String(ticks.length).padStart(4, "0") + ".png") });
        ticks.push(r);
      }
      if (!ticks.length) throw Error("No frame of the move was captured");
      const last = Math.min(ticks[0].frames - 1, Math.round(ticks[ticks.length - 1].f));
      const pick = byClipFrame(ticks, last);
      const list = pick.map((i) => "file 't" + String(i).padStart(4, "0") + ".png'\nduration " + 1 / 60).join("\n") + "\n";
      writeFileSync(join(dir, "list.txt"), list);
      for (const f of stills) if (f <= last) writeFileSync(join(out, pre + (pass === "clean" ? "pose-" : takeName + "-") + f + ".png"), readFileSync(join(dir, "t" + String(pick[f]).padStart(4, "0") + ".png")));
      if (!args.includes("--no-video")) {
        const run = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", "list.txt", "-vf", "fps=60,format=yuv420p", "-c:v", "libx264", "-crf", "12", "-frames:v", String(last + 1), resolve(out, pre + file(pass) + ".mp4")], { cwd: dir });
        if (run.status !== 0) throw Error("ffmpeg failed: " + String(run.stderr).trim());
      }
      record[pass] = { state, frames: last + 1, ...cost(ticks), dropped: dropped(ticks, pick), clipFrame: ticks.map((t) => t.f), ticks };
    }
    if (record.clean && record.take && record.clean.clipFrame.join() !== record.take.clipFrame.join()) errors.push("The two passes did not play the same frames: the effect layer changes the game's timing, or the game is not deterministic");
    const base = record.clean ?? record.take, pickCam = byClipFrame(base.ticks, base.frames - 1).map((i, f) => ({ f, ...base.ticks[i].cam }));
    if (record.clean || !existsSync(join(out, pre + "camera.json"))) writeFileSync(join(out, pre + "camera.json"), JSON.stringify({ space: "world", fps: 60, aspect: +(width / height).toFixed(4), width, height, fixed: !!design, character: flag("--character"), move: flag("--move"), state: base.state, distance, frames: pickCam }, null, 1) + "\n");
    for (const r of Object.values(record)) { delete r.ticks; }
    const recFile = join(out, pre + "capture.json");
    let done = {};
    try { const old = JSON.parse(readFileSync(recFile, "utf8")); if (old.character === flag("--character") && old.move === flag("--move")) done = old.passes ?? {}; } catch { /* first run in this folder */ }
    for (const [pass, r] of Object.entries(record)) done[file(pass)] = { distance, errors, ...r };
    writeFileSync(recFile, JSON.stringify({ character: flag("--character"), move: flag("--move"), width, height, passes: done }, null, 1) + "\n");
    console.log(JSON.stringify({ out, state: base.state, frames: base.frames, clean: record.clean && cost0(record.clean), take: record.take && cost0(record.take), errors }));
    failed = errors.length ? 1 : 0;
  } catch (error) {
    console.error(error.message);
  } finally {
    await browser?.close();
    await server?.close();
    process.exitCode = failed;
  }
}

function cost0(r) { return { callsMean: r.callsMean, callsMax: r.callsMax, trianglesMax: r.trianglesMax, dropped: r.dropped.length }; }
