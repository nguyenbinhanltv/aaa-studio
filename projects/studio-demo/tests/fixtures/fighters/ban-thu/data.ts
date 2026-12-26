// A fixture fighter for ../../../fighter-contract.mjs, which installs this folder in a copy of Studio Demo as
// projects/studio-demo/content/practice/fighters/ban-thu/ and changes nothing else there. It has an action no other
// fighter has ("surge", on G and on the Q that is the stand-in's Echo) and one it holds ("guard", on V).
import type { FighterData } from "../../../../../../packages/project-api/practice";

export const data = {
  id: "ban-thu",
  name: "Bản thử",
  hp: 4321,
  dummyGap: 1.2,
  flinch: 0.1,
  actions: {
    attack: { keys: ["MouseLeft"] },
    surge: {
      keys: ["KeyG", "KeyQ"],
      cooldown: 1.5,
      invincible: 0.25,
      sound: { sound: "sfx_quick_swap_burst", rate: 1.1, gain: 0.5, label: "Xung kích" },
    },
    guard: { keys: ["KeyV", "MouseRight"] },
  },
  moves: {
    jab: { power: 70, shred: 1, stop: 0.02, sound: { sound: "sfx_dodge_whoosh", rate: 1.4, gain: 0.3, label: "Đấm" } },
    surge: { power: 640, shred: 12, stop: 0.06, heavy: true },
  },
  speeds: { run: 2 },
  pick: { command: "practice.banThu", weapon: "Tay không", help: "Chuột trái để đấm, G để xung kích, giữ V để đỡ." },
} satisfies FighterData;
