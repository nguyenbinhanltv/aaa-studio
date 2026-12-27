// HU12: parts of the item put away to see what is under them, a coat over a body say. A part is one material, by the id its
// card in Vật liệu has (./model.ts). With it go the copy that draws its edge, and the same part at the model's other levels
// of detail, where these have materials of their own. It is a way to look, as the material modes are: nothing of the model or
// the project changes, a link and a note keep it, and another item has all of its parts.
import * as T from "three";
import { labelOf } from "../shaderkeys";
import { computed, every, signal, type Read } from "../ui/store";
import { bringBack, isAway, putAway } from "./away";
import { idsOf, isEdge, meshesOf } from "./model";

const listOf = (m: T.Mesh) => [m.material].flat();

/** A material with all that goes with it. */
function withIt(part: T.Material, meshes: readonly T.Mesh[]) {
  const all = new Set([part]);
  for (const mesh of meshes) {
    if (!listOf(mesh).includes(part)) continue;
    let level: T.Object3D = mesh;
    while (level.parent && !(level.parent as T.LOD).isLOD) level = level.parent;
    if (!level.parent) continue;
    // By its name, and of several with one name by their order.
    const of = (l: T.Object3D) => {
      const found = new Set<T.Material>();
      l.traverse((o) => {
        if ((o as T.Mesh).isMesh) for (const m of listOf(o as T.Mesh)) if (!isEdge(m) && labelOf(m) === labelOf(part)) found.add(m);
      });
      return [...found];
    };
    const at = of(level).indexOf(part);
    for (const { object } of (level.parent as T.LOD).levels) {
      const same = of(object)[at];
      if (same) all.add(same);
    }
  }
  for (const mesh of meshes) {
    const list = listOf(mesh);
    // An edge lies on the geometry of the material it goes with, right after it (three-vrm).
    list.forEach((m, i) => isEdge(m) && all.has(list[i - 1]) && all.add(m));
  }
  return all;
}

export interface HiddenHost {
  roots(): T.Object3D[];
  skip(o: T.Object3D): boolean;
  /** Parts went or came: what is drawn in place of the model has to follow. */
  changed(): void;
}

export function studioParts(o: HiddenHost) {
  const parts = new Map<string, Set<T.Material>>(),
    count = signal(0),
    /** Counts up with every change, for what shows which part is away. */
    rev = signal(0);

  const find = () => {
    const ids = new Map<string, T.Material>();
    for (const [m, id] of idsOf(o.roots(), o.skip)) if (!isEdge(m)) ids.set(id, m);
    return ids;
  };
  /** Exactly `wanted` is away; gives the ids the item has not. A part whose model is not there just now stays as it is. */
  function put(wanted: readonly string[]) {
    const ids = find(),
      meshes = meshesOf(o.roots(), o.skip),
      before = new Set([...parts.values()].flatMap((s) => [...s])),
      was = new Map(parts),
      missing: string[] = [];
    parts.clear();
    for (const id of new Set(wanted)) {
      const m = ids.get(id);
      if (!m && !was.has(id)) missing.push(id);
      else if (!m || ![...parts.values()].some((s) => s.has(m))) parts.set(id, m ? withIt(m, meshes) : was.get(id)!);
    }
    const now = new Set([...parts.values()].flatMap((s) => [...s]));
    let other = [...was.keys()].join("\n") !== [...parts.keys()].join("\n");
    for (const m of before) if (!now.has(m)) bringBack(m), (other = true);
    for (const m of now) if (!isAway(m)) putAway(m), (other = true);
    if (other) {
      count.set(parts.size);
      rev.set(rev.peek() + 1);
      o.changed();
    }
    return missing;
  }
  const holding = (m: T.Material | undefined) => m && [...parts].find(([, s]) => s.has(m))?.[0];
  /** Whether the part with this id is away; by its material, which has another id at each level. */
  const has = (id: string, ids = find()) => parts.has(id) || !!holding(ids.get(id));
  const known = (id: string) => {
    const ids = find();
    if (!ids.has(id)) throw new Error("no such part: " + id);
    return ids;
  };

  // A model may put other materials on itself, or bring a level that was still loading.
  every(computed(() => count() > 0), () => void put([...parts.keys()]), 300);

  return {
    count: count as Read<number>,
    rev: rev as Read<number>,
    has,
    /** Which of these are away, all from one look at the model. */
    away(ids: readonly string[]) {
      if (!parts.size) return new Set<string>();
      const all = find();
      return new Set(ids.filter((id) => has(id, all)));
    },
    ids: () => [...parts.keys()],
    /** The id of a material the item has. */
    idOf: (m: T.Material) => [...find()].find(([, x]) => x === m)?.[0],
    put,
    toggle(id: string) {
      const ids = known(id),
        by = parts.has(id) ? id : holding(ids.get(id));
      put(by ? [...parts.keys()].filter((x) => x !== by) : [...parts.keys(), id]);
    },
    /** Every other part away, one the clip shows only later too; once it is the only one, all of them back. */
    only(id: string) {
      const ids = known(id),
        // The same part at the other levels of detail stays with it.
        own = withIt(ids.get(id)!, meshesOf(o.roots(), o.skip)),
        rest = [...ids].flatMap(([x, m]) => (own.has(m) ? [] : [x]));
      put(!has(id, ids) && rest.every((x) => has(x, ids)) ? [] : rest);
    },
    all: () => void put([]),
  };
}
