// The page behind tools/motion/sheet.mjs: entries of the Motion library on a body made in code, one card each: as a numbered
// sheet to look at, or as the pictures of the Studio's page.
import * as T from "three";
import { bodyOf, carry, placeOf, type Body, type Rig } from "../../packages/animation/body";
import { clipOf, FPS, motionOf } from "../../packages/animation/clip";
import { roomOf } from "../../packages/animation/clothes";
import { figure } from "../../packages/animation/figure";
import { BODIES } from "../../packages/animation/gate/bodies";
import { cardAt } from "../../packages/animation/gate/rules";
import { BASE } from "../../packages/animation/shelf/base";
import { POSES } from "../../packages/animation/shelf/poses";
import { SWORDPLAY } from "../../packages/animation/shelf/sword";
import type { Entry } from "../../packages/animation/text";
import { greySword, inHand, putInHand, SWORD } from "../../packages/animation/weapon";
import { momentsOf, seenOf } from "./moments";

export interface Asked {
  shelf: keyof typeof SHELVES;
  /** Empty: all of the shelf, `from` to `to`, counted from 1. */
  ids: string[];
  from: number;
  to: number;
  on: string;
  /** Degrees round the figure, one picture each. 0 is the front, 90 its left side. */
  views: number[];
  w: number;
  h: number;
  cols: number;
  lang: "en" | "vi";
}
/** Room above the figure for its number and name, in pixels. */
const LABEL = 46;
interface Stood {
  rig: Rig;
  body: Body;
}
const TIP = new T.Vector3(0, 0, -SWORD.tip);
/** Which side the light comes from, as the eye does, and whether both look from behind. */
let side = 1,
  behind = false;
const SHELVES = { base: BASE, poses: POSES, sword: SWORDPLAY };

const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(22, 1, 0.1, 60),
  sun = new T.DirectionalLight(0xffffff, 2.4),
  floor = new T.Mesh(new T.CircleGeometry(30, 64), new T.MeshStandardMaterial({ color: 0xdfe2e9, roughness: 1 })),
  grey = new T.MeshStandardMaterial({ color: 0xb4bac8, roughness: 0.9 }),
  sword = greySword(new T.MeshStandardMaterial({ color: 0x5d6474, roughness: 0.6 })),
  seat = new T.Mesh(new T.BoxGeometry(1, 1, 1), grey),
  wall = new T.Mesh(new T.BoxGeometry(2.6, 2.4, 0.1), grey);
scene.background = new T.Color(0xe9ebf0);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.01;
Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2.6, bottom: -1, near: 0.1, far: 14 });
floor.rotation.x = -Math.PI / 2;
for (const mesh of [floor, seat, wall]) mesh.receiveShadow = true;
for (const mesh of [seat, wall]) mesh.castShadow = true;
scene.add(new T.HemisphereLight(0xffffff, 0x8f95a3, 1.5), sun, sun.target, floor, seat, wall);

let here = new T.Group();
function stand(name: string): Stood {
  const rig = name === "figure" ? figure() : BODIES[name as keyof typeof BODIES](),
    body = bodyOf(rig),
    holder = new T.Group(),
    front = new T.Vector3(0, 0, 1).transformDirection(body.space.clone().invert());
  body.room = roomOf(body);
  rig.root.traverse((o) => {
    if ((o as T.Mesh).isMesh) Object.assign(o, { castShadow: true, receiveShadow: true, frustumCulled: false });
  });
  holder.rotation.y = -Math.atan2(front.x, front.z);
  holder.add(rig.root);
  scene.remove(here);
  scene.add((here = holder));
  return { rig, body };
}
/** The camera goes round the figure and shows all of it below the label, never nearer than for somebody who stands. */
function frame(points: readonly T.Vector3[], tall: number, degrees: number, w: number, h: number) {
  const angle = (degrees * Math.PI) / 180,
    way = new T.Vector3(Math.sin(angle) * Math.cos(0.12), Math.sin(0.12), Math.cos(angle) * Math.cos(0.12)),
    look = new T.Box3().setFromPoints(points as T.Vector3[]).getCenter(new T.Vector3()),
    tan = Math.tan((camera.fov * Math.PI) / 360),
    top = 1 - (2 * LABEL) / h,
    bottom = -0.92,
    side = 0.94,
    least = (tall * 0.75) / (tan * (top - bottom));
  let far = (tall * 1.2) / (tan * (top - bottom));
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  for (let i = 0; i < 6; i++) {
    camera.position.copy(look).addScaledVector(way, far);
    camera.lookAt(look);
    camera.updateMatrixWorld();
    const box = new T.Box3().setFromPoints(points.map((p) => p.clone().project(camera))),
      { x, y } = box.getCenter(new T.Vector3()),
      { x: wide, y: high } = box.getSize(new T.Vector3());
    look.addScaledVector(new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), x * far * tan * camera.aspect);
    look.addScaledVector(new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1), (y - (top + bottom) / 2) * far * tan);
    far = Math.max(least, far * Math.max(wide / (2 * side), high / (top - bottom)));
  }
}

