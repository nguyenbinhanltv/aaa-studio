import * as T from "three";

// The NPR layer was rolled back at the user's request (14/12/2026 20:05): the
// bodies render exactly as their own GLB materials. portrait() stays as a
// no-op so the call sites in main.ts, rinforms.ts and stringblade.ts compile
// unchanged. The removed layer is kept in work/kit/backup-npr/rollback-2005/.

// The map, rig and combat clock are shared. Keep eye timing independent of
// combat randomness, and keep Rin's two heads synchronized during a dissolve.
export function expressionClock() {
  const point = new T.Vector3();
  let t = 0,
    seed = (Date.now() | 1) >>> 0;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const state = { point, blink: 0, focus: 0, weight: 0, time: 0 };
  let next = 1.4 + random() * 2,
    second = false;
  return Object.assign(state, {
    advance(
      dt: number,
      boss: T.Vector3,
      height: number,
      aim: boolean,
      attack: boolean,
    ) {
      point.copy(boss);
      point.y += height;
      t += dt;
      state.time = t;
      const delay = t - next;
      if (delay < 0) state.blink = 0;
      else if (delay < 0.068)
        state.blink = T.MathUtils.smoothstep(delay, 0, 0.068);
      else if (delay < 0.21)
        state.blink = 1 - T.MathUtils.smoothstep(delay, 0.096, 0.21);
      else {
        state.blink = 0;
        second = !second && random() < 0.13;
        next = t + (second ? 0.095 : 2.25 + random() * 3.65);
      }
      state.focus +=
        ((attack ? 1 : 0) - state.focus) *
        (1 - Math.exp(-dt * (attack ? 14 : 5)));
      state.weight += (+aim - state.weight) * (1 - Math.exp(-dt * 6));
    },
  });
}
export type Expression = ReturnType<typeof expressionClock>;

/** Rolled back: adds nothing to the body and returns an empty per-frame update. */
export function portrait(
  _mesh: T.SkinnedMesh,
  _head: T.Object3D,
  _kind: string,
  _state: Expression,
): (dt: number) => void {
  return () => {};
}
