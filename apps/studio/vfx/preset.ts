// Studio v2 A4: a move's look in the Kỹ năng VFX workshop as one preset (docs/studio/guide.md): the effect
// source, the seed of the fixed steps, the speed curve, which layers are on (and the shake's gain), the values of the
// shader the project tunes (kept as `blade`, its name since version 1) and the shader uniforms held. Kept in this browser under `<project's id>:studio_skill_presets_v1` (apps/studio/project/storage.ts) and written to and read from JSON
// files; `validate()` refuses anything else, an unknown version first, with the reason. The Shader tab's own presets
// (`<project's id>:studio_shader_presets_v1`, held uniforms only) are read as presets of this kind.
//   rateAt(ramp, u)     the speed curve's rate at u (0 to 1 over the move), the points joined by straight lines
//   rampSteps(ramp, n)  the frames a fixed-step run of a move `n` steps long takes under that curve
import { t } from "../lang";
import { SEED } from "../replay";
import { projectKey } from "../project/storage";

export type Ramp = [t: number, rate: number][];
export type Held = number | number[] | string;
export interface SkillPreset {
  schema: "vesper-skill-preset";
  version: 1;
  /** The effect source (V1), "game:tacet:parry". */
  source: string;
  seed: number;
  /** t from 0 to 1 over the move, rate from 0.05 to 4; 2 to 8 points, t rising, the first at 0 and the last at 1. */
  ramp: Ramp;
  /** The project's layer ids (its shake layer with its gain), shader:<material key>|<uniform>. */
  layers: Record<string, { on: boolean; gain?: number }>;
  /** The tuned shader's values by the project's field keys: a colour [r, g, b] or a number. */
  blade?: Record<string, number | [number, number, number]>;
  /** Held uniforms as the Shader tab keeps them, "<material key>|<uniform>": a number, a vector, or a colour "#rrggbb". */
  uniforms?: Record<string, Held>;
}

export const SCHEMA = "vesper-skill-preset";
const STORE = projectKey("skillPresets");
/** The Shader tab's presets (apps/studio/shaderlab.ts). */
const OLD = projectKey("shaderPresets");
export const FLAT: Ramp = [
  [0, 1],
  [1, 1],
];
export const RATE = { min: 0.05, max: 4 };
export const POINTS = { min: 2, max: 8 };

/** The rate at `u` (0 to 1 over the move): the points joined by straight lines, flat past the ends. */
export function rateAt(ramp: Ramp, u: number) {
  if (u <= ramp[0][0]) return ramp[0][1];
  for (let i = 1; i < ramp.length; i++) {
    const [t1, r1] = ramp[i];
    if (u <= t1) {
      const [t0, r0] = ramp[i - 1];
      return t1 > t0 ? r0 + ((r1 - r0) * (u - t0)) / (t1 - t0) : r1;
    }
  }
  return ramp[ramp.length - 1][1];
}
export const flat = (ramp: Ramp) => ramp.every(([, r]) => r === 1);

/** The speed curve over a move `steps` fixed steps long, turned into steps: each frame adds the rate at where the move
 *  is to a count, and the move takes as many whole 1/60 s steps as the count holds (none on a slow frame, two on a fast
 *  one). The same arithmetic runs in the Studio's frame (skill.ts), so two runs take the same steps. */
export function stepper(ramp: Ramp, steps: number) {
  let done = 0,
    acc = 0;
  return {
    /** The steps this frame moves by; 0 once the move is over. */
    next() {
      if (done >= steps) return 0;
      acc += rateAt(ramp, done / steps);
      const n = Math.min(steps - done, Math.floor(acc + 1e-9));
      acc -= n;
      done += n;
      return n;
    },
    get done() {
      return done;
    },
    get over() {
      return done >= steps;
    },
  };
}
/** The frames a fixed-step run of a move `steps` long takes under `ramp` (the count the workshop shows, and its test). */
export function rampSteps(ramp: Ramp, steps: number) {
  const s = stepper(ramp, steps);
  let frames = 0;
  while (!s.over && frames < steps * 40) {
    s.next();
    frames++;
  }
  return frames;
}

