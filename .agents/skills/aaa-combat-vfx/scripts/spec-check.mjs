// Checks an effect spec (references/effect-spec.md). Exit 0: consistent, 1: problems found, 2: unreadable input.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const ROUTES = ["R1", "R2", "R3"];
const SPACES = ["world", "actor", "weapon", "target", "ground", "screen"];
const DEPTHS = ["socket", "ground-plane", "target-frame", "host-path", "fixed-distance", "screen"];
const EVIDENCE = ["observed", "inferred", "designed"];
const OUTCOMES = ["hit", "miss", "cancel", "block"];
const OWNERS = ["cast", "hit", "target", "world"];
const CLOCKS = ["clip", "real"];
const END_RULES = ["fade", "cut", "detach", "pool"];

const text = (x) => typeof x === "string" && x.trim().length > 0;
const num = Number.isFinite;
const vec = (x, n) => Array.isArray(x) && x.length === n && x.every(num);
const rising = (xs) => xs.every((x, i) => i === 0 || x > xs[i - 1]);

/** @returns {{layers:number, errors:string[]}} */
export function check(spec) {
  if (!spec || typeof spec !== "object" || Array.isArray(spec)) throw Error("The spec must be a JSON object");
  const errors = [], bad = (msg) => errors.push(msg);
  const { fps, frames } = spec;
  const frame = (x) => Number.isInteger(x) && x >= 0 && x <= frames;

  for (const k of ["id", "character", "clip"]) if (!text(spec[k])) bad(`${k} is missing`);
  if (!ROUTES.includes(spec.route)) bad("route must be R1, R2 or R3");
  if (!(fps > 0)) bad("fps must be positive");
  if (!(Number.isInteger(frames) && frames > 0)) bad("frames must be a positive integer");
  if (!frame(spec.hero)) bad("hero is outside the clip");

  const ref = spec.reference;
  if (spec.route !== "R3") {
    if (!ref || !text(ref.file) || !(ref.fps > 0)) bad("reference needs file and fps");
    const map = ref?.map;
    if (!Array.isArray(map) || map.length < 2 || !map.every((p) => vec(p, 2))) bad("reference.map needs at least two [clipFrame, referenceFrame] pairs");
    else {
      if (!rising(map.map((p) => p[0])) || !rising(map.map((p) => p[1]))) bad("reference.map must increase in both columns");
      if (map[0][0] !== 0 || map.at(-1)[0] !== frames) bad("reference.map must cover the clip from frame 0 to the last frame");
    }
  }

  const beats = Array.isArray(spec.beats) ? spec.beats : [];
  if (!beats.length) bad("beats is empty");
  beats.forEach((b, i) => {
    if (!text(b.name) || !frame(b.from) || !frame(b.to) || b.from >= b.to) bad(`beat ${i}: needs name and from < to inside the clip`);
    if (i && b.from < beats[i - 1].to) bad(`beat ${b.name}: overlaps the previous beat`);
  });
  const beatNames = new Set(beats.map((b) => b.name));
  if (beatNames.size !== beats.length) bad("beat names must be unique");

  const accents = Array.isArray(spec.accents) ? spec.accents : [];
  if (!accents.length || !accents.every(frame) || !rising(accents)) bad("accents must be increasing frames inside the clip");

  const cam = spec.camera ?? {};
  if (!vec(cam.position, 3) || !vec(cam.target, 3) || !(cam.fov > 0 && cam.fov < 180) || !(cam.aspect > 0) || !["world", "actor"].includes(cam.space))
    bad("camera needs position, target, fov, aspect and space (world or actor)");
  if (!(spec.unit?.H > 0)) bad("unit.H must be the character height in scene units");

  const palette = spec.palette && typeof spec.palette === "object" ? spec.palette : {};
  if (!Object.keys(palette).length) bad("palette has no roles");
  for (const [role, key] of Object.entries(palette)) if (!text(key)) bad(`palette.${role} has no theme key`);

  const layers = Array.isArray(spec.layers) ? spec.layers : [];
  if (!layers.length) bad("layers is empty");
  const names = new Set();
  let coverage = 0;
  for (const [i, l] of layers.entries()) {
    const at = `layer ${text(l.name) ? l.name : i}`;
    if (!text(l.name)) bad(`${at}: name is missing`);
    else if (names.has(l.name)) bad(`${at}: duplicate name`);
    names.add(l.name);
    if (!beatNames.has(l.beat)) bad(`${at}: beat "${l.beat}" is not defined`);
    for (const k of ["family", "anchor", "reduced"]) if (!text(l[k])) bad(`${at}: ${k} is missing`);
    if (!OWNERS.includes(l.owner)) bad(`${at}: owner must be one of ${OWNERS.join(", ")}`);
    if (!SPACES.includes(l.space)) bad(`${at}: space must be one of ${SPACES.join(", ")}`);
    if (!DEPTHS.includes(l.depth)) bad(`${at}: depth must be one of ${DEPTHS.join(", ")}`);
    if ((l.space === "screen") !== (l.depth === "screen")) bad(`${at}: screen space and screen depth go together`);
    if (l.space === "screen" && !text(l.screenReason)) bad(`${at}: a screen layer needs screenReason`);
    if (!CLOCKS.includes(l.clock)) bad(`${at}: clock must be clip or real`);
    if (!END_RULES.includes(l.endRule)) bad(`${at}: endRule must be one of ${END_RULES.join(", ")}`);
    if (!EVIDENCE.includes(l.evidence)) bad(`${at}: evidence must be one of ${EVIDENCE.join(", ")}`);
    if (!frame(l.birth) || !frame(l.peak) || !frame(l.end) || l.birth > l.peak || l.peak > l.end || l.birth === l.end)
      bad(`${at}: needs birth <= peak <= end inside the clip, with birth < end`);
    if (!vec(l.sizeH, 2) || l.sizeH.some((x) => x <= 0)) bad(`${at}: sizeH must be [length, thickness] in character heights`);
    if (!(l.coverage >= 0 && l.coverage <= 1)) bad(`${at}: coverage must be between 0 and 1`);
    else if (frame(spec.hero) && l.birth <= spec.hero && spec.hero <= l.end) coverage += l.coverage;
    if (spec.route !== "R3" && l.evidence !== "designed" && !(Array.isArray(l.uv) && l.uv.length && l.uv.every((p) => vec(p, 2) && p.every((x) => x >= 0 && x <= 1))))
      bad(`${at}: uv needs at least one [u, v] image point between 0 and 1`);
    if (l.region !== undefined && !(vec(l.region, 4) && l.region.every((x) => x >= 0 && x <= 1) && l.region[0] < l.region[2] && l.region[1] < l.region[3]))
      bad(`${at}: region must be [u0, v0, u1, v1] between 0 and 1 with u0 < u1 and v0 < v1`);
    if (!(l.color in palette)) bad(`${at}: color "${l.color}" is not a palette role`);
    if (!Array.isArray(l.outcomes) || !l.outcomes.length || !l.outcomes.every((o) => OUTCOMES.includes(o))) bad(`${at}: outcomes must list hit, miss, cancel or block`);
    else if (l.owner === "hit" && l.outcomes.some((o) => o !== "hit")) bad(`${at}: a layer owned by the hit can only show on hit`);
  }

  const markers = Array.isArray(spec.markers) ? spec.markers : [];
  markers.forEach((m, i) => {
    if (!frame(m.frame) || !text(m.kind) || !text(m.anchor) || !(m.radiusH > 0)) bad(`marker ${i}: needs frame, kind, anchor and radiusH`);
    if (i && m.frame < markers[i - 1].frame) bad(`marker ${i}: out of frame order`);
  });

  const b = spec.budget ?? {};
  if (!(b.drawCalls > 0) || !(b.instances >= 0) || !(b.peakCoverage > 0 && b.peakCoverage <= 1)) bad("budget needs drawCalls, instances and peakCoverage");
  else {
    if (layers.length > b.drawCalls) bad(`budget: ${layers.length} layers but ${b.drawCalls} draw calls`);
    if (coverage > b.peakCoverage + 1e-9) bad(`budget: layers alive at the hero frame cover ${coverage.toFixed(2)}, over peakCoverage ${b.peakCoverage}`);
  }
  return { layers: layers.length, errors };
}

/** Converts a clip frame to a reference frame through reference.map (piecewise linear). */
export function toReference(spec, f) {
  const map = spec.reference.map;
  if (f <= map[0][0]) return map[0][1];
  for (let i = 1; i < map.length; i++) {
    const [a, ra] = map[i - 1], [b, rb] = map[i];
    if (f <= b) return ra + ((f - a) / (b - a)) * (rb - ra);
  }
  return map.at(-1)[1];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (!process.argv[2]) throw Error("Usage: node spec-check.mjs spec.json");
    const report = check(JSON.parse(readFileSync(process.argv[2], "utf8")));
    console.log(JSON.stringify(report, null, 2));
    if (report.errors.length) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
