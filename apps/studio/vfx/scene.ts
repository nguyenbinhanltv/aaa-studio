// The placed effects on the stage (placed.ts says which, place.ts puts one there): those of the item that stands there and
// the clip that plays, in every workspace that shows it but the practice arena, where the game runs its own. Each is built
// the first time its clip plays, one after the other, compiled out of sight, and kept hidden for the next time. Loaded once
// the project has one on the item on the stage, or with the VFX library (apps/studio/mount/placed.ts).
import { t } from "../lang";
import * as T from "three";
import { catalog, sceneOk } from "virtual:vfx-vendor";
import type { Clip } from "../../../packages/project-api/scene";
import type { EffectCost } from "../perf";
import type { VendorEntry } from "./adapters/vendor";
import { follower, followOf, type Spans } from "./follow";
import { bestAnchor, placeEffect, START, type Anchor, type PlaceHost, type Placed } from "./place";
import { onPlacements, placements, type Placement } from "./placed";
import { startOf } from "../project/laid";
import { beginsOn, comesWith, rowAt, type Begin } from "../project/starts";
import type { Actions } from "../toast";
import { liesOn, type Bar } from "../ui/bars";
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
  /** Its best place is to be looked up again, once its clip plays. */
  asks: boolean;
  /** When it was last on. */
  used: number;
  /** The tweak it was built with, as text. */
  tweak: string;
}
/** Where one of them begins on the clip that plays. */
interface On {
  begins: readonly Begin[];
  /** The same in seconds. */
  starts: readonly number[];
  /** The seconds that are its own, where it comes with parts of the clip. */
  spans: Spans | null;
}
export interface SceneHost {
  stage: PlaceHost;
  /** The item on the stage. */
  item(): string;
  /** Whether the stage shows them now. */
  on(): boolean;
  /** Frames a second of the clip that plays. */
  fps(): number;
  /** What a clip of the item is called. */
  clipSays(name: string): string;
  /** The cost of an object in the Studio's scene. */
  cost(root: T.Object3D): EffectCost | null;
  toast(text: string, o?: { error?: boolean; action?: Actions }): void;
}

