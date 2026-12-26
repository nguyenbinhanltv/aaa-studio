// The placed effects on the stage (placed.ts says which, place.ts puts one there): those of the item that stands there and
// the clip that plays, in every workspace that shows it but the practice arena, where the game runs its own. Each is built
// the first time its clip plays, one after the other, compiled out of sight, and kept hidden for the next time. Loaded once
// the project has one on the item on the stage, or with the VFX library (apps/studio/mount/placed.ts).
import { t } from "../lang";
import * as T from "three";
import { catalog, sceneOk } from "virtual:vfx-vendor";
import type { EffectCost } from "../perf";
import type { VendorEntry } from "./adapters/vendor";
import { follower, followOf } from "./follow";
import { bestAnchor, placeEffect, type Anchor, type PlaceHost, type Placed } from "./place";
import { onPlacements, placements, type Placement } from "./placed";
import { startOf } from "../project/laid";
import type { Actions } from "../toast";
import type { Bar } from "../ui/bars";
import { shotOf } from "./shots";
import { goesOn } from "./tags";
import { tweakOf, type Tweak } from "./tweaks";
import { onKept } from "../project/storage";
import { loadEffect } from "./vendors";

const entries = new Map((catalog as VendorEntry[]).map((e) => [e.id, e]));
const OK = new Set<string>(sceneOk.ok);
/** How many stay built; past that the one shown longest ago makes room. */
const BUILT = 12;

interface Live {
  at: Placement;
  anchor: Anchor;
  p: Placed;
  /** When it was last on. */
  used: number;
  /** The tweak it was built with, as text. */
  tweak: string;
}
export interface SceneHost {
  stage: PlaceHost;
  /** The item on the stage. */
  item(): string;
  /** Whether the stage shows them now. */
  on(): boolean;
  /** Frames a second of the clip that plays. */
  fps(): number;
  /** The cost of an object in the Studio's scene. */
  cost(root: T.Object3D): EffectCost | null;
  toast(text: string, o?: { error?: boolean; action?: Actions }): void;
}

