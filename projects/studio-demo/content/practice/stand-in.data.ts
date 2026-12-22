// The stand-in fighter's numbers and words (Studio upgrade U4.6): its module is stand-in.ts. It fights for every item
// that has no fighter of its own (fighters/), until a new fighter is built.
import type { FighterData } from "../../../../packages/project-api/practice";

export const STAND_IN: FighterData & {
  /** What it says to every press but the run key: it has no moves. */
  refused: string;
  /** Seconds of the flinch a hit gives. */
  flinch: number;
} = {
  id: "stand-in",
  name: "Đấu thủ tạm",
  sub: "Chưa có chiêu",
  hp: 12000,
  dummyGap: 2.6,
  moves: {},
  speeds: { walk: 1.6, run: 4.5 },
  refused: "Chưa có đấu thủ: đấu thủ tạm không có chiêu",
  flinch: 0.32,
};
