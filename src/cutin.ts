// Rin E-INT: short pre-made clips and still frames laid over the picture at
// named beats of her transformation and of Skyrend. The in-engine sequences are
// complete without them; this only adds a layer, and a missing file means its
// beat shows nothing.
//
// Every element is made once, at load, at opacity 0 and with will-change:
// opacity, so its compositor layer exists from the start: making a layer in the
// middle of a fight is what makes Chrome stall. Each clip keeps one blend mode
// for its whole life (no switching mid-fight): every clip is light on black,
// screened over the game; the ink stills are laid over it plainly.
// The files are fetched after the first rendered frame, held as object URLs,
// and each clip's decoder is warmed by playing it for a moment unseen.
//
// The page order is canvas, these elements, then the HUD and the letterbox
// bars, so the bars and the HUD stay on top.
import { CUTIN_FILES } from "./cutinfiles";

type Blend = "screen" | "normal";
export interface PlayOptions {
  blend?: Blend;
  fadeIn?: number;
  fadeOut?: number;
}

/**
 * Each clip's blend and fades (seconds). Only clips of light on black, screened
 * over the game: the character close-ups the plan also lists (e1-depth with her
 * in the void, e3-hand) are left out by the user's choice of 2026-12-15, so a
 * face that is not quite hers can never appear, even if those files exist.
 */
const CLIPS: Record<string, Required<PlayOptions>> = {
  "e2-depth-fx": { blend: "screen", fadeIn: 0.05, fadeOut: 0.12 },
  "e4-sky": { blend: "screen", fadeIn: 0.04, fadeOut: 0.1 },
  "e5-cut": { blend: "screen", fadeIn: 0, fadeOut: 0.1 },
  "e7-shatter": { blend: "screen", fadeIn: 0, fadeOut: 0.12 },
};
/**
 * Placed above the ink stills: the cut's colour is screened over the four
 * black-and-white frames, so it burns through their black, instead of being
 * laid under them and then washed out by the pale line drawing that follows.
 */
const OVER_STILLS = new Set(["e5-cut"]);
const STILLS = ["e6-ink-1", "e6-ink-2", "e6-ink-3", "e6-ink-4"];
/** Frames each black-and-white still holds: the kit's own holds (dualform INK). */
const INK_FRAMES = [3, 2, 2, 3];
const BASE = "/assets/cutin/";

