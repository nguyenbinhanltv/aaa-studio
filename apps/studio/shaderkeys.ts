// The Shader tab's material keys (Studio upgrade U2.4). A key names a shader material the same way on every scan and
// after a reload, so presets and `held=` links find it again:
//   "/<named ancestors>/<material>"   the names of the objects above the first mesh drawing it, from the scene down
//                                     (unnamed ones skipped), then the material's name, or its type and first uniform
//   "#n"                              added in scene order when two materials would read the same (pool slots)
// Visibility plays no part, so a pool slot showing or hiding keeps every key. Keys made before U2.4 ("legacy": the
// material's name, else its owner's, numbered with the visible ones first) never start with "/" and are still found:
// each scan works out the key the old lab would have given, and find() falls back to it. A material's uuid finds it too,
// within the page. Imports only three, so tests run it in Node (tests/studio-shader-keys.mjs).
// HU13: a plain material (one of three.js's own) of the item on stage is in the list too, under a key of the same form,
// and the copies that draw a VRM's outline are part of the material they were made from: one entry, one value for all.
import type * as T from "three";

/** What can be set on a material, by name: the uniforms of a shader, the properties of a plain material. */
export type Slots = Record<string, T.IUniform>;

export interface MaterialEntry {
  /** The stable key, "/path/material". */
  key: string;
  /** The key the lab gave before U2.4, for presets and links saved then. */
  legacy: string;
  /** The first object seen drawing it, or its nearest named parent. */
  owner: string;
  material: T.Material;
  slots: Slots;
  /** The copies that draw its outline: they take each value with it. */
  outlines: T.Material[];
  objects: number;
  visible: boolean;
  /** Under a named object that draws something: hidden, it is a part of what stands on stage. What draws nothing (a
   *  pool's free slot, an item not on stage) is not. */
  onStage: boolean;
  /** It is on the item on stage. */
  ofItem: boolean;
}

/** The settings of a plain material the lab offers, those it has. None of them makes three.js build another shader, at no
 *  value; what does (a cut by alpha, a coat of lacquer, see-through glass) stays out. */
const PLAIN = ["color", "opacity", "emissive", "emissiveIntensity", "roughness", "metalness", "specular", "shininess", "envMapIntensity"];
const plain = new WeakMap<T.Material, Slots>();
/** A plain material's settings, to read and write as uniforms. */
function plainSlots(m: T.Material): Slots {
  let slots = plain.get(m);
  if (!slots) {
    const own = m as unknown as Record<string, unknown>;
    // How much shows through counts only for one that is drawn see-through, and three.js takes the strength of the reflections
    // from the scene unless the material has a picture of its own for them, which none has that comes from a glTF file.
    const names = PLAIN.filter((n) => own[n] != null && (n !== "opacity" || m.transparent) && (n !== "envMapIntensity" || own.envMap));
    slots = Object.fromEntries(names.map((n) => [n, { get value() { return own[n]; }, set value(v) { own[n] = v; } }]));
    plain.set(m, slots);
  }
  return slots;
}
export const isShader = (m: T.Material): m is T.ShaderMaterial => (m as T.ShaderMaterial).isShaderMaterial;
/** What can be set on `m`. */
export const slotsOf = (m: T.Material): Slots => (isShader(m) ? (m.uniforms ?? {}) : plainSlots(m));
/** A copy of a VRM material that draws its outline. */
const isOutline = (m: T.Material) => !!(m as { isOutline?: boolean }).isOutline;

/** The first uniform that is not a clock. */
const first = (m: T.Material) => (isShader(m) ? (Object.keys(m.uniforms).find((u) => u !== "time" && u !== "uTime") ?? "") : "");
/** The material's own label: its name, else its type and, of a shader, its first uniform. */
export const labelOf = (m: T.Material) => m.name || (isShader(m) ? m.type + ":" + first(m) : m.type);
/** What a list calls it: "hue #13 · Hiyuki_Violet_fx". What tells two apart comes first, because a closed select shows
 *  some 20 letters; a type every row shares and an id no one reads are left out. The key itself stays as it is. */
