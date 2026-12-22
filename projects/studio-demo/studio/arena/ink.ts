// Studio v2 A1, arena 2: Sân thủy mặc. Rice paper behind, a ring of ink-wash mountains around the stage, a floor of paper
// with an ink pool and an ensō stroke where the fighter stands, and one band of mist hiding the floor's rim. Every texture is
// painted here on a canvas (seeded, so each page paints the same); nothing comes from public/.
import { say } from "../../../../packages/project-api/words";
import * as T from "three";
import type { Arena } from "../../../../packages/project-api/environment";

const PAPER = "#efe7d6",
  INK = "30, 32, 36";
const TAU = Math.PI * 2;

/** The same strokes on every page. */
function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

function texture(c: HTMLCanvasElement, wrap = false) {
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  if (wrap) tex.wrapS = T.RepeatWrapping;
  return tex;
}

/** Paper: a warm ground, a darker rim, faint fibres. */
function paper(g: CanvasRenderingContext2D, w: number, h: number, rand: () => number) {
  g.fillStyle = PAPER;
  g.fillRect(0, 0, w, h);
  const v = g.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75);
  v.addColorStop(0, "rgba(255, 252, 244, 0.35)");
  v.addColorStop(1, "rgba(150, 128, 96, 0.22)");
  g.fillStyle = v;
  g.fillRect(0, 0, w, h);
  g.lineWidth = 1;
  for (let i = 0; i < (w * h) / 700; i++) {
    const x = rand() * w,
      y = rand() * h,
      a = rand() * TAU,
      l = 3 + rand() * 9;
    g.strokeStyle = `rgba(110, 90, 60, ${0.03 + rand() * 0.04})`;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
}

/** A ridge that wraps round: integer frequencies only, so x = 0 and x = w meet. */
function ridge(w: number, rand: () => number, waves: number) {
  const parts = Array.from({ length: waves }, (_, i) => ({ f: 1 + i * 2 + Math.floor(rand() * 3), a: rand() / (1 + i * 0.7), p: rand() * TAU }));
  const sum = parts.reduce((s, p) => s + p.a, 0);
  return (x: number) => parts.reduce((s, p) => s + p.a * Math.sin((x / w) * TAU * p.f + p.p), 0) / sum;
}

/** One wash of mountains: dark at the ridge, fading downwards, with dry-brush streaks taken out of it. */
function mountains(g: CanvasRenderingContext2D, w: number, h: number, base: number, height: number, alpha: number, rand: () => number, blur: number, period = w, pad = 0) {
  const wave = ridge(period, rand, 6),
    top = (x: number) => wave(x - pad);
  g.save();
  g.filter = blur ? `blur(${blur}px)` : "none";
  g.beginPath();
  g.moveTo(0, h);
  for (let x = 0; x <= w; x += 4) g.lineTo(x, base - (0.5 + 0.5 * top(x)) * height);
  g.lineTo(w, h);
  g.closePath();
  const grad = g.createLinearGradient(0, base - height, 0, base + height * 0.35);
  grad.addColorStop(0, `rgba(${INK}, ${alpha})`);
  grad.addColorStop(0.55, `rgba(${INK}, ${alpha * 0.55})`);
  grad.addColorStop(1, `rgba(${INK}, 0)`);
  g.fillStyle = grad;
  g.fill();
  g.restore();
  // Dry brush: thin horizontal gaps where the brush ran out.
  g.save();
  g.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 70; i++) {
    const y = base - rand() * height,
      x = rand() * w;
    g.strokeStyle = `rgba(0, 0, 0, ${0.15 + rand() * 0.3})`;
    g.lineWidth = 0.6 + rand() * 1.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 30 + rand() * 120, y + (rand() - 0.5) * 4);
    g.stroke();
  }
  g.restore();
}

/** The backdrop: paper, the palest far peaks and a pale sun. Drawn behind everything, so the camera never reaches it. */
function backdrop() {
  const [c, g] = canvas(1024, 576),
    rand = rng(7349);
  paper(g, 1024, 576, rand);
  g.fillStyle = "rgba(196, 92, 70, 0.16)";
  g.beginPath();
  g.arc(742, 168, 46, 0, TAU);
  g.fill();
  mountains(g, 1024, 576, 430, 150, 0.1, rand, 3);
  mountains(g, 1024, 576, 470, 110, 0.14, rand, 1.5);
  // Mist over the foot of the far peaks.
  const m = g.createLinearGradient(0, 380, 0, 576);
  m.addColorStop(0, "rgba(239, 231, 214, 0)");
  m.addColorStop(0.5, "rgba(239, 231, 214, 0.85)");
  m.addColorStop(1, "rgba(239, 231, 214, 1)");
  g.fillStyle = m;
  g.fillRect(0, 380, 1024, 196);
  return texture(c);
}

/** The ring of mountains round the stage: transparent canvas, wraps round. Painted wider than the texture and cut, so the
 *  blur at the canvas's edges leaves no seam where the ring closes. */
