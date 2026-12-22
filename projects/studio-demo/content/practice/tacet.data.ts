// Tacet Construct's numbers (Studio upgrade U4.6): the one place its life, stagger gauge and strike are written. The
// fight (combat.ts, fight/frame.ts), the Studio's host and hold (fight/studio-host.ts, fight/studio-ctl.ts), the HUD
// (hud/hud.ts), its two strike clips (studio/characters.ts STRIKES) and the fighters' contact tests (fighters/) read
// them from here.
import type { BossStats } from "../../runtime/combat/fightstate";

export const TACET: BossStats = {
  id: "tacet",
  name: "Tacet Construct",
  life: 100000,
  stagger: 100,
  brokenFor: 3.6,
  brokenTaken: 1.42,
  respawn: 2,
  // The attack is under way from 1.9 s of its clock and its clip starts at 2.0 s: the warning 0.25 s in, the blow at
  // 1.14 s, the clip over at 1.25 s.
  strike: { windup: 1.9, start: 2, warn: 0.25, blow: 1.14, end: 1.25, damage: 1320, reach: 7 },
  body: { radius: 0.56, low: 0.3, high: 2.35 },
};
