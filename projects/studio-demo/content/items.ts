// Studio v2 G9b: the item sets a page loads, chosen once at start-up from its address. Xiao, the Tacet Construct, the
// Torii arena and the effect pools are always there; Suhsin (her two GLBs) loads only when the item the page opens on
// needs her. Qingxiao, her weapons, the construct, HIYUKI, Tuyết Ly and a model opened from this machine do not (HIYUKI's
// GLB and Tuyết Ly's VRM load the first time each is chosen, apps/studio/avatar.ts and xueli.ts); Suhsin and her colossal
// form do. No `?item` (so also `?qa` and `?teamQA` without one), or an item this table does not know (`skill:*`), loads
// her, as every page did before G9b. `?boss=fox` adds Suhsin. Nothing here reads
// localStorage: a test hook gets the same set every time. Choosing an item outside the set never reloads the page:
// since G9c apps/studio/studio.ts loads what it needs in the page, into the slots below.
// Studio v3 B2: the fight (apps/studio/arenas/legacy-game-arena/fight/runtime.ts: projects/studio-demo/content/practice/combat.ts, projects/studio-demo/content/practice/skills.ts, the HUD,
// the keys and mouse, the parry ring, the test hooks) is a slot too, and a chunk of its own. The bosses need it (their
// attacks run on its clock), and so do the Phòng tập and every move the Studio plays; showing an item and playing its
// clips does not. A page loads it at start-up when the item it opens on needs it, without `?item`, and on `?qa`,
// `?teamQA`, `?practice` and `?boss=fox`; `/?item=qing` and the other items above open without it, and the Studio loads
// it in the page the first time it is needed (apps/studio/studio.ts fightFirst()).
import * as T from "three";
import { TA_HOI_YEN } from "./characters/ta-hoi-yen";

export type ItemSet = { fox: boolean; fight: boolean };

const FULL: ItemSet = { fox: true, fight: true };
/** Items that need Suhsin (and the fight). */
const FOX = ["suhsin", "colossus"];
/** Items that need the fight only: the construct. */
const FIGHT = ["tacet"];
/** Items that need neither: Qingxiao and her two weapons (plan D1), the VRM characters (apps/studio/avatar.ts
 *  AVATAR.id, apps/studio/xueli.ts XUELI.id) and models opened from this machine. */
const ALONE = ["qing", "w:jian", "w:heaven", "w:xuyen-vu", "hiyuki", "xueli", TA_HOI_YEN.id];

/** What the item needs; an item the table does not know needs everything. */
export function needs(item: string): ItemSet {
  if (FOX.includes(item)) return { fox: true, fight: true };
  if (FIGHT.includes(item)) return { fox: false, fight: true };
  // `avatar:<c_id>`: a character finished in Xưởng nhân vật (apps/studio/characters/project.ts), a VRM like Tuyết Ly.
  if (ALONE.includes(item) || item.startsWith("local:") || item.startsWith("avatar:")) return { fox: false, fight: false };
  return { ...FULL };
}

/** Switches of the address that run the fight from the start: the bare test page, the team hook, the Phòng tập. */
const FIGHT_PAGES = ["qa", "teamQA", "practice"];

/** The set a page loads, from its address: the item it opens on, `?boss=fox` and the fight's switches. */
export function startSet(query: URLSearchParams): { item: string | null; set: ItemSet } {
  const item = query.get("item") || null;
  const set = item ? needs(item) : { ...FULL };
  if (query.get("boss") === "fox") set.fox = set.fight = true;
  if (FIGHT_PAGES.some((k) => query.has(k))) set.fight = true;
  return { item, set };
}

/** Whether a page that loaded `set` can show `item`. */
export const covers = (set: ItemSet, item: string) => {
  const n = needs(item);
  return (!n.fox || set.fox) && (!n.fight || set.fight);
};

// ---- Studio v2 G9c: an item loaded inside the page, into a slot made at start-up, through the warm gate ----------------
// Each slot's group is put in the scene as the page starts, before the cast, so scene.children has the same order
// whether Suhsin came at start-up or later. load() makes the item hidden, runs the gate (packages/core/warm.ts
// warmObject: compileAsync into the game's target, initTexture, one real frame under the Studio's cover, gpuFence)
// and only then counts it as loaded; a move played after that links no shader program.
// Studio v2 G9d: dispose() gives back what the load made. As it makes the item, the slot writes down the geometries,
// materials, textures and skeletons under the item's roots that the scene did not hold before (so a material of the
// shared effect pools, or anything else the page had, is never among them); dispose() frees exactly those, stops and
// uncaches the item's mixers and takes it out of the scene, and says what is left of them (all zero when freed). Only
// an item loaded in the page is written down and given back; one made at start-up belongs to the page's set (G9b).
export type SlotId = "fox" | "fight";
/** What dispose() left of what the load made: pieces the renderer still holds or the scene still uses, and shader
 *  programs only the item's materials used that are still linked. All zero when everything was freed. */
