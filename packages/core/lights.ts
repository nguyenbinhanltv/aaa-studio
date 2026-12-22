// Studio v2 A1: the Studio's one fixed set of lights. Every light it needs is in the scene before the game's warm-up
// (src/main.ts, studio-10) and stays there: switching arenas or showing a weapon only fades one. The number of lights
// of each type is part of every lit shader program, so a light added, removed or hidden later links new programs.
// The rig adds two directional lights at 0: "fill" (the backdrop's front fill, apps/studio/stage.ts) and "stand" (the
// weapon stand's key, apps/studio/weapons.ts), and names the game's own lights it finds. Those are driven by the
// game every frame (projects/studio-demo/runtime/world/world.ts environment()): arenas fade only the rig's own two.
import * as T from "three";

export interface LightRig {
  /** Every light of the rig: its own two first, then the game's, by name (or type and index). */
  names(): string[];
  /** The lights the renderer sees now (shown, in the scene). Constant after the warm-up. */
  count(): number;
  /** The same, by type ("DirectionalLight": 4, ...). */
  types(): Record<string, number>;
  /** Fade lights to these intensities over `ms` (0: at once). Only names in `to` change. */
  fade(to: Record<string, number>, ms: number): void;
  /** The light of that name, or undefined. */
  light(name: string): T.Light | undefined;
  /** Each light's intensity now. */
  levels(): Record<string, number>;
  /** The lights shown in the scene now that are not the rig's: an item's own, added after the warm-up and leaving with it
   *  (HIYUKI's katana light). The lit programs of a stage without that item have one light fewer of its type. */
  strays(): T.Light[];
}

export function lightRig(scene: T.Scene): LightRig {
  const fill = new T.DirectionalLight(0xf4f6ff, 0);
  fill.name = "fill";
  fill.position.set(2, 3.5, 6);
  // The stand's key keeps the direction it had as a child of the stand (2, 4, 3 from its target): a directional
  // light's place does not matter, only that direction.
  const stand = new T.DirectionalLight(0xffffff, 0);
  stand.name = "stand";
  stand.position.set(2, 4, 3);
  const all = new Map<string, T.Light>([
    ["fill", fill],
    ["stand", stand],
  ]);
  const index: Record<string, number> = {};
  scene.traverse((o) => {
    if (!(o as T.Light).isLight) return;
    const type = o.type;
    index[type] = (index[type] ?? 0) + 1;
    all.set(o.name && !all.has(o.name) ? o.name : `${type}#${index[type]}`, o as T.Light);
  });
  scene.add(fill, fill.target, stand, stand.target);

  const fading = new Map<string, { from: number; to: number; start: number; ms: number }>();
  let frame = 0;
  function step() {
    frame = 0;
    const now = performance.now();
    for (const [name, f] of fading) {
      const k = Math.min(1, (now - f.start) / f.ms);
      all.get(name)!.intensity = f.from + (f.to - f.from) * k;
      if (k >= 1) fading.delete(name);
    }
    if (fading.size) frame = requestAnimationFrame(step);
  }
  const seen = () => {
    const by: Record<string, number> = {};
    scene.traverseVisible((o) => {
      if ((o as T.Light).isLight) by[o.type] = (by[o.type] ?? 0) + 1;
    });
    return by;
  };
  return {
    names: () => [...all.keys()],
    count: () => Object.values(seen()).reduce((a, b) => a + b, 0),
    types: seen,
    fade(to, ms) {
      for (const [name, value] of Object.entries(to)) {
        const l = all.get(name);
        if (!l) throw new Error("no such light: " + name);
        fading.delete(name);
        if (ms <= 0 || l.intensity === value) l.intensity = value;
        else fading.set(name, { from: l.intensity, to: value, start: performance.now(), ms });
      }
      if (fading.size && !frame) frame = requestAnimationFrame(step);
    },
    light: (name) => all.get(name),
    levels: () => Object.fromEntries([...all].map(([n, l]) => [n, +l.intensity.toFixed(3)])),
    strays() {
      const own = new Set(all.values()),
        out: T.Light[] = [];
      scene.traverseVisible((o) => {
        if ((o as T.Light).isLight && !own.has(o as T.Light)) out.push(o as T.Light);
      });
      return out;
    },
  };
}