/** The figure in the entry, on its seat or against its wall: it gives the function that brings one frame of it, with the skin's places. */
function play({ id, is }: Entry, { rig, body }: Stood) {
  const motion = motionOf(is, body),
    mixer = new T.AnimationMixer(rig.root),
    action = mixer.clipAction(clipOf(id, motion, body)).play();
  seat.visible = !!motion.seat;
  if (motion.seat) {
    const { top, z, wide } = motion.seat;
    seat.scale.set(wide * 2, top, z[1] - z[0]);
    seat.position.set(0, top / 2, (z[0] + z[1]) / 2);
  }
  if (motion.sword) putInHand(sword, inHand(body, motion.sword));
  wall.visible = motion.wall !== undefined;
  if (motion.wall !== undefined) wall.position.set(0, 1.2, motion.wall - 0.05);
  return {
    motion,
    at(frame: number): T.Vector3[] {
      const carried = carry(body, motion.frames[frame]),
        points: T.Vector3[] = [],
        middle = motion.frames[frame].at.get("hips")!;
      let spot = 0;
      // Not the mixer's own clock: that goes round, and shows the first frame for the last one.
      action.time = frame / FPS;
      mixer.update(0);
      rig.follow?.();
      body.skin(() => true, (s) => void (spot++ % 5 || points.push(placeOf(s, carried, s.at.clone()))));
      if (motion.sword) {
        sword.updateWorldMatrix(true, false);
        points.push(TIP.clone().applyMatrix4(sword.matrixWorld));
      }
      sun.position.set(1.6 * side, 4.5, middle.z + (behind ? -3.2 : 3.2));
      sun.target.position.set(0, middle.y, middle.z);
      return points;
    },
    end() {
      sword.removeFromParent();
      mixer.stopAllAction();
      mixer.uncacheRoot(rig.root);
    },
  };
}

function draw({ shelf, ids, from, to, on, views, w, h, cols, lang }: Asked) {
  const all = SHELVES[shelf].map((entry, i) => ({ entry, number: i + 1 })),
    chosen = ids.length ? ids.map((id) => all.find(({ entry }) => entry.id === id) ?? fail(id)) : all.slice(from - 1, to),
    sheet = document.createElement("canvas"),
    pen = sheet.getContext("2d")!,
    who = stand(on),
    { body } = who,
    tall = body.at.get("head")!.y + 0.22 * body.k;
  sheet.width = w * views.length * Math.min(cols, chosen.length);
  sheet.height = h * Math.ceil(chosen.length / cols);
  pen.fillStyle = "#e9ebf0";
  pen.fillRect(0, 0, sheet.width, sheet.height);
  renderer.setPixelRatio(1);
  renderer.setSize(w, h);
  for (const [n, { entry, number }] of chosen.entries()) {
    const { motion, at, end } = play(entry, who),
      points = at(cardAt(motion.frames.length - 1, motion.loop)),
      x = (n % cols) * views.length * w,
      y = Math.floor(n / cols) * h;
    for (const [v, degrees] of views.entries()) {
      frame(points, tall, degrees, w, h);
      renderer.render(scene, camera);
      pen.drawImage(renderer.domElement, x + v * w, y);
    }
    pen.fillStyle = "#20242c";
    pen.font = "600 15px 'Segoe UI', sans-serif";
    pen.fillText(`${number}  ${entry.name[lang]}`, x + 8, y + 20);
    pen.fillStyle = "#5b6270";
    pen.font = "11px 'Segoe UI', sans-serif";
    pen.fillText(entry.id, x + 8, y + 36);
    end();
  }
  return { picture: sheet.toDataURL("image/jpeg", 0.9), drawn: chosen.length };
}

/** Which way it goes: forwards and backwards look alike in a picture. `round`: it turns on the spot, and its near side goes that way. */
function arrow(pen: CanvasRenderingContext2D, x: number, y: number, long: number, round = false) {
  const tip = x + long / 2,
    back = Math.sign(long) * 9;
  pen.strokeStyle = "#8a92a6";
  pen.lineWidth = 3;
  pen.lineCap = pen.lineJoin = "round";
  pen.beginPath();
  if (round) {
    const top = y - 12;
    pen.moveTo(x - long / 2, top);
    pen.quadraticCurveTo(x, y + 12, tip, top);
    pen.moveTo(tip - back * 1.2, top + 1);
    pen.lineTo(tip, top);
    pen.lineTo(tip - back * 0.2, top + 11);
  } else {
    pen.moveTo(x - long / 2, y);
    pen.lineTo(tip, y);
    pen.moveTo(tip - back, y - 6);
    pen.lineTo(tip, y);
    pen.lineTo(tip - back, y + 6);
  }
  pen.stroke();
}
/** The Studio's cards, a shelf on one sheet without a ground: one camera at the height of the hips for all of them, so that who sits is
 *  as small as who sits beside somebody who stands (moments.ts names the few that are seen another way). What is held is one picture, what
 *  moves is one twice as wide with four moments. */
