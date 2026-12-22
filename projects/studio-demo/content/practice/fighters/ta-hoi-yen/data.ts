// Tạ Hồi Yến's numbers and words as a fighter (Studio upgrade U4.6): her module is fighter.ts beside it, her character
// (the VRM, her motion) the characters capability's (studio/characters.ts vrms()). A folder here with a data.ts and a
// fighter.ts is a fighter of the Phòng tập: studio/characters.ts fighters() finds it, nothing else lists it.
import { say } from "../../../../../../packages/project-api/words";
import type { FighterData } from "../../../../../../packages/project-api/practice";
import { TA_HOI_YEN } from "../../../characters/ta-hoi-yen";

// Her sounds, by key of content/audio/registry.ts: the dash's whoosh, and the cuts' whoosh pitched up (the third
// lower), following the blade.
const whoosh = "sfx_dodge_whoosh";
const swing = { sound: whoosh, rate: 1.28, gain: 0.72, blade: true, label: say("Cut", "Nhát chém") };

export const data = {
  id: TA_HOI_YEN.id,
  name: TA_HOI_YEN.name,
  hp: 12000,
  dummyGap: 1.55,
  flinch: 0.22,
  actions: {
    attack: { keys: ["MouseLeft"] },
    // The dash gives way at its frame 31, where its travel ends.
    dash: {
      keys: ["Shift", "MouseRight"],
      cooldown: 0.7,
      invincible: 0.34,
      exit: 31 / 60,
      sound: { sound: whoosh, rate: 1.06, gain: 0.84, label: say("Dash in the Training room", "Lướt né trong Phòng tập") },
    },
  },
  // Her three cuts, in combo order: the last lands heavy.
  moves: {
    atk1: { power: 900, shred: 8, stop: 0.05, sound: swing },
    atk2: { power: 1100, shred: 10, stop: 0.055, sound: swing },
    atk3: { power: 1800, shred: 18, stop: 0.08, heavy: true, sound: { ...swing, rate: 0.98, label: say("Heavy cut", "Nhát chém nặng") } },
  },
  speeds: { run: 3.2 },
  pick: {
    command: "practice.hoiYen",
    weapon: say("The Xuyên Vũ sword", "Kiếm Xuyên Vũ"),
    help: say("WASD to run, Shift to dash. Left click for one cut, or hold for three in a row.", "WASD để chạy, Shift để lướt. Bấm chuột trái từng nhát hoặc giữ để chém liên tiếp 3 nhát."),
  },
} satisfies FighterData;
