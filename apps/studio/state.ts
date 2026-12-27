// Studio v2 L7: one StudioState that the URL, notes and baselines carry and give back (docs/roadmap.md section 6).
//   snapshot()  where the Studio is now
//   restore(s)  back there, part by part in a fixed order; says which parts it applied and which it could not
//   link(s)     the address that opens the Studio there: `/?ws=vfx&item=tacet&fx=E&step=30&arena=neutral-grid`
//   parse(q)    the state an address asks for (only what it names)
// Studio v3 W1: `ws` is read through workspaceOf, so an old name or a label still opens its workspace
// (`ws=library` is Thư viện VFX, `ws=practice` the Phòng tập); a name it does not know is kept and skipped on restore.
// The address bar follows the Studio with history.replaceState, at most four times a second and only when the link
// changes: a clip or move that plays leaves `t` and `step` out of it, so playing writes nothing.
// U1.6 link hygiene: a link leaves out only what every browser shows anyway (fixed defaults, never this browser's
// memory: the stage mode a workspace last had is per browser, so `arena` is written whenever it differs from the
// workspace's own mode, and an opened link that names no arena gets that mode); besides its own keys an address keeps
// only the parameters of project/links.ts KEPT and always names its project; `item` is applied before `ws`.
import { workspaceOf, type WorkspaceId } from "./workspaces";
import type { Shot, View } from "./camera";
import { isSide, shotOf } from "./stagekit/shots";
import { KEPT, projectLink } from "./project/links";
import type { RigMode } from "./rig";
import { tabId } from "./tabnames";
import { every, signal } from "./ui/store";

/** Seconds are the measure of time; `step` counts fixed 1/60 s steps from the start of a move. */
export interface StudioState {
  v: 2;
  ws: WorkspaceId;
  item: string;
  /** The arena and its ground (apps/studio/stage.ts `key`): "neutral-grid", "neutral-grid:dark", "ink-wash-stage". */
  arena: string;
  clip?: string;
  t?: number;
  /** The clip's own rate, for reading `t` as a frame; not applied. */
  fps?: number;
  /** The clip goes on playing from `t` (the Phòng tập keeps it so); a link leaves `t` out then. */
  run?: boolean;
  fx?: string;
  step?: number;
  seed?: number;
  /** An effect source that is not the move or clip itself ("lib:eclipse"), its outcome, cancel frame and the layers
   *  switched off; `room` the library room it is in, with the room's own state. */
  src?: string;
  outcome?: string;
  cancelAt?: number;
  layers?: string[];
  room?: { id: string; state?: unknown };
  speed: number;
  loop: boolean;
  /** "Tại chỗ". */
  still: boolean;
  /** One of the three shots, or an exact side: "front", "right", "left", "behind", "above". */
  shot: Shot;
  cam: [yaw: number, pitch: number, zoom: number];
  /** The point the camera is held close to (apps/studio/camera.ts View); it goes with `cam`. */
  near?: View["near"];
  /** Without perspective (HU22); it goes with `cam` too, and is left out with it. */
  flat?: true;
  /** The palette by name ("Havoc"). */
  pal: string;
  bloom: boolean;
  /** Render resolution: "auto", "full" or "75". */
  q: string;
  dummy: boolean;
  /** The inspector's and the dock's tab while that panel shows; absent: the state says nothing about the panel. */
  tab?: string;
  dock?: string;
  /** Shader uniforms held in the Shader tab, "<material key>|<uniform>". */
  held?: Record<string, number | number[] | string>;
  /** The Rig tab's material mode (apps/studio/rig.ts), left out in Original, and the bone whose weights show. A project is
   *  saved without them (./project/place.ts). */
  mode?: RigMode;
  bone?: string;
  /** The parts of the item that are put away, by the ids of their materials (./characters/hidden.ts); left out when it is
   *  whole, and by a project as the mode is. */
  hide?: string[];
  /** One setting of the Shader or the Rig tab, "shader:<material key>|<uniform>" or "rig:<mesh>|<blendshape>" (./mount/targets.ts):
   *  only in a link the user copies there and in a note written there. */
  row?: string;
}
type Part = "ws" | "item" | "arena" | "pal" | "bloom" | "q" | "dummy" | "src" | "clip" | "speed" | "loop" | "still" | "fx" | "shot" | "cam" | "tab" | "dock" | "held" | "seed" | "mode" | "hide" | "row";
/** The order restore() applies a state in: what stands on stage, then the page's frame, then what plays, the camera,
 *  and the panels. A clip's `t` goes with its clip, a move's `step` with its move. `item` comes before `ws` (U1.6):
 *  choosing an item leaves Xưởng nhân vật, so a state of the workshop that names another item would land in Nhân vật. */