function cards({ shelf, w, h, cols }: Pick<Asked, "shelf" | "w" | "h" | "cols">) {
  const who = stand("figure"),
    sheet = document.createElement("canvas"),
    cells: Record<string, { at: [column: number, row: number]; wide: 1 | 2; text: string; frames?: number; speed?: number; aside?: number; way?: number[]; turns?: number }> = {},
    all = SHELVES[shelf].map((entry) => ({ entry, wide: ("pose" in entry.is ? 1 : 2) as 1 | 2 })).sort((a, b) => b.wide - a.wide);
  let column = 0,
    row = 0;
  for (const { entry, wide } of all) {
    if (column + wide > cols) (column = 0), row++;
    cells[entry.id] = { at: [column, row], wide, text: JSON.stringify(entry.is) };
    column += wide;
  }
  sheet.width = w * cols;
  sheet.height = h * (row + 1);
  scene.background = null;
  floor.material = new T.ShadowMaterial({ opacity: 0.32 }) as unknown as T.MeshStandardMaterial;
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(2);
  const pen = sheet.getContext("2d")!;
  pen.imageSmoothingQuality = "high";
  for (const { entry, wide } of all) {
    const {
        at: [x, y],
      } = cells[entry.id],
      { motion, at, end } = play(entry, who),
      last = motion.frames.length - 1,
      moments = wide === 1 ? [cardAt(last, motion.loop)] : momentsOf(entry, motion),
      { speed, aside = 0, way, turns } = motion,
      ends = way?.at(-1)!.map((far) => +far.toFixed(2)),
      /** The way it goes, to its left and ahead. */
      [left, ahead] = speed || aside ? [aside, speed] : ends ?? [0, 0],
      // Who goes ahead or back is seen from the side, and goes the way one reads.
      { from = Math.abs(ahead) > Math.abs(left) ? -62 : 30, low, high } = seenOf(entry),
      angle = (from * Math.PI) / 180,
      room = high - low,
      far = room / (2 * Math.tan((camera.fov * Math.PI) / 360)),
      right = new T.Vector3(Math.cos(angle), 0, -Math.sin(angle)),
      towards = new T.Vector3(Math.sin(angle), 0, Math.cos(angle)),
      across = room * ((w * wide) / h),
      goes = left * right.x + ahead * right.z;
    side = Math.sign(angle);
    behind = Math.cos(angle) < 0;
    Object.assign(cells[entry.id], { frames: last, ...(speed && { speed: +speed.toFixed(2) }), ...(aside && { aside: +aside.toFixed(2) }), ...(ends?.some(Boolean) && { way: ends }), ...(turns && { turns }) });
    renderer.setSize(w * wide, h);
    camera.aspect = (w * wide) / h;
    camera.updateProjectionMatrix();
    pen.save();
    pen.beginPath();
    pen.rect(x * w, y * h, w * wide, h);
    pen.clip();
    for (const [n, frame] of moments.entries()) {
      const seen = at(frame).map((p) => ({ x: p.dot(right), edge: (across * (far - p.dot(towards))) / (2 * far) - 0.02 })),
        spots = seen.map(({ x }) => x),
        // The middle of what is seen, and with several of them, each in its share of the card.
        share = (Math.min(...spots) + Math.max(...spots)) / 2 - ((n + 0.5) / moments.length - 0.5) * across * 0.92,
        // No hand and no point of a blade is cut off at the edge of the card.
        middle = Math.min(Math.max(share, ...seen.map(({ x, edge }) => x - edge)), ...seen.map(({ x, edge }) => x + edge));
      camera.position.set(Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(far).addScaledVector(right, middle);
      camera.position.y = (low + high) / 2;
      camera.lookAt(camera.position.clone().sub(new T.Vector3(Math.sin(angle), 0, Math.cos(angle))));
      renderer.render(scene, camera);
      pen.drawImage(renderer.domElement, x * w, y * h, w * wide, h);
    }
    // Seen from the front, who turns to the left brings the near side to the right.
    if (goes || turns) arrow(pen, (x + wide / 2) * w, (y + 1) * h - 9, Math.sign(goes || turns!) * w * 0.3, !goes);
    pen.restore();
    end();
  }
  return { picture: sheet.toDataURL("image/webp", 0.86), cols, rows: row + 1, cells };
}
const fail = (id: string): never => {
  throw new Error(`no entry has the id ${id}`);
};
Object.assign(window, { draw, cards });