export function sceneEffects(o: SceneHost) {
  const { stage } = o;
  const live = new Map<string, Live>();
  /** Those that did not load, and why: tried again when the placement changes. */
  const failed = new Map<string, string>();
  const watching = new Set<() => void>();
  let changed = true,
    item = "",
    clip = "",
    on = false,
    turn = 0,
    /** Those that belong on the stage now. */
    wanted: string[] = [],
    building = "";
  const plays = (p: Placement) => p.item === item && (!p.clip || p.clip === clip);
  let rows: Bar[] | null = null;
  const tell = () => {
    rows = null;
    for (const fn of [...watching]) fn();
  };
  const settings = (e: VendorEntry): [Tweak, string] => {
    const tweak = tweakOf(e.id);
    return [tweak, JSON.stringify(tweak)];
  };

  /** Where it goes: what was chosen, and for the rest the best the item has now. */
  function anchorOf(p: Placement, e: VendorEntry): Anchor {
    // One that has a frame of its own to begin at does not wait for the move to say when.
    const best = p.anchor && (p.bone || (p.anchor !== "socket" && p.anchor !== "clip")) ? null : bestAnchor(stage, !p.frame && !!followOf(e));
    return { kind: p.anchor ?? best!.kind, bone: p.bone ?? best?.bone, offset: [...p.offset], scale: p.scale };
  }
  async function build(id: string, at: Placement) {
    const entry = entries.get(at.effect)!;
    const anchor = anchorOf(at, entry);
    const make = await loadEffect(entry);
    if (placements().get(id)?.effect !== at.effect) return;
    const l: Live = { at, anchor, p: null!, used: turn, tweak: settings(entry)[1] };
    l.p = placeEffect(entry, make, stage, anchor, {
      follow: follower(entry, stage, anchor),
      changed: tell,
      starts: () => (on && plays(l.at) ? startOf(l.at, o.fps()) / o.fps() : null),
    });
    live.set(id, l);
    await l.p.warm();
  }
  /** Build what is wanted and not there, one at a time. */
  async function next() {
    if (building) return;
    const id = wanted.find((id) => !live.has(id) && !failed.has(id));
    if (!id) return;
    building = id;
    const at = placements().get(id)!;
    const spare = [...live].filter(([id]) => !wanted.includes(id)).sort(([, a], [, b]) => a.used - b.used);
    while (live.size >= BUILT && spare.length) drop(spare.shift()![0]);
    try {
      await build(id, at);
    } catch (e) {
      const why = e instanceof Error ? e.message : String(e);
      drop(id);
      // Taken out while it was built: nothing is wrong.
      if (placements().has(id)) failed.set(id, why);
      if (failed.has(id)) o.toast(t("{label} is placed here, but it could not be loaded: {why}", { label: labelOf(at.effect), why }));
    }
    building = "";
    tell();
    void next();
  }
  function drop(id: string) {
    live.get(id)?.p.dispose();
    live.delete(id);
  }

  /** The placements are others: what is gone leaves, and the rest takes its new place and frame. */
  function follow() {
    changed = true;
    failed.clear();
    const all = placements();
    for (const [id, l] of live) {
      const p = all.get(id);
      if (!p || p.effect !== l.at.effect) drop(id);
      else if (p !== l.at) {
        l.at = p;
        // The item's own best place is looked up again only when the choice went back to it.
        Object.assign(l.anchor, p.item === item ? anchorOf(p, l.p.entry) : { offset: [...p.offset], scale: p.scale });
      }
    }
    tell();
  }
  /** An effect's own colours, size and so on are others (tweaks.ts). */
  function retune(effect: string, tweak?: Tweak) {
    for (const l of live.values()) {
      if (l.at.effect !== effect || !l.p.entry.colors) continue;
      const [now, text] = settings(l.p.entry);
      if (!tweak && text === l.tweak) continue;
      l.tweak = text;
      l.p.retune(tweak ?? now);
    }
    // Its speed says how long it lasts.
    rows = null;
  }
  const undo = [onPlacements(follow), onKept((name) => name === "effectTweaks" && new Set([...live.values()].map((l) => l.at.effect)).forEach((e) => retune(e)))];

  const labelOf = (effect: string) => {
    const e = entries.get(effect);
    return e ? shotOf(e)[0] : effect;
  };
  /** Whether the effect may stand in the scene (tools/studio/vfx-scene-ok.json), and is one of the library's. */
  const known = (effect: string) => entries.has(effect) && OK.has(effect);

  return {
    labelOf,
    known,
    retune,
    /** Each frame, before the scene is drawn: which item stands there, which clip plays, and what is on. */
    tick(raw: number) {
      const here = o.item(),
        // A clip that has run out is the last one still: what it began goes on.
        name = stage.now?.()?.name || (here === item ? clip : ""),
        shows = o.on();
      if (changed || here !== item || name !== clip || shows !== on) {
        const other = here !== item || name !== clip;
        [item, clip, on, changed] = [here, name, shows, false];
        turn++;
        wanted = on ? [...placements()].flatMap(([id, p]) => (plays(p) && known(p.effect) ? [id] : [])) : [];
        for (const id of wanted) if (live.has(id)) live.get(id)!.used = turn;
        void next();
        if (other) tell();
      }
      for (const id of wanted) live.get(id)?.p.tick(raw);
    },
    /** Called when one was placed, moved, taken out or built, and when another item stands there or another clip plays. */
    watch(fn: () => void) {
      watching.add(fn);
      return () => void watching.delete(fn);
    },
    /** The item and the clip as the effects know them now. */
    now: () => ({ item, clip }),
    get: (id: string) => live.get(id),
    /** Those on the clip that plays, as rows of the timeline: a new list when one of them is another. */
    rows(): readonly Bar[] {
      return (rows ??= [...placements()].flatMap(([id, p]) => {
        const e = entries.get(p.effect);
        if (!e || !plays(p) || !clip) return [];
        const l = live.get(id),
          fps = o.fps(),
          moves = (l?.anchor.kind ?? p.anchor) === "clip";
        return [
          {
            id,
            label: labelOf(p.effect),
            frame: p.clip ? startOf(p, fps) : 0,
            frames: moves || goesOn(e) ? Infinity : Math.max(1, Math.round((l?.p?.duration ?? e.seconds) * fps)),
            fixed: moves ? t("it follows the move") : p.clip ? "" : t("it plays on every clip"),
          },
        ];
      }));
    },
    failed: (id: string) => failed.get(id),
    /** Take one off the stage, still built and still in the project, to measure the stage without it; what this gives back
     *  puts it there again. */
    without(id: string) {
      const stand = live.get(id)?.p.stand,
        scene = stand?.parent;
      stand?.removeFromParent();
      return () => {
        // Not one that was dropped meanwhile.
        if (stand && live.get(id)?.p.stand === stand) scene?.add(stand);
      };
    },
    /** Once every effect that belongs on the stage now is built, or could not be. */
    async settled() {
      while (building || changed || wanted.some((id) => !live.has(id) && !failed.has(id))) await new Promise((r) => requestAnimationFrame(r));
    },
    /** For the tests and for programs (window.__studio.vfx.placed()): each effect placed in the project. */
    list: () =>
      [...placements()].map(([id, p]) => {
        const l = live.get(id);
        return { id, ...p, name: labelOf(p.effect), here: wanted.includes(id), built: !!l && building !== id, shows: !!l && wanted.includes(id) && l.p.seconds() !== null, seconds: l && wanted.includes(id) ? l.p.seconds() : null, draws: l ? drawn(l.p.stand) : 0, ...(failed.has(id) && { failed: failed.get(id) }) };
      }),
    dispose() {
      for (const f of undo) f();
      for (const id of [...live.keys()]) drop(id);
    },
  };
}
export type SceneEffects = ReturnType<typeof sceneEffects>;

/** How many meshes under `root` are drawn. */
export function drawn(root: T.Object3D) {
  let n = 0;
  root.traverseVisible((o) => void ((o as T.Mesh).isMesh && n++));
  return n;
}
