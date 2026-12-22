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
}

/** The material's own label: its name, else its type and first uniform that is not a clock. */
const label = (m: T.ShaderMaterial) => m.name || m.type + ":" + (Object.keys(m.uniforms).find((u) => u !== "time" && u !== "uTime") ?? "");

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

/** Every shader material with uniforms under the scene, in scene order (`hidden` false: only those that draw). */
export function scanMaterials(scene: T.Object3D, hidden = true): MaterialEntry[] {
  const seen = new Map<T.ShaderMaterial, MaterialEntry>(),
    paths = new Map<T.ShaderMaterial, string>(),
    shown = new Set<T.Object3D>();
  scene.traverseVisible((o) => shown.add(o));
  scene.traverse((o) => {
    const mats = (o as T.Mesh).material;
    if (!mats) return;
    for (const m of Array.isArray(mats) ? mats : [mats]) {
      const sm = m as T.ShaderMaterial;
      if (!sm.isShaderMaterial || !Object.keys(sm.uniforms ?? {}).length) continue;
      // Studio v3 W6 (audit 14): an instanced mesh with no instance draws nothing (a swarm at rest).
      const vis = shown.has(o) && o.layers.mask !== 0 && !((o as T.InstancedMesh).isInstancedMesh && (o as T.InstancedMesh).count === 0);
      if (!vis && !hidden) continue;
      const e = seen.get(sm);
      if (e) {
        e.objects++;
        e.visible ||= vis;
        continue;
      }
      const names: string[] = [];
      for (let p: T.Object3D | null = o; p && p !== scene; p = p.parent) if (p.name) names.push(p.name);
      seen.set(sm, { key: "", legacy: "", owner: names[0] ?? "", material: sm, objects: 1, visible: vis });
      paths.set(sm, "/" + names.reverse().concat(label(sm)).join("/"));
    }
  });
  const list = [...seen.values()];
  number(list, (e) => paths.get(e.material)!, (e, k) => (e.key = k));
  // The old lab's keys: visible ones first, then in scene order (the sort is stable).
  number(
    list.slice().sort((a, b) => +b.visible - +a.visible),
    (e) => e.material.name || e.owner || label(e.material),
    (e, k) => (e.legacy = k),
  );
  return list;
}

/** The entry a key names: a stable key, a uuid, else (a key saved before U2.4) the old lab's key on this scan. */
export function findEntry(entries: readonly MaterialEntry[], key: string): MaterialEntry | undefined {
  if (key.startsWith("/")) return entries.find((e) => e.key === key);
  return entries.find((e) => e.material.uuid === key) ?? entries.find((e) => e.legacy === key);
}
