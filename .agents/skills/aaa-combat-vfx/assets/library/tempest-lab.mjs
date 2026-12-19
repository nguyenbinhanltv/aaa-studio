import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { random } from "../../../../../src/vfxlib/textures.mjs";
import { ultimate } from "./tempest.mjs";
const $ = (id) => document.getElementById(id),
  renderer = new T.WebGLRenderer({ canvas: $("view") }),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(37, 1, 0.1, 100);
renderer.setPixelRatio(1.5);
const fx = ultimate(),
  composer = new EffectComposer(renderer),
  warp = fx.pass,
  bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.38, 0.3, 0.55);
for (const pass of [
  new RenderPass(scene, camera),
  warp,
  bloom,
  new OutputPass(),
])
  composer.addPass(pass);
scene.background = new T.Color(0x0b0921);
scene.fog = new T.FogExp2(0x211d47, 0.045);
const rng = random(75),
  stars = new T.BufferGeometry();
stars.setAttribute(
  "position",
  new T.Float32BufferAttribute(
    Array.from({ length: 2400 }, () => [
      (rng() - 0.5) * 46,
      rng() * 13,
      -rng() * 16 - 3,
    ]).flat(),
    3,
  ),
);
scene.add(
  new T.Points(stars, new T.PointsMaterial({ color: 0xcac4ff, size: 0.023 })),
);
function solid(g, color, x, y, z, parent = scene) {
  const o = new T.Mesh(g, new T.MeshBasicMaterial({ color }));
  parent.add(o);
  o.position.set(x, y, z);
  return o;
}
solid(new T.CircleGeometry(32, 96), 0x08081a, 0, 0, 0).rotation.x =
  -Math.PI / 2;
for (let i = 0; i < 70; i++) {
  let h = rng() * 8,
    x = rng() * 44 - 22;
  solid(
    new T.ConeGeometry(1 + rng() * 3, h, 5),
    0x100f27,
    x,
    h / 2,
    -11 - rng() * 9,
  );
}
for (let side of [-1, 1])
  for (let i = 0; i < 7; i++) {
    let x = side * (5.5 + i * 0.65),
      z = -1 - i * 1.6,
      h = 1.6 + rng() * 5;
    solid(new T.BoxGeometry(0.59, h, 0.64), 0x09061a, x, h / 2, z);
    solid(new T.BoxGeometry(0.62, 0.055, 0.68), 0xffba63, x, h * 0.85, z);
    solid(
      new T.BoxGeometry(0.025, h * 0.55, 0.04),
      0x9884ed,
      x,
      h * 0.5,
      z + 0.32,
    );
    solid(new T.OctahedronGeometry(0.19), 0xffcc76, x, h + 0.4, z).scale.y = 2;
  }
scene.add(fx.group);
const enabled = [true, true, true, true, true];
const hints = [
  "Chú ý hướng của hạt khi đổi độ cao. Tua lại cùng một mốc để kiểm tra đường xoắn.",
  "Ở 1.100 ms, so điểm bắt đầu của nhánh với thân sét. Từ 1.200 ms, bỏ xác nhận trúng để kiểm tra phản hồi.",
  "Quan sát các cánh hoa bên trong ấn từ 1.250 đến 1.650 ms. Sóng chỉ chạy khi trúng và khi không bật giảm chuyển động.",
  "Vòng vàng ngoài giữ nguyên bán kính. Vành sáng bên trong thể hiện thời gian tích điện.",
  "So góc máy lúc 1.180 và 1.640 ms. Bật giảm chuyển động để giữ máy cố định.",
];
let ms = 1360,
  playing = false,
  initial = true,
  last,
  raf;
$("motion").checked = matchMedia("(prefers-reduced-motion: reduce)").matches;
function render() {
  const t = ms / 1000,
    hit = $("hit").checked,
    motion = !$("motion").checked;
  fx.seek(t, camera, $("view").clientWidth / $("view").clientHeight, {
    hit,
    motion,
    layers: enabled,
    controlCamera: true,
  });
  composer.render();
  $("seek").value = ms;
  $("clock").value =
    Math.round(ms) +
    " ms · " +
    (ms < 930
      ? "Tích điện"
      : ms < 1200
        ? "Dẫn sét"
        : ms < 1860 && hit
          ? "Phóng điện"
          : "Thu hồi");
}
[
  "Dòng hạt",
  "Sét phân nhánh",
  "Sóng biến dạng",
  "Ấn mặt đất",
  "Tuyệt kỹ điện ảnh",
].forEach((name, i) => {
  let b = document.createElement("button");
  b.innerHTML = "<b>" + String(i + 9).padStart(2, "0") + "　◆</b>" + name;
  b.setAttribute("aria-pressed", true);
  b.onclick = () => {
    enabled[i] = !enabled[i];
    b.setAttribute("aria-pressed", enabled[i]);
    $("hint").textContent = hints[i];
    render();
  };
  $("layers").appendChild(b);
});
function stop() {
  playing = false;
  initial = false;
  cancelAnimationFrame(raf);
  $("play").textContent = "Phát";
}
function tick(now) {
  ms = Math.min(2500, ms + (now - last) * Number($("speed").value));
  last = now;
  render();
  if (ms >= 2500) stop();
  else raf = requestAnimationFrame(tick);
}
$("play").onclick = () => {
  if (playing) return stop();
  if (initial || ms === 2500) ms = 0;
  initial = false;
  playing = true;
  last = performance.now();
  $("play").textContent = "Dừng";
  raf = requestAnimationFrame(tick);
};
$("seek").oninput = (e) => {
  stop();
  ms = +e.target.value;
  render();
};
$("motion").onchange = $("hit").onchange = render;
window.onresize = () => {
  let w = $("view").clientWidth,
    h = $("view").clientHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  render();
};
window.onresize();
