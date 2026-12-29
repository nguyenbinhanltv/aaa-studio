// The PNG palette belongs to the COCO-18 file format. A photo and the Studio marks are always separate from that file.
import type { Frame } from "../../../packages/animation/body";
import { projectJoint } from "../../../packages/animation/fit";
import { coco, marksOf, pairs, palette, type Skeleton } from "../../../packages/animation/landmarks";
import { tokenColour } from "../ui/token-colour";
import { h } from "../ui/dom";

const ink = (i: number) => "#" + palette[i % 18].map((x) => x.toString(16).padStart(2, "0")).join("");
export function diagram(ctx: CanvasRenderingContext2D, s: Skeleton, guide = false) {
  const r = Math.max(2, Math.min(s.width, s.height) / (guide ? 72 : 120));
  const marks = coco(s);
  ctx.lineCap = "round";
  ctx.globalAlpha = 0.54;
  ctx.lineWidth = r * 1.15;
  for (const [a, b] of pairs) {
    if (!marks[a][2] || !marks[b][2]) continue;
    ctx.strokeStyle = ink(b);
    ctx.beginPath();
    ctx.moveTo(marks[a][0], marks[a][1]);
    ctx.lineTo(marks[b][0], marks[b][1]);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const [i, [x, y, c]] of marks.entries()) {
    if (!c) continue;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = ink(i);
    ctx.fill();
  }
}

export function compare(ctx: CanvasRenderingContext2D, s: Skeleton, f: Frame, selected: string) {
  const size = Math.max(s.width, s.height) / 260;
  ctx.lineWidth = size / 2;
  ctx.strokeStyle = tokenColour("--foreground");
  for (const { mark: [x, y, c], bone } of marksOf(s)) {
    const v = f.at.get(bone);
    if (!v) continue;
    const p = projectJoint(v, s.camera);
    ctx.beginPath();
    if (c) { ctx.moveTo(x, y); ctx.lineTo(p.x, p.y); }
    ctx.moveTo(p.x + size, p.y);
    ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
    if (selected === bone) {
      const cx = c ? x : p.x, cy = c ? y : p.y;
      ctx.moveTo(cx + size * 4, cy);
      ctx.arc(cx, cy, size * 4, 0, Math.PI * 2);
    }
    ctx.stroke();
  }
}

/** Side by side, fitted with independent orthographic cameras relative to the root. */
export function angles(skeleton: Skeleton, frame: Frame, title: string) {
  const el = h("canvas", { class: "w-full rounded-md bg-inset", width: 720, height: 320, role: "img", "aria-label": title });
  const ctx = el.getContext("2d")!;
  for (const [i, yaw] of [0, 40, 90].entries()) {
    const camera = { yaw, cx: 0, cy: 0, scale: 1 };
    const points = [...frame.at.values()].map((v) => projectJoint(v, camera));
    const xmin = Math.min(...points.map((p) => p.x)), xmax = Math.max(...points.map((p) => p.x));
    const ymin = Math.min(...points.map((p) => p.y)), ymax = Math.max(...points.map((p) => p.y));
    camera.scale = Math.min(212 / Math.max(0.1, xmax - xmin), 285 / Math.max(0.1, ymax - ymin));
    camera.cx = 120 - (xmin + xmax) / 2 * camera.scale;
    camera.cy = 160 - (ymin + ymax) / 2 * camera.scale;
    const s = { ...structuredClone(skeleton), width: 240, height: 320, camera };
    for (const m of s.body) m[2] = 0;
    for (const { bone, mark } of marksOf(s)) {
      const v = frame.at.get(bone);
      if (!v) continue;
      const p = projectJoint(v, camera);
      mark.splice(0, 3, p.x, p.y, 1);
    }
    ctx.save();
    ctx.translate(i * 240, 0);
    diagram(ctx, s, true);
    ctx.restore();
  }
  return el;
}
