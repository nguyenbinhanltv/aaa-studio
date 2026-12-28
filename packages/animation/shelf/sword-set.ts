// The one-handed sword as a set: which of its motions (sword.ts) follows which, and when. It is the form in which a project keeps a
// set of its own (../moveset.ts).
// words: list
import type { Moveset } from "../moveset";

export const SWORD_SET: Moveset = {
  id: "one-handed-sword-1",
  name: { en: "One-handed sword", vi: "Kiếm một tay" },
  stance: "sword-ready-1",
  walk: { legs: "walk-1", arms: "sword-ready-1" },
  run: { legs: "run-1", arms: "sword-ready-1", free: "left" },
  moves: {
    slash: { motion: "sword-slash-1", takes: 0.3, leaves: 0.42, closes: 0.53, next: { attack: "backhand" }, aims: "body" },
    backhand: { motion: "sword-backhand-1", takes: 0.27, leaves: 0.38, closes: 0.47, next: { attack: "thrust" }, aims: "body" },
    thrust: { motion: "sword-thrust-1", takes: 0.37, leaves: 0.47, aims: "body" },
    heavy: { motion: "sword-heavy-1", takes: 0.8, leaves: 0.95, aims: "body" },
    whirl: { motion: "sword-whirl-1", takes: 0.77, leaves: 0.95, aims: "body" },
    dodge: { motion: "sword-dodge-1", takes: 0.3, leaves: 0.47, aims: "way" },
    guard: { motion: "sword-guard-1", aims: "body" },
    hurt: { motion: "sword-hurt-1", leaves: 0.48, fade: 0.05 },
    win: { motion: "sword-win-1", stays: true, fade: 0.2 },
  },
  begins: { attack: "slash", heavy: "heavy", skill: "whirl", dodge: "dodge", guard: "guard", hurt: "hurt", win: "win" },
};
