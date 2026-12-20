// Studio clip groups (plan 3, B2): what the Hoạt ảnh list shows for each item, and in which order. The other hero's
// table and the boss cutscenes (B4) went on 2026-12-20 (R0).
import type { Clip } from "./timeline";

const MOVE = "Di chuyển",
  ATTACK = "Đánh thường",
  SKILL = "Kỹ năng",
  GUARD = "Né, đỡ, trúng đòn",
  ENTER = "Ra sân, thắng trận";
type Rules = [group: string, what: RegExp][];
// First match wins; what matches nothing is movement. Groups show in this order, movement first.
const RULES: Record<string, Rules> = {
  qing: [
    [GUARD, /(Dodge|Parry|Hit_React)/],
    [ATTACK, /^(Stringblade|MidAir|Plunge|Heavy_)/],
    ["Transcendence", /^(Ephemeral|Heavens_)/],
    [SKILL, /^(Severing|Billows)/],
    ["Bay trên kiếm", /^Sword_/],
    [ENTER, /^(Intro|Outro|Victory)/],
  ],
};
const ORDER = [MOVE, ATTACK, SKILL, "Transcendence", "Bay trên kiếm", GUARD, ENTER];

export function grouped(item: string, clips: Clip[]): Clip[] {
  const rules = RULES[item];
  if (!rules) return clips;
  // A chain reads first in its group.
  const chain = (c: Clip) => +!/(Combo|Stringblade|Ephemeral)_\d/.test(c.name);
  return clips
    .map((c) => ({ ...c, group: rules.find(([, what]) => what.test(c.name))?.[0] ?? MOVE }))
    .sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group) || chain(a) - chain(b));
}
