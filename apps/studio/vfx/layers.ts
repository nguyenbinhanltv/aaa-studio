// Studio v2 A4: the layers of a game move (docs/studio/guide.md), behind layers() and setLayer() of its
// effect source (adapters/game.ts). The project declares them in its effects capability (packages/project-api/effects.ts
// MoveLayer, ShaderTune); the Studio knows no object, uniform or layer of its own:
//   a layer     hides the objects it names, the meshes of a pool while they show one of its named geometries, and the
//               meshes whose material has all of its uniforms; or, flagged `shake`, it is the camera shake's gain
//               (studioCtl.shake, A5's field)
//   the tune    the first material of one layer's meshes with every field's uniform: its fields read and written, its
//               held uniform read and held through the Shader tab's hold() (apps/studio/shaderlab.ts)
//   shader:<k>  each uniform held in the Shader tab, "<material key>|<uniform>": off gives it back to the game
// Only `visible` and uniforms change, never a material. A layer switched off is hidden for the draw alone: hidden before
// the scene is drawn and shown again after (render hooks layers.hide and layers.show, apps/studio/renderhooks.ts), so the
// game's own state (which slot of a pool is live) is never touched and switching back on mid-move shows what is there.
import { t } from "../lang";
import type * as T from "three";
import { renderHooks } from "../renderhooks";
import type { Layer } from "./source";

import type { EffectsCapability, MoveLayer } from "../../../packages/project-api/effects";
type Held = number | number[] | string;
type Uniforms = Record<string, T.IUniform>;
export interface LayerHost {
  scene: T.Scene;
  shader: {
    /** The Shader tab's key of the first material `pick` takes (it scans the scene when it has not yet). */
    keyOf(pick: (m: T.ShaderMaterial) => boolean): string | null;
    hold(key: string, name: string, value: Held | null): boolean;
    /** What a held uniform goes back to; undefined while nothing holds it. */
    givenBack(key: string, name: string): Held | undefined;
    heldValues(): Record<string, Held>;
  };
  /** The camera shake's gain, 0 to 1 (A5's arena.shake). */
  shake: { get(): number; set(v: number): void };
  /** The project's layers and tuned shader (its effects capability); none without it. */
  set?: EffectsCapability["layers"];
}
/** The tuned shader's values by field key: a colour as [r, g, b], a number as it is. */
export type TuneValues = Record<string, number | [number, number, number]>;

