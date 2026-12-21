// Studio v3 W7: the Phòng tập's browser (STUDIO_PLAN_V3.md section 2.4, row 7; audit rows 8 and 19). In place of the
// item tree: the fighter, the opponent, the test backdrop (the arena row of Studio v2
// A1, which the Cảnh layer had), the fight's own buttons (Cho boss đánh and Đặt lại trận đấu, out of the Cảnh layer:
// the elements apps/studio/arenas/legacy-game-arena/fight/frame.ts wires) and the "HUD trận đấu" switch. Every control
// runs a command of apps/studio/studio.ts: practice.enter, practice.fighter, practice.opponent, practice.hud, fight.test,
// fight.reset, arena.neutral / arena.ink / arena.legacy.
// The opponent is chosen here before the fight has the controls, and kept: entering faces it (fight/practice.ts, whose
// bar has the same chips while the controls are the fight's). Suhsin shows only while the page has her (Studio v2
// G9b/G9c): she is not loaded for a chip. The fight itself loads with the workspace (Studio v3 B2), behind the cover.
import "./practice-panel.css";
import { button } from "../ui/button";
import { bind } from "../ui/commands";
import { h } from "../ui/dom";
import { pressed } from "../ui/field";
import { icon } from "../ui/icons";
import { effect, type Read } from "../ui/store";
import { switchControl } from "../ui/toggle";

export type Opponent = "dummy" | "tacet" | "fox";
/** The opponents, as the browser's chips and the captured bar's (fight/practice.ts) name them. */
export const OPPONENTS: readonly (readonly [Opponent, string, string])[] = [
  ["dummy", "Hình nộm", "Tacet Construct đứng trước mặt, không đánh trả, không gục"],
  ["tacet", "Tacet đánh trả", "Tacet Construct đánh trả: báo trước vàng thì đỡ, đỏ thì né"],
  ["fox", "Suhsin", "Suhsin pha một đánh trả"],
];
export const isOpponent = (k: unknown): k is Opponent => OPPONENTS.some(([id]) => id === k);

export function practicePanel(o: {
  /** The fighter's name and what she is ("Qingxiao", "Kiếm khách"). */
  fighter: { id: string; name: string; sub: string };
  yen: { id: string; name: string };
  /** The item on stage, the opponent kept for the fight, the switch's state, and whether the workspace shows. */
  onStage: Read<string>;
  opponent: Read<Opponent>;
  hud: Read<boolean>;
  shown: Read<boolean>;
  /** Suhsin is in the page now (read each time the workspace opens or the opponent changes). */
  fox(): boolean;
  /** The arena row (Studio v2 A1) and the fight's buttons, made elsewhere and moved in. */
  backdrop: HTMLElement;
  fight: HTMLElement[];
}) {
  const head = (text: string) => h("h3", { class: "st-pp-head" }, text);
  const note = (text: string) => h("p", { class: "st-pp-note" }, text);

  // ---- Đấu sĩ ----
  const toStage = button({ variant: "bare", cmd: "practice.fighter", attrs: { class: "st-pp-mini", title: `Đưa ${o.fighter.name} lên sân` } }, "Lên sân");
  const fighter = h("div", { class: "st-pp-fighter" }, h("div", null, h("strong", null, o.fighter.name), h("small", null, o.fighter.sub)), toStage);
  const selectYen = button({ variant: "bare", cmd: "practice.hoiYen", attrs: { class: "st-pp-mini", title: "Đưa Tạ Hồi Yến lên sân" } }, "Lên sân");
  const yen = h("div", { class: "st-pp-fighter" }, h("div", null, h("strong", null, o.yen.name), h("small", null, "Kiếm Xuyên Vũ")), selectYen);
  const help = note("WASD để chạy, Shift để lướt. Bấm chuột trái từng nhát hoặc giữ để chém liên tiếp 3 nhát.");
  const enter = button(
    { variant: "bare", cmd: "practice.enter", attrs: { class: "st-pp-enter", data: { act: "practice" }, title: "Bàn phím, chuột và camera cho trận đấu; Esc để trả lại" } },
    icon("gamepad"),
    "Điều khiển trực tiếp",
  );

  // ---- Đối thủ ----
  const chips = h("div", { class: "chips st-pp-opponents", role: "group", "aria-label": "Đối thủ" });
  const chip = new Map<Opponent, HTMLButtonElement>();
  for (const [kind, label, title] of OPPONENTS) {
    const b = button({ variant: "bare", cmd: "practice.opponent", args: kind, attrs: { title, data: { opponent: kind } } }, label);
    chip.set(kind, b);
    chips.append(b);
  }
  const foxNote = note("Suhsin có ở đây khi trang đã nạp cô ấy (mở Suhsin ở Nhân vật).");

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
    yen,
    help,
    enter,
    head("Đối thủ"),
    chips,
    foxNote,
    head("Trận đấu"),
    fightRow,
    hudRow,
    head("Phông thử"),
    o.backdrop,
    note("Phím 1 2 3 khi khung hình đang chọn. Rời Phòng tập thì về sân chung."),
  );

  effect(() => {
    o.shown();
    const fox = o.fox(),
      now = o.opponent();
    chip.get("fox")!.hidden = !fox;
    foxNote.hidden = fox;
    for (const [kind, b] of chip) pressed(b, kind === now);
  });
  effect(() => (toStage.hidden = o.onStage() === o.fighter.id));
  effect(() => {
    selectYen.hidden = o.onStage() === o.yen.id;
    help.hidden = !selectYen.hidden;
  });
  effect(() => sw.set(o.hud()));
  return { root };
}