export const ORDER: Part[] = ["item", "ws", "arena", "pal", "bloom", "q", "dummy", "src", "clip", "speed", "loop", "still", "fx", "shot", "cam", "tab", "dock", "held", "seed", "mode", "hide", "row"];
const FIELDS: Record<Part, (keyof StudioState)[]> = {
  ws: ["ws"],
  item: ["item"],
  arena: ["arena"],
  pal: ["pal"],
  bloom: ["bloom"],
  q: ["q"],
  dummy: ["dummy"],
  src: ["src", "room", "outcome", "cancelAt", "layers"],
  clip: ["clip", "t", "run"],
  speed: ["speed"],
  loop: ["loop"],
  still: ["still"],
  fx: ["fx", "step"],
  shot: ["shot"],
  cam: ["cam"],
  tab: ["tab"],
  dock: ["dock"],
  held: ["held"],
  seed: ["seed"],
  mode: ["mode", "bone"],
  hide: ["hide"],
  row: ["row"],
};

/** What apps/studio/mount/statehost.ts gives: the state now, and how to apply each part (false: it could not). */
export interface StateHost {
  read(): StudioState;
  /** `stop` is that of restore(); "late": whoever asked for the part wants it no more, or the user went elsewhere meanwhile. */
  apply: Record<Part, (s: Partial<StudioState>, stop?: AbortSignal) => unknown>;
  /** The URL follows the Studio only while this is true (not in the Phòng tập, not before the first restore). */
  follow(): boolean;
  /** U1.1: the parts a restore could not apply (not those left for another page to open), and what they threw. */
  skipped(parts: Part[], errors: unknown[]): void;
}

/** The stage a workspace opens on when this browser remembers none (apps/studio/mount/stagemode.ts stageFor), and what a link
 *  that names no `arena` stands for, in every browser: Tối for Thư viện VFX, the studio's Sáng elsewhere. */
export const fixedArena = (ws: string): string => (ws === "library" ? "neutral-grid:dark" : "studio");

const r3 = (x: number) => Math.round(x * 1000) / 1000;
const num = (x: string | null) => (x === null || x === "" || !Number.isFinite(Number(x)) ? undefined : Number(x));
const flag = (x: string | null) => (x === null ? undefined : x !== "0" && x !== "false");
/** Keys of a link; of the rest of an address only project/links.ts KEPT stays (?qa, ?rate). */
const KEYS = ["ws", "item", "arena", "clip", "t", "fx", "step", "seed", "src", "outcome", "cancelAt", "layers", "room", "rs", "speed", "loop", "still", "shot", "cam", "near", "flat", "pal", "bloom", "q", "dummy", "tab", "dock", "held", "mode", "bone", "hide", "row"];

