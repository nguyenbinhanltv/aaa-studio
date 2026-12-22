// Studio v3 W7: the Phòng tập's browser (STUDIO_PLAN_V3.md section 2.4, row 7; audit rows 8 and 19). In place of the
// item tree: the fighter (Tạ Hồi Yến when she is on stage, else, since 2026-12-21, the stand-in, which is no item, until
// a new fighter is built), the opponent, the test backdrop (the arena row of Studio v2 A1, which the Cảnh layer had), the
// fight's own buttons (Cho boss đánh and Đặt lại trận đấu, out of the Cảnh layer: the elements
// projects/studio-demo/studio/arena/fight/frame.ts wires) and the "HUD trận đấu" switch. Every control runs a command
// of apps/studio/studio.ts: practice.enter, practice.hoiYen, practice.opponent, practice.hud, fight.test, fight.reset,
// arena.neutral / arena.ink / arena.legacy.
// The opponent is chosen here before the fight has the controls, and kept: entering faces it (fight/practice.ts, whose
// bar has the same chips while the controls are the fight's). The fight itself loads with the workspace (Studio v3 B2),
// behind the cover.
import "./practice-panel.css";
import { button } from "../ui/button";
import { bind } from "../ui/commands";
import { h } from "../ui/dom";
import { pressed } from "../ui/field";
import { icon } from "../ui/icons";
import { effect, type Read } from "../ui/store";
import { switchControl } from "../ui/toggle";

import type { FighterEntry, PracticeCapability } from "../../../packages/project-api/practice"
export type Opponent = string
export const isOpponent = (opponents: PracticeCapability["opponents"], k: unknown): k is Opponent => opponents.some(([id]) => id === k);

export function practicePanel(o: {
  /** The stand-in's name and what it is ("Đấu thủ tạm", "Chưa có chiêu"). */
  fighter: { name: string; sub: string };
  fighters: FighterEntry[];
  /** The project's opponents (its practice capability). */
  opponents: PracticeCapability["opponents"];
  /** The item on stage, the opponent kept for the fight, the switch's state, and whether the workspace shows. */
  onStage: Read<string>;
  opponent: Read<Opponent>;
  hud: Read<boolean>;
  shown: Read<boolean>;
  /** The arena row (Studio v2 A1) and the fight's buttons, made elsewhere and moved in. */
  backdrop: HTMLElement;
  fight: HTMLElement[];
}) {
  const head = (text: string) => h("h3", { class: "st-pp-head" }, text);
  const note = (text: string) => h("p", { class: "st-pp-note" }, text);

  // ---- Đấu sĩ ----
  const fighter = h("div", { class: "st-pp-fighter" }, h("div", null, h("strong", null, o.fighter.name), h("small", null, o.fighter.sub)));
  const entries = o.fighters.map(entry => {
    const pick = button({variant:"bare",cmd:entry.command,attrs:{class:"st-pp-mini",title:"Đưa "+entry.name+" lên sân"}},"Lên sân")
    const row = h("div",{class:"st-pp-fighter"},h("div",null,h("strong",null,entry.name),h("small",null,entry.weapon)),pick)
    const help = note(entry.help)
    effect(()=>{pick.hidden = o.onStage()===entry.id;help.hidden = !pick.hidden})
    return [row,help]
  })
  const enter = button(
    { variant: "bare", cmd: "practice.enter", attrs: { class: "st-pp-enter", data: { act: "practice" }, title: "Bàn phím, chuột và camera cho trận đấu; Esc để trả lại" } },
    icon("gamepad"),
    "Điều khiển trực tiếp",
  );

  // ---- Đối thủ ----
  const chips = h("div", { class: "chips st-pp-opponents", role: "group", "aria-label": "Đối thủ" });
  const chip = new Map<Opponent, HTMLButtonElement>();
  for (const [kind, label, title] of o.opponents) {
    const b = button({ variant: "bare", cmd: "practice.opponent", args: kind, attrs: { title, data: { opponent: kind } } }, label);
    chip.set(kind, b);
    chips.append(b);
  }

  // ---- Trận đấu ----
  const fightRow = h("div", { class: "st-pp-fight" }, ...o.fight);
  const sw = switchControl({ label: "HUD trận đấu", checked: o.hud.peek(), attrs: { data: { act: "hud" } } });
  bind(sw.root, "practice.hud");
  const hudRow = h("label", { class: "st-pp-switch" }, h("span", null, "HUD trận đấu", h("small", null, "thanh máu, chiêu, thông báo trên khung hình")), sw.root);

  const root = h(
    "section",
    { class: "sh-panel st-pp", data: { pane: "Phòng tập" }, "aria-label": "Phòng tập" },
    head("Đấu sĩ"),
    fighter,
    ...entries.flat(),
    enter,
    head("Đối thủ"),
    chips,
    head("Trận đấu"),
    fightRow,
    hudRow,
    head("Phông thử"),
    o.backdrop,
    note("Phím 1 2 3 khi khung hình đang chọn. Rời Phòng tập thì về sân chung."),
  );

  effect(() => {
    o.shown();
    const now = o.opponent();
    for (const [kind, b] of chip) pressed(b, kind === now);
  });
  effect(()=>{ fighter.hidden = o.fighters.some(f=>f.id===o.onStage()) })
  effect(() => sw.set(o.hud()));
  return { root };
}