interface Clip {
  el: HTMLVideoElement;
  opts: Required<PlayOptions>;
  ready: boolean;
  fading: boolean;
  done?: () => void;
}
interface Still {
  el: HTMLImageElement;
  ready: boolean;
  left: number;
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const nextFrame = () => new Promise<number>((r) => requestAnimationFrame(r));

function layer<E extends HTMLElement>(el: E, blend: Blend) {
  const s = el.style;
  s.position = "fixed";
  s.inset = "0";
  s.width = "100%";
  s.height = "100%";
  s.objectFit = "cover";
  s.pointerEvents = "none";
  s.opacity = "0";
  s.willChange = "opacity";
  s.mixBlendMode = blend;
  return el;
}

/**
 * The overlay, or null when it is off: in the showcase capture (the caller
 * does not make it there), with ?kit=classic, with ?cutin=0, or when no clip
 * has been prepared.
 */
export function cutinLayer(canvas: HTMLCanvasElement, query: URLSearchParams) {
  if (query.get("cutin") === "0" || query.get("kit") === "classic") return null;
  const files = new Set(CUTIN_FILES.map((f) => f.replace(/\.\w+$/, "")));
  const clips = new Map<string, Clip>(),
    stills = new Map<string, Still>();
  let anchor: Element = canvas;
  const place = (el: HTMLElement) => {
    anchor.after(el);
    anchor = el;
  };
  const top: HTMLElement[] = [];
  for (const [name, opts] of Object.entries(CLIPS)) {
    if (!files.has(name)) continue;
    const el = layer(document.createElement("video"), opts.blend);
    el.muted = true;
    el.defaultMuted = true;
    el.playsInline = true;
    el.preload = "auto";
    el.controls = false;
    el.disablePictureInPicture = true;
    el.setAttribute("aria-hidden", "true");
    el.dataset.name = name;
    if (OVER_STILLS.has(name)) top.push(el);
    else place(el);
    const clip: Clip = { el, opts, ready: false, fading: false };
    el.addEventListener("ended", () => finish(clip));
    clips.set(name, clip);
  }
  for (const name of STILLS) {
    if (!files.has(name)) continue;
    const el = layer(document.createElement("img"), "normal");
    el.alt = "";
    el.decoding = "async";
    place(el);
    stills.set(name, { el, ready: false, left: 0 });
  }
  for (const el of top) place(el);
  if (!clips.size && !stills.size) return null;

  let paused = false,
    rate = 1;

  function show(el: HTMLElement, on: boolean, seconds: number) {
    el.style.transition = seconds > 0 ? `opacity ${seconds}s linear` : "none";
    el.style.opacity = on ? "1" : "0";
  }
  function rewind(clip: Clip) {
    clip.el.pause();
    if (clip.el.currentTime !== 0) clip.el.currentTime = 0;
  }
  function finish(clip: Clip) {
    show(clip.el, false, clip.fading ? clip.opts.fadeOut : 0);
    clip.fading = false;
    rewind(clip);
    const done = clip.done;
    clip.done = undefined;
    done?.();
  }

  // After the first rendered frame: fetch, hold, decode, warm.
  (async () => {
    await nextFrame();
    await nextFrame();
    for (const [name, clip] of clips) {
      try {
        const file = CUTIN_FILES.find((f) => f.startsWith(name + "."))!;
        const res = await fetch(BASE + file);
        if (!res.ok) continue;
        clip.el.src = URL.createObjectURL(await res.blob());
        await new Promise<void>((done, fail) => {
          clip.el.addEventListener("loadeddata", () => done(), { once: true });
          clip.el.addEventListener("error", () => fail(), { once: true });
        });
        // Warm the decoder and the compositor's video path: a moment of play
        // at an opacity too faint to see (a layer at exactly 0 is skipped, and
        // its first real showing then stalls a frame), then back to frame 0.
        clip.el.style.opacity = "0.004";
        await clip.el.play();
        for (let i = 0; i < 4; i++) await nextFrame();
        clip.el.style.opacity = "0";
        rewind(clip);
        clip.ready = true;
      } catch {
        // A clip that cannot be read is a clip that is not there.
      }
    }
    for (const [name, still] of stills) {
      try {
        const file = CUTIN_FILES.find((f) => f.startsWith(name + "."))!;
        const res = await fetch(BASE + file);
        if (!res.ok) continue;
        still.el.src = URL.createObjectURL(await res.blob());
        await still.el.decode();
        // As the clips: drawn once, too faint to see, so its first frame is ready.
        still.el.style.opacity = "0.004";
        await nextFrame();
        await nextFrame();
        still.el.style.opacity = "0";
        still.ready = true;
      } catch {
        // As above.
      }
    }
  })();

  /** Play a clip from its first frame; resolves when it ends or is stopped. */
  function play(name: string, opts: PlayOptions = {}) {
    const clip = clips.get(name);
    if (!clip?.ready) return Promise.resolve();
    if (clip.done) finish(clip);
    Object.assign(clip.opts, opts);
    const { el } = clip;
    el.playbackRate = rate;
    show(el, true, clip.opts.fadeIn);
    if (!paused) el.play().catch(() => finish(clip));
    return new Promise<void>((done) => (clip.done = done));
  }
  /** Show a still for a number of rendered frames, over any other still. */
  function still(name: string, frames: number) {
    for (const other of stills.values())
      if (other.left > 0) {
        other.left = 0;
        show(other.el, false, 0);
      }
    const s = stills.get(name);
    if (!s?.ready) return;
    s.left = frames;
    show(s.el, true, 0);
  }
  /** Hide everything at once. */
  function stop() {
    for (const clip of clips.values()) if (clip.done) finish(clip);
    for (const s of stills.values()) {
      s.left = 0;
      show(s.el, false, 0);
    }
  }
  /** Once per rendered frame, before the game advances. */
  function frame(isPaused: boolean, gameRate: number) {
    const r = clamp(gameRate, 0.25, 2);
    for (const clip of clips.values()) {
      if (!clip.done) continue;
      const { el } = clip;
      if (isPaused !== paused) {
        if (isPaused) el.pause();
        else el.play().catch(() => finish(clip));
      }
      if (el.playbackRate !== r) el.playbackRate = r;
      if (
        !clip.fading &&
        clip.opts.fadeOut > 0 &&
        el.duration - el.currentTime <= clip.opts.fadeOut * r
      ) {
        clip.fading = true;
        show(el, false, clip.opts.fadeOut);
      }
    }
    paused = isPaused;
    rate = r;
    if (paused) return;
    for (const s of stills.values())
      if (s.left > 0 && --s.left === 0) show(s.el, false, 0);
  }
  /** The kit's named beats (src/dualform.ts host.cue). */
  function cue(name: string, index = 0) {
    switch (name) {
      case "stop":
        return stop();
      case "transform-depth":
        return void play("e2-depth-fx");
      case "skyrend-sky":
        return void play("e4-sky");
      case "skyrend-cut":
        return void play("e5-cut");
      case "skyrend-ink":
        return still(STILLS[index] ?? "", INK_FRAMES[index] ?? 2);
      case "skyrend-shatter":
        return void play("e7-shatter");
    }
  }
  /** For tests: which clips and stills are loaded and showing. */
  function status() {
    const out: Record<string, { ready: boolean; on: boolean; t?: number }> = {};
    for (const [n, c] of clips)
      out[n] = { ready: c.ready, on: c.el.style.opacity === "1", t: c.el.currentTime };
    for (const [n, s] of stills) out[n] = { ready: s.ready, on: s.left > 0 };
    return out;
  }
  // studio-9: the studio runs the game ahead unseen. The clips cannot play that
  // fast: count what they miss, then jump them there in one go.
  const missed = new Map<Clip, number>();
  function ahead(seconds: number) {
    for (const clip of clips.values()) if (clip.done) missed.set(clip, (missed.get(clip) ?? 0) + seconds);
    for (const s of stills.values()) if (s.left > 0 && --s.left === 0) show(s.el, false, 0);
  }
  function caughtUp() {
    for (const [clip, seconds] of missed) {
      if (!clip.done) continue;
      const t = clip.el.currentTime + seconds;
      if (t >= clip.el.duration) finish(clip);
      else clip.el.currentTime = t;
    }
    missed.clear();
  }
  return { play, still, stop, frame, cue, status, ahead, caughtUp };
}
export type CutIn = NonNullable<ReturnType<typeof cutinLayer>>;
