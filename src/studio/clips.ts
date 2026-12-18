// Studio clip groups (plan 3, B2) and cutscenes (B4): what the Hoạt ảnh list
// shows for each item, in which order, and the scenes with their cuts.
import { BOSS_INTRO, CLASH, PHASE2, VICTORY } from "../cinematics";
import type { Cutscene } from "../cutscene";
import type { Clip } from "./timeline";


const MOVE = "Di chuyển",
  ATTACK = "Đánh thường",
  SKILL = "Kỹ năng",
  GUARD = "Né, đỡ, trúng đòn",
  ENTER = "Ra sân, thắng trận",
  ECLIPSE = "Toàn Thực",
  FACE = "Biểu cảm";
// Rin04's takes are named by code (A1, RS, TU…). The list shows each under its group with the name the approved
// animation table gives it (work/rin-express/kit), in this order; a take missing here stays under movement by its code.
const RIN04: Record<string, [group: string, label: string]> = {
  Held_Ready: [MOVE, "Thế chờ"],
  Walk: [MOVE, "Đi"],
  Run: [MOVE, "Chạy"],
  RS: [MOVE, "Bắt đầu chạy"],
  RL: [MOVE, "Chạy cầm kiếm"],
  RE: [MOVE, "Dừng chạy"],
  TU: [MOVE, "Xoay 180°"],
  StepL: [MOVE, "Bước ngang trái"],
  StepR: [MOVE, "Bước ngang phải"],
  JU: [MOVE, "Nhảy"],
  LA: [MOVE, "Đáp"],
  JA: [MOVE, "Chưa dùng trong game"],
  A1: [ATTACK, "Hồng Ấn"],
  A2: [ATTACK, "Song Nguyệt"],
  A3: [ATTACK, "Tinh Vũ"],
  A4: [ATTACK, "Đảo Nguyệt"],
  A5: [ATTACK, "Nhật Miện"],
  J: [ATTACK, "Nhật Lạc (đánh khi nhảy)"],
  E: [SKILL, "Vòng Nhật Thực"],
  F: [SKILL, "Hồi Thực"],
  K: [SKILL, "Khai Thực"],
  R: [SKILL, "Huyết Nhật"],
  Held_Burst: [SKILL, "Huyết Nhật (bản ngắn)"],
  EI: [ECLIPSE, "Chờ Toàn Thực"],
  B1: [ECLIPSE, "Huyết Luân"],
  B2: [ECLIPSE, "Nghịch Nhận"],
  B3: [ECLIPSE, "Vạn Lân"],
  B4: [ECLIPSE, "Thiên Khuyết"],
  N: [ECLIPSE, "Nhật Quỹ"],
  S: [GUARD, "Bán Ảnh (né)"],
  Dash: [GUARD, "Né tới"],
  DodgeL: [GUARD, "Né trái"],
  DodgeR: [GUARD, "Né phải"],
  DodgeBack: [GUARD, "Né lùi"],
  C: [GUARD, "Viền Lửa (phản đòn)"],
  P: [GUARD, "Khóa Nguyệt (đỡ)"],
  HL: [GUARD, "Trúng đòn nhẹ"],
  HH: [GUARD, "Trúng đòn nặng"],
  KO: [GUARD, "Gục và đứng dậy"],
  IN: [ENTER, "Rạng Đông (vào sân)"],
  OUT: [ENTER, "Hoàng Hôn (rời sân)"],
  DR: [ENTER, "Rút kiếm, cất kiếm"],
  SH: [ENTER, "Cất kiếm khi thắng"],
  T07: [FACE, "Khi bị chạm"],
  T01: [FACE, "Chào"],
};
const RIN04_ORDER = Object.keys(RIN04);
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
const ORDER = [MOVE, ATTACK, SKILL, ECLIPSE, "Transcendence", "Bay trên kiếm", GUARD, ENTER, FACE, "Cutscene"];


export function grouped(item: string, clips: Clip[]): Clip[] {
  if (item === "rin") {
    const at = (c: Clip) => (RIN04_ORDER.indexOf(c.name) + 1 || 1e3) + 1e3 * ORDER.indexOf(RIN04[c.name]?.[0] ?? MOVE);
    return clips
      .map((c) => ({ ...c, group: RIN04[c.name]?.[0] ?? MOVE, label: RIN04[c.name] ? `${RIN04[c.name][1]} · ${c.name}` : c.name }))
      .sort((a, b) => at(a) - at(b));
  }
  const rules = RULES[item];
  if (!rules) return clips;
  // A chain reads first in its group.
  const chain = (c: Clip) => +!/(Combo|Stringblade|Ephemeral)_\d/.test(c.name);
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
