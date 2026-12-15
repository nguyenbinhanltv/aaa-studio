// Kaede's sound player: her synthesized sounds (kaedesfx.ts, rendered in a worker) on the game's SFX bus
// through sound.ts emit(), so the mix, the mute and the voice caps are the game's.
import { emit } from "./sound";
import type { KaedeSound } from "./kaedesfx";

export function kaedeSound() {
  const bank = new Map<KaedeSound, AudioBuffer[]>();
  let played = 0;
  const count: Record<string, number> = {};
  try {
    const worker = new Worker(new URL("./kaedesfx.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<{ name: KaedeSound; v: number; l: Float32Array; r: Float32Array; sr: number }>) => {
      const { name, v, l, r, sr } = e.data;
      const b = new AudioBuffer({ length: l.length, numberOfChannels: 2, sampleRate: sr });
      b.copyToChannel(l as Float32Array<ArrayBuffer>, 0);
      b.copyToChannel(r as Float32Array<ArrayBuffer>, 1);
      const list = bank.get(name) ?? [];
      list[v] = b;
      bank.set(name, list);
    };
    worker.postMessage(0);
  } catch {
    // no workers (old browser): she stays silent apart from the game's shared sounds
  }
  return {
    /** variant: which take (wraps); -1 = the next one in turn */
    play(name: KaedeSound, rate = 1, gain = 1, variant = -1) {
      const list = bank.get(name)?.filter(Boolean);
      if (!list?.length) return false;
      const b = list[(variant < 0 ? played++ : variant) % list.length];
      emit(b, rate, gain);
      count[name] = (count[name] ?? 0) + 1;
      return true;
    },
    /** plays per sound so far (tests) */
    count,
    get ready() {
      return [...bank.values()].reduce((n, l) => n + l.filter(Boolean).length, 0);
    },
  };
}
