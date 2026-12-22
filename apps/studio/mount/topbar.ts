// The bars around the picture: the camera's on it, the top bar's buttons, the floating layers and the status bar; taken
// out of apps/studio/studio.ts (U4.2).
import { SHOTS, SPIN } from "../stagekit/shots";
import { button, TOOL } from "../ui/button";
import { fire } from "../ui/commands";
import { h } from "../ui/dom";
import { pressed } from "../ui/field";
import { history } from "../ui/history";
import { icon } from "../ui/icons";
import { keyText } from "../ui/keymap";
import { taskBadge } from "../ui/progress";
import { select } from "../ui/select";
import { effect } from "../ui/store";
import type { Camera, Shell } from "./parts";
import { elsewhere } from "./undo";

export function cameraBar() {
  // Studio v3 N1: the shared stage's preset shots (apps/studio/stagekit/shots.ts), one select (camera.shot) whose options
  // carry [data-shot]. UX5: they lie on the picture they move, at its foot, with Xoay and Cảnh; the transport row is the clip's.
  const shots = select({ size: "sm", label: "Góc máy", look: "min-w-0 rounded-pill pr-7 pl-3", yields: true, options: SHOTS.map((s) => ({ value: s.id, label: s.label })), onChange: (s) => void fire("camera.shot", s) });
  const shotSelect = shots.select;
  shotSelect.dataset.act = "shot";
  shotSelect.title = "Góc máy";
  for (const o of shotSelect.options) o.dataset.shot = o.value;
  const spin = button({ variant: "bare", cmd: "camera.spin", label: SPIN.label, attrs: { class: TOOL, data: { act: "spin" }, title: SPIN.title } }, icon("rotateCw"));
  const sceneButton = button({ variant: "bare", cmd: "ui.toggle", args: "panel:scene", label: "Cảnh", attrs: { class: TOOL, title: "Cảnh: sân chung Sáng hoặc Tối, Bloom, Độ nét, Giảm chớp" } }, icon("image"));
  const root = h(
    "div",
    {
      class: "sh-camera pointer-events-auto absolute right-2 bottom-2 flex items-center gap-1 rounded-pill border border-solid border-line bg-panel p-1 shadow-float",
      role: "group",
      "aria-label": "Góc máy và cảnh",
      data: { ui: "camera" },
    },
    shots.root,
    spin,
    sceneButton,
  );

  return {
    root,
    sceneButton,
    /** The select and Xoay show the camera as it is. */
    draw(cam: Pick<Camera, "shot" | "spin">) {
      if (shotSelect.value !== cam.shot) shotSelect.value = cam.shot;
      pressed(spin, cam.spin);
    },
  };
}

export function topBar(o: {
  sh: Pick<Shell, "lead" | "tools" | "transport" | "viewport" | "corner" | "status" | "popover" | "seen">;
  camera: ReturnType<typeof cameraBar>;
  /** The Cảnh and the Âm lượng layer's content. */
  scene: HTMLElement;
  audio: HTMLElement;
  hints: HTMLElement;
  /** The project has a Phòng tập. */
  practice: boolean;
}) {
  const { sh, camera, scene, audio, hints } = o;
  for (const n of audio.querySelectorAll("details")) n.open = true;

  const noteButton = button({ variant: "secondary", cmd: "notes.open", attrs: { class: "st-notebtn ml-2", title: "Ghi chú tại khung hình này (N)" } }, icon("pencil"), "Ghi chú");
  // Studio v2 L6: undo and redo (apps/studio/ui/history.ts), Ctrl+Z and Ctrl+Shift+Z; off while there is nothing to take back.
  const undoButton = button({ variant: "ghost", size: "icon", cmd: "history.undo", label: "Hoàn tác", attrs: { title: keyText("Hoàn tác (Ctrl+Z)") } }, icon("undo"));
  const redoButton = button({ variant: "ghost", size: "icon", cmd: "history.redo", label: "Làm lại", attrs: { title: keyText("Làm lại (Ctrl+Shift+Z)") } }, icon("redo"));
  // U4.4: both read the scope now; off while it has nothing, the title naming where the other steps wait.
  const historyButtons = () => {
    const u = history.next("undo"),
      r = history.next("redo");
    undoButton.disabled = !u.label;
    redoButton.disabled = !r.label;
    const put = (b: HTMLButtonElement, t: string) => b.title !== t && (b.title = t);
    put(undoButton, u.label ? `Hoàn tác: ${u.label} ${keyText("(Ctrl+Z)")}` : u.skipped ? `Ở đây không còn gì để hoàn tác (${elsewhere(u)})` : "Không còn gì để hoàn tác");
    put(redoButton, r.label ? `Làm lại: ${r.label} ${keyText("(Ctrl+Shift+Z)")}` : r.skipped ? `Ở đây không còn gì để làm lại (${elsewhere(r)})` : "Không còn gì để làm lại");
  };
  history.watch(historyButtons);
  historyButtons();
  // U1.4: a running task shows in the top bar while the bottom panel (its bar and Dừng) is closed.
  sh.lead.append(taskBadge(sh.seen("dock")));
  sh.tools.prepend(undoButton, redoButton);
  sh.tools.append(noteButton);
  const tbar = h("div", { data: { hook: "timeline" }, class: "st-timeline flex min-w-0 flex-1 items-center gap-1" });
  sh.transport.append(tbar);
  sh.viewport.append(camera.root);
  // The Phòng tập's own way in: in the viewport of its workspace (plan section 6, the table's last row), for a project
  // with a practice capability only.
  // UX13: one Vào trận at a time: this one stands in for the browser's while the browser is folded away.
  if (o.practice) {
    const way = button({ variant: "bare", cmd: "practice.enter", attrs: { class: "sh-capture", title: "Bàn phím, chuột và camera cho trận đấu; Esc để trả lại" } }, icon("gamepad"), "Vào trận");
    sh.viewport.append(way);
    effect(() => void (way.hidden = sh.seen("browser")()));
  }
  sh.popover({ id: "scene", label: "Cảnh", anchor: camera.sceneButton, side: "above", align: "end" }, scene);
  const audioButton = button({ variant: "ghost", size: "icon", cmd: "ui.toggle", args: "panel:audio", label: "Bảng âm lượng", attrs: { title: "Bảng âm lượng" } }, icon("sliders"));
  // Beside #mute, in the corner the page brought (index.html); the layer itself opens under the bar.
  // U4.8: a project without sound (nothing in the layer) has neither.
  const speaker = sh.corner?.querySelector("#mute");
  if (audio.childElementCount) {
    if (speaker) speaker.after(audioButton);
    else noteButton.before(audioButton);
    sh.popover({ id: "audio", label: "Âm lượng", anchor: audioButton, after: speaker ? sh.corner! : undefined, side: "below", align: "end" }, audio);
  }
  sh.status.append(hints, h("div", { class: "sh-keys" }, h("span", null, "F6 sang vùng kế"), h("span", null, keyText("Ctrl+\\ ẩn hoặc hiện các bảng"))));
  return {
    /** Where the timeline's transport goes. */
    tbar,
    noteButton,
  };
}
