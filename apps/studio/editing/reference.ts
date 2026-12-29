// A reference belongs to the draft only. It never enters motion.layers, an agent response or the render target.
import { fitPose, projectJoint, scoreFit } from "../../../packages/animation/fit";
import type { Human } from "../../../packages/animation/human";
import { blankSkeleton, fromSkeletonPixels, marksOf, openPose, readSkeletons, type Skeleton } from "../../../packages/animation/landmarks";
import { SaidError, t } from "../lang";
import { isPicture, references } from "../project/references";
import { h } from "../ui/dom";
import { saveFile, saveJson } from "../ui/download";
import { drag, dragging, giveUp } from "../ui/gesture";
import type { Action } from "./actions";
import { angles, compare, diagram } from "./diagram";
import { choice, cmd, heading, note, number, pair, row } from "./fields";
import { picker } from "./files";
import type { EditHost } from "./open";
import type { Pose } from "./pose";

type Picture = HTMLImageElement | ImageBitmap;
type View = { people: Skeleton[]; index: number; photo?: Picture };
const bad = () => new SaidError(t("Use a local photo, OpenPose JSON with image size, or a single COCO-18 skeleton on black."));

export function reference(host: EditHost, p: Pose, refresh: () => void, at: () => number) {
  const height = p.body.at.get("head")!.y + 0.16 * p.body.k;
  const base = (yaw: number): View => ({ people: [blankSkeleton(768, 960, height, yaw)], index: 0 });
  const views = [base(0), base(90)];
  const canvas = h("canvas", { class: "pointer-events-auto absolute top-3 left-3 max-h-[calc(100%-4.5rem)] max-w-[52%] touch-none rounded-md bg-inset shadow-float cursor-crosshair",
    data: { hook: "edit-reference" }, role: "img", "aria-label": t("Reference landmarks"), hidden: true });
  host.over(canvas);
  const ctx = canvas.getContext("2d")!;
  let current = 0, selected: Human = "rightHand", both = false, zoom = 1, active = false, gone = false, held = false;
  let pending = 0, painted = -1;
  const sheet = (v: View) => v.people[v.index];
  const now = () => sheet(views[current]);
  const shown = () => both ? views.map(sheet) : [now()];
  const imageOf = () => references.of({ item: p.edit.item, clip: p.edit.source.clip });
  const allowed = () => marksOf(now()).filter(({ bone }) => p.body.at.has(bone));
  const picked = () => allowed().find((m) => m.bone === selected) ?? allowed()[0];
  const release = (v: View) => { if (v.photo && "close" in v.photo) v.photo.close(); };

  function paint(force = false) {
    if (!active || gone || canvas.hidden || !force && painted === at()) return;
    painted = at();
    const s = now(), { photo } = views[current];
    const scale = Math.min(1, 2048 / Math.max(s.width, s.height));
    const width = Math.round(s.width * scale), height = Math.round(s.height * scale);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    if (force) {
      canvas.style.width = zoom * 29 + "%";
      canvas.style.maxWidth = Math.min(95, zoom * 52) + "%";
      canvas.style.objectFit = "contain";
      canvas.style.aspectRatio = s.width + "/" + s.height;
      canvas.dataset.view = String(current);
    }
    ctx.setTransform(canvas.width / s.width, 0, 0, canvas.height / s.height, 0, 0);
    ctx.clearRect(0, 0, s.width, s.height);
    if (photo) {
      ctx.globalAlpha = 0.72;
      ctx.drawImage(photo, 0, 0, s.width, s.height);
      ctx.globalAlpha = 1;
    }
    diagram(ctx, s, true);
    const pose = p.loose?.frame === painted ? p.loose.value : p.stand.editResult()?.motion.frames[painted];
    compare(ctx, s, pose ?? p.frame(painted), selected);
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button || !active || dragging()) return;
    e.preventDefault();
    e.stopPropagation();
    host.tl()?.stop(true);
    const box = canvas.getBoundingClientRect(), s = now();
    const k = Math.min(box.width / s.width, box.height / s.height);
    const left = box.left + (box.width - s.width * k) / 2, top = box.top + (box.height - s.height * k) / 2;
    const nearest = allowed().map((m) => ({ m, d: m.mark[2] ? Math.hypot(left + m.mark[0] * k - e.clientX, top + m.mark[1] * k - e.clientY) : Infinity }))
      .sort((a, b) => a.d - b.d)[0];
    const prior = selected;
    if (nearest?.d <= 10 && !e.shiftKey) selected = nearest.m.bone;
    const { mark } = picked(), old = [...mark];
    const move = (event: PointerEvent) => {
      mark[0] = Math.max(0, Math.min(s.width, (event.clientX - left) / k));
      mark[1] = Math.max(0, Math.min(s.height, (event.clientY - top) / k));
      mark[2] ||= 1;
      paint(true);
    };
    held = true;
    move(e);
    drag(canvas, e, {
      move,
      end() { held = false; refresh(); return true; },
      cancel() {
        held = false;
        mark.splice(0, 3, ...old);
        selected = prior;
        paint(true);
      },
    });
  });

  async function load(kind: string) {
    const token = ++pending, v = views[current], yaw = current ? 90 : 0;
    let photo: Picture | undefined, people: Skeleton[] | undefined;
    try {
      if (kind === "ref") {
        const ref = imageOf();
        if (!ref || !isPicture(ref)) throw bad();
        photo = await references.picture(ref);
      } else {
        const file = await picker(kind === "json" ? ".json" : kind === "png" ? ".png" : "image/jpeg,image/png,image/webp");
        if (!file || gone || pending !== token) return;
        if (file.size > (kind === "json" ? 2_000_000 : 16_000_000)) throw bad();
        if (kind === "json") {
          const value = JSON.parse(await file.text());
          people = readSkeletons(value, height, v.photo ? sheet(v) : undefined);
          for (const [i, s] of people.entries()) if (!value.people[i].studio_camera) s.camera.yaw = yaw;
        } else {
          if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw bad();
          photo = await createImageBitmap(file);
        }
      }
      if (photo) {
        const { width, height: h0 } = photo;
        if (width * h0 > 16_777_216 || width < 32 || h0 < 32) throw bad();
        if (kind === "png") {
          const c = h("canvas", { width, height: h0 });
          const ink = c.getContext("2d")!;
          ink.drawImage(photo, 0, 0);
          const s = fromSkeletonPixels(ink.getImageData(0, 0, width, h0).data, width, h0, height);
          s.camera.yaw = yaw;
          people = [s];
        } else {
          const s = blankSkeleton(width, h0, height, yaw);
          const prior = sheet(v);
          const ref = kind === "ref" && imageOf();
          if (ref && ref.laid && ref.tall) s.camera = { cx: ref.laid.x, cy: ref.laid.y, scale: ref.tall / ref.laid.m, yaw };
          people = prior.width === width && prior.height === h0 && prior.body.some((m) => m[2]) ? v.people : [s];
        }
      }
      if (!people || gone || token !== pending || !active) return;
      if (photo && kind !== "png") {
        release(v);
        v.photo = photo;
        photo = undefined;
      } else if (v.photo && (v.photo.width !== people[0].width || v.photo.height !== people[0].height)) throw bad();
      v.people = people;
      v.index = 0;
    } catch { throw bad(); }
    finally { if (photo && "close" in photo) photo.close(); }
  }

  function fields() {
    const s = now(), v = views[current], frame = p.frame(at());
    const next = picked();
    selected = next.bone;
    const { mark } = next, { camera } = s;
    const ref = imageOf();
    const out: HTMLElement[] = [
      row(cmd(t("View 1"), "fitView", { value: 0 }, current === 0), cmd(t("View 2"), "fitView", { value: 1 }, current === 1),
        cmd(t("Both views"), "fitBoth", {}, both)),
      row(cmd(t("Photo"), "fitLoad", { value: "photo" }), cmd("OpenPose JSON", "fitLoad", { value: "json" }), cmd("COCO PNG", "fitLoad", { value: "png" })),
      row(ref && isPicture(ref) ? cmd(t("Clip reference"), "fitLoad", { value: "ref" }) : null,
        cmd(t("Mark from pose"), "fitFrom")),
      note(t("Local only. Drag points or enter pixels. Shift places the selected point.")),
    ];
    if (v.people.length > 1) out.push(choice(t("Person"), String(v.index),
      v.people.map((_, i) => [String(i), String(i + 1)]), (value) => ({ op: "fitPerson", value })));
    out.push(choice(t("Joint"), selected, allowed().map((m) => m.bone), (value) => ({ op: "fitBone", value })),
      pair(number("X · px", mark[0], (value) => ({ op: "fitPoint", id: "0", value })), number("Y · px", mark[1], (value) => ({ op: "fitPoint", id: "1", value }))),
      pair(number(t("Confidence · %"), mark[2] * 100, (value) => ({ op: "fitPoint", id: "2", value: value / 100 })),
        cmd(t("Occluded"), "fitPoint", { id: "2", value: mark[2] ? 0 : 1 }, mark[2] === 0)),
      pair(number(t("Depth · m"), s.depths[selected] ?? projectJoint(frame.at.get(selected)!, camera).z, (value) => ({ op: "fitDepth", value }), 0.01),
        cmd(t("Free depth"), "fitDepth", {}, s.depths[selected] === undefined)),
      pair(number(t("Yaw · °"), camera.yaw, (value) => ({ op: "fitCamera", id: "yaw", value })),
        number("px/m", camera.scale, (value) => ({ op: "fitCamera", id: "scale", value }))),
      pair(number(t("Origin X"), camera.cx, (value) => ({ op: "fitCamera", id: "cx", value })),
        number(t("Origin Y"), camera.cy, (value) => ({ op: "fitCamera", id: "cy", value }))),
      number(t("Zoom · %"), zoom * 100, (value) => ({ op: "fitZoom", value }), 10),
      row(cmd(t("Fit forward"), "fitSolve", { value: 1 }), cmd(t("Fit back"), "fitSolve", { value: -1 })),
      note(t("A single view leaves depth uncertain. Check the side view before keying.")),
      row(cmd(t("Key pose"), "pose"), cmd(t("Clear preview"), "fitCancel")),
      heading(t("Front · ¾ · Side")), angles(s, frame, t("Compare three views")),
    );
    for (const result of scoreFit(frame, shown())) {
      if (result.percent === null) out.push(note(t("Not measured")));
      else out.push(note(t("Mean {p}% · worst {bone} {px}px · skipped {n}",
        { p: result.percent.toFixed(2), bone: result.worst.bone, px: result.worst.error.toFixed(1), n: result.skipped.length })));
    }
    out.push(row(cmd(t("Save points"), "fitJSON"), cmd(t("Skeleton PNG"), "fitPNG")));
    return out;
  }

  async function act({ op, value, id }: Action) {
    const n = Number(value), s = now(), v = views[current], { mark, bone } = picked();
    if (op === "fitLoad") return load(String(value));
    if (op === "fitView" && (n === 0 || n === 1)) current = n;
    else if (op === "fitBone" && allowed().some((m) => m.bone === value)) selected = value as Human;
    else if (op === "fitPerson" && v.people[n]) v.index = n;
    else if (op === "fitBoth") both = !both;
    else if (op === "fitZoom" && n >= 25 && n <= 200) zoom = n / 100;
    else if (op === "fitPoint" && Number.isFinite(n) && n >= 0 && n <= [s.width, s.height, 1][Number(id)]) {
      if (id !== "2") mark[2] ||= 1;
      mark[Number(id)] = n;
    } else if (op === "fitDepth" && value === undefined) delete s.depths[bone];
    else if (op === "fitDepth" && Math.abs(n) <= 10) s.depths[bone] = n;
    else if (op === "fitCamera" && (id === "yaw" && Math.abs(n) <= 360 || id === "cx" && Math.abs(n) < s.width * 3 ||
      id === "cy" && Math.abs(n) < s.height * 3 || id === "scale" && n >= 1 && n <= 100000)) s.camera[id] = n;
    else if (op === "fitFrom") {
      const frame = p.frame(at());
      for (const { bone, mark } of allowed()) {
        const { x, y } = projectJoint(frame.at.get(bone)!, s.camera);
        if (x >= 0 && x <= s.width && y >= 0 && y <= s.height) mark.splice(0, 3, x, y, 1);
        else mark[2] = 0;
      }
    } else if (op === "fitSolve") {
      if (shown().some((view) => marksOf(view).filter((m) => p.body.at.has(m.bone) && m.mark[2] >= 0.1).length < 3))
        throw new SaidError(t("Mark at least three visible joints in each view."));
      const i = at(), result = fitPose(p.body, p.program.pose(i), shown(), n < 0 ? -1 : 1);
      return { frame: i, value: result.frame };
    } else if (op === "fitJSON") saveJson("pose.json", openPose(s));
    else if (op === "fitPNG") {
      if (s.width * s.height > 16_777_216) throw bad();
      const c = h("canvas", { width: s.width, height: s.height }), ink = c.getContext("2d")!;
      ink.fillRect(0, 0, s.width, s.height);
      diagram(ink, s);
      c.toBlob((blob) => { if (blob && !gone) saveFile("pose.png", blob); });
    } else throw bad();
  }

  return {
    fields, act,
    show(on: boolean) {
      if (!on && active) { pending++; if (held) giveUp(); }
      active = on;
      canvas.hidden = !active;
      paint(true);
    },
    each: () => paint(),
    drop() {
      gone = true;
      if (held) giveUp();
      views.forEach(release);
      canvas.remove();
    },
  };
}
