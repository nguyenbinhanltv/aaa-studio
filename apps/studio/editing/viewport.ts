// A DOM overlay in the existing stage, outside the render target used by stills, film and the flat preview.
import * as T from "three";
import type { Frame } from "../../../packages/animation/body";
import { ENDS, tickAt, type End, type Pin } from "../../../packages/animation/edit";
import { anchorOf, intoPinSpace, limbOf, localOf, targetOf, xyz } from "../../../packages/animation/pins";
import { hands } from "../arenas/hands";
import { markStudio } from "../characters/model";
import { t } from "../lang";
import { button } from "../ui/button";
import { h } from "../ui/dom";
import { drag, dragging } from "../ui/gesture";
import { tokenColour } from "../ui/token-colour";
import { limbs } from "./fields";
import type { Action } from "./actions";
import type { EditHost } from "./open";
import { isEnd, toDegrees, type Pose } from "./pose";

export interface Gestures {
  now(): number;
  begin(): void;
  sample(a: Action): boolean;
  finish(accept: boolean): void;
  valid(): boolean;
}

export function handles(host: EditHost, pose: Pose, gesture: Gestures) {
  const axes = pose.stand.editAxes()!;
  markStudio(axes);
  const ink = h("canvas", { class: "absolute inset-0 size-full", "aria-hidden": "true" });
  const root = h("div", { class: "pointer-events-none absolute inset-0 overflow-hidden", data: { hook: "edit-handles" } }, ink);
  host.over(root);
  const context = ink.getContext("2d")!;
  // Both elements follow the shell's viewport. Reading their boxes after the timeline writes its
  // frame label forces a page layout on each tick. Only a resize or a return to the stage needs it.
  let bounds: { box: DOMRect; viewport: DOMRect } | undefined;
  const resize = new ResizeObserver(() => { bounds = undefined; });
  resize.observe(root);
  resize.observe(host.canvas);
  const view = new T.PerspectiveCamera(30, 1, 0.01, 1e6);
  let width = 1, height = 1, shift = new T.Vector2(), drawing = false, last = "", inkTag = "";
  let scratch: { pose: Frame; pin?: Pin } | undefined;
  const projected = (v: T.Vector3) => v.clone().applyMatrix4(axes.matrixWorld).project(view);
  const at = (v: T.Vector3) => {
    const p = projected(v);
    return new T.Vector2((p.x + 1) * width / 2, (1 - p.y) * height / 2).add(shift);
  };

  function start(e: PointerEvent, which: string) {
    if (e.button || dragging() || !gesture.valid() || hands.who || host.eye.lent) return;
    e.stopPropagation();
    e.preventDefault();
    const before = pose.bone;
    if (which !== "fk" && which !== "pole") pose.bone = which as typeof pose.bone;
    const i = gesture.now(), f = pose.frame(i);
    const bone = pose.bone, time = pose.time(i);
    const pin = isEnd(bone) && which !== "fk" ? structuredClone(pose.selected(pose.edit, i) ?? pose.target(i)) : undefined;
    const pole = which === "pole";
    const distance = pose.program.distanceAt(time);
    const prop = pose.program.gripAt(time)?.prop;
    const local = pin && intoPinSpace(pose.body, f, pin.space, distance, prop);
    const targets = pin && targetOf(pose.body, f, pin, distance, prop);
    const from = pin && targets ? pole ? targets.pole ?? f.at.get(limbOf(pin.bone).bones[1])! : targets.target : f.at.get(bone)!;
    const p = projected(from), back = axes.matrixWorld.clone().invert();
    const camera = view.clone();
    const angles = toDegrees(pose.world ? f.turn.get(bone)! : localOf(pose.body, f, bone));
    let changed = false;
    gesture.begin();
    drawing = true;
    const release = (accept: boolean) => {
      drawing = false;
      scratch = undefined;
      last = "";
      if (!accept) pose.bone = before;
      gesture.finish(accept);
    };
    drag(e.currentTarget as HTMLElement, e, {
      move(event) {
        if (!gesture.valid()) return;
        const dx = event.clientX - e.clientX, dy = event.clientY - e.clientY;
        const target = p.clone();
        if (event.shiftKey) target.unproject(camera).addScaledVector(camera.getWorldDirection(new T.Vector3()), dy * pose.body.k / 300);
        else {
          target.x += dx * 2 / width;
          target.y -= dy * 2 / height;
          target.unproject(camera);
        }
        target.applyMatrix4(back);
        let action: Action;
        if (pin && local) {
          pin[pole ? "pole" : "target"] = local.point(target);
          action = { op: "pinValue", pin: structuredClone(pin) };
        } else action = bone === "hips" && !event.altKey
          ? { op: "translate", point: xyz(target) }
          : { op: "rotate", point: [angles[0] + dy * 0.5, angles[1] + dx * 0.5, angles[2]] };
        changed = Math.hypot(dx, dy) > 1 && gesture.sample(action);
        last = "";
      },
      end() {
        if (changed) release(true);
        return changed;
      },
      cancel() { release(false); },
    });
  }

  const widgets = [...ENDS, "fk", "pole"].map((which) => {
    const label = which === "pole" ? t("Bend direction") : which === "fk" ? t("Rotate or move the selected joint") : limbs[which as End];
    const b = button({
      variant: "bare", cmd: "edit.change", args: { op: "handle", value: which }, label,
      attrs: { class: "pointer-events-auto absolute top-0 left-0 grid size-5 touch-none cursor-grab place-items-center rounded-full border-2 border-solid border-edge bg-panel text-xs text-fg shadow-float hover:bg-tint active:cursor-grabbing aria-pressed:border-fill aria-pressed:bg-fill aria-pressed:text-fill-text [&[hidden]]:hidden",
        title: t("{name} · Drag to move, Shift for depth", { name: label }), hidden: true, data: { handle: which },
        on: { pointerdown: (e: PointerEvent) => start(e, which) } },
    }, which === "pole" ? "◇" : which === "fk" ? "↻" : "+");
    root.append(b);
    return { b, which };
  });
  const line = (a: T.Vector3, b: T.Vector3) => {
    const u = at(a), v = at(b);
    context.moveTo(u.x, u.y);
    context.lineTo(v.x, v.y);
  };
  function skeleton(frame: Frame, alpha: number) {
    context.beginPath();
    for (const [bone, parent] of pose.body.up) {
      if (!parent || /Thumb|Index|Middle|Ring|Little/.test(bone)) continue;
      line(frame.at.get(parent)!, frame.at.get(bone)!);
    }
    context.globalAlpha = alpha;
    context.stroke();
    context.globalAlpha = 1;
  }
  function draw(i: number, force = false) {
    const { eye, target, times } = host.eye.seen;
    const off = !!hands.who || host.eye.lent || times > 1 || !gesture.valid();
    if (root.hidden !== off) {
      root.hidden = off;
      bounds = undefined;
    }
    if (off) return;
    if (!bounds) {
      const box = root.getBoundingClientRect(), viewport = host.canvas.getBoundingClientRect();
      if (!box.width || !viewport.width || !box.height || !viewport.height) return;
      bounds = { box, viewport };
      last = "";
    }
    const { box, viewport } = bounds;
    axes.updateWorldMatrix(true, false);
    const tag = [i, pose.bone, pose.tool, pose.ghost, pose.trail, pose.pole, ...eye.toArray(), ...target.toArray(), ...axes.matrixWorld.elements,
      box.width, box.height, viewport.width, viewport.height, devicePixelRatio, tokenColour("--st-accent")].join("|");
    if (last === tag && !force) return;
    last = tag;
    const dpr = Math.min(2, devicePixelRatio);
    width = viewport.width;
    height = viewport.height;
    shift.set(viewport.left - box.left, viewport.top - box.top);
    view.aspect = width / height;
    view.position.copy(eye);
    view.lookAt(target);
    view.updateProjectionMatrix();
    view.updateMatrixWorld();
    if (ink.width !== Math.round(box.width * dpr) || ink.height !== Math.round(box.height * dpr)) {
      inkTag = "";
      ink.width = Math.round(box.width * dpr);
      ink.height = Math.round(box.height * dpr);
    }
    // The animation mixer already owns every solved frame. Only a loose pose or a gesture supersedes it.
    const solved = pose.stand.editResult()?.motion, bone = pose.bone;
    const frame = scratch?.pose ?? (pose.loose?.frame === i ? pose.loose.value : solved?.frames[i] ?? pose.frame(i));
    const pin = scratch?.pin ?? pose.affecting(i);
    const time = pose.time(i);
    const distance = pose.program.distanceAt(time);
    const goal = pin && targetOf(pose.body, frame, pin, distance, pose.program.gripAt(time)?.prop);
    // A stationary pin should not repaint the whole transparent stage as the character moves.
    const point = goal && at(goal.target), actual = pin && anchorOf(frame, pin);
    const keyOf = (v: T.Vector2) => v.x.toFixed(2) + "/" + v.y.toFixed(2);
    const mark = pose.ghost || pose.trail || goal?.pole ? "" : point && actual ?
      keyOf(point) + "|" + keyOf(at(actual)) + "|" + tokenColour("--st-accent") : "clear";
    if (!mark || inkTag !== mark) {
      inkTag = mark;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, box.width, box.height);
      context.lineWidth = 2;
      context.lineCap = "round";
      context.strokeStyle = tokenColour("--foreground");
      context.setLineDash([3, 4]);
      if (pose.ghost) {
        skeleton(pose.original(i), 0.65);
        if (pose.tool === "pose") {
          const keys = pose.edit.layers[pose.layer]?.keys.filter((k) => k.bone === bone).map((k) => tickAt(k.time)) ?? [];
          for (const key of [keys.filter((k) => k < i).at(-1), keys.find((k) => k > i)]) if (key !== undefined) skeleton(solved?.frames[key] ?? pose.program.pose(key), 0.28);
        }
      }
      context.setLineDash([]);
      context.strokeStyle = tokenColour("--st-accent");
      if (pose.trail) {
        context.beginPath();
        for (let j = Math.max(0, i - 30); j <= Math.min(pose.program.end, i + 30); j++) {
          const v = (solved?.frames[j] ?? pose.program.pose(j)).at.get(bone)!.clone();
          if (!host.tl()?.still) v.add(pose.program.distanceAt(pose.time(j))).sub(distance);
          const p = at(v);
          context.lineTo(p.x, p.y);
        }
        context.stroke();
      }
      if (pin && goal) {
        context.beginPath();
        line(goal.target, actual!);
        if (goal.pole) line(frame.at.get(limbOf(pin.bone).bones[1])!, goal.pole);
        context.stroke();
        context.beginPath();
        context.arc(point!.x, point!.y, 13, 0, Math.PI * 2);
        context.stroke();
      }
    }
    for (const { b, which } of widgets) {
      const show = which === "fk" ? pose.tool === "pose" : which === "pole" ? pose.pole && pose.tool === "pin" && isEnd(bone) : pose.tool === "pin";
      if (b.hidden === show) b.hidden = !show;
      if (!show) continue;
      const place = which === "pole" && isEnd(bone) ? goal?.pole ?? frame.at.get(limbOf(bone).bones[1])!
        : which === "fk" ? frame.at.get(bone)! : pin?.bone === which ? goal!.target : frame.at.get(which as typeof bone)!;
      const q = at(place), value = String(which === bone || which === "fk");
      const transform = `translate(${Math.round(q.x) - 10}px, ${Math.round(q.y) - 10}px)`;
      if (b.style.transform !== transform) b.style.transform = transform;
      if (b.getAttribute("aria-pressed") !== value) b.setAttribute("aria-pressed", value);
    }
  }
  return {
    draw,
    preview(frame?: Frame, pin?: Pin) {
      scratch = frame ? { pose: frame, pin } : undefined;
      last = "";
    },
    get drawing() { return drawing; },
    drop() {
      resize.disconnect();
      root.remove();
      axes.removeFromParent();
      ink.width = ink.height = 0;
    },
  };
}
