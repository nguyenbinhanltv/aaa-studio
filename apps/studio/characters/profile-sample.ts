// Render a neutral material on the same frozen primitive in two isolated contexts.
// Never attach a comparison mesh to the Studio scene, copy its textures or replace its renderer.
import * as T from "three";
import { MToonMaterial } from "@pixiv/three-vrm";
import type { Look } from "../project/actor-look";
import { part } from "../ui/chunks";
import type { Surface } from "./profile-nodes.mjs";
import { accent, supported } from "./stylize";

const size = 320, colour = 0x777777;
const angles = [0, 45, 90, 180];
const gpu = part(() => import("./profile-nodes.mjs"));

function geometry(p: Look, source?: { root: T.Object3D; material: T.Material }) {
  if (!source) {
    const sphere = new T.SphereGeometry(0.72, 96, 64);
    const red: number[] = [];
    for (let i = 0; i < sphere.attributes.uv.count; i++) red.push(sphere.attributes.uv.getY(i), 1, 1);
    sphere.setAttribute("color", new T.Float32BufferAttribute(red, 3));
    return sphere;
  }
  let sample: T.BufferGeometry | undefined;
  source.root.traverseVisible(obj => {
    const mesh = obj as T.Mesh;
    if (sample || !mesh.isMesh || mesh.material !== source.material) return;
    const { position, uv, color } = mesh.geometry.attributes;
    const index = mesh.geometry.index;
    if (!position || position.count > 150000 || (index?.count ?? 0) > 900000 ||
        ((p.role === "eye" || p.mask === "iris") && !uv) || (p.mask === "red" && (!color || !source.material.vertexColors))) return;
    const plane = new T.BufferGeometry();
    const xyz = new Float32Array(position.count * 3);
    const st = new Float32Array(position.count * 2);
    const rgb = new Float32Array(position.count * 3);
    const v = new T.Vector3();
    mesh.updateWorldMatrix(true, false);
    for (let i = 0; i < position.count; i++) {
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).toArray(xyz, i * 3);
      if (uv) { st[2 * i] = uv.getX(i); st[2 * i + 1] = uv.getY(i); }
      rgb[3 * i] = color?.getX(i) ?? 1;
      rgb[3 * i + 1] = rgb[3 * i + 2] = 1;
    }
    plane.setAttribute("position", new T.BufferAttribute(xyz, 3));
    plane.setAttribute("uv", new T.BufferAttribute(st, 2));
    plane.setAttribute("color", new T.BufferAttribute(rgb, 3));
    if (index) plane.setIndex(index.clone());
    plane.computeBoundingSphere();
    const bound = plane.boundingSphere!;
    if (!(bound.radius > 0 && Number.isFinite(bound.radius))) { plane.dispose(); return; }
    const k = 0.72 / bound.radius;
    plane.translate(-bound.center.x, -bound.center.y, -bound.center.z);
    plane.scale(k, k, k);
    plane.computeVertexNormals();
    sample = plane;
  });
  return sample;
}

function difference(a: Uint8ClampedArray, b: Uint8ClampedArray) {
  let union = 0, overlap = 0, peak = 0, sum = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (!a[i + 3] && !b[i + 3]) continue;
    union++;
    if (!a[i + 3] || !b[i + 3]) continue;
    overlap++;
    for (let j = i; j < i + 3; j++) {
      const d = Math.abs(a[j] - b[j]);
      sum += d;
      peak = Math.max(peak, d);
    }
  }
  return { overlap, peak: overlap ? peak : null, iou: union ? overlap / union : null, mean: overlap ? sum / (3 * overlap) : null };
}

export async function compareProfile(p: Look, active: () => boolean, source?: { root: T.Object3D; material: T.Material }) {
  const geo = geometry(p, source);
  if (!geo) return;
  const sheet = document.createElement("canvas");
  sheet.width = size * angles.length;
  sheet.height = size * 2;
  const ctx = sheet.getContext("2d", { willReadFrequently: true });
  if (!ctx) { geo.dispose(); return; }
  const camera = new T.PerspectiveCamera(35, 1, 0.01, 20);
  const times: number[][] = [[], []];
  const frames: Uint8ClampedArray[][] = [[], []];
  const capture = (row: number) => (renderer: Surface, scene: T.Scene, view: (yaw: number) => void) => {
    for (let i = 0; i < angles.length; i++) {
      const yaw = T.MathUtils.degToRad(angles[i]);
      camera.position.set(3 * Math.sin(yaw), 0, 3 * Math.cos(yaw));
      camera.lookAt(0, 0, 0);
      view(yaw);
      const start = performance.now();
      renderer.render(scene, camera);
      ctx.drawImage(renderer.domElement, size * i, row * size);
      frames[row].push(ctx.getImageData(size * i, row * size, size, size).data);
      times[row].push(performance.now() - start);
    }
  };
  const scene = new T.Scene();
  const surface = new MToonMaterial({ color: new T.Color(colour) });
  surface.vertexColors = p.mask === "red";
  surface.ignoreVertexColor = true;
  let renderer: T.WebGLRenderer | undefined;
  let backend: "webgpu" | "unavailable" | "fallback" | "error" = "unavailable";
  let initial = performance.now(), glMs = 0, gpuMs: number | null = null;
  try {
    try {
      if (!supported(surface)) return;
      renderer = new T.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
      renderer.setSize(size, size, false);
      renderer.setClearColor(0, 0);
      scene.add(new T.Mesh(geo, surface), new T.AmbientLight(0xffffff, Math.PI));
      accent(surface, { scene, meta: { metaVersion: "1" }, humanoid: { getNormalizedBoneNode: () => scene } })(p);
      capture(0)(renderer, scene, () => {});
      glMs = performance.now() - initial;
    } finally {
      surface.dispose();
      renderer?.dispose();
      renderer?.forceContextLoss();
    }
    if ("gpu" in navigator && active()) {
      initial = performance.now();
      try {
        const lib = await gpu();
        if (!active()) return;
        backend = await lib.gpuViews(p, geo, colour, size, capture(1), active) ? "webgpu" : "fallback";
      } catch { backend = "error"; }
      gpuMs = performance.now() - initial;
    }
    if (!active()) return;
    if (backend !== "webgpu") ctx.clearRect(0, size, sheet.width, size);
    const { version, role, mask, shade, gloss, rim, u, v, radius, profile, back } = p;
    const report = { version, three: T.REVISION, sample: source ? "primitive" : "sphere", size, backend,
      settings: { role, mask, shade, gloss, rim, u, v, radius, profile, back }, glMs, gpuMs,
      views: angles.map((yaw, i) => ({ yaw, glReadMs: times[0][i], gpuReadMs: times[1][i] ?? null,
        delta: backend === "webgpu" ? difference(frames[0][i], frames[1][i]) : null })) };
    return { report, sheet };
  } finally { geo.dispose(); }
}