export type Left = { geometries: number; materials: number; textures: number; programs: number };
/** How many pieces a load wrote down (bone textures counted when dispose() runs, as the first frame makes them). */
export type Held = { geometries: number; materials: number; textures: number; skeletons: number };
/** What the slot needs to give the item back: the renderer, where the item hangs in the scene, its mixers, and its
 *  own undoing. */
export interface SlotOwn<V> {
  device: T.WebGLRenderer;
  /** Every object the load made hangs under one of these. */
  roots(value: V): T.Object3D[];
  /** Its animation mixers: stopped and uncached on dispose(). */
  mixers?(value: V): T.AnimationMixer[];
  /** The item's own undoing, before it leaves the scene (a handle on window, a selection to hand back). */
  drop?(value: V): void;
}
export interface ItemSlot<V> {
  id: SlotId;
  /** Made at start-up at a fixed place in scene.children. */
  group: T.Group;
  /** What the load made; null until it is loaded. */
  readonly value: V | null;
  readonly loaded: boolean;
  /** Loaded inside the page by load(), not at start-up (the Studio gives back only such an item, apps/studio/studio.ts). */
  readonly inPage: boolean;
  /** A load() is under way (the frame loop does not judge the frame rate by it, fight/runtime.ts). */
  readonly loading: boolean;
  /** What the load wrote down; all zero when nothing is loaded. */
  readonly held: Held;
  /** Start-up: make it now; the start-up warm-up (packages/core/warm.ts warmUp) shows it to the GPU. */
  start(): Promise<V | null>;
  /** In the page: make it, run the warm gate, then it counts as loaded. `progress` gets done of total (percent). The same
   *  promise while one load runs; after a failure the next call tries again. */
  load(progress?: (done: number, total: number) => void): Promise<V>;
  /** Studio v2 G9d: free what the load wrote down and take the item out of the slot; the next load() makes it again
   *  (its files from the HTTP cache) through the warm gate. Nothing to do while nothing loaded in the page, while a
   *  load runs, or before owns(). */
  dispose(): Left;
  /** How the item is made and warmed: `make` builds it into `group` (or where it belongs) hidden, resolving null if
   *  its files did not come; `gate` shows it to the GPU before it counts. Given once, by whoever owns what it needs. */
  bind(make: (group: T.Group, progress: (share: number) => void) => Promise<V | null>, gate: (value: V, progress: (share: number) => void) => Promise<void>): void;
  /** Studio v2 G9d: how the item is given back (fight/runtime.ts gives it before the Studio can load anything). */
  owns(own: SlotOwn<V>): void;
}

type Pieces = { geometries: Set<T.BufferGeometry>; materials: Set<T.Material>; textures: Set<T.Texture>; skeletons: Set<T.Skeleton> };
const pieces = (): Pieces => ({ geometries: new Set(), materials: new Set(), textures: new Set(), skeletons: new Set() });
/** The textures a material holds: its own maps and those in its uniforms. */
function texturesOf(m: T.Material, out: Set<T.Texture>) {
  const take = (v: unknown) => {
    if ((v as T.Texture | null)?.isTexture) out.add(v as T.Texture);
    else if (Array.isArray(v)) for (const x of v) take(x);
  };
  for (const v of Object.values(m)) if ((v as T.Texture | null)?.isTexture) out.add(v as T.Texture);
  const u = (m as T.ShaderMaterial).uniforms;
  if (u) for (const k in u) take(u[k]?.value);
}
/** Everything under `roots` that draws: geometries, materials, their textures and skeletons (with their bone textures). */
function gather(roots: T.Object3D[], into = pieces()) {
  for (const root of roots)
    root.traverse((o) => {
      const m = o as T.Mesh;
      if (m.geometry?.isBufferGeometry) into.geometries.add(m.geometry);
      for (const mat of [m.material ?? []].flat()) {
        into.materials.add(mat);
        texturesOf(mat, into.textures);
      }
      const sk = (o as T.SkinnedMesh).isSkinnedMesh ? (o as T.SkinnedMesh).skeleton : null;
      if (sk) {
        into.skeletons.add(sk);
        if (sk.boneTexture) into.textures.add(sk.boneTexture);
      }
    });
  return into;
}
/** The renderer still holds it: three.js listens for `dispose` on a geometry, material or texture it uploaded, and
 *  stops listening once it freed it (WebGLGeometries, WebGLRenderer, WebGLTextures). */
const held = (x: object) => ((x as unknown as { _listeners?: Record<string, unknown[]> })._listeners?.dispose?.length ?? 0) > 0;

