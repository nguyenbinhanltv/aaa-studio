// Studio clip groups (plan 3, B2) and cutscenes (B4): what the Hoạt ảnh list
// shows for each item, in which order, and the scenes with their cuts.
import { BOSS_INTRO, CLASH, LIBERATION, PHASE2, VICTORY } from "../cinematics";
import type { Cutscene } from "../cutscene";
import { RIN_TRANSFORM } from "../rincinematics";
import type { Clip } from "./timeline";

/** Rin's moveset: the katana kit, or the one before it (?kit=classic). */
export type Kit = "dual" | "classic";

const MOVE = "Di chuyển",
  ATTACK = "Đánh thường",
  SKILL = "Kỹ năng",
  GUARD = "Né, đỡ, trúng đòn",
  ENTER = "Ra sân, thắng trận";
type Rules = [group: string, what: RegExp][];
// First match wins; what matches nothing is movement. Groups show in this order, movement first.
const RULES: Record<string, Rules> = {
  rin: [
    ["Cutscene", /^(Intro_Draw|Phase2_Brace|Clash_Finisher|Victory_Sheathe|Transform_In_Cine)$/],
    ["Kit cũ (?kit=classic)", /^(Combo_\d|Skill_Forte|Ultimate_Liberation)$/],
    [ATTACK, /^Katana_(Combo|Heavy|Plunge|Flourish)/],
    [SKILL, /^(Katana_Skill|Skill_)/],
    [GUARD, /^(Dodge_|Parry_|Hit_)/],
    ["Biến hình", /^(Transform_|Shift_)/],
  ],
  sov: [
    [ATTACK, /^Sov_(Combo|Air|Lunge|Rise|Flourish)/],
    [SKILL, /^(Sov_Maelstrom|Sov_Tidefall|Skyrend)/],
    [GUARD, /^Sov_Flinch/],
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
const ORDER = [MOVE, ATTACK, SKILL, "Transcendence", "Bay trên kiếm", GUARD, "Biến hình", ENTER, "Cutscene", "Kit cũ (?kit=classic)"];

/** Rin's two forms share one set of clips: the Sovereign's are hers alone. */
const sovereign = (name: string) => name.startsWith("Sov_") || name === "Skyrend";

export function grouped(item: string, clips: Clip[]): Clip[] {
  const rules = RULES[item];
  if (!rules) return clips;
  const own = item === "rin" || item === "sov" ? clips.filter((c) => sovereign(c.name) === (item === "sov")) : clips;
  // A chain reads first in its group.
  const chain = (c: Clip) => +!/(Combo|Stringblade|Scythe|Ephemeral)_\d/.test(c.name);
  return own
    .map((c) => ({ ...c, group: rules.find(([, what]) => what.test(c.name))?.[0] ?? MOVE }))
    .sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group) || chain(a) - chain(b));
}

export interface Scene {
  id: string;
  name: string;
  sub: string;
  clip: Clip;
  /** Only in this kit of Rin's. */
  kit?: Kit;
}
/** The scene's camera cuts and impact frames, for the timeline. */
const marks = (c: Cutscene) => ({
  cuts: c.shots.filter((s) => s.cut && s.at > 0).map((s) => s.at),
  hits: (c.beats ?? []).filter((b) => "impact" in b && b.at > 0).map((b) => b.at),
});
const scene = (id: string, name: string, sub: string, dur: number, at: Pick<Clip, "cuts" | "hits">, kit?: Kit): Scene => ({
  id,
  name,
  sub,
  kit,
  clip: { name: id, label: name, dur, ...at },
});
export const SCENES: Scene[] = [
  scene("intro", "Mở màn", "Tacet", BOSS_INTRO.duration, marks(BOSS_INTRO)),
  scene("phase2", "Sang pha 2", "Tacet", PHASE2.duration, marks(PHASE2)),
  scene("clash", "Clash Finisher", "Tacet", CLASH.duration, marks(CLASH)),
  scene("victory", "Chiến thắng", "Rin", VICTORY.duration, marks(VICTORY)),
  scene("transform", "Biến hình", "Rin → Sovereign", RIN_TRANSFORM.duration, marks(RIN_TRANSFORM), "dual"),
  // Skyrend keeps its own clock (src/formfinale.ts), not the director's.
  scene("skyrend", "Skyrend", "Rin Sovereign", 4.9, { cuts: [0.32, 1.12, 1.3], hits: [1.67] }, "dual"),
  scene("liberation", "Liberation", "Rin, kit cũ", LIBERATION.duration + 0.2, { cuts: marks(LIBERATION).cuts, hits: [1.67] }, "classic"),
];
