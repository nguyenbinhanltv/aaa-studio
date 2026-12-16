// Studio clip groups (plan 3, B2) and cutscenes (B4): what the Hoạt ảnh list
// shows for each item, in which order, and the scenes with their cuts.
import { BOSS_INTRO, CLASH, PHASE2, VICTORY } from "../cinematics";
import type { Cutscene } from "../cutscene";
import type { Clip } from "./timeline";


const MOVE = "Di chuyển",
  ATTACK = "Đánh thường",
  SKILL = "Kỹ năng",
  GUARD = "Né, đỡ, trúng đòn",
  ENTER = "Ra sân, thắng trận";
type Rules = [group: string, what: RegExp][];
// First match wins; what matches nothing is movement. Groups show in this order, movement first.
const RULES: Record<string, Rules> = {
  rin: [
    [ATTACK,/^Held_Atk/],
    [SKILL,/^Held_(Skill|Burst)/],
    [GUARD,/^(Dash|Dodge|T07)/],
    ["Biểu cảm",/^(T01|E01|E09)/],
  ],
  qing: [
    [GUARD, /(Dodge|Parry|Hit_React)/],
    [ATTACK, /^(Stringblade|MidAir|Plunge|Heavy_)/],
    ["Transcendence", /^(Ephemeral|Heavens_)/],
    [SKILL, /^(Severing|Billows)/],
    ["Bay trên kiếm", /^Sword_/],
    [ENTER, /^(Intro|Outro|Victory)/],
  ],
  kaede: [
    [ATTACK, /^Scythe_/],
    [GUARD, /^(Dodge|Hit)/],
    [ENTER, /^(Intro|Victory)/],
  ],
};
const ORDER = [MOVE, ATTACK, SKILL, "Transcendence", "Bay trên kiếm", GUARD, ENTER, "Biểu cảm", "Cutscene"];


export function grouped(item: string, clips: Clip[]): Clip[] {
  const rules = RULES[item];
  if (!rules) return clips;
  // A chain reads first in its group.
  const chain = (c: Clip) => +!/(Combo|Stringblade|Scythe|Ephemeral)_\d/.test(c.name);
  return clips
    .map((c) => ({ ...c, group: rules.find(([, what]) => what.test(c.name))?.[0] ?? MOVE }))
    .sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group) || chain(a) - chain(b));
}

export interface Scene {
  id: string;
  name: string;
  sub: string;
  clip: Clip;
}
/** The scene's camera cuts and impact frames, for the timeline. */
const marks = (c: Cutscene) => ({
  cuts: c.shots.filter((s) => s.cut && s.at > 0).map((s) => s.at),
  hits: (c.beats ?? []).filter((b) => "impact" in b && b.at > 0).map((b) => b.at),
});
const scene = (id: string, name: string, sub: string, dur: number, at: Pick<Clip, "cuts" | "hits">): Scene => ({
  id,
  name,
  sub,
  clip: { name: id, label: name, dur, ...at },
});
export const SCENES: Scene[] = [
  scene("intro", "Mở màn", "Tacet", BOSS_INTRO.duration, marks(BOSS_INTRO)),
  scene("phase2", "Sang pha 2", "Tacet", PHASE2.duration, marks(PHASE2)),
  scene("clash", "Clash Finisher", "Tacet", CLASH.duration, marks(CLASH)),
  scene("victory", "Chiến thắng", "Rin", VICTORY.duration, marks(VICTORY)),
];
