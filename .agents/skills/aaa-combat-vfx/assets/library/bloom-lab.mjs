import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ink, palettes } from "./bloom.mjs";
import { regalia } from "./bloom-stage.mjs";
import { random } from "../../../../../src/vfxlib/textures.mjs";
const $ = (id) => document.getElementById(id),
  renderer = new T.WebGLRenderer({ canvas: $("view") }),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(36, 1, 0.1, 90);
renderer.setPixelRatio(1.45);
renderer.toneMapping = T.ACESFilmicToneMapping;
const texture = ink($("ink")),
  fx = regalia(texture),
  composer = new EffectComposer(renderer),
  bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.23, 0.18, 0.73);
for (const pass of [
  new RenderPass(scene, camera),
  bloom,
  fx.pass,
  new OutputPass(),
])
  composer.addPass(pass);
scene.add(fx.group, new T.HemisphereLight(0xffebdd, 0x8792ff, 1.4));
const sun = new T.DirectionalLight(0xffeedc, 2.8);
sun.position.set(4, 6, 4);
scene.add(sun);
const lamp = new T.PointLight(0xffbb66, 8, 7);
lamp.position.set(0, 1.2, 1.7);
scene.add(lamp);
scene.background = new T.Color(0x090e20);
scene.fog = new T.FogExp2(0x11162b, 0.041);
const rng = random(217),
  stars = new T.BufferGeometry();
stars.setAttribute(
  "position",
  new T.Float32BufferAttribute(
    Array.from({ length: 1900 }, () => [
      (rng() - 0.5) * 39,
      rng() * 11,
      -rng() * 15 - 2,
    ]).flat(),
    3,
  ),
);
scene.add(
  new T.Points(stars, new T.PointsMaterial({ color: 0xffe6ce, size: 0.021 })),
);
const floor = new T.Mesh(
  new T.CircleGeometry(24, 128),
  new T.MeshStandardMaterial({
    color: 0x18172c,
    roughness: 0.54,
    metalness: 0.47,
  }),
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
for (let r of [1.08, 1.49, 2.53, 2.59, 3.67, 5.4]) {
  const o = new T.Mesh(
    new T.RingGeometry(r, r + 0.014, 180),
    new T.MeshBasicMaterial({ color: 0x86654c }),
  );
  scene.add(o);
  o.rotation.x = -Math.PI / 2;
  o.position.y = 0.005;
}
for (let r of [0.63, 0.72, 2.54, 2.63, 3.61]) {
  const o = new T.Mesh(
    new T.RingGeometry(r, r + 0.012, 180),
    new T.MeshBasicMaterial({ color: r < 1 ? 0xe8ae5a : 0x785638 }),
  );
  scene.add(o);
  o.position.set(0, 2.47, -2.4);
}
let element = "fire",
  ms = 1340,
  initial = true,
  last,
  raf,
  playing = false;
const layers = Array(7).fill(true);
$("reduce").checked = matchMedia("(prefers-reduced-motion: reduce)").matches;
function draw() {
  const q = fx.seek(ms / 1000, {
    camera,
    aspect: $("view").clientWidth / $("view").clientHeight,
    element,
    layers,
    bias: +$("cut").value / 100,
    hit: $("hit").checked,
    motion: !$("reduce").checked,
  });
  lamp.color.setHex(palettes[element][1]);
  lamp.intensity = 1 + q.power * 1.2 + q.burst * 1.8;
  composer.render();
  $("clock").value = Math.round(ms) + " ms";
  $("seek").value = ms;
}
const hints = [
  "So độ cong và chiều sâu của 12 dải khi tắt biến dạng.",
  "Tua tới 2.200 ms rồi thay đổi ngưỡng để xem đường viền tan biến.",
  "So đốm lửa bay lên, giọt nước rơi, tinh thể và vệt gió xoắn.",
  "Quan sát đường sáng đi từ gấu áo tới đỉnh đầu.",
  "Bỏ xác nhận trúng để giữ vòng đá nguyên vẹn.",
  "So màu bóng tối và vùng sáng. Bloom vẫn chạy khi tắt chỉnh màu.",
  "Tua từ 900 tới 1.600 ms để xem máy tiến và trả khung.",
];
[
  "Biến dạng",
  "Tan biến",
  "Hạt nguyên tố",
  "Hào quang",
  "Vỡ địa hình",
  "Chỉnh màu",
  "Góc máy",
].forEach((n, i) => {
  const b = document.createElement("button");
  b.textContent = i + 14 + "　" + n;
  b.setAttribute("aria-pressed", true);
  b.onclick = () => {
    layers[i] = !layers[i];
    b.setAttribute("aria-pressed", layers[i]);
    $("tip").textContent = hints[i];
    draw();
  };
  $("layers").append(b);
});
["Lửa", "Nước", "Băng", "Gió"].forEach((n, i) => {
  const b = document.createElement("button");
  b.textContent = n;
  b.setAttribute("aria-pressed", i === 0);
  b.onclick = () => {
    element = Object.keys(palettes)[i];
    for (let el of $("elements").children)
      el.setAttribute("aria-pressed", el === b);
    draw();
  };
  $("elements").append(b);
});
function stop() {
  initial = false;
  playing = false;
  cancelAnimationFrame(raf);
  $("play").textContent = "Phát";
}
function tick(now) {
  ms = Math.min(2800, ms + (now - last) * Number($("rate").value));
  last = now;
  draw();
  if (ms === 2800) stop();
  else raf = requestAnimationFrame(tick);
}
$("play").onclick = () => {
  if (playing) return stop();
  if (initial || ms === 2800) ms = 0;
  playing = true;
  last = performance.now();
  $("play").textContent = "Dừng";
  raf = requestAnimationFrame(tick);
};
$("seek").oninput = (e) => {
  stop();
  ms = +e.target.value;
  draw();
};
$("hit").onchange = $("reduce").onchange = $("cut").oninput = draw;
const canvas = $("ink"),
  ctx = canvas.getContext("2d"),
  original = ctx.getImageData(0, 0, 512, 256);
let erase = false,
  prev;
$("erase").onclick = () => {
  $("erase").setAttribute("aria-pressed", (erase = !erase));
};
function paint(e) {
  let r = canvas.getBoundingClientRect(),
    x = ((e.clientX - r.left) * 512) / r.width,
    y = ((e.clientY - r.top) * 256) / r.height;
  ctx.beginPath();
  ctx.lineWidth = +$("size").value;
  ctx.lineCap = "round";
  const g = $("shade").value;
  ctx.strokeStyle = erase ? "black" : "rgb(" + g + "," + g + "," + g + ")";
  ctx.moveTo(...(prev || [x, y]));
  ctx.lineTo(x + 0.01, y);
  ctx.stroke();
  prev = [x, y];
  texture.needsUpdate = true;
  draw();
}
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  prev = null;
  paint(e);
};
canvas.onpointermove = (e) => {
  if (canvas.hasPointerCapture(e.pointerId)) paint(e);
};
$("reset").onclick = () => {
  ctx.putImageData(original, 0, 0);
  texture.needsUpdate = true;
  draw();
};
$("save").onclick = () => {
  const a = document.createElement("a");
  a.download = "vesper-mask.png";
  a.href = canvas.toDataURL();
  a.click();
};
window.onresize = () => {
  const w = $("view").clientWidth,
    h = $("view").clientHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  draw();
};
window.onresize();
