// Renders the showcase trailer, start to finish, with no screen recorder:
//
//   node scripts/render-trailer.mjs
//
// 1. builds the game and serves it (vite preview),
// 2. opens it in Chrome (GPU WebGL) at ?showcase=1, where the page does not run
//    itself: each window.__stepFrame(1/60) advances the fight by one video frame,
// 3. screenshots every frame and pipes the PNGs straight into ffmpeg,
// 4. renders the logged sound cues offline to exports/showcase_audio.wav,
// 5. masters three MP4s (H.264 High, yuv420p, 60 fps, AAC 320k, +faststart):
//      exports/wuwa_threejs_16x9_clean.mp4   2560x1440
//      exports/wuwa_threejs_16x9_hook.mp4    the same, with an intro badge
//      exports/wuwa_threejs_9x16_reels.mp4   1080x1920, rendered natively
//
// Options:
//   --only 16x9|9x16     one pass only
//   --size WxH           landscape size (default 2560x1440; 1920x1080 is the fallback)
//   --ui-scale N         HUD size (default 2). The HUD is laid out in CSS pixels,
//                        so the page is opened at size/N with deviceScaleFactor N:
//                        WebGL still renders every output pixel natively, and
//                        the HUD is drawn N times larger. 1 = a literal
//                        full-size viewport, where the HUD comes out tiny.
//   --frames N           stop after N frames (default 2100 = 35 s)
//   --stills DIR [--every N]   no video: save every Nth frame as JPEG for review
//   --dry                no capture at all: step the fight and print what happened
//   --badge "text"       the hook version's badge line (segments split on " · ")
//   --crf N              x264 quality (default 17)
//   --maxrate N          bitrate ceiling of the 1440p files in Mbit/s (default 36;
//                        the vertical file gets half). 0 = no ceiling: about
//                        80 Mbit/s, 340 MB, at CRF 17.
//   --no-build           serve the dist that is already there
import { chromium } from "playwright-core";
import { build, preview } from "vite";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, writeFileSync, statSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
const argv = process.argv.slice(2),
  flag = (name) => argv.includes("--" + name),
  opt = (name, fallback) => {
    const i = argv.indexOf("--" + name);
    return i < 0 ? fallback : argv[i + 1];
  };
const FPS = 60,
  FRAMES = Number(opt("frames", 35 * FPS)),
  SECONDS = FRAMES / FPS,
  CRF = opt("crf", "17"),
  UI = Number(opt("ui-scale", 2)),
  MAXRATE = Number(opt("maxrate", 36)),
  STILLS = opt("stills"),
  EVERY = Number(opt("every", 12)),
  DRY = flag("dry"),
  ONLY = opt("only"),
  BADGE = opt(
    "badge",
    "Built with GPT-6.3 Astra High · 15% Plus Weekly Quota · 30 Mins · Live in Three.js",
  ),
  OUT = path.join(root, "exports"),
  WORK = path.join(root, "work", "trailer");
const [LW, LH] = opt("size", "2560x1440").split("x").map(Number);
const PASSES = [
  { ratio: "16x9", width: LW, height: LH, fallback: [1920, 1080] },
  { ratio: "9x16", width: 1080, height: 1920 },
].filter((p) => !ONLY || p.ratio === ONLY);

// ---- environment ---------------------------------------------------------
function tool(name) {
  const r = spawnSync(name, ["-version"], { encoding: "utf8" });
  if (r.status !== 0)
    throw new Error(`${name} was not found on PATH. Install ffmpeg first.`);
  return r.stdout.split("\n")[0].trim();
}
console.log(tool("ffmpeg"));
tool("ffprobe");
mkdirSync(OUT, { recursive: true });
mkdirSync(WORK, { recursive: true });
if (!flag("no-build")) {
  console.log("Building…");
  await build({ logLevel: "warn" });
}
const server = await preview({
  logLevel: "warn",
  preview: { host: "127.0.0.1", port: 4190 },
});
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  args: [
    "--ignore-gpu-blocklist",
    "--enable-gpu",
    "--force-color-profile=srgb",
    "--hide-scrollbars",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--autoplay-policy=no-user-gesture-required",
  ],
});
const problems = [];

