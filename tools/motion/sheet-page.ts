// The page behind tools/motion/sheet.mjs: entries of the Motion library on a body made in code, one card each.
import * as T from "three";
import { bodyOf, carry, placeOf, type Body, type Rig } from "../../packages/animation/body";
import { clipOf, FPS, motionOf } from "../../packages/animation/clip";
import { roomOf } from "../../packages/animation/clothes";
import { figure } from "../../packages/animation/figure";
import { BODIES } from "../../packages/animation/gate/bodies";
import { cardAt } from "../../packages/animation/gate/rules";
import { BASE } from "../../packages/animation/shelf/base";
import { POSES } from "../../packages/animation/shelf/poses";

export interface Asked {
  shelf: "base" | "poses";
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

const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(22, 1, 0.1, 60),
  sun = new T.DirectionalLight(0xffffff, 2.4),
  floor = new T.Mesh(new T.CircleGeometry(30, 64), new T.MeshStandardMaterial({ color: 0xdfe2e9, roughness: 1 })),
  grey = new T.MeshStandardMaterial({ color: 0xb4bac8, roughness: 0.9 }),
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

function stand(name: string): { rig: Rig; body: Body } {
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
  scene.add(holder);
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

function draw({ shelf, ids, from, to, on, views, w, h, cols, lang }: Asked) {
  const all = { base: BASE, poses: POSES }[shelf].map((entry, i) => ({ entry, number: i + 1 })),
    chosen = ids.length ? ids.map((id) => all.find(({ entry }) => entry.id === id) ?? fail(id)) : all.slice(from - 1, to),
    sheet = document.createElement("canvas"),
    pen = sheet.getContext("2d")!,
    { rig, body } = stand(on),
    tall = body.at.get("head")!.y + 0.22 * body.k;
  sheet.width = w * views.length * Math.min(cols, chosen.length);
  sheet.height = h * Math.ceil(chosen.length / cols);
  pen.fillStyle = "#e9ebf0";
  pen.fillRect(0, 0, sheet.width, sheet.height);
  renderer.setPixelRatio(1);
  renderer.setSize(w, h);
  for (const [n, { entry, number }] of chosen.entries()) {
    const motion = motionOf(entry.is, body),
      at = cardAt(motion.frames.length - 1, motion.loop),
      mixer = new T.AnimationMixer(rig.root),
      carried = carry(body, motion.frames[at]),
      points: T.Vector3[] = [];
    mixer.clipAction(clipOf(entry.id, motion, body)).play();
    mixer.setTime(at / FPS);
    rig.follow?.();
    let spot = 0;
    body.skin(() => true, (s) => void (spot++ % 5 || points.push(placeOf(s, carried, s.at.clone()))));
    seat.visible = !!motion.seat;
    if (motion.seat) {
      const { top, z, wide } = motion.seat;
      seat.scale.set(wide * 2, top, z[1] - z[0]);
      seat.position.set(0, top / 2, (z[0] + z[1]) / 2);
    }
    wall.visible = motion.wall !== undefined;
    if (motion.wall !== undefined) wall.position.set(0, 1.2, motion.wall - 0.05);
    const x = (n % cols) * views.length * w,
      y = Math.floor(n / cols) * h,
      middle = motion.frames[at].at.get("hips")!;
    sun.position.set(1.6, 4.5, middle.z + 3.2);
    sun.target.position.set(0, middle.y, middle.z);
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
    mixer.stopAllAction();
    mixer.uncacheRoot(rig.root);
  }
  return { picture: sheet.toDataURL("image/jpeg", 0.9), drawn: chosen.length };
}
const fail = (id: string): never => {
  throw new Error(`no entry has the id ${id}`);
};
Object.assign(window, { draw });
