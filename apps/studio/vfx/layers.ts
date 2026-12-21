// Studio v2 A4: the layers of a game move (docs/studio/guide.md), behind layers() and setLayer() of its
// effect source (adapters/game.ts):
//   blade       the meshes painted by BladeStyleConfig (packages/vfx/blade-style.ts); its ink, qi and erosion read and written,
//               and its uProgress read
//   sword-rig   Qingxiao's sword rig (packages/animation/sword-rig.ts, "Sword_Rig_v2"): its root and its wake; style.uProgress held
//               through the Shader tab's hold() (apps/studio/shaderlab.ts)
//   trail       the blade ribbon of effects() (packages/vfx/fx.ts)
//   shockwave   the rings and domes in SHOCK below, by name
//   shake       the camera shake's gain (studioCtl.shake, A5's field)
//   shader:<k>  each uniform held in the Shader tab, "<material key>|<uniform>": off gives it back to the game
// Only `visible` and uniforms change, never a material. A layer switched off is hidden for the draw alone: hidden in the
// scene's onBeforeRender and shown again in its onAfterRender, so the game's own state (which slot of a pool is live)
// is never touched and switching back on mid-move shows what is there.
import type * as T from "three";
import type { Layer } from "./source";

/** The shockwave objects by name: an object's name, or for the impact kit's pool (meshes named "impact_pool" that
 *  take a shape's geometry when spawned) the geometry's. The workshop's test checks every name is still found. */
export const SHOCK: readonly { name: string; kind: "object" | "geometry"; file: string }[] = [
  { name: "fx_ring", kind: "object", file: "packages/vfx/fx.ts" },
  { name: "havoc_ripples", kind: "object", file: "projects/studio-demo/content/vfx/havoc.ts" },
  { name: "vfx_shockwave_ring", kind: "geometry", file: "packages/vfx/impact.ts" },
  { name: "vfx_shockwave_dome", kind: "geometry", file: "packages/vfx/impact.ts" },
];
const POOL = "impact_pool";

type Held = number | number[] | string;
type Uniforms = Record<string, T.IUniform>;
export interface LayerHost {
  scene: T.Scene;
  shader: {
    /** The Shader tab's key of the first material `pick` takes (it scans the scene when it has not yet). */
    keyOf(pick: (m: T.ShaderMaterial) => boolean): string | null;
    hold(key: string, name: string, value: Held | null): boolean;
    heldValues(): Record<string, Held>;
  };
  /** The camera shake's gain, 0 to 1 (A5's arena.shake). */
  shake: { get(): number; set(v: number): void };
}
export interface BladeValues {
  ink: [number, number, number];
  qi: [number, number, number];
  erosion: number;
}

const BASE: { id: string; name: string; hint: string }[] = [
  { id: "blade", name: "Kiếm", hint: "Thân kiếm vẽ bằng BladeStyleConfig: ink, qi, erosion" },
  { id: "sword-rig", name: "Rig kiếm", hint: "Rig kiếm của Thanh Tiêu (Sword_Rig_v2) và vệt sau mũi kiếm; giữ uProgress ở thẻ Kỹ năng" },
  { id: "trail", name: "Vệt", hint: "Dải vệt lưỡi kiếm của effects() (packages/vfx/fx.ts)" },
  { id: "shockwave", name: "Sóng xung kích", hint: "Vòng và vòm của packages/vfx/fx.ts, projects/studio-demo/content/vfx/havoc.ts, packages/vfx/impact.ts theo bảng tên" },
  { id: "shake", name: "Rung camera", hint: "Hệ số rung camera khi trúng đòn (0 đến 1)" },
];
const HIDES = ["blade", "sword-rig", "trail", "shockwave"];