function range() {
  const pad = 64,
    [wide, g] = canvas(2048 + 2 * pad, 512),
    rand = rng(2203);
  mountains(g, 2048 + 2 * pad, 512, 360, 260, 0.55, rand, 1.5, 2048, pad);
  mountains(g, 2048 + 2 * pad, 512, 430, 200, 0.85, rand, 0.6, 2048, pad);
  const [c, cut] = canvas(2048, 512);
  cut.drawImage(wide, pad, 0, 2048, 512, 0, 0, 2048, 512);
  // Its foot sinks into the mist.
  cut.globalCompositeOperation = "destination-out";
  const f = cut.createLinearGradient(0, 330, 0, 512);
  f.addColorStop(0, "rgba(0, 0, 0, 0)");
  f.addColorStop(1, "rgba(0, 0, 0, 1)");
  cut.fillStyle = f;
  cut.fillRect(0, 330, 2048, 182);
  return texture(c, true);
}

/** The floor: paper with an ink pool in the middle and an ensō, a single brush circle, round it. */
function floorTexture() {
  const [c, g] = canvas(1024, 1024),
    rand = rng(5101);
  paper(g, 1024, 1024, rand);
  const mid = 512,
    perMetre = 1024 / 28;
  const pool = g.createRadialGradient(mid, mid, 0, mid, mid, perMetre * 2.6);
  pool.addColorStop(0, `rgba(${INK}, 0.30)`);
  pool.addColorStop(0.6, `rgba(${INK}, 0.14)`);
  pool.addColorStop(1, `rgba(${INK}, 0)`);
  g.fillStyle = pool;
  g.fillRect(0, 0, 1024, 1024);
  // The ensō: many thin arcs of one stroke, heavy where the brush lands, dry where it lifts.
  const r = perMetre * 3.1,
    start = 1.9,
    sweep = TAU * 0.9;
  for (let i = 0; i < 90; i++) {
    const off = (rand() - 0.5) * perMetre * 0.26,
      a0 = start + rand() * 0.25,
      a1 = start + sweep * (0.75 + rand() * 0.25);
    g.strokeStyle = `rgba(${INK}, ${0.03 + rand() * 0.07})`;
    g.lineWidth = 0.8 + rand() * 2.2;
    g.beginPath();
    g.arc(mid, mid, r + off, a0, a1);
    g.stroke();
  }
  // Ink splashes beside the stroke.
  for (let i = 0; i < 24; i++) {
    const a = rand() * TAU,
      d = r + (rand() - 0.3) * perMetre * 1.4;
    g.fillStyle = `rgba(${INK}, ${0.08 + rand() * 0.18})`;
    g.beginPath();
    g.arc(mid + Math.cos(a) * d, mid + Math.sin(a) * d, 1 + rand() * 4, 0, TAU);
    g.fill();
  }
  return texture(c);
}

/** The mist: white at its middle, gone at the top and thin at the floor, in soft drifts round the ring. */
function mistTexture() {
  const [c, g] = canvas(1024, 128),
    rand = rng(911);
  const drift = ridge(1024, rand, 4);
  for (let x = 0; x < 1024; x += 2) {
    const k = 0.65 + 0.35 * drift(x);
    const grad = g.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, "rgba(243, 238, 227, 0)");
    grad.addColorStop(0.55, `rgba(243, 238, 227, ${0.75 * k})`);
    grad.addColorStop(0.85, `rgba(243, 238, 227, ${0.9 * k})`);
    grad.addColorStop(1, `rgba(243, 238, 227, ${0.5 * k})`);
    g.fillStyle = grad;
    g.fillRect(x, 0, 2, 128);
  }
  return texture(c, true);
}

export function inkWashStage(scene: T.Scene): Arena {
  // Where the fighters stand (src/main.ts settle(): 0, 0, 3.4): the pool and the ensō are drawn round it.
  const home = new T.Vector3(0, 0, 3.4);
  const background = backdrop();
  const root = new T.Group();
  root.name = "arena:ink-wash-stage";
  const floor = new T.Mesh(new T.CircleGeometry(14, 96), new T.MeshStandardMaterial({ map: floorTexture(), roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.copy(home);
  floor.receiveShadow = true;
  const shade = new T.Mesh(new T.CircleGeometry(14, 96), new T.ShadowMaterial({ opacity: 0.3 }));
  shade.rotation.x = -Math.PI / 2;
  shade.position.copy(home).setY(0.002);
  shade.receiveShadow = true;
  shade.renderOrder = 2;
  const ring = range();
  ring.repeat.x = 2;
  const peaks = new T.Mesh(
    new T.CylinderGeometry(26, 26, 13, 128, 1, true),
    new T.MeshBasicMaterial({ map: ring, transparent: true, depthWrite: false, side: T.BackSide }),
  );
  peaks.position.set(home.x, 3.5, home.z);
  peaks.renderOrder = -1;
  const mistTex = mistTexture();
  mistTex.repeat.x = 3;
  const mist = new T.Mesh(
    new T.CylinderGeometry(11, 11, 2.6, 96, 1, true),
    new T.MeshBasicMaterial({ map: mistTex, transparent: true, depthWrite: false, side: T.DoubleSide }),
  );
  mist.position.set(home.x, 1.0, home.z);
  mist.renderOrder = 3;
  root.add(peaks, floor, shade, mist);
  root.visible = false;
  scene.add(root);
  return {
    id: "ink-wash-stage", ownGround:true,
    label: say("Ink wash stage", "Sân thủy mặc"),
    key: "2",
    root,
    lights: { fill: 0.75 },
    ground: "fixed",
    enter() {
      root.visible = true;
      scene.background = background;
    },
    leave() {
      root.visible = false;
    },
  };
}
