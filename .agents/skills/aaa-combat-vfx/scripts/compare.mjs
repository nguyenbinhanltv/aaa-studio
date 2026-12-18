// Step 10 of references/workflow.md: the split movie (target left, real-time right), the accent sheet and the error table.
// Usage: node compare.mjs --spec spec.json --ref ref.mp4 --take take.mp4 --out <dir>
//          [--measure take-measure.json] [--take-lead 0] [--height 540] [--dry-run]
//        node compare.mjs --spec spec.json --measure take-measure.json --out <dir>      table only, for a spec without a target
//        node compare.mjs --strip before,after --dir <folder> --frames 23,27,31 [--out strip.png] [--height 270]
// The strip puts the stills <name>-<frame>.png of capture.mjs in one row per name and one column per frame.
// The take must be captured at the spec's fps. --take-lead is the number of video frames before clip frame 0.
// The target is retimed through reference.map, so clip frame f of both halves sits on output frame f.
// Exit 0: done, 1: ffmpeg failed, 2: bad input.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve, join } from "node:path";
import { check } from "./spec-check.mjs";

/** ffmpeg setpts expression that puts reference frame N on the clip timeline. */
export function retime(spec) {
  const map = spec.reference.map;
  let expr = String(map.at(-1)[0]);
  for (let i = map.length - 1; i >= 1; i--) {
    const [a, ra] = map[i - 1], [b, rb] = map[i];
    expr = `if(lt(N,${rb}),${a}+(N-${ra})*${(b - a) / (rb - ra)},${expr})`;
  }
  return `(${expr})/(${spec.fps}*TB)`;
}

/** The two ffmpeg argument lists. Nothing runs here. */
export function plan(spec, { ref, take, out, lead = 0, height = 540 }) {
  const fps = spec.fps, side = `fps=${fps},scale=-2:${height},setsar=1`;
  const cut = lead > 0 ? `trim=start_frame=${lead},setpts=PTS-STARTPTS,` : "";
  const graph = `[0:v]setpts='${retime(spec)}',${side}[l];[1:v]${cut}${side}[r];[l][r]hstack=inputs=2:shortest=1[v]`;
  const movie = join(out, "compare.mp4"), sheet = join(out, "accents.png");
  const pick = spec.accents.map((f) => `eq(n,${f})`).join("+");
  return {
    movie: ["-y", "-i", ref, "-i", take, "-filter_complex", graph, "-map", "[v]", "-frames:v", String(spec.frames + 1), "-an", "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", movie],
    sheet: ["-y", "-i", movie, "-vf", `select='${pick}',tile=1x${spec.accents.length}`, "-frames:v", "1", "-update", "1", sheet],
  };
}

/**
 * Per-layer errors of a measured take against the spec.
 * measured: { [layer]: { birth, peak, end, sizeH: [length, thickness], coverage } }, frames in clip frames.
 */
export function table(spec, measured) {
  const ratio = (a, b) => (b > 0 && Number.isFinite(a) ? +(a / b).toFixed(3) : null);
  return spec.layers.map((l) => {
    const m = measured[l.name];
    if (!m || m.missing) return { layer: l.name, missing: true };
    return {
      layer: l.name, shared: !!m.shared,
      birth: m.birth - l.birth, peak: m.peak - l.peak, end: m.end - l.end,
      length: ratio(m.sizeH?.[0], l.sizeH[0]), thickness: ratio(m.sizeH?.[1], l.sizeH[1]), coverage: ratio(m.coverage, l.coverage),
    };
  });
}

export function markdown(spec, rows) {
  const sign = (x) => (x > 0 ? "+" + x : String(x)), cell = (x) => (x == null ? "not measured" : x);
  const lines = [`# Compare · ${spec.id}`, "", "Timing in clip frames at " + spec.fps + " fps, take minus spec. Ratios are take divided by spec. A shared window means another layer can show in the same place and frames.", "",
    "| Layer | Birth | Peak | End | Length | Thickness | Coverage |", "| --- | ---: | ---: | ---: | ---: | ---: | ---: |"];
  for (const r of rows)
    lines.push(r.missing ? `| ${r.layer} | not measured | | | | | |`
      : `| ${r.layer}${r.shared ? " (shared window)" : ""} | ${sign(r.birth)} | ${sign(r.peak)} | ${sign(r.end)} | ${cell(r.length)} | ${cell(r.thickness)} | ${cell(r.coverage)} |`);
  return lines.join("\n") + "\n";
}

/** ffmpeg arguments for a sheet of stills: one row per name, one column per frame, from <dir>/<name>-<frame>.png. */
export function strip(dir, names, frames, out, height = 270) {
  const inputs = names.flatMap((n) => frames.flatMap((f) => ["-i", join(dir, n + "-" + f + ".png")]));
  const cols = frames.length, cell = (r, c) => r * cols + c;
  const stack = (kind, labels, to) => (labels.length > 1 ? labels.join("") + kind + "=inputs=" + labels.length : labels[0] + "null") + to;
  const graph = [
    ...names.flatMap((_, r) => frames.map((_, c) => `[${cell(r, c)}:v]scale=-2:${height}[s${cell(r, c)}]`)),
    ...names.map((_, r) => stack("hstack", frames.map((_, c) => `[s${cell(r, c)}]`), `[r${r}]`)),
    stack("vstack", names.map((_, r) => `[r${r}]`), "[v]"),
  ].join(";");
  return [...inputs, "-filter_complex", graph, "-map", "[v]", "-frames:v", "1", "-y", out];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2), flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
    const need = (name) => flag(name) ?? (() => { throw Error("Missing " + name + ". Usage: node compare.mjs --spec spec.json --ref ref.mp4 --take take.mp4 --out <dir>"); })();
    if (flag("--strip")) {
      const dir = need("--dir"), names = flag("--strip").split(","), frames = need("--frames").split(",").map(Number), file = flag("--out") ?? join(dir, "strip.png");
      const run = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", ...strip(dir, names, frames, file, +(flag("--height") ?? 270))], { stdio: "inherit" });
      if (run.status !== 0) { process.exitCode = 1; throw Error("ffmpeg failed on " + file); }
      console.log("Wrote " + file);
      process.exit(0);
    }
    const spec = JSON.parse(readFileSync(need("--spec"), "utf8"));
    const problems = check(spec).errors;
    if (problems.length) throw Error("Fix the spec first:\n" + problems.join("\n"));
    const out = need("--out");
    if (!flag("--ref")) {
      mkdirSync(out, { recursive: true });
      writeFileSync(join(out, "compare.md"), markdown(spec, table(spec, JSON.parse(readFileSync(need("--measure"), "utf8")))));
      console.log("Wrote " + join(out, "compare.md"));
      process.exit(0);
    }
    if (spec.route === "R3") throw Error("Route R3 has no target clip: leave out --ref to write the table alone");
    const p = plan(spec, { ref: need("--ref"), take: need("--take"), out, lead: +(flag("--take-lead") ?? 0), height: +(flag("--height") ?? 540) });
    if (args.includes("--dry-run")) console.log(JSON.stringify(p, null, 2));
    else {
      mkdirSync(out, { recursive: true });
      for (const step of [p.movie, p.sheet]) {
        const run = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", ...step], { stdio: "inherit" });
        if (run.status !== 0) { process.exitCode = 1; throw Error("ffmpeg failed on " + step.at(-1)); }
      }
      if (flag("--measure")) writeFileSync(join(out, "compare.md"), markdown(spec, table(spec, JSON.parse(readFileSync(flag("--measure"), "utf8")))));
      console.log("Wrote " + out);
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode ||= 2;
  }
}
