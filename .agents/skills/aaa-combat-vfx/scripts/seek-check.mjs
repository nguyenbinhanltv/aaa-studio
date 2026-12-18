// Checks that an effect is a pure function of the frame (references/frame-authoring.md). No browser needed.
// Usage: node seek-check.mjs <module.mjs> [--export create] [--options '{"impact":40}']
// Exit 0: consistent, 1: problems found, 2: the module could not be loaded or does not follow the contract.
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";

const OUTCOMES = ["hit", "miss", "cancel"];

/** Everything visible about the effect at this moment, as text. */
export function snapshot(root) {
  root.updateMatrixWorld(true);
  const out = [], put = (k, v) => out.push(k + "=" + flat(v));
  const flat = (v) => {
    if (v == null || typeof v === "boolean" || typeof v === "string") return String(v);
    if (typeof v === "number") return Number.isFinite(v) ? v.toPrecision(7) : "NONFINITE";
    if (ArrayBuffer.isView(v) || Array.isArray(v)) return "[" + Array.from(v, flat).join(",") + "]";
    if (v.elements) return flat(v.elements);
    if (v.isColor) return flat([v.r, v.g, v.b]);
    if (v.isTexture) return "texture";
    if ("x" in v) return flat(["x", "y", "z", "w"].filter((k) => k in v).map((k) => v[k]));
    return "object";
  };
  root.traverse((o) => {
    put(o.name || o.type, [o.visible, o.renderOrder]);
    put("m", o.matrixWorld);
    const g = o.geometry;
    if (g) put("g", [g.drawRange.start, Number.isFinite(g.drawRange.count) ? g.drawRange.count : -1, g.instanceCount ?? -1, o.count ?? -1]);   // an untouched range is Infinity
    for (const m of [o.material].flat().filter(Boolean)) {
      put("mat", [m.visible, m.opacity]);
      if (m.color) put("c", m.color);
      for (const [k, u] of Object.entries(m.uniforms ?? {})) put("u." + k, u.value);
    }
  });
  return out.join(";");
}

/** @param make  () => effect, a fresh instance per call */
export function check(T, make) {
  const errors = [], bad = (msg) => errors.push(msg);
  const fx = make();
  for (const k of ["root", "seek", "dispose"]) if (!fx?.[k]) throw Error("The factory must return { root, frames, fps, seek, dispose }; missing " + k);
  if (!(Number.isInteger(fx.frames) && fx.frames > 0) || !(fx.fps > 0)) throw Error("frames must be a positive integer and fps positive");
  const scene = new T.Scene();
  scene.add(fx.root);
  const last = fx.frames - 1;
  const markers = fx.markers ?? [];
  markers.forEach((m, i) => {
    if (!Number.isFinite(m.frame) || m.frame < 0 || m.frame > fx.frames) bad(`marker ${i}: frame outside the effect`);
    if (i && m.frame < markers[i - 1].frame) bad(`marker ${i}: out of frame order`);
  });
  const probes = [...new Set([0, 1, Math.floor(last / 3), Math.floor(last / 2), last, ...markers.flatMap((m) => [m.frame, m.frame + 1, m.frame + 5])])]
    .filter((f) => f >= 0 && f <= last);
  const shot = (f, state) => (fx.seek(f, state), snapshot(fx.root));

  // 1. Every frame draws without a non-finite value, for every outcome.
  for (const outcome of OUTCOMES)
    for (let f = 0; f <= last; f++) {
      let s;
      try { s = shot(f, { outcome, cancelAt: Math.floor(last / 3) }); } catch (e) { bad(`seek(${f}, ${outcome}) threw: ${e.message}`); break; }
      if (s.includes("NONFINITE")) { bad(`seek(${f}, ${outcome}) produced a non-finite value`); break; }
    }

  // 2. Same frame, same picture: twice in a row, and after visiting other frames in both directions.
  for (const f of probes) {
    const first = shot(f);
    if (shot(f) !== first) bad(`frame ${f}: two calls in a row differ`);
    for (const away of [last, 0, Math.floor(last / 2)]) {
      shot(away);
      if (shot(f) !== first) { bad(`frame ${f}: differs after visiting frame ${away}`); break; }
    }
    shot(f, { outcome: "miss" });
    if (shot(f) !== first) bad(`frame ${f}: differs after drawing another outcome`);
  }

  // 3. Jumping to a frame equals playing up to it.
  const played = make(), jumped = make();
  for (const f of probes) {
    for (let k = 0; k <= f; k++) played.seek(k);
    jumped.seek(f);
    if (snapshot(played.root) !== snapshot(jumped.root)) bad(`frame ${f}: a cold jump differs from playing to it`);
    played.seek(0);
  }
  played.dispose();
  jumped.dispose();

  // 4. Nothing stays attached.
  fx.dispose();
  if (fx.root.parent) bad("dispose left the root attached");
  return { frames: fx.frames, probes: probes.length, errors };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2), flag = (name, d) => (args.includes(name) ? args[args.indexOf(name) + 1] : d);
    if (!args[0] || args[0].startsWith("--")) throw Error("Usage: node seek-check.mjs <module.mjs> [--export create] [--options '{...}']");
    const T = await import("three");
    const mod = await import(pathToFileURL(resolve(args[0])).href);
    const factory = mod[flag("--export", "create")];
    if (typeof factory !== "function") throw Error("The module has no export named " + flag("--export", "create"));
    const options = JSON.parse(flag("--options", "{}"));
    const report = check(T, () => factory(T, options));
    console.log(JSON.stringify(report, null, 2));
    if (report.errors.length) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