// ---- Checking a preset ----------------------------------------------------------------------------------------------
const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const rgb = (x: unknown): x is [number, number, number] => Array.isArray(x) && x.length === 3 && x.every(num);
const held = (x: unknown): x is Held =>
  num(x) || (typeof x === "string" && /^#[0-9a-f]{6}$/i.test(x)) || (Array.isArray(x) && x.length >= 2 && x.length <= 4 && x.every(num));

/** A speed curve's fault, or null. */
export function rampFault(r: unknown): string | null {
  if (!Array.isArray(r) || r.length < POINTS.min || r.length > POINTS.max) return t("the speed curve needs {min} to {max} points", { min: POINTS.min, max: POINTS.max });
  for (let i = 0; i < r.length; i++) {
    const p = r[i];
    if (!Array.isArray(p) || p.length !== 2 || !num(p[0]) || !num(p[1])) return t("point {i} of the speed curve is not [t, rate]", { i: i + 1 });
    if (p[1] < RATE.min || p[1] > RATE.max) return t("rate {p} is outside {min} to {max}", { p: p[1], min: RATE.min, max: RATE.max });
    if (i && p[0] <= r[i - 1][0]) return t("the speed curve's t must go up");
  }
  if (r[0][0] !== 0 || r[r.length - 1][0] !== 1) return t("the speed curve must go from t = 0 to t = 1");
  return null;
}

/** A preset read from a file or the browser, or the reason it is refused. Nothing is changed either way. */
export function validate(v: unknown): { ok: true; preset: SkillPreset } | { ok: false; reason: string } {
  const no = (reason: string) => ({ ok: false as const, reason });
  if (!v || typeof v !== "object" || Array.isArray(v)) return no(t("the file is not a JSON object"));
  const p = v as Record<string, unknown>;
  if (p.schema !== SCHEMA) return no(t("the schema \"{schema}\" is not \"{SCHEMA}\"", { schema: String(p.schema), SCHEMA }));
  if (p.version !== 1) return no(t("version {version} cannot be read: this Studio reads version 1 only", { version: String(p.version) }));
  if (typeof p.source !== "string") return no(t("the source is missing (the id of the effect's source)"));
  if (!Number.isInteger(p.seed) || (p.seed as number) < 0 || (p.seed as number) > 0xffffffff) return no(t("the seed must be a whole number from 0 to 4294967295"));
  const fault = rampFault(p.ramp);
  if (fault) return no(fault);
  if (!p.layers || typeof p.layers !== "object" || Array.isArray(p.layers)) return no(t("the layers are missing"));
  for (const [id, l] of Object.entries(p.layers as Record<string, unknown>)) {
    const x = l as { on?: unknown; gain?: unknown } | null;
    if (!x || typeof x.on !== "boolean") return no(t("layer {id}: on is missing", { id }));
    if (x.gain !== undefined && (!num(x.gain) || x.gain < 0 || x.gain > 1)) return no(t("layer {id}: gain must be from 0 to 1", { id }));
  }
  if (p.blade !== undefined) {
    const b = p.blade as Record<string, unknown> | null;
    if (!b || typeof b !== "object" || Array.isArray(b) || !Object.values(b).every((x) => num(x) || rgb(x))) return no(t("blade needs numbers or [r, g, b]"));
  }
  if (p.uniforms !== undefined) {
    if (!p.uniforms || typeof p.uniforms !== "object" || Array.isArray(p.uniforms)) return no(t("uniforms is not an object"));
    for (const [k, x] of Object.entries(p.uniforms as Record<string, unknown>)) {
      if (!k.includes("|")) return no(t("the uniform \"{k}\" is not written <material>|<uniform>", { k }));
      if (!held(x)) return no(t("the uniform \"{k}\": its value cannot be read", { k }));
    }
  }
  return { ok: true, preset: p as unknown as SkillPreset };
}

// ---- Kept in this browser -------------------------------------------------------------------------------------------
const readJson = (key: string): Record<string, unknown> => {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
};
/** A Shader tab preset ({ material key: { uniform: value } }) as a skill preset of `source` that holds those uniforms. */
function fromShader(source: string, p: unknown): SkillPreset | null {
  if (!p || typeof p !== "object") return null;
  const uniforms: Record<string, Held> = {};
  for (const [key, us] of Object.entries(p as Record<string, unknown>))
    if (us && typeof us === "object") for (const [u, x] of Object.entries(us as Record<string, unknown>)) if (held(x)) uniforms[`${key}|${u}`] = x;
  return { schema: SCHEMA, version: 1, source, seed: SEED, ramp: FLAT.map((x) => [...x]) as Ramp, layers: {}, uniforms };
}

/** The presets of this browser: the workshop's own by name, then the Shader tab's as "<name> (shader)". */
export function stored(source: string): { name: string; preset: SkillPreset; old: boolean }[] {
  const out: { name: string; preset: SkillPreset; old: boolean }[] = [];
  for (const [name, v] of Object.entries(readJson(STORE))) {
    const r = validate(v);
    if (r.ok) out.push({ name, preset: r.preset, old: false });
  }
  for (const [name, v] of Object.entries(readJson(OLD))) {
    const p = fromShader(source, v);
    if (p) out.push({ name: `${name} (shader)`, preset: p, old: true });
  }
  return out;
}
export function keep(name: string, p: SkillPreset | null) {
  const all = readJson(STORE);
  if (p) all[name] = p;
  else delete all[name];
  localStorage.setItem(STORE, JSON.stringify(all));
}
export const own = (name: string) => readJson(STORE)[name] as SkillPreset | undefined;
