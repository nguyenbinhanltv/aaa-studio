// Steps 10 and 19 of references/workflow.md: measures what an effect adds to the clean take, per layer of the spec.
// Usage: node measure.mjs --spec spec.json --clean clean.mp4 --take take.mp4 --out take-measure.json
//          [--target] [--mode add|diff] [--threshold 24] [--take-lead 0] [--clean-lead 0] [--width 320]
// Both videos come from the camera recorded in the spec. --target says the take is the reference clip: it is retimed
// through reference.map first. "add" counts pixels the effect made brighter; "diff" counts any change, for dark layers.
// A layer is measured inside its optional "region" [u0, v0, u1, v1]; without one it gets the whole frame.
// Exit 0: written, 1: ffmpeg failed, 2: bad input.
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { check } from "./spec-check.mjs";
import { retime } from "./compare.mjs";

/** Pixels of one character height at the target's distance, for a frame `height` pixels tall. */
export function pixelsPerH(spec, height) {
  const { position: p, target: t, fov } = spec.camera;
  const d = Math.hypot(p[0] - t[0], p[1] - t[1], p[2] - t[2]);
  return (spec.unit.H / (2 * d * Math.tan((fov * Math.PI) / 360))) * height;
}

/**
 * frames: one Uint8Array of width*height difference values per clip frame, frame 0 first.
 * @returns {{ [layer]: { birth, peak, end, sizeH: [long, null], coverage, shared } }}
 */
export function analyze(spec, frames, width, height, { threshold = 24, pad = 12 } = {}) {
  const perH = pixelsPerH(spec, height), out = {};
  const win = (l) => ({ r: l.region ?? [0, 0, 1, 1], a: l.birth, z: l.end });
  const overlap = (p, q) => p.a - pad < q.z + pad && q.a - pad < p.z + pad &&   // the search window reaches `pad` frames past each layer
     p.r[0] < q.r[2] && q.r[0] < p.r[2] && p.r[1] < q.r[3] && q.r[1] < p.r[3];
  for (const [i, l] of spec.layers.entries()) {
    const [u0, v0, u1, v1] = l.region ?? [0, 0, 1, 1];
    const x0 = Math.floor(u0 * width), x1 = Math.ceil(u1 * width), y0 = Math.floor(v0 * height), y1 = Math.ceil(v1 * height);
    const from = Math.max(0, l.birth - pad), to = Math.min(frames.length - 1, l.end + pad);
    const cover = [], box = [];
    for (let f = from; f <= to; f++) {
      const px = frames[f];
      let n = 0, bx0 = width, bx1 = -1, by0 = height, by1 = -1;
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++)
          if (px[y * width + x] > threshold) { n++; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
      cover.push(n / (width * height));
      box.push(n ? [bx1 - bx0 + 1, by1 - by0 + 1] : [0, 0]);
    }
    if (!cover.length) { out[l.name] = { missing: true }; continue; }
    const base = [...cover].sort((a, b) => a - b)[Math.floor(cover.length * 0.1)];
    let k = 0;
    cover.forEach((c, j) => { if (c > cover[k]) k = j; });
    const top = cover[k] - base;
    if (!(top > 0)) { out[l.name] = { missing: true }; continue; }
    let a = k, z = k;                                        // the stretch around the peak above a fifth of its height
    while (a > 0 && cover[a - 1] - base > top * 0.2) a--;
    while (z < cover.length - 1 && cover[z + 1] - base > top * 0.2) z++;
    out[l.name] = {
      birth: from + a, peak: from + k, end: from + z,
      sizeH: [+(Math.max(...box[k]) / perH).toFixed(3), null],   // long side of the bounding box; thickness needs a section, not a box
      coverage: +top.toFixed(4),
      shared: spec.layers.some((o, j) => j !== i && overlap(win(l), win(o))),   // another layer can show in the same window: the numbers may include it
    };
  }
  return out;
}

/** ffmpeg arguments that write one gray difference frame per clip frame to stdout. */
export function plan(spec, { clean, take, target = false, mode = "add", takeLead = 0, cleanLead = 0, width = 320 }) {
  const height = Math.round(width / spec.camera.aspect / 2) * 2, fps = spec.fps;
  const fit = `fps=${fps},scale=${width}:${height}:flags=area,setsar=1`;
  const lead = (n) => (n > 0 ? `trim=start_frame=${n},setpts=PTS-STARTPTS,` : "");
  const top = target ? `setpts='${retime(spec)}',${fit}` : `${lead(takeLead)}${fit}`;
  const blend = mode === "diff" ? "difference" : "subtract";   // subtract: take minus clean, clamped at 0
  const graph = `[0:v]${top}[t];[1:v]${lead(cleanLead)}${fit}[c];[t][c]blend=all_mode=${blend},format=gray[v]`;
  return { width, height, args: ["-i", take, "-i", clean, "-filter_complex", graph, "-map", "[v]", "-frames:v", String(spec.frames + 1), "-f", "rawvideo", "-pix_fmt", "gray", "-"] };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2), flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
    const need = (name) => flag(name) ?? (() => { throw Error("Missing " + name + ". Usage: node measure.mjs --spec spec.json --clean clean.mp4 --take take.mp4 --out take-measure.json"); })();
    const spec = JSON.parse(readFileSync(need("--spec"), "utf8"));
    const problems = check(spec).errors;
    if (problems.length) throw Error("Fix the spec first:\n" + problems.join("\n"));
    const target = args.includes("--target");
    if (target && spec.route === "R3") throw Error("Route R3 has no target clip to measure");
    const p = plan(spec, { clean: need("--clean"), take: need("--take"), target, mode: flag("--mode") ?? "add",
      takeLead: +(flag("--take-lead") ?? 0), cleanLead: +(flag("--clean-lead") ?? 0), width: +(flag("--width") ?? 320) });
    const run = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", ...p.args], { maxBuffer: 1 << 30 });
    if (run.status !== 0) { process.exitCode = 1; throw Error("ffmpeg failed: " + String(run.stderr).trim()); }
    const size = p.width * p.height, frames = [];
    for (let o = 0; o + size <= run.stdout.length; o += size) frames.push(run.stdout.subarray(o, o + size));
    if (!frames.length) throw Error("No frames decoded");
    const result = analyze(spec, frames, p.width, p.height, { threshold: +(flag("--threshold") ?? 24) });
    writeFileSync(need("--out"), JSON.stringify(result, null, 2) + "\n");
    console.log(JSON.stringify({ frames: frames.length, layers: Object.keys(result).length, missing: Object.values(result).filter((r) => r.missing).length }));
  } catch (error) {
    console.error(error.message);
    process.exitCode ||= 2;
  }
}