export function studioState(host: StateHost) {
  // What the page shows when an address names nothing: link() leaves out what equals it, parse() fills it in.
  let defaults: StudioState | null = null;
  let restoring = 0;

  const snapshot = (): StudioState => host.read();

  /** `stop`, for an agent: once it wants this no more nothing that still loads is waited for, and the parts still to come are
   *  left as they are. So they are when the user went elsewhere while its item loaded (`late`). */
  async function restore(s: Partial<StudioState>, stop?: AbortSignal) {
    const applied: Part[] = [],
      skipped: Part[] = [],
      errors: unknown[] = [],
      stopped = stop && new Promise<void>((done) => stop.addEventListener("abort", () => done(), { once: true }));
    let moving = false,
      late = false;
    // A whole state that names no material mode was taken in Original.
    if (s.v && s.mode === undefined) s = { ...s, mode: "base", bone: undefined };
    if (s.v && s.hide === undefined) s = { ...s, hide: [] };
    restoring++;
    try {
      for (const part of ORDER) {
        if (stop?.aborted) break;
        if (!FIELDS[part].some((k) => s[k] !== undefined)) continue;
        let ok: unknown;
        try {
          ok = await (stopped ? Promise.race([host.apply[part](s, stop), stopped]) : host.apply[part](s));
        } catch (e) {
          console.warn("studio state: " + part, e);
          errors.push(e);
          ok = false;
        }
        if (ok === "late" || stop?.aborted) {
          late = true;
          break;
        }
        // The page is going to another address that holds the rest (an item this page could not load).
        if (ok === "reload") {
          skipped.push(...ORDER.slice(ORDER.indexOf(part)).filter((p) => FIELDS[p].some((k) => s[k] !== undefined)));
          moving = true;
          break;
        }
        (ok === false ? skipped : applied).push(part);
      }
    } finally {
      restoring--;
    }
    // Named to the person (U1.1), unless the page is going to the address that holds them.
    if (skipped.length && !moving) host.skipped(skipped, errors);
    return { applied, skipped, late };
  }

  /** The address of `s` (now by default), leaving out what a fresh page shows anyway. */
  function link(s: StudioState = snapshot()): string {
    const d = defaults,
      q = new URLSearchParams();
    const put = (k: string, v: string | number | undefined, same = false) => {
      if (v !== undefined && !same) q.set(k, String(v));
    };
    put("ws", s.ws, d?.ws === s.ws);
    put("item", s.item);
    put("arena", s.arena, s.arena === fixedArena(s.ws));
    put("clip", s.clip);
    if (!s.run) put("t", s.t === undefined ? undefined : r3(s.t));
    put("fx", s.fx);
    put("step", s.step);
    put("seed", s.seed);
    put("src", s.src);
    put("outcome", s.outcome);
    put("cancelAt", s.cancelAt);
    if (s.layers?.length) put("layers", s.layers.join(","));
    if (s.room) {
      put("room", s.room.id);
      if (s.room.state != null) put("rs", JSON.stringify(s.room.state));
    }
    put("speed", s.speed, (d?.speed ?? 1) === s.speed);
    put("loop", s.loop ? 1 : 0, (d?.loop ?? true) === s.loop);
    put("still", s.still ? 1 : 0, (d?.still ?? false) === s.still);
    put("shot", s.shot, (d?.shot ?? "full") === s.shot);
    const cam = s.cam.map(r3),
      // An exact view not turned says it all with its name.
      { yaw, pitch } = shotOf(s.shot),
      own = isSide(s.shot) ? [yaw, pitch, 1] : d?.shot === s.shot ? d.cam : undefined;
    put("cam", cam.join(","), !s.near && !s.flat && !!own?.every((x, i) => r3(x) === cam[i]));
    put("near", s.near?.map(r3).join(","));
    if (s.flat) put("flat", 1);
    put("pal", s.pal, d?.pal === s.pal);
    put("bloom", s.bloom ? 1 : 0, (d?.bloom ?? true) === s.bloom);
    put("q", s.q, (d?.q ?? "auto") === s.q);
    put("dummy", s.dummy ? 1 : 0, !s.dummy);
    put("tab", s.tab);
    put("dock", s.dock);
    if (s.held && Object.keys(s.held).length) put("held", JSON.stringify(s.held));
    put("mode", s.mode, s.mode === "base");
    put("bone", s.bone);
    if (s.hide?.length) put("hide", JSON.stringify(s.hide));
    put("row", s.row);
    // Of the rest of the address only the kept parameters stay (U1.6); projectLink names the project.
    for (const [k, v] of new URLSearchParams(location.search)) if ((KEPT as readonly string[]).includes(k) && !q.has(k)) q.append(k, v);
    return projectLink(q);
  }

  /** The state an address asks for: only what it names (restore() leaves the rest as it is). */
  function parse(search: string = location.search): Partial<StudioState> {
    const p = new URLSearchParams(search),
      s: Partial<StudioState> = {};
    const text = (v: string | null) => v ?? undefined;
    // A link from before the tabs had ids of their own names one in Vietnamese ("tab=Soi clip").
    const tabNamed = (v: string | null) => (v ? tabId(v) : undefined);
    const ws = p.get("ws");
    if (ws) s.ws = workspaceOf(ws) ?? (ws as WorkspaceId);
    s.item = text(p.get("item"));
    s.arena = text(p.get("arena"));
    s.clip = text(p.get("clip"));
    s.t = num(p.get("t"));
    s.fx = text(p.get("fx"));
    s.step = num(p.get("step"));
    s.seed = num(p.get("seed"));
    s.src = text(p.get("src"));
    s.outcome = text(p.get("outcome"));
    s.cancelAt = num(p.get("cancelAt"));
    const layers = p.get("layers");
    if (layers !== null) s.layers = layers.split(",").filter(Boolean);
    const room = p.get("room");
    if (room) {
      let state: unknown;
      try {
        state = JSON.parse(p.get("rs") ?? "null");
      } catch {
        state = null;
      }
      s.room = { id: room, state };
    }
    s.speed = num(p.get("speed"));
    s.loop = flag(p.get("loop"));
    s.still = flag(p.get("still"));
    const shot = p.get("shot") as Shot;
    if (shotOf(shot)) s.shot = shot;
    const list = (k: string, n: number) => {
      const v = (p.get(k) ?? "").split(",").map(Number);
      return v.length === n && v.every(Number.isFinite) ? v : undefined;
    };
    s.cam = list("cam", 3) as StudioState["cam"] | undefined;
    if (s.cam) s.near = list("near", 4) as StudioState["near"];
    if (s.cam && flag(p.get("flat"))) s.flat = true;
    s.pal = text(p.get("pal"));
    s.bloom = flag(p.get("bloom"));
    s.q = text(p.get("q"));
    s.dummy = flag(p.get("dummy"));
    s.tab = tabNamed(p.get("tab"));
    s.dock = tabNamed(p.get("dock"));
    try {
      const held = p.get("held");
      if (held) s.held = JSON.parse(held);
    } catch {
      // A held list that does not read is left out.
    }
    const mode = p.get("mode");
    if (mode) s.mode = mode as RigMode;
    if (mode) s.bone = text(p.get("bone"));
    try {
      const hide: unknown = JSON.parse(p.get("hide") ?? "null");
      if (Array.isArray(hide)) s.hide = hide.filter((x) => typeof x === "string");
    } catch {
      // Nor is a list of parts that does not read.
    }
    s.row = text(p.get("row"));
    for (const k of Object.keys(s) as (keyof StudioState)[]) if (s[k] === undefined) delete s[k];
    return s;
  }

  /** The state the page's own address asks for as it opens: parse(), and for a link (an address naming any of its
   *  keys) that names no `arena`, the mode of its workspace (`ws`, else the page's `ws` now) rather than the one this
   *  browser remembers (U1.6). A bare `?project=` asks for nothing. */
  function address(ws: WorkspaceId, search: string = location.search): Partial<StudioState> {
    const s = parse(search),
      p = new URLSearchParams(search);
    if (s.arena === undefined && KEYS.some((k) => p.has(k))) s.arena = fixedArena(s.ws ?? ws);
    return s;
  }

  // ---- The address bar ------------------------------------------------------------------------------------------
  // Looked at every 300 ms (under four times a second) while the page shows; written only when the link changed.
  const writes: number[] = [],
    following = signal(false);
  function follow() {
    if (document.hidden || restoring || !defaults || !host.follow()) return;
    const now = performance.now();
    const to = link();
    if (to === location.href) return;
    history.replaceState(history.state, "", to);
    writes.push(Math.round(now));
    if (writes.length > 50) writes.shift();
  }

  return {
    snapshot,
    restore,
    link,
    parse,
    address,
    /** Start following: `d` is what the page shows before any address is applied (its `arena` is not used: the stage
     *  mode is remembered per browser, see fixedArena). */
    start(d: StudioState) {
      defaults = d;
      if (!following.peek()) {
        following.set(true);
        every(following, follow, 300);
      }
    },
    get defaults() {
      return defaults;
    },
    /** A restore is running. */
    get restoring() {
      return restoring > 0;
    },
    /** When the address bar was last written (ms of the page clock), for the tests. */
    writes: () => writes.slice(),
  };
}
