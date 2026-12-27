// The bars around the picture: the camera's on it, the top bar's buttons, the floating layers and the status bar; taken
// out of apps/studio/studio.ts (U4.2).
import { t } from "../lang";
import { flatView, moved } from "../camera";
import { PARTS } from "../closeup";
import { isSide, SHOTS, SIDES, SPIN, type Shot } from "../stagekit/shots";
import { button, TOOL } from "../ui/button";
import { commands, fire } from "../ui/commands";
import { h } from "../ui/dom";
import { pressed } from "../ui/field";
import { history } from "../ui/history";
import { icon } from "../ui/icons";
import { keyText } from "../ui/keymap";
import { choicesOf } from "../ui/palette";
import { taskBadge } from "../ui/progress";
import { select } from "../ui/select";
import { effect } from "../ui/store";
import type { Camera, Shell } from "./parts";
import { elsewhere } from "./undo";

const isPart = (id: string) => PARTS.some((p) => p.id === id);

export function cameraBar() {
  // Studio v3 N1: the shared stage's preset shots (apps/studio/stagekit/shots.ts), its exact sides, and the parts of the
  // figure to go close to (apps/studio/closeup.ts): one select (camera.shot, camera.from.*, camera.closeTo, camera.all)
  // whose options carry [data-shot]. UX5: they lie on the picture they move, at its foot, with Xoay and Cảnh; the transport
  // row is the clip's.
  const shots = select({
    size: "sm",
    label: t("Camera angle"),
    // As wide as its longest angle: the row without perspective is longer, and is never the one the closed list shows.
    look: "max-w-32 min-w-0 rounded-pill pr-7 pl-3",
    yields: true,
    options: [
      { group: t("Angle", "camera"), options: SHOTS.map((s) => ({ value: s.id, label: s.label })) },
      { group: t("Exact view"), options: SIDES.map((s) => ({ value: s.id, label: `${s.label} · ${s.key}` })) },
      { group: t("Close to"), options: [...PARTS.map((p) => ({ value: p.id, label: p.label })), { value: "all", label: t("All of it") + " · 0" }] },
      { group: t("Perspective"), options: [{ value: "flat", label: "" }] },
    ],
    onChange(s) {
      if (isSide(s as Shot)) void fire("camera.from." + s);
      else if (s === "all") void fire("camera.all");
      else if (s === "flat") void fire("camera.flat");
      else if (isPart(s)) void fire("camera.closeTo", s);
      else void fire("camera.shot", s);
      // A part is somewhere to go, not a view the list can name afterwards.
      show();
    },
  });
  const shotSelect = shots.select;
  shotSelect.dataset.act = "shot";
  for (const o of shotSelect.options) o.dataset.shot = o.value;
  // A view turned, moved or zoomed by hand is no shot of the list: the select says so, so that choosing any shot, the one
  // it was turned from too, is a change and brings it back (a browser tells nothing when the row chosen already is chosen
  // again).
  const custom = h("option", { value: "", hidden: true }, t("Custom", "camera"));
  let shot = shotSelect.value;
  function show() {
    if (moved()) shotSelect.prepend(custom);
    else custom.remove();
    const now = moved() ? "" : shot;
    if (shotSelect.value !== now) shotSelect.value = now;
    shotSelect.title = moved() ? t("You turned, moved or zoomed the view: choose an angle to go back to it") : t("Camera angle");
  }
  effect(show);
  // Without perspective the bar says so, and one press ends it. Where the picture has perspective all the same, why.
  const flat = button({ variant: "bare", cmd: "camera.flat", label: t("Without perspective"), attrs: { class: TOOL, data: { act: "flat" }, "aria-pressed": "true" } }, icon("box"));
  const flatRow = [...shotSelect.options].find((o) => o.value === "flat")!;
  effect(() => {
    const how = flatView();
    flat.hidden = !how;
    flat.classList.toggle("text-dim", how !== "on" && !!how);
    flat.title = how && how !== "on" ? t("Without perspective, but not now: {why}", { why: how }) : t("Without perspective, as in a drawing: what is nearer is no larger. Press for the usual view (9)");
    flatRow.textContent = (how ? t("With perspective") : t("Without perspective")) + " · 9";
  });
  // The parts this figure has, as it stands when the list is about to open.
  const known = () => {
    const has = choicesOf("camera.closeTo") ?? [];
    for (const o of shotSelect.options) if (isPart(o.value)) o.hidden = o.disabled = !has.some((c) => c.args === o.value);
    const { enabled, why } = commands.all().find((c) => c.id === "camera.flat") ?? {};
    flatRow.disabled = !enabled?.();
    flatRow.title = flatRow.disabled ? (why?.() ?? "") : "";
  };
  for (const type of ["pointerdown", "focus", "keydown"]) shotSelect.addEventListener(type, known);
  const spin = button({ variant: "bare", cmd: "camera.spin", label: SPIN.label, attrs: { class: TOOL, data: { act: "spin" }, title: SPIN.title } }, icon("rotateCw"));
  const filmButton = button({ variant: "bare", cmd: "video.open", label: t("Record video"), attrs: { class: TOOL, title: t("Record the clip as an MP4 film, frame by frame, in the view you have now") } }, icon("video"));
  const sceneButton = button({ variant: "bare", cmd: "ui.toggle", args: "panel:scene", label: t("Scene"), attrs: { class: TOOL, title: t("Scene: the shared stage Light or Dark, Bloom, Sharpness, Reduced flashing") } }, icon("image"));
  const root = h(
    "div",
    {
      class: "sh-camera pointer-events-auto absolute right-2 bottom-2 flex items-center gap-1 rounded-pill border border-solid border-line bg-panel p-1 shadow-float",
      role: "group",
      "aria-label": t("Camera and scene"),
      data: { ui: "camera" },
    },
    shots.root,
    flat,
    spin,
    filmButton,
    sceneButton,
  );

  return {
    root,
    sceneButton,
    filmButton,
    /** The select and Xoay show the camera as it is. */
    draw(cam: Pick<Camera, "shot" | "spin">) {
      shot = cam.shot;
      show();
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

  const noteButton = button({ variant: "secondary", cmd: "notes.open", attrs: { class: "st-notebtn ml-2", title: t("Write a note on this frame (N). The list is in the Notes tab.") } }, icon("pencil"), t("Notes"));
  // Studio v2 L6: undo and redo (apps/studio/ui/history.ts), Ctrl+Z and Ctrl+Shift+Z; off while there is nothing to take back.
  const undoButton = button({ variant: "ghost", size: "icon", cmd: "history.undo", label: t("Undo"), attrs: { title: keyText(t("Undo (Ctrl+Z)")) } }, icon("undo"));
  const redoButton = button({ variant: "ghost", size: "icon", cmd: "history.redo", label: t("Redo"), attrs: { title: keyText(t("Redo (Ctrl+Shift+Z)")) } }, icon("redo"));
  // U4.4: both read the scope now; off while it has nothing, the title naming where the other steps wait.
  const historyButtons = () => {
    const u = history.next("undo"),
      r = history.next("redo");
    undoButton.disabled = !u.label;
    redoButton.disabled = !r.label;
    const put = (b: HTMLButtonElement, title: string) => b.title !== title && (b.title = title);
    put(undoButton, u.label ? t("Undo: {label} {keyText}", { label: u.label, keyText: keyText("(Ctrl+Z)") }) : u.skipped ? t("Nothing left to undo here ({u})", { u: elsewhere(u) }) : t("Nothing left to undo"));
    put(redoButton, r.label ? t("Redo: {label} {keyText}", { label: r.label, keyText: keyText("(Ctrl+Shift+Z)") }) : r.skipped ? t("Nothing left to redo here ({r})", { r: elsewhere(r) }) : t("Nothing left to redo"));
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
    const way = button({ variant: "bare", cmd: "practice.enter", attrs: { class: "sh-capture", title: t("Keyboard, mouse and camera for the fight; Esc gives them back") } }, icon("gamepad"), t("Enter the fight"));
    sh.viewport.append(way);
    effect(() => void (way.hidden = sh.seen("browser")()));
  }
  sh.popover({ id: "scene", label: t("Scene"), anchor: camera.sceneButton, side: "above", align: "end" }, scene);
  const audioButton = button({ variant: "ghost", size: "icon", cmd: "ui.toggle", args: "panel:audio", label: t("Volume panel"), attrs: { title: t("Volume panel") } }, icon("sliders"));
  // Beside #mute, in the corner the page brought (index.html); the layer itself opens under the bar.
  // U4.8: a project without sound (nothing in the layer) has neither.
  const speaker = sh.corner?.querySelector("#mute");
  if (audio.childElementCount) {
    if (speaker) speaker.after(audioButton);
    else noteButton.before(audioButton);
    sh.popover({ id: "audio", label: t("Volume"), anchor: audioButton, after: speaker ? sh.corner! : undefined, side: "below", align: "end" }, audio);
  }
  sh.status.append(hints, h("div", { data: { hook: "status-keys" }, class: "sh-keys" }, h("span", null, t("F6 next region")), h("span", null, keyText(t("Ctrl+\\ hide or show the panels")))));
  return {
    /** Where the timeline's transport goes. */
    tbar,
    noteButton,
  };
}