/** A slot whose group goes into the scene now; bind() says how its item is made and warmed, owns() how it is given back. */
export function itemSlot<V>(scene: T.Scene, id: SlotId): ItemSlot<V> {
  const group = new T.Group();
  group.name = "slot:" + id;
  scene.add(group);
  let value: V | null = null,
    inPage = false,
    pending: Promise<V> | null = null,
    make: Parameters<ItemSlot<V>["bind"]>[0] = async () => null,
    gate: Parameters<ItemSlot<V>["bind"]>[1] = async () => {},
    own: SlotOwn<V> | null = null,
    // What the load made, written down as it made it; and the image sources no texture of the page shared.
    mine = pieces(),
    bitmaps = new Set<ImageBitmap>();
  /** Make the item in the page, writing down what it adds under its roots that the scene did not hold before. */
  async function made(progress: (share: number) => void) {
    const o = own;
    const before = o ? gather([scene]) : null;
    const v = await make(group, progress);
    if (!v || !o || !before) return v;
    mine = gather(o.roots(v));
    for (const k of ["geometries", "materials", "textures", "skeletons"] as const)
      for (const x of before[k] as Set<object>) (mine[k] as Set<object>).delete(x);
    const shared = new Set([...before.textures].map((t) => t.source.data));
    bitmaps = new Set();
    for (const t of mine.textures) if (typeof ImageBitmap !== "undefined" && t.source.data instanceof ImageBitmap && !shared.has(t.source.data)) bitmaps.add(t.source.data);
    return v;
  }
  /** Free what was written down, with the item out of the scene first. */
  function free(v: V, o: SlotOwn<V>): Left {
    const { device } = o;
    o.drop?.(v);
    for (const m of o.mixers?.(v) ?? []) {
      m.stopAllAction();
      m.uncacheRoot(m.getRoot());
    }
    for (const r of o.roots(v)) r.removeFromParent();
    group.clear();
    const { geometries, materials, textures, skeletons } = mine;
    // The bone textures the first frames made, and the programs only these materials used.
    for (const s of skeletons) if (s.boneTexture) textures.add(s.boneTexture);
    const uses = new Map<{ usedTimes: number }, number>();
    for (const m of materials)
      if (device.properties.has(m))
        for (const p of (device.properties.get(m) as { programs?: Map<string, { usedTimes: number }> }).programs?.values() ?? []) uses.set(p, (uses.get(p) ?? 0) + 1);
    const sole = [...uses].filter(([p, n]) => p.usedTimes <= n).map(([p]) => p);
    for (const s of skeletons) s.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
    for (const g of geometries) g.dispose();
    for (const b of bitmaps) b.close();
    // Anything still in the scene that uses a piece of it would upload it again on the next frame.
    const still = gather([scene]);
    const left: Left = {
      geometries: [...geometries].filter((g) => held(g) || still.geometries.has(g)).length,
      materials: [...materials].filter((m) => held(m) || still.materials.has(m)).length,
      textures: [...textures].filter((t) => held(t) || still.textures.has(t)).length,
      programs: sole.filter((p) => (device.info.programs as unknown[] | null)?.includes(p)).length,
    };
    mine = pieces();
    bitmaps = new Set();
    return left;
  }
  return {
    id,
    group,
    bind(m, g) {
      make = m;
      gate = g;
    },
    owns(o) {
      own = o;
    },
    get value() {
      return value;
    },
    get loaded() {
      return value !== null;
    },
    get inPage() {
      return inPage;
    },
    get loading() {
      return pending !== null;
    },
    get held() {
      return { geometries: mine.geometries.size, materials: mine.materials.size, textures: mine.textures.size, skeletons: mine.skeletons.size };
    },
    async start() {
      value = await make(group, () => {});
      inPage = false;
      return value;
    },
    load(progress) {
      if (value) return Promise.resolve(value);
      const say = (share: number) => progress?.(Math.round(Math.min(1, Math.max(0, share)) * 100), 100);
      pending ??= (async () => {
        let v: V | null = null;
        try {
          // The download is most of the wait; the compile and the frame under the cover the rest.
          v = await made((s) => say(s * 0.8));
          if (!v) throw new Error(`${id}: the files did not load`);
          await gate(v, (s) => say(0.8 + s * 0.2));
          value = v;
          inPage = true;
          say(1);
          return v;
        } catch (e) {
          // A gate that failed leaves nothing behind: the next call makes her again.
          if (v && own) free(v, own);
          throw e;
        } finally {
          pending = null;
        }
      })();
      return pending;
    },
    dispose() {
      const v = value;
      if (!v || !inPage || !own || pending) return { geometries: 0, materials: 0, textures: 0, programs: 0 };
      value = null;
      inPage = false;
      return free(v, own);
    },
  };
}