// ---- overlays (drawn once by the browser, composited by ffmpeg) ------------
// k scales a 1440p design to the frame.
async function overlay(file, width, height, html) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent;width:${width}px;height:${height}px;
     overflow:hidden;font-family:"Segoe UI",Inter,system-ui,sans-serif;color:#fff}</style>${html}`,
  );
  await page.screenshot({ path: file, omitBackground: true });
  await page.close();
  return file;
}
const badge = (width, height) => {
  const k = height / 1440,
    parts = BADGE.split(" · ");
  return overlay(
    path.join(WORK, "badge.png"),
    width,
    height,
    `<div style="position:absolute;left:${72 * k}px;top:${54 * k}px;display:flex;align-items:center;
      gap:${22 * k}px;padding:${17 * k}px ${30 * k}px ${17 * k}px ${26 * k}px;
      background:linear-gradient(90deg,#090b16e6,#0b0e1bc4);border:${Math.max(1, 1.5 * k)}px solid #ffffff2e;
      border-left:${5 * k}px solid #ff3054;border-radius:${4 * k}px;box-shadow:0 ${8 * k}px ${40 * k}px #0007;
      font-size:${25 * k}px;font-weight:600;letter-spacing:${1.3 * k}px;white-space:nowrap">
      ${parts
        .map(
          (s, i) =>
            `<span style="${i ? "color:#e9ecf5d9;font-weight:500" : "color:#fff"}">${s}</span>`,
        )
        .join(
          `<i style="width:${Math.max(1, 1.5 * k)}px;height:${24 * k}px;background:#ffffff52"></i>`,
        )}
    </div>`,
  );
};
const reelsType = (width, height) =>
  overlay(
    path.join(WORK, "reels.png"),
    width,
    height,
    `<div style="position:absolute;inset:0 0 auto 0;height:520px;background:linear-gradient(#05060ccc,#05060c85 58%,#05060c00)"></div>
     <div style="position:absolute;inset:auto 0 0 0;height:640px;background:linear-gradient(#05060c00,#05060c8c 45%,#05060cd9)"></div>
     <div style="position:absolute;left:0;right:0;top:262px;text-align:center">
       <div style="font-size:23px;font-weight:600;letter-spacing:9px;color:#ffd9a0">REAL-TIME &nbsp;·&nbsp; THREE.JS &nbsp;·&nbsp; WEBGL</div>
       <div style="margin-top:16px;font:italic 700 62px Georgia,serif;letter-spacing:2px;text-shadow:0 3px 18px #000a">Rin <span style="color:#ff3054;font-size:44px">vs.</span> Tacet Construct</div>
       <div style="margin:22px auto 0;width:120px;height:2px;background:#ff3054"></div>
     </div>
     <div style="position:absolute;left:0;right:0;bottom:376px;text-align:center">
       <div style="font-size:25px;font-weight:600;letter-spacing:8px">VESPER &nbsp;/&nbsp; RESONANCE TRAINING</div>
       <div style="margin-top:12px;font-size:20px;letter-spacing:5px;color:#e9ecf5c4">CAPTURED IN-ENGINE &nbsp;·&nbsp; 60 FPS</div>
     </div>`,
  );

// ---- ffmpeg ----------------------------------------------------------------
const BT709 = "scale=out_color_matrix=bt709:out_range=tv:flags=lanczos";
// The film ends on a short fade, with the soundtrack's own.
const END = FRAMES >= 35 * FPS ? `,fade=t=out:st=${SECONDS - 0.4}:d=0.4` : "";
const encode = (file, mbit) => [
  "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", CRF,
  ...(mbit ? ["-maxrate", mbit + "M", "-bufsize", mbit * 2 + "M"] : []),
  "-pix_fmt", "yuv420p", "-r", String(FPS), "-g", String(FPS * 2),
  "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
  "-color_range", "tv", "-frames:v", String(FRAMES), "-an", file,
]; // prettier-ignore
// PNG frames on stdin -> one silent H.264 file per version of this pass.
function master(pass, overlays) {
  const sharp = `[0:v]${BT709},format=yuv444p,unsharp=3:3:0.35:3:3:0.0`,
    tmp = (name) => path.join(WORK, name + ".video.mp4"),
    inputs = ["-f", "image2pipe", "-framerate", String(FPS), "-c:v", "png", "-i", "-"],
    over = (i) =>
      `[${i}:v]${BT709},format=yuva444p`; // prettier-ignore
  let graph, outputs;
  if (pass.ratio === "16x9") {
    inputs.push("-loop", "1", "-framerate", String(FPS), "-t", "3.6", "-i", overlays.badge); // prettier-ignore
    graph =
      `${sharp},split=2[c][h];[c]format=yuv420p${END}[clean];` +
      `${over(1)},fade=t=in:st=0.15:d=0.45:alpha=1,fade=t=out:st=3:d=0.5:alpha=1[b];` +
      `[h][b]overlay=0:0:format=yuv444:eof_action=pass,format=yuv420p${END}[hook]`;
    outputs = [
      { name: "wuwa_threejs_16x9_clean", map: "[clean]" },
      { name: "wuwa_threejs_16x9_hook", map: "[hook]" },
    ];
  } else {
    inputs.push("-loop", "1", "-framerate", String(FPS), "-t", String(SECONDS + 1), "-i", overlays.reels); // prettier-ignore
    graph =
      `${sharp}[v];${over(1)},fade=t=in:st=0.1:d=0.5:alpha=1[t];` +
      `[v][t]overlay=0:0:format=yuv444:eof_action=pass,format=yuv420p${END}[reels]`;
    outputs = [{ name: "wuwa_threejs_9x16_reels", map: "[reels]" }];
  }
  const args = ["-y", "-hide_banner", "-loglevel", "error", ...inputs, "-filter_complex", graph]; // prettier-ignore
  const mbit = pass.ratio === "16x9" ? MAXRATE : MAXRATE / 2;
  for (const o of outputs)
    args.push("-map", o.map, ...encode(tmp(o.name), mbit));
  const ff = spawn("ffmpeg", args, { stdio: ["pipe", "inherit", "inherit"] });
  return {
    ff,
    outputs: outputs.map((o) => ({ ...o, video: tmp(o.name) })),
    done: once(ff, "close"),
  };
}
function run(args) {
  const r = spawnSync("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", ...args], {
    stdio: "inherit",
  }); // prettier-ignore
  if (r.status !== 0) throw new Error("ffmpeg failed: " + args.join(" "));
}
function probe(file) {
  const r = spawnSync(
    "ffprobe",
    ["-v", "error", "-show_entries",
      "format=duration,size,bit_rate:stream=codec_name,profile,pix_fmt,width,height,r_frame_rate,nb_frames,sample_rate,channels",
      "-of", "json", file],
    { encoding: "utf8" },
  ); // prettier-ignore
  return JSON.parse(r.stdout);
}

// ---- capture ---------------------------------------------------------------
async function capture(pass, width, height) {
  if (width % UI || height % UI)
    throw new Error(`--ui-scale ${UI} does not divide ${width}x${height}`);
  const page = await browser.newPage({
    viewport: { width: width / UI, height: height / UI },
    deviceScaleFactor: UI,
  });
  page.on("pageerror", (e) => problems.push(`${pass.ratio}: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`${pass.ratio}: ${m.text()}`);
  });
  await page.goto(`${base}?showcase=1&ratio=${pass.ratio}`);
  await page.waitForFunction(() => window.__showcaseReady, null, { timeout: 120000 }); // prettier-ignore
  await page.evaluate(() => window.__showcaseReady);
  const gpu = await page.evaluate(() => {
    const c = document.querySelector("canvas"),
      gl = c.getContext("webgl2"),
      ext = gl.getExtension("WEBGL_debug_renderer_info");
    return {
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "?",
      lost: gl.isContextLost(),
      width: c.width,
      height: c.height,
    };
  });
  console.log(`\n[${pass.ratio}] ${width}x${height}  canvas ${gpu.width}x${gpu.height}  ${gpu.renderer}`); // prettier-ignore
  if (gpu.lost || gpu.width !== width || gpu.height !== height)
    throw new Error(`the GPU did not give a ${width}x${height} canvas`);
  if (/swiftshader|llvmpipe|basic render/i.test(gpu.renderer))
    problems.push(`${pass.ratio}: software rendering (${gpu.renderer})`);
  const cdp = await page.context().newCDPSession(page);
  // One video frame: step the game, then let the compositor take the frame.
  const step = () =>
    page.evaluate(
      (dt) =>
        new Promise((resolve) => {
          window.__stepFrame(dt);
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
      1 / FPS,
    );
  const shot = async (format, quality) =>
    Buffer.from(
      (
        await cdp.send("Page.captureScreenshot", {
          format,
          quality,
          optimizeForSpeed: true,
          // Device pixels: without a clip scale the capture comes back in CSS pixels.
          clip: {
            x: 0,
            y: 0,
            width: width / UI,
            height: height / UI,
            scale: UI,
          },
        })
      ).data,
      "base64",
    );
  let sink = null;
  if (STILLS) mkdirSync(path.join(STILLS, pass.ratio), { recursive: true });
  else if (!DRY) {
    sink = master(pass, {
      badge: pass.ratio === "16x9" && (await badge(width, height)),
      reels: pass.ratio === "9x16" && (await reelsType(width, height)),
    });
    sink.ff.stdin.on("error", () => {});
  }
  const t0 = Date.now();
  for (let i = 0; i < FRAMES; i++) {
    if (DRY) await page.evaluate((dt) => void window.__stepFrame(dt), 1 / FPS);
    else {
      await step();
      if (STILLS) {
        if (i % EVERY === 0)
          writeFileSync(
            path.join(STILLS, pass.ratio, `f_${String(i).padStart(4, "0")}.jpg`),
            await shot("jpeg", 88),
          ); // prettier-ignore
      } else {
        if (sink.ff.exitCode !== null) throw new Error("ffmpeg stopped early");
        const png = await shot("png");
        // PNG header: the frame must be exactly the size being mastered.
        if (
          !i &&
          (png.readUInt32BE(16) !== width || png.readUInt32BE(20) !== height)
        )
          throw new Error(
            `captured ${png.readUInt32BE(16)}x${png.readUInt32BE(20)}, not ${width}x${height}`,
          );
        if (!sink.ff.stdin.write(png)) await once(sink.ff.stdin, "drain");
      }
    }
    if (i % 300 === 299 || i === FRAMES - 1)
      console.log(
        `  frame ${i + 1}/${FRAMES}  ${((Date.now() - t0) / (i + 1)).toFixed(0)} ms/frame`,
      );
  }
  const result = {
    cues: await page.evaluate(() => window.__getAudioCueLog()),
    trace: await page.evaluate(() => window.__showcaseTrace()),
    state: await page.evaluate(() => {
      const c = document.querySelector("canvas");
      return { won: c.dataset.won, phase: c.dataset.phase, scene: c.dataset.scene };
    }), // prettier-ignore
    audio: null,
    outputs: [],
  };
  if (sink) {
    sink.ff.stdin.end();
    await sink.done;
    if (sink.ff.exitCode !== 0)
      throw new Error("ffmpeg failed on " + pass.ratio);
    result.outputs = sink.outputs;
  }
  // The sound of exactly this run, rendered offline by the page.
  if (!STILLS)
    result.audio = Buffer.from(
      await page.evaluate((s) => window.__renderShowcaseAudio(s), SECONDS),
      "base64",
    );
  await page.close();
  return result;
}

// ---- run -------------------------------------------------------------------
const made = [];
let wav = null,
  cues = null;
try {
  for (const pass of PASSES) {
    let result;
    try {
      result = await capture(pass, pass.width, pass.height);
    } catch (e) {
      if (!pass.fallback) throw e;
      console.log(`  ${e.message}; falling back to ${pass.fallback.join("x")}`);
      problems.push(`${pass.ratio}: rendered at ${pass.fallback.join("x")} (${e.message})`); // prettier-ignore
      result = await capture(pass, ...pass.fallback);
    }
    if (pass === PASSES[0] || DRY) {
      console.log("  script:");
      for (const e of result.trace)
        console.log(`   ${String(e.t.toFixed(2)).padStart(6)}  ${e.note}`);
      console.log(`  ended: phase ${result.state.phase}, won ${result.state.won}, ${result.cues.length} sound cues`); // prettier-ignore
    }
    if (
      result.state.won !== "true" &&
      result.state.scene !== "victory" &&
      FRAMES >= 2100
    )
      problems.push(`${pass.ratio}: the fight did not end in victory`);
    // Both passes must play the same fight, or one soundtrack cannot fit both.
    const key = JSON.stringify(result.cues);
    if (cues === null) cues = key;
    else if (cues !== key)
      problems.push(`${pass.ratio}: sound cues differ from the first pass`);
    writeFileSync(path.join(WORK, `cues_${pass.ratio}.json`), JSON.stringify(result.cues, null, 1)); // prettier-ignore
    if (result.audio && !wav) {
      wav = path.join(OUT, "showcase_audio.wav");
      writeFileSync(wav, result.audio);
    }
    for (const o of result.outputs) {
      const file = path.join(OUT, o.name + ".mp4");
      run(["-i", o.video, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy",
        "-c:a", "aac", "-b:a", "320k", "-ar", "48000", "-movflags", "+faststart",
        "-t", String(SECONDS), file]); // prettier-ignore
      rmSync(o.video);
      made.push(file);
    }
  }
} finally {
  await browser.close();
  await server.close();
}

// ---- report ----------------------------------------------------------------
if (wav) made.unshift(wav);
for (const file of made) {
  const info = probe(file),
    v = info.streams.find((s) => s.width),
    a = info.streams.find((s) => s.sample_rate);
  console.log(
    `\n${path.relative(root, file)}\n   ${Number(info.format.duration).toFixed(3)} s   ` +
      `${(statSync(file).size / 1048576).toFixed(1)} MB   ${(info.format.bit_rate / 1e6).toFixed(1)} Mbit/s` +
      (v
        ? `\n   video  ${v.codec_name} ${v.profile}, ${v.width}x${v.height}, ${v.pix_fmt}, ${v.r_frame_rate} fps, ${v.nb_frames} frames`
        : "") +
      (a
        ? `\n   audio  ${a.codec_name}, ${a.sample_rate} Hz, ${a.channels} ch`
        : ""),
  );
}
if (problems.length) {
  console.log("\nProblems:\n - " + [...new Set(problems)].join("\n - "));
  process.exitCode = 1;
} else console.log("\nNo browser errors.");