export function titleOf(e: MaterialEntry): string {
  const n = /#(\d+)$/.exec(e.key.slice(e.key.lastIndexOf("/") + 1 + (e.material.name || labelOf(e.material)).length));
  const what = (e.material.name || first(e.material) || (isShader(e.material) ? Object.keys(e.slots)[0] : e.material.type)) + (n ? " #" + n[1] : "");
  const where = e.owner.replace(/[-_ ]?[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi, "");
  return where && where !== e.material.name ? `${what} · ${where}` : what;
}
/** Where a list puts it: an effect's or an object's own first, those of what stands on stage before the shared pools and
 *  the items away, then the unnamed ones of the whole scene (the shadows under the feet), the Studio's floor last. */
export const placeOf = (e: MaterialEntry) => (e.material.name.startsWith("studio-") || e.owner.startsWith("stage:") ? 3 : !e.owner ? 2 : e.onStage ? 0 : 1);

/** Gives each entry `base`'s name plus "#n" from the second of a name on, in the entries' order. */
function number(list: MaterialEntry[], base: (e: MaterialEntry) => string, put: (e: MaterialEntry, key: string) => void, count = new Map<string, number>()) {
  for (const e of list) {
    const b = base(e),
      n = (count.get(b) ?? 0) + 1;
    count.set(b, n);
    put(e, n > 1 ? `${b}#${n}` : b);
  }
}

/** Studio v3 W6 (audit 14): an instanced mesh with no instance draws nothing (a swarm at rest). A body the Rig tab draws
 *  another way is off every layer and counts as drawn. */
const draws = (o: T.Object3D) => (o.layers.mask !== 0 || o.userData.studioHidden === true) && !((o as T.InstancedMesh).isInstancedMesh && (o as T.InstancedMesh).count === 0);

/** Every shader material with uniforms under the scene, in scene order (`hidden` false: only those that draw), then the
 *  plain ones of `item`, the parts of the scene that are the item on stage. */
export function scanMaterials(scene: T.Object3D, hidden = true, item: readonly T.Object3D[] = []): MaterialEntry[] {
  const seen = new Map<T.Material, MaterialEntry>(),
    paths = new Map<T.Material, string>(),
    /** Each outline's copy and the material it goes with. */
    outlineOf = new Map<T.Material, T.Material>(),
    own = new Set<T.Object3D>(),
    shown = new Set<T.Object3D>(),
    drawing = new Set<T.Object3D>();
  scene.traverseVisible((o) => {
    shown.add(o);
    if ((o as T.Mesh).material && draws(o)) for (let p: T.Object3D | null = o; p && !drawing.has(p); p = p.parent) drawing.add(p);
  });
  // As the tab Materials counts them (characters/model.ts meshesOf): a root, or what stands right under it, that is hidden is
  // another item, put away; and what the Studio draws on a model is not the model's.
  const take = (o: T.Object3D, deep: number) => {
    if ((deep < 2 && !o.visible) || o.userData.studio === true) return;
    own.add(o);
    for (const c of o.children) take(c, deep + 1);
  };
  for (const root of item) take(root, 0);
  scene.traverse((o) => {
    const mats = (o as T.Mesh).material;
    if (!mats) return;
    const list = Array.isArray(mats) ? mats : [mats],
      ofItem = own.has(o);
    for (const sm of list) {
      // Lines and points of a plain colour are the Studio's marks: the skeleton, a trail.
      if (isShader(sm) ? !Object.keys(sm.uniforms ?? {}).length : !ofItem || !(o as T.Mesh).isMesh || !Object.keys(plainSlots(sm)).length) continue;
      const drawn = isOutline(sm) ? list.find((m) => !isOutline(m)) : undefined;
      if (drawn) outlineOf.set(sm, drawn);
      const vis = shown.has(o) && draws(o);
      if (!vis && !hidden) continue;
      const above: T.Object3D[] = [];
      for (let p: T.Object3D | null = o; p && p !== scene; p = p.parent) if (p.name) above.push(p);
      const onStage = above.some((p) => drawing.has(p));
      const e = seen.get(sm);
      if (e) {
        e.objects++;
        e.visible ||= vis;
        e.onStage ||= onStage;
        e.ofItem ||= ofItem;
        continue;
      }
      const names = above.map((p) => p.name);
      seen.set(sm, { key: "", legacy: "", owner: names[0] ?? "", material: sm, slots: slotsOf(sm), outlines: [], objects: 1, visible: vis, onStage, ofItem });
      paths.set(sm, "/" + names.reverse().concat(labelOf(sm)).join("/"));
    }
  });
  // The shaders are counted first, with the outlines' copies: so each keeps the key it had before plain materials came in.
  const list = [...seen.values()],
    shaders = list.filter((e) => isShader(e.material)),
    others = list.filter((e) => !isShader(e.material)),
    count = new Map<string, number>();
  for (const part of [shaders, others]) number(part, (e) => paths.get(e.material)!, (e, k) => (e.key = k), count);
  // The old lab's keys: visible ones first, then in scene order (the sort is stable).
  number(
    shaders.slice().sort((a, b) => +b.visible - +a.visible),
    (e) => e.material.name || e.owner || labelOf(e.material),
    (e, k) => (e.legacy = k),
  );
  for (const e of shaders) {
    const drawn = seen.get(outlineOf.get(e.material)!);
    if (!drawn) continue;
    drawn.outlines.push(e.material);
    was.set(drawn, [...(was.get(drawn) ?? []), e]);
    seen.delete(e.material);
  }
  return [...shaders, ...others].filter((e) => seen.has(e.material));
}

/** The entries an outline's copies had of their own, by the one they are part of: a preset or a link may name them. */
const was = new WeakMap<MaterialEntry, MaterialEntry[]>();

/** The entry a key names: a stable key, a uuid, else (a key saved before U2.4) the old lab's key on this scan. */
export function findEntry(entries: readonly MaterialEntry[], key: string): MaterialEntry | undefined {
  const by = (named: (e: MaterialEntry) => boolean) => entries.find(named) ?? entries.find((e) => was.get(e)?.some(named));
  if (key.startsWith("/")) return by((e) => e.key === key);
  return by((e) => e.material.uuid === key) ?? (key ? by((e) => e.legacy === key) : undefined);
}