export function sceneEffects(o: SceneHost) {
  /** The clip that plays, where it is one of the item's own. */
  let bar: Clip | null = null,
    rate = 0;
  // Once a clip has run out the character stands in the end of it, with what it has in its hand.
  const stage: PlaceHost = { ...o.stage, clip: () => o.stage.clip?.() ?? (o.stage.now?.() ? null : bar) };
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
  const places = new Map<Placement, On>();
  function onClip(p: Placement): On {
    const fps = o.fps();
    if (fps !== rate) (rate = fps), places.clear();
    let is = places.get(p);
    if (!is) {
      const plays = bar ?? { name: clip, dur: Infinity },
        begins = p.item === item ? beginsOn(plays, p.clip, startOf(p, fps), fps) : [];
      is = { begins, starts: begins.map((b) => b.frame / fps), spans: comesWith(plays, p.clip) ? begins.map((b) => [b.frame / fps, b.to / fps] as const) : null };
      places.set(p, is);
    }
    return is;
  }
  const plays = (p: Placement) => onClip(p).begins.length > 0;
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
    const best = p.anchor && (p.bone || (p.anchor !== "socket" && p.anchor !== "clip")) ? null : bestAnchor(stage, !p.frame && !!followOf(e), !!p.clip);
    return { kind: p.anchor ?? best!.kind, bone: p.bone ?? best?.bone, offset: [...p.offset], scale: p.scale };
  }
  async function build(id: string, at: Placement) {
    const entry = entries.get(at.effect)!;
    const anchor = anchorOf(at, entry);
    const make = await loadEffect(entry);
    if (placements().get(id)?.effect !== at.effect) return;
    const l: Live = { at, anchor, p: null!, asks: false, used: turn, tweak: settings(entry)[1] },
      follow = follower(entry, stage, anchor, () => onClip(l.at).spans);
    l.p = placeEffect(entry, make, stage, anchor, {
      follow,
      changed: tell,
      starts() {
        const { starts, spans } = onClip(l.at);
        // What follows the move says itself where in the clip it shows.
        return !on || !starts.length ? [] : spans && follow && anchor.kind === "clip" ? START : starts;
      },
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

  /** Look up the best place of those that ask for it: on its own clip, for another may have nothing in the hand. */
  function lookUp() {
    for (const l of live.values()) {
      if (!l.asks || !plays(l.at)) continue;
      l.asks = false;
      Object.assign(l.anchor, anchorOf(l.at, l.p.entry));
    }
  }
  /** The placements are others: what is gone leaves, and the rest takes its new place and frame. */
  function follow() {
    changed = true;
    failed.clear();
    places.clear();
    const all = placements();
    for (const [id, l] of live) {
      const p = all.get(id);
      if (!p || p.effect !== l.at.effect) drop(id);
      else if (p !== l.at) {
        l.at = p;
        l.asks = p.item !== item || !p.anchor;
        Object.assign(l.anchor, l.asks ? { offset: [...p.offset], scale: p.scale } : anchorOf(p, l.p.entry));
      }
    }
    lookUp();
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
        shows = o.on(),
        other = here !== item || name !== clip,
        its = o.stage.clip?.() ?? (other ? null : bar),
        // Its row says something new.
        says = its !== bar;
      if (changed || other || says || shows !== on) {
        if (other || says) (bar = its), places.clear();
        [item, clip, on, changed] = [here, name, shows, false];
        lookUp();
        turn++;
        // What the user may do next is built before he does it.
        const moves = bar?.open;
        const comes = (p: Placement) => plays(p) || (p.item === item && !!p.clip && Array.isArray(moves) && moves.includes(p.clip));
        wanted = on ? [...placements()].flatMap(([id, p]) => (comes(p) && known(p.effect) ? [id] : [])) : [];
        for (const id of wanted) if (live.has(id)) live.get(id)!.used = turn;
        void next();
        if (other || says) tell();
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
    /** What the clip is called that it lies on, where it comes with a part of the one that plays; else empty. */
    comesOn: (p: Placement) => (plays(p) && onClip(p).spans ? o.clipSays(p.clip!) : ""),
    get: (id: string) => live.get(id),
    /** Those on the clip that plays, as rows of the timeline: a new list when one of them is another. */
    rows(): readonly Bar[] {
      return (rows ??= [...placements()].flatMap(([id, p]) => {
        const e = entries.get(p.effect);
        if (!e || !plays(p) || !clip) return [];
        const l = live.get(id),
          moves = (l?.anchor.kind ?? p.anchor) === "clip",
          label = labelOf(p.effect),
          long = goesOn(e) ? Infinity : Math.max(1, Math.round((l?.p?.duration ?? e.seconds) * o.fps())),
          { begins, spans } = onClip(p);
        if (!spans) return [{ id, label, frame: begins[0].frame, frames: moves ? Infinity : long, fixed: moves ? t("it follows the move") : p.clip ? "" : t("it plays on every clip") }];
        const fixed = liesOn(o.clipSays(p.clip!));
        // It goes on past its part, until it begins again.
        return begins.map((b, i) => ({ id: rowAt(id, b), label, frame: b.frame, frames: moves ? b.to - b.frame : Math.min(long, (begins[i + 1]?.frame ?? Infinity) - b.frame), fixed, comes: true }));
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
        const l = live.get(id),
          here = wanted.includes(id),
          seconds = l && here ? l.p.seconds() : null,
          draws = l ? drawn(l.p.stand) : 0;
        // What follows the move in a part of the clip shows there only; its seconds are those of the clip.
        return { id, ...p, name: labelOf(p.effect), here, built: !!l && building !== id, shows: seconds !== null && (!onClip(p).spans || draws > 0), seconds, draws, ...(failed.has(id) && { failed: failed.get(id) }) };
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
