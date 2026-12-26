// The Shader tab's material keys (Studio upgrade U2.4). A key names a shader material the same way on every scan and
// after a reload, so presets and `held=` links find it again:
//   "/<named ancestors>/<material>"   the names of the objects above the first mesh drawing it, from the scene down
//                                     (unnamed ones skipped), then the material's name, or its type and first uniform
//   "#n"                              added in scene order when two materials would read the same (pool slots)
// Visibility plays no part, so a pool slot showing or hiding keeps every key. Keys made before U2.4 ("legacy": the
// material's name, else its owner's, numbered with the visible ones first) never start with "/" and are still found:
// each scan works out the key the old lab would have given, and find() falls back to it. A material's uuid finds it too,
// within the page. Imports only three, so tests run it in Node (tests/studio-shader-keys.mjs).
import type * as T from "three";

export interface MaterialEntry {
  /** The stable key, "/path/material". */
  key: string;
  /** The key the lab gave before U2.4, for presets and links saved then. */
  legacy: string;
  /** The first object seen drawing it, or its nearest named parent. */
  owner: string;
  material: T.ShaderMaterial;
  objects: number;
  visible: boolean;
  /** Under a named object that draws something: hidden, it is a part of what stands on stage. What draws nothing (a
   *  pool's free slot, an item not on stage) is not. */
  onStage: boolean;
}

/** The first uniform that is not a clock. */
const first = (m: T.ShaderMaterial) => Object.keys(m.uniforms).find((u) => u !== "time" && u !== "uTime") ?? "";
/** The material's own label: its name, else its type and first uniform. */
export const labelOf = (m: T.Material) => m.name || m.type + ((m as T.ShaderMaterial).uniforms ? ":" + first(m as T.ShaderMaterial) : "");
/** What a list calls it: "hue #13 · Hiyuki_Violet_fx". What tells two apart comes first, because a closed select shows
 *  some 20 letters; a type every row shares and an id no one reads are left out. The key itself stays as it is. */
export function titleOf(e: MaterialEntry): string {
  const n = /#(\d+)$/.exec(e.key.slice(e.key.lastIndexOf("/") + 1 + (e.material.name || labelOf(e.material)).length));
  const what = (e.material.name || first(e.material) || Object.keys(e.material.uniforms)[0]) + (n ? " #" + n[1] : "");
  const where = e.owner.replace(/[-_ ]?[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi, "");
  return where && where !== e.material.name ? `${what} · ${where}` : what;
}
/** Where a list puts it: an effect's or an object's own first, those of what stands on stage before the shared pools and
 *  the items away, then the unnamed ones of the whole scene (the shadows under the feet), the Studio's floor last. */
export const placeOf = (e: MaterialEntry) => (e.material.name.startsWith("studio-") || e.owner.startsWith("stage:") ? 3 : !e.owner ? 2 : e.onStage ? 0 : 1);

/** Gives each entry `base`'s name plus "#n" from the second of a name on, in the entries' order. */
function number(list: MaterialEntry[], base: (e: MaterialEntry) => string, put: (e: MaterialEntry, key: string) => void) {
  const count = new Map<string, number>();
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

/** Every shader material with uniforms under the scene, in scene order (`hidden` false: only those that draw). */
export function scanMaterials(scene: T.Object3D, hidden = true): MaterialEntry[] {
  const seen = new Map<T.ShaderMaterial, MaterialEntry>(),
    paths = new Map<T.ShaderMaterial, string>(),
    shown = new Set<T.Object3D>(),
    drawing = new Set<T.Object3D>();
  scene.traverseVisible((o) => {
    shown.add(o);
    if ((o as T.Mesh).material && draws(o)) for (let p: T.Object3D | null = o; p && !drawing.has(p); p = p.parent) drawing.add(p);
  });
  scene.traverse((o) => {
    const mats = (o as T.Mesh).material;
    if (!mats) return;
    for (const m of Array.isArray(mats) ? mats : [mats]) {
      const sm = m as T.ShaderMaterial;
      if (!sm.isShaderMaterial || !Object.keys(sm.uniforms ?? {}).length) continue;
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
        continue;
      }
      const names = above.map((p) => p.name);
      seen.set(sm, { key: "", legacy: "", owner: names[0] ?? "", material: sm, objects: 1, visible: vis, onStage });
      paths.set(sm, "/" + names.reverse().concat(labelOf(sm)).join("/"));
    }
  });
  const list = [...seen.values()];
  number(list, (e) => paths.get(e.material)!, (e, k) => (e.key = k));
  // The old lab's keys: visible ones first, then in scene order (the sort is stable).
  number(
    list.slice().sort((a, b) => +b.visible - +a.visible),
    (e) => e.material.name || e.owner || labelOf(e.material),
    (e, k) => (e.legacy = k),
  );
  return list;
}

/** The entry a key names: a stable key, a uuid, else (a key saved before U2.4) the old lab's key on this scan. */
export function findEntry(entries: readonly MaterialEntry[], key: string): MaterialEntry | undefined {
  if (key.startsWith("/")) return entries.find((e) => e.key === key);
  return entries.find((e) => e.material.uuid === key) ?? entries.find((e) => e.legacy === key);
}
