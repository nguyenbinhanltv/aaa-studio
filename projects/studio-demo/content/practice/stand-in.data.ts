// The stand-in fighter's numbers and words (Studio upgrade U4.6): its module is stand-in.ts. It fights for every item
// that has no fighter of its own (fighters/), until a new fighter is built.
import { say } from "../../../../packages/project-api/words";
import type { FighterData } from "../../../../packages/project-api/practice";

export const STAND_IN: FighterData & {
  /** What it says to every action but running: it has no moves. */
  refused: string;
} = {
  id: "stand-in",
  name: say("Stand-in fighter", "Đấu thủ tạm"),
  sub: say("No moves yet", "Chưa có chiêu"),
  hp: 12000,
  dummyGap: 2.6,
  flinch: 0.32,
  // The keys of a fighter with moves, so each says it has none; Q is the fight's own Echo (skills.ts).
  actions: {
    attack: { keys: ["MouseLeft"] },
    run: { keys: ["Shift"] },
    skill: { keys: ["KeyE", "KeyF", "KeyR"] },
    jump: { keys: ["Space"] },
    echo: { keys: ["KeyQ"], fight: "echo" },
  },
  moves: {},
  speeds: { walk: 1.6, run: 4.5 },
  refused: say("No fighter yet: the stand-in has no moves", "Chưa có đấu thủ: đấu thủ tạm không có chiêu"),
};