export function skillLayers(host: LayerHost) {
  const off = new Set<string>();
  // The shake's gain is A5's field itself while the layer is on; switched off, the field is 0 and the gain waits here.
  let parked = 1;
  /** Held uniforms switched off: the value each had, to hold again when switched on. */
  const stash = new Map<string, Held>();
  // ---- The scene's objects of each layer, found again now and then (pools are made once, items come and go) ----------
  let cache: Record<string, T.Object3D[]> | null = null,
    pool: T.Mesh[] = [],
    style: Uniforms | null = null,
    renders = 0,
    scannedAt = -1,
    children = -1;
  const seen = new Set<string>();
  function scan() {
    const c: Record<string, T.Object3D[]> = { blade: [], "sword-rig": [], trail: [], shockwave: [] };
    const objects = new Set(SHOCK.filter((s) => s.kind === "object").map((s) => s.name));
    pool = [];
    style = null;
    const wakes: T.Mesh[] = [];
    host.scene.traverse((o) => {
      if (o.name === "sword_rig_root") c["sword-rig"].push(o);
      else if (o.name === "fx_trail") c.trail.push(o);
      else if (objects.has(o.name)) {
        c.shockwave.push(o);
        seen.add(o.name);
      } else if (o.name === POOL) pool.push(o as T.Mesh);
      const u = ((o as T.Mesh).material as T.ShaderMaterial | undefined)?.uniforms;
      if (!u) return;
      if (u.uInk && u.uQi && u.uErosion) {
        c.blade.push(o);
        style ??= u;
      } else if (u.uProgress && Object.keys(u).length === 1) wakes.push(o as T.Mesh);
    });
    // The rig's wake shares the blade's uProgress and has nothing else.
    const s = style as Uniforms | null;
    if (s) c["sword-rig"].push(...wakes.filter((w) => (w.material as T.ShaderMaterial).uniforms.uProgress === s.uProgress));
    cache = c;
    scannedAt = renders;
    children = host.scene.children.length;
  }
  const fresh = () => {
    if (!cache || host.scene.children.length !== children || renders - scannedAt > 120) scan();
    return cache!;
  };
  const geometry = new Set(SHOCK.filter((s) => s.kind === "geometry").map((s) => s.name));
  // ---- Hidden for the draw alone ---------------------------------------------------------------------------------
  const hidden: T.Object3D[] = [];
  const before = host.scene.onBeforeRender,
    after = host.scene.onAfterRender;
  host.scene.onBeforeRender = function (...a) {
    before.apply(this, a);
    renders++;
    // Which shockwave shapes the pool draws (the name table's check).
    for (const m of pool) if (m.visible && geometry.has(m.geometry.name)) seen.add(m.geometry.name);
    if (!HIDES.some((id) => off.has(id))) return;
    const c = fresh();
    for (const id of HIDES) {
      if (!off.has(id)) continue;
      for (const o of c[id]) if (o.visible) (o.visible = false), hidden.push(o);
      if (id === "shockwave") for (const m of pool) if (m.visible && geometry.has(m.geometry.name)) (m.visible = false), hidden.push(m);
    }
  };
  host.scene.onAfterRender = function (...a) {
    for (const o of hidden) o.visible = true;
    hidden.length = 0;
    after.apply(this, a);
  };
  // ---- The blade's uniforms ----------------------------------------------------------------------------------------
  const uniforms = () => (fresh(), style as Uniforms | null);
  const rgbOf = (c: T.Color): [number, number, number] => [c.r, c.g, c.b];
  /** The blade's values now, or null when no BladeStyleConfig is in the scene. */
  function blade(): (BladeValues & { uProgress: number }) | null {
    const u = uniforms();
    if (!u) return null;
    return { ink: rgbOf(u.uInk.value), qi: rgbOf(u.uQi.value), erosion: u.uErosion.value, uProgress: u.uProgress.value };
  }
  let first: BladeValues | null = null;
  function setBlade(v: Partial<BladeValues>) {
    const u = uniforms();
    if (!u) return false;
    const b = blade()!;
    first ??= { ink: b.ink, qi: b.qi, erosion: b.erosion };
    if (v.ink) (u.uInk.value as T.Color).setRGB(...v.ink);
    if (v.qi) (u.uQi.value as T.Color).setRGB(...v.qi);
    if (v.erosion !== undefined) u.uErosion.value = v.erosion;
    return true;
  }
  /** The Shader tab's key of the sword rig's blade material (its uProgress is BladeStyleConfig's, shared by the rig). */
  function progressKey() {
    const u = uniforms();
    if (!u) return null;
    return host.shader.keyOf((m) => m.uniforms.uProgress === u.uProgress && !!m.uniforms.uInk);
  }
  /** Hold the sword rig's uProgress at `p` (null: give it back to the game). */
  function hold(p: number | null) {
    const key = progressKey();
    return !!key && host.shader.hold(key, "uProgress", p);
  }
  function holding(): number | null {
    const key = progressKey();
    const v = key ? host.shader.heldValues()[`${key}|uProgress`] : undefined;
    return typeof v === "number" ? v : null;
  }

  // ---- The layers --------------------------------------------------------------------------------------------------
  function layers(): Layer[] {
    const held = [...new Set([...Object.keys(host.shader.heldValues()), ...stash.keys()])];
    return [
      ...BASE.map((l) => ({ ...l, on: !off.has(l.id) })),
      ...held.map((k) => ({ id: "shader:" + k, name: "Uniform " + k.replace("|", " · "), hint: "Giá trị đang giữ ở thẻ Shader; tắt là trả cho game", on: !stash.has(k) })),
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
    if (!BASE.some((l) => l.id === id)) return false;
    if (id === "shake" && on === off.has("shake")) {
      if (on) host.shake.set(parked);
      else (parked = host.shake.get()), host.shake.set(0);
    }
    if (on) off.delete(id);
    else off.add(id);
    return true;
  }
  const gain = () => (off.has("shake") ? parked : host.shake.get());
  /** The shake's gain (0 to 1): A5's field while the layer is on. */
  function setGain(g: number) {
    g = Math.max(0, Math.min(1, g));
    if (off.has("shake")) parked = g;
    else host.shake.set(g);
  }
  /** The layers as a preset keeps them. */
  function state(): Record<string, { on: boolean; gain?: number }> {
    const out: Record<string, { on: boolean; gain?: number }> = {};
    for (const l of layers()) out[l.id] = l.id === "shake" ? { on: l.on, gain: gain() } : { on: l.on };
    return out;
  }
  /** Back to a preset's layers; a base layer it leaves out is on, a held uniform it leaves out stays as it is. */
  function apply(s: Record<string, { on: boolean; gain?: number }>) {
    stash.clear();
    for (const l of BASE) set(l.id, s[l.id]?.on ?? true);
    if (s.shake?.gain !== undefined) setGain(s.shake.gain);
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
    blade,
    setBlade,
    /** The blade's values before the workshop first changed them. */
    bladeFirst: () => first,
    hold,
    holding,
    progressKey,
    /** Every uniform the layers know as held, those switched off included (a preset keeps them all). */
    held: (): Record<string, Held> => ({ ...host.shader.heldValues(), ...Object.fromEntries(stash) }),
    /** The shockwave name table, each with whether it has been found in the scene since the page opened. */
    names: () => (fresh(), SHOCK.map((s) => ({ ...s, found: seen.has(s.name) }))),
  };
}
