// Tạ Hồi Yến's numbers and words as a fighter (Studio upgrade U4.6): her module is fighter.ts beside it, her character
// (the VRM, her motion) the characters capability's (studio/characters.ts vrms()). A folder here with a data.ts and a
// fighter.ts is a fighter of the Phòng tập: studio/characters.ts fighters() finds it, nothing else lists it.
import type { FighterData } from "../../../../../../packages/project-api/practice";
import { TA_HOI_YEN } from "../../../characters/ta-hoi-yen";

export const data: FighterData = {
  id: TA_HOI_YEN.id,
  name: TA_HOI_YEN.name,
  hp: 12000,
  dummyGap: 1.55,
  // Her three cuts, in combo order: the third lands heavy.
  moves: {
    atk1: { power: 900, shred: 8, stop: 0.05 },
    atk2: { power: 1100, shred: 10, stop: 0.055 },
    atk3: { power: 1800, shred: 18, stop: 0.08, heavy: true },
  },
  speeds: { run: 3.2 },
  // Her cues' sounds (keys of content/audio/registry.ts): the dash's whoosh, and the cuts' whoosh pitched up (the third
  // lower), following the blade.
  sounds: {
    dash: { sound: "sfx_dodge_whoosh", rate: 1.06, gain: 0.84 },
    swing: { sound: "sfx_dodge_whoosh", rate: 1.28, gain: 0.72, blade: true },
    heavy: { sound: "sfx_dodge_whoosh", rate: 0.98, gain: 0.72, blade: true },
  },
  pick: {
    command: "practice.hoiYen",
    weapon: "Kiếm Xuyên Vũ",
    help: "WASD để chạy, Shift để lướt. Bấm chuột trái từng nhát hoặc giữ để chém liên tiếp 3 nhát.",
  },
};