export function skillLayers(host: LayerHost) {
  const LIST: readonly MoveLayer[] = host.set?.list ?? [];
  const TUNE = host.set?.tune;
  /** The layers that hide objects (all but the shake). */
  const HIDES = LIST.filter((l) => !l.shake);
  const SHAKE = LIST.find((l) => l.shake)?.id;
  const off = new Set<string>();
  // The shake's gain is A5's field itself while the layer is on; switched off, the field is 0 and the gain waits here.
  let parked = 1;
  /** Held uniforms switched off: the value each had, to hold again when switched on. */
  const stash = new Map<string, Held>();
  // ---- The scene's objects of each layer, found again now and then (pools are made once, items come and go) ----------
  const objectsOf = new Map(HIDES.map((l) => [l.id, new Set(l.objects ?? [])]));
  const namedOf = new Map(HIDES.map((l) => [l.id, new Set((l.named ?? []).filter((s) => s.kind === "object").map((s) => s.name))]));
  const geometryOf = new Map(HIDES.map((l) => [l.id, new Set((l.named ?? []).filter((s) => s.kind === "geometry").map((s) => s.name))]));
  const pooled = HIDES.filter((l) => l.pool && geometryOf.get(l.id)!.size);
  const poolNames = new Set(pooled.map((l) => l.pool!));
  const tuneUniforms = TUNE?.fields.map((f) => f.uniform) ?? [];
  let cache: Record<string, T.Object3D[]> | null = null,
    pools = new Map<string, T.Mesh[]>(),
    style: Uniforms | null = null,
    renders = 0,
    scannedAt = -1,
    children = -1;
  const seen = new Set<string>();
  function scan() {
    const c: Record<string, T.Object3D[]> = Object.fromEntries(HIDES.map((l) => [l.id, []]));
    pools = new Map([...poolNames].map((n) => [n, []]));
    style = null;
    host.scene.traverse((o) => {
      if (poolNames.has(o.name)) pools.get(o.name)!.push(o as T.Mesh);
      const u = ((o as T.Mesh).material as T.ShaderMaterial | undefined)?.uniforms;
      for (const l of HIDES) {
        if (objectsOf.get(l.id)!.has(o.name)) c[l.id].push(o);
        else if (namedOf.get(l.id)!.has(o.name)) {
          c[l.id].push(o);
          seen.add(o.name);
        } else if (u && l.uniforms?.length && l.uniforms.every((n) => u[n])) {
          c[l.id].push(o);
          if (l.id === TUNE?.layer && tuneUniforms.every((n) => u[n])) style ??= u;
        }
      }
    });
    cache = c;
    scannedAt = renders;
    children = host.scene.children.length;
  }
  const fresh = () => {
    if (!cache || host.scene.children.length !== children || renders - scannedAt > 120) scan();
    return cache!;
  };
  // ---- Hidden for the draw alone ---------------------------------------------------------------------------------
  const hidden: T.Object3D[] = [];
  const hooks = renderHooks(host.scene);
  hooks.before("layers.hide", () => {
    renders++;
    // Which pool shapes are drawn (the name table's check).
    for (const l of pooled) {
      const g = geometryOf.get(l.id)!;
      for (const m of pools.get(l.pool!) ?? []) if (m.visible && g.has(m.geometry.name)) seen.add(m.geometry.name);
    }
    if (!HIDES.some((l) => off.has(l.id))) return;
    const c = fresh();
    for (const l of HIDES) {
      if (!off.has(l.id)) continue;
      for (const o of c[l.id]) if (o.visible) (o.visible = false), hidden.push(o);
      if (!l.pool) continue;
      const g = geometryOf.get(l.id)!;
      for (const m of pools.get(l.pool) ?? []) if (m.visible && g.has(m.geometry.name)) (m.visible = false), hidden.push(m);
    }
  });
  hooks.after("layers.show", () => {
    for (const o of hidden) o.visible = true;
    hidden.length = 0;
  });
  // ---- The tuned shader's uniforms ---------------------------------------------------------------------------------
  const uniforms = () => (TUNE ? (fresh(), style as Uniforms | null) : null);
  const HOLD = TUNE?.hold?.uniform;
  /** The tuned shader's values now (with its held uniform's), or null when no such material is in the scene. */
  function blade(): (TuneValues & Record<string, number>) | null {
    const u = uniforms();
    if (!u || !TUNE) return null;
    const v: TuneValues = {};
    for (const f of TUNE.fields) {
      const x = u[f.uniform].value;
      v[f.key] = f.kind === "rgb" ? [(x as T.Color).r, (x as T.Color).g, (x as T.Color).b] : (x as number);
    }
    if (HOLD) v[HOLD] = u[HOLD]?.value ?? 0;
    return v as TuneValues & Record<string, number>;
  }
  let first: TuneValues | null = null;
  function setBlade(v: Partial<TuneValues>) {
    const u = uniforms();
    if (!u || !TUNE) return false;
    if (!first) {
      const b = blade()!;
      first = Object.fromEntries(TUNE.fields.map((f) => [f.key, b[f.key]]));
    }
    for (const f of TUNE.fields) {
      const x = v[f.key];
      if (x === undefined) continue;
      if (f.kind === "rgb" && Array.isArray(x)) (u[f.uniform].value as T.Color).setRGB(x[0], x[1], x[2]);
      else if (f.kind === "number" && typeof x === "number") u[f.uniform].value = x;
    }
    return true;
  }
  /** The Shader tab's key of the tuned material (the material whose held uniform is the tuned one's). */
  function progressKey() {
    const u = uniforms();
    if (!u || !HOLD) return null;
    return host.shader.keyOf((m) => m.uniforms[HOLD] === u[HOLD] && tuneUniforms.every((n) => !!m.uniforms[n]));
  }
  /** Hold the tuned shader's held uniform at `p` (null: give it back to the game). */
  function hold(p: number | null) {
    const key = progressKey();
    return !!key && host.shader.hold(key, HOLD!, p);
  }
  function holding(): number | null {
    const key = progressKey();
    const v = key ? host.shader.heldValues()[`${key}|${HOLD}`] : undefined;
    return typeof v === "number" ? v : null;
  }

  /** What the held uniform goes back to once nothing holds it. */
  function unheld() {
    const key = progressKey(),
      v = key ? host.shader.givenBack(key, HOLD!) : undefined;
    return typeof v === "number" ? v : undefined;
  }

  // ---- The layers --------------------------------------------------------------------------------------------------
  function layers(): Layer[] {
    const held = [...new Set([...Object.keys(host.shader.heldValues()), ...stash.keys()])];
    return [
      ...LIST.map((l) => ({ id: l.id, name: l.name, hint: l.hint, on: !off.has(l.id) })),
      ...held.map((k) => ({ id: "shader:" + k, name: "Uniform " + k.replace("|", " · "), hint: t("The value held on the Shader card; off gives it back to the game"), on: !stash.has(k) })),
    ];
  }
  function set(id: string, on: boolean) {
    if (id.startsWith("shader:")) {
      const k = id.slice(7),
        at = k.lastIndexOf("|"),
        key = k.slice(0, at),
        name = k.slice(at + 1);
      if (on && stash.has(k)) {
        const v = stash.get(k)!;
        stash.delete(k);
        return host.shader.hold(key, name, v);
      }
      const v = host.shader.heldValues()[k];
      if (!on && v !== undefined) {
        stash.set(k, v);
        return host.shader.hold(key, name, null);
      }
      return false;
    }
    if (!LIST.some((l) => l.id === id)) return false;
    if (id === SHAKE && on === off.has(id)) {
      if (on) host.shake.set(parked);
      else (parked = host.shake.get()), host.shake.set(0);
    }
    if (on) off.delete(id);
    else off.add(id);
    return true;
  }
  const gain = () => (SHAKE && off.has(SHAKE) ? parked : host.shake.get());
  /** The shake's gain (0 to 1): A5's field while the layer is on. */
  function setGain(g: number) {
    g = Math.max(0, Math.min(1, g));
    if (SHAKE && off.has(SHAKE)) parked = g;
    else host.shake.set(g);
  }
  /** The layers as a preset keeps them. */
  function state(): Record<string, { on: boolean; gain?: number }> {
    const out: Record<string, { on: boolean; gain?: number }> = {};
    for (const l of layers()) out[l.id] = l.id === SHAKE ? { on: l.on, gain: gain() } : { on: l.on };
    return out;
  }
  /** Back to a preset's layers; a declared layer it leaves out is on, a held uniform it leaves out stays as it is. */
  function apply(s: Record<string, { on: boolean; gain?: number }>) {
    stash.clear();
    for (const l of LIST) set(l.id, s[l.id]?.on ?? true);
    if (SHAKE && s[SHAKE]?.gain !== undefined) setGain(s[SHAKE].gain!);
    for (const [id, l] of Object.entries(s)) if (id.startsWith("shader:") && !l.on) set(id, false);
  }
  return {
    layers,
    set,
    get gain() {
      return gain();
    },
    setGain,
    state,
    apply,
    /** The tuned shader as the project declared it (its heading, fields and held uniform), if any. */
    tune: TUNE,
    /** Whether the project declared a shake layer (the gain field shows only then). */
    shakes: !!SHAKE,
    blade,
    setBlade,
    /** The tuned shader's values before the workshop first changed them. */
    bladeFirst: () => first,
    hold,
    holding,
    unheld,
    progressKey,
    /** Every uniform the layers know as held, those switched off included (a preset keeps them all). */
    held: (): Record<string, Held> => ({ ...host.shader.heldValues(), ...Object.fromEntries(stash) }),
    /** The layers' name tables, each name with whether it has been found in the scene since the page opened. */
    names: () => (fresh(), HIDES.flatMap((l) => (l.named ?? []).map((s) => ({ ...s, found: seen.has(s.name) })))),
  };
}
