import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { moonStage } from "./moon-stage.mjs";
import { random } from "../../../../../src/vfxlib/textures.mjs";
const $ = (id) => document.getElementById(id),
  renderer = new T.WebGLRenderer({ canvas: $("view") }),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(37, 1, 0.1, 80);
renderer.setPixelRatio(1.35);
renderer.toneMapping = T.ACESFilmicToneMapping;
import { defaultShot } from "./moon-motion.mjs";
const keys = defaultShot.map((k) => k.slice());
const stage = moonStage(renderer),
  composer = new EffectComposer(renderer);
for (let p of [
  new RenderPass(scene, camera),
  new UnrealBloomPass(new T.Vector2(1, 1), 0.19, 0.22, 0.76),
  new OutputPass(),
])
  composer.addPass(p);
scene.background = new T.Color(0x080f25);
scene.add(stage.root, new T.HemisphereLight(0xfff5df, 0x7f95ff, 1.6));
const key = new T.DirectionalLight(0xffdbb8, 2.5);
key.position.set(3, 6, 4);
scene.add(key);
const floor = new T.Mesh(
  new T.CircleGeometry(24, 96),
  new T.MeshStandardMaterial({ color: 0x14203c, roughness: 0.7 }),
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const rng = random(22),
  stars = new T.BufferGeometry();
stars.setAttribute(
  "position",
  new T.Float32BufferAttribute(
    Array.from({ length: 1500 }, () => [
      (rng() - 0.5) * 37,
      rng() * 11,
      -rng() * 13 - 4,
    ]).flat(),
    3,
  ),
);
scene.add(
  new T.Points(stars, new T.PointsMaterial({ color: 0xc4e5ff, size: 0.022 })),
);
let ms = 1520,
  playing = false,
  initial = true,
  raf,
  last;
const layers = Array(10).fill(true);
$("fixed").checked = matchMedia("(prefers-reduced-motion: reduce)").matches;
$("info").textContent = stage.gpu
  ? "1.024 hạt GPU · 30 bước/giây"
  : "Thiếu EXT_color_buffer_float. Đã tắt hạt GPU.";
function draw() {
  let q = stage.seek(ms / 1000, {
    hit: $("hit").checked,
    camera,
    keys,
    aspect: $("view").clientWidth / $("view").clientHeight,
    layers,
    motion: !$("fixed").checked,
  });
  composer.render();
  $("seek").value = ms;
  $("clock").value = Math.round(ms) + " ms · " + q.phase;
}
function stop() {
  playing = false;
  initial = false;
  cancelAnimationFrame(raf);
  $("play").textContent = "Phát";
}
function tick(now) {
  ms = Math.min(3200, ms + (now - last) * Number($("rate").value));
  last = now;
  draw();
  if (ms === 3200) stop();
  else raf = requestAnimationFrame(tick);
}
$("play").onclick = () => {
  if (playing) return stop();
  if (initial || ms === 3200) ms = 0;
  playing = true;
  last = performance.now();
  $("play").textContent = "Dừng";
  raf = requestAnimationFrame(tick);
};
function seek(t) {
  stop();
  ms = t;
  draw();
}
$("seek").oninput = (e) => seek(+e.target.value);
$("fixed").onchange = $("hit").onchange = draw;
const hints = [
  "Vẽ lên mặt nạ lúc 1.420 ms. Tắt 21 để so với dải màu phẳng. Cần bật 26.",
  "Quan sát khăn đỏ. Tắt 22 để giữ nguyên hàng dữ liệu đầu tiên.",
  "Tua ngược để tính lại quỹ đạo từ hạt giống ban đầu.",
  "Quan sát ánh trăng trên các lớp núi khi bật cổng 28.",
  "So sánh chớp sáng ở 1.520 ms với khói ở 1.920 ms.",
  "Vệt nối các vị trí gốc và mũi kiếm trong 520 ms gần nhất.",
  "Ở 1.420 ms, so ba tư thế trước với nhân vật hiện tại.",
  "Cổng hiển thị một cảnh núi riêng với các lớp chuyển động lệch tốc độ.",
  "Tại 1.920 ms, quan sát cỏ nghiêng và sáng lên ở mặt sóng.",
  "So góc máy khi tụ lực và xuất kiếm. Bỏ khóa máy để xem chuyển động.",
];
[
  "Mặt nạ RGB",
  "Khăn VAT",
  "Hạt GPU",
  "Tia sáng",
  "Nổ và khói",
  "Vệt kiếm",
  "Ảnh dư",
  "Cổng trăng",
  "Cỏ phản ứng",
  "Góc máy",
].forEach((name, i) => {
  const b = document.createElement("button");
  b.innerHTML = "<i>" + (i + 21) + "</i>" + name;
  b.setAttribute("aria-pressed", true);
  if (i === 2 && !stage.gpu) {
    b.disabled = true;
    b.setAttribute("aria-pressed", false);
  }
  b.onclick = () => {
    layers[i] = !layers[i];
    b.setAttribute("aria-pressed", layers[i]);
    $("hint").textContent = hints[i];
    draw();
  };
  $("layers").append(b);
});
["Khai môn", "Xuất kiếm", "Chạm đất", "Khói tỏa", "Thu hồi"].forEach((n, i) => {
  const b = document.createElement("button");
  b.textContent = n;
  b.onclick = () => seek([810, 1420, 1520, 1920, 2630][i]);
  $("tools").append(b);
});
const c = $("paint"),
  ctx = c.getContext("2d"),
  original = stage.map.image;
c.width = 512;
c.height = 128;
ctx.drawImage(original, 0, 0);
stage.map.image = c;
let prev,
  erase = false;
function refresh() {
  stage.map.needsUpdate = true;
  draw();
}
$("reset").onclick = () => {
  ctx.drawImage(original, 0, 0);
  refresh();
};
$("erase").onclick = () =>
  $("erase").setAttribute("aria-pressed", (erase = !erase));
function paint(e) {
  const r = c.getBoundingClientRect(),
    x = ((e.clientX - r.left) * 512) / r.width,
    y = ((e.clientY - r.top) * 128) / r.height;
  ctx.globalCompositeOperation = erase ? "multiply" : "screen";
  ctx.strokeStyle = (
    erase ? ["cyan", "magenta", "yellow"] : ["red", "lime", "blue"]
  )[+$("channel").value];
  ctx.beginPath();
  ctx.lineWidth = +$("size").value;
  ctx.lineCap = "round";
  ctx.moveTo(...(prev || [x, y]));
  ctx.lineTo(x + 0.01, y);
  ctx.stroke();
  ctx.globalCompositeOperation = "source-over";
  prev = [x, y];
  refresh();
}
c.onpointerdown = (e) => {
  prev = null;
  c.setPointerCapture(e.pointerId);
  paint(e);
};
c.onpointermove = (e) => {
  if (c.hasPointerCapture(e.pointerId)) paint(e);
};
function save(name, url) {
  const a = document.createElement("a");
  a.download = name;
  a.href = url;
  a.click();
}
$("png").onclick = () => save("moon-mask.png", c.toDataURL());
$("vat").onclick = () => {
  const { data, width, height } = stage.vat.image;
  const url = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify({
          width,
          height,
          fps: 36,
          format: "RGBA32F",
          space: "local",
          layout: "frame-major",
          geometry: "PlaneGeometry(2.24,.32,44,5).translate(-1.12,0,0)",
          data: Array.from(data),
        }),
      ],
      { type: "application/json" },
    ),
  );
  save("scarf-vat.json", url);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
};
function focus() {
  const key = keys[+$("key").value];
  $("fov").value = key[1];
  $("angle").textContent = key[1] + "°";
  seek(key[0] * 1000);
  $("hint").textContent =
    "Góc nhìn dọc tại mốc đã chọn. Bật 30 và bỏ khóa máy để xem nội suy giữa các mốc.";
}
$("key").onchange = focus;
$("fov").oninput = () => {
  keys[+$("key").value][1] = +$("fov").value;
  focus();
};
$("track").onclick = () =>
  save(
    "moon-shot.json",
    "data:application/json;charset=utf-8," +
      encodeURIComponent(
        JSON.stringify({ columns: ["seconds", "fovDegrees", "x", "y"], keys }),
      ),
  );
window.onresize = () => {
  let w = $("view").clientWidth,
    h = $("view").clientHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  draw();
};
window.onresize();
