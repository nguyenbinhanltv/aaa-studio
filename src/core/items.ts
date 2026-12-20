// Studio v2 G9b: the item sets a page loads, chosen once at start-up from its address. Xiao, the Tacet Construct, the
// Torii arena and the effect pools are always there; Rin (her model, motion data and effects) and Suhsin (her two GLBs)
// load only when the item the page opens on needs them. `?item=rin`, a cutscene (`s:*`) and Rin's weapon `w:eclipse`
// need Rin; Qingxiao, her weapons, the construct, HIYUKI, Tuyết Ly and a model opened from this machine need neither
// (HIYUKI's GLB and Tuyết Ly's VRM load the first time each is chosen, src/studio/avatar.ts and xueli.ts); Suhsin and
// her colossal form need her. No `?item` (so also `?qa` and `?teamQA` without one), or an item this table does not
// know (`skill:*`), loads both, as every page did before G9b. `?boss=fox` adds Suhsin. Nothing here reads
// localStorage: a test hook gets the same set every time. Choosing an item outside the set never reloads the page:
// since G9c src/studio/studio.ts loads what it needs in the page, into the slots below.
import * as T from "three";

export type ItemSet = { rin: boolean; fox: boolean };

const FULL: ItemSet = { rin: true, fox: true };
/** Items that need Rin: her own, the four boss cutscenes (her choreography) and her weapon on the stand. */
const RIN = (id: string) => id === "rin" || id === "w:eclipse" || id.startsWith("s:");
/** Items that need Suhsin. */
const FOX = ["suhsin", "colossus"];
/** Items that need neither: Qingxiao and her two weapons (plan D1), the construct, the two VRM characters
 *  (src/studio/avatar.ts AVATAR.id, src/studio/xueli.ts XUELI.id) and models opened from this machine. */
const ALONE = ["qing", "w:jian", "w:heaven", "tacet", "hiyuki", "xueli"];

/** What the item needs; an item the table does not know needs everything. */
export function needs(item: string): ItemSet {
  if (RIN(item)) return { rin: true, fox: false };
  if (FOX.includes(item)) return { rin: false, fox: true };
  if (ALONE.includes(item) || item.startsWith("local:")) return { rin: false, fox: false };
  return { ...FULL };
}

/** The set a page loads, from its address: the item it opens on and `?boss=fox`. */
export function startSet(query: URLSearchParams): { item: string | null; set: ItemSet } {
  const item = query.get("item") || null;
  const set = item ? needs(item) : { ...FULL };
  if (query.get("boss") === "fox") set.fox = true;
  return { item, set };
}

/** Whether a page that loaded `set` can show `item`. */
export const covers = (set: ItemSet, item: string) => {
  const n = needs(item);
  return (!n.rin || set.rin) && (!n.fox || set.fox);
};

// ---- Studio v2 G9c: an item loaded inside the page, into a slot made at start-up, through the warm gate ----------------
// Each slot's group is put in the scene as the page starts, before the cast, so scene.children has the same order
// whether Suhsin or Rin came at start-up or later. load() makes the item hidden, runs the gate (src/core/warm.ts
// warmObject: compileAsync into the game's target, initTexture, one real frame under the Studio's cover, gpuFence)
// and only then counts it as loaded; a move played after that links no shader program. G9d adds dispose().
export type SlotId = "rin" | "fox";
export interface ItemSlot<V> {
  id: SlotId;
  /** Made at start-up at a fixed place in scene.children. */
  group: T.Group;
  /** What the load made; null until it is loaded. */
  readonly value: V | null;
  readonly loaded: boolean;
  /** A load() is under way (the frame loop does not judge the frame rate by it, fight/runtime.ts). */
  readonly loading: boolean;
  /** Start-up: make it now; the start-up warm-up (src/core/warm.ts warmUp) shows it to the GPU. */
  start(): Promise<V | null>;
  /** In the page: make it, run the warm gate, then it counts as loaded. `progress` gets done of total (percent). The same
   *  promise while one load runs; after a failure the next call tries again. */
  load(progress?: (done: number, total: number) => void): Promise<V>;
  /** How the item is made and warmed: `make` builds it into `group` (or where it belongs) hidden, resolving null if
   *  its files did not come; `gate` shows it to the GPU before it counts. Given once, by whoever owns what it needs. */
  bind(make: (group: T.Group, progress: (share: number) => void) => Promise<V | null>, gate: (value: V, progress: (share: number) => void) => Promise<void>): void;
}

/** A slot whose group goes into the scene now; bind() says how its item is made and warmed. */
export function itemSlot<V>(scene: T.Scene, id: SlotId): ItemSlot<V> {
  const group = new T.Group();
  group.name = "slot:" + id;
  scene.add(group);
  let value: V | null = null,
    pending: Promise<V> | null = null,
    make: Parameters<ItemSlot<V>["bind"]>[0] = async () => null,
    gate: Parameters<ItemSlot<V>["bind"]>[1] = async () => {};
  return {
    id,
    group,
    bind(m, g) {
      make = m;
      gate = g;
    },
    get value() {
      return value;
    },
    get loaded() {
      return value !== null;
    },
    get loading() {
      return pending !== null;
    },
    async start() {
      value = await make(group, () => {});
      return value;
    },
    load(progress) {
      if (value) return Promise.resolve(value);
      const say = (share: number) => progress?.(Math.round(Math.min(1, Math.max(0, share)) * 100), 100);
      pending ??= (async () => {
        try {
          // The download is most of the wait; the compile and the frame under the cover the rest.
          const made = await make(group, (s) => say(s * 0.8));
          if (!made) throw new Error(`${id}: the files did not load`);
          await gate(made, (s) => say(0.8 + s * 0.2));
          value = made;
          say(1);
          return made;
        } finally {
          pending = null;
        }
      })();
      return pending;
    },
  };
}
