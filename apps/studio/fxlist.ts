
// Studio VFX list (step 5): each entry plays the move that makes the effect,
// through the same inputs the player uses, so what shows is the game's own VFX.
export interface FxHost {
  /** One of the construct's strikes: parried (gold) or dodged (red). */
  strike(parry: boolean): void;
}
type Step = [at: number, run: (h: FxHost) => void];
export interface Fx {
  id: string;
  name: string;
  /** What the player does to get it. */
  how: string;
  steps: Step[];
  /** Seconds it takes, when it outlasts its clip. */
  lasts?: number;
  /** Needs the target out: it plays round it, or only counts when it lands. */
  target?: boolean;
}

// The fighter's entries went with the old fighter on 2026-12-21: the stand-in
// (projects/studio-demo/content/practice/stand-in.ts) has no moves. The construct's two strikes are what is left.
export const FX: Record<"tacet", Fx[]> = {
  tacet: [
    { id: "parry", name: "Đòn đỡ được", how: "Báo trước vàng", steps: [[0, (h) => h.strike(true)]] },
    { id: "dodge", name: "Đòn phải né", how: "Báo trước đỏ", steps: [[0, (h) => h.strike(false)]] },
  ],
};
