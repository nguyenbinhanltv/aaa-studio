// Kaede's sounds (kaedesfx.ts) rendered off the main thread while the game loads; sample arrays are transferred.
import { KAEDE_SOUNDS, kaedeSynth, type KaedeSound } from "./kaedesfx";

const scope = self as unknown as {
  onmessage: (() => void) | null;
  postMessage(m: { name: KaedeSound; v: number; l: Float32Array; r: Float32Array; sr: number }, t: Transferable[]): void;
};
scope.onmessage = () => {
  for (const name of Object.keys(KAEDE_SOUNDS) as KaedeSound[])
    for (let v = 0; v < KAEDE_SOUNDS[name]; v++) {
      const p = kaedeSynth(name, v);
      scope.postMessage({ name, v, l: p.l, r: p.r, sr: p.sr }, [p.l.buffer, p.r.buffer]);
    }
};
