import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { makeBrushSet, brushes } from "./brushes.mjs";
import { swing } from "./brush-fx.mjs";
import { random } from "../../../../../src/vfxlib/textures.mjs";
const $ = (id) => document.getElementById(id),
  renderer = new T.WebGLRenderer({ canvas: $("view"), antialias: true }),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(38, 1, 0.1, 80);
scene.background = new T.Color(0x080e20);
scene.fog = new T.FogExp2(0x080e20, 0.045);
const composer = new EffectComposer(renderer),
  bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.21, 0.16, 0.68);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(bloom);
composer.addPass(new OutputPass());
const set = makeBrushSet(),
  fx = swing(set);
scene.add(fx.group);
const rng = random(306),
  stars = new T.BufferGeometry();
stars.setAttribute(
  "position",
  new T.Float32BufferAttribute(
    Array.from({ length: 900 }, () => [
      (rng() - 0.5) * 32,
      rng() * 12 - 2,
      -rng() * 12,
    ]).flat(),
    3,
  ),
);
scene.add(
  new T.Points(stars, new T.PointsMaterial({ color: 0x58779a, size: 0.019 })),
);
for (let r of [2, 2.04, 3.8, 4, 5.6, 7, 9]) {
  const ring = new T.Mesh(
    new T.RingGeometry(r, r + 0.014, 160),
    new T.MeshBasicMaterial({ color: 0x214366, side: T.DoubleSide }),
  );
  ring.position.y = -1.95;
  ring.rotation.x = -Math.PI / 2;
  scene.add(ring);
}
const crystal = new T.Mesh(
  new T.OctahedronGeometry(0.43),
  new T.MeshStandardMaterial({
    color: 0x4582ba,
    flatShading: true,
    metalness: 0.3,
    roughness: 0.38,
  }),
);
crystal.scale.y = 2.25;
crystal.position.set(1.95, 0.43, 0.15);
crystal.rotation.y = 0.49;
scene.add(crystal, new T.HemisphereLight(0xc6eeff, 0x222868, 1.4));
const sun = new T.DirectionalLight(0x86dfff, 3);
sun.position.set(-4, 5, 1);
scene.add(sun);
let brush = "silk",
  t = 382,
  playing = false,
  last,
  raf,
  initial = true;
function draw() {
  const hit = $("state").value === "hit";
  const f = fx.seek(t, {
    brush,
    confirmed: hit,
    cancelled: $("state").value === "cancel",
    echo: $("echo").checked,
    burst: $("burst").checked,
    freeze: $("freeze").checked,
  });
  crystal.visible = $("state").value !== "miss";
  crystal.material.emissive
    .setRGB(1, 0.58, 0.19)
    .multiplyScalar(f.hit ? Math.max(0, 1 - (t - 300) / 135) : 0);
  camera.position.x = $("shake").checked ? f.kick : 0;
  bloom.enabled = $("glow").checked;
  composer.render();
  $("seek").value = t;
  $("time").value = Math.round(t) + " ms";
  [...$("tiles").children].forEach((el, i) =>
    el.classList.toggle("active", i === f.frame),
  );
  [...$("inks").children].forEach((el, i) =>
    el.classList.toggle("active", brushes[i] === brush),
  );
}
function stop(ms) {
  cancelAnimationFrame(raf);
  initial = false;
  playing = false;
  $("play").textContent = "Phát";
  t = Math.max(0, Math.min(800, ms));
  draw();
}
function loop(now) {
  if (!playing) return;
  t += (now - last) * Number($("speed").value);
  last = now;
  if (t >= 800) return stop(800);
  draw();
  raf = requestAnimationFrame(loop);
}
$("play").onclick = () => {
  if (playing) return stop(t);
  if (t >= 800 || initial) t = 0;
  initial = false;
  playing = true;
  last = performance.now();
  $("play").textContent = "Dừng";
  raf = requestAnimationFrame(loop);
};
$("seek").oninput = (e) => stop(+e.target.value);
$("back").onclick = () => stop(t - 1000 / 60);
$("next").onclick = () => stop(t + 1000 / 60);
document
  .querySelectorAll("select,input[type=checkbox]")
  .forEach((el) => (el.onchange = draw));
function button(parent, name) {
  const b = document.createElement("button"),
    c = document.createElement("canvas");
  b.append(c, name);
  $(parent).append(b);
  return [b, c];
}
brushes.forEach((name, i) => {
  const [b, c] = button("inks", ["Lụa", "Bút", "Lửa", "Mảnh"][i]);
  c.width = 320;
  c.height = 80;
  c.getContext("2d").drawImage(set.maps[name].image, 0, 0, 320, 80);
  b.onclick = () => {
    brush = name;
    $("tip").textContent = [
      "Lụa giữ một đường cong liền mạch. Quan sát vùng rỗng giữa thân và sợi sáng.",
      "Đầu bút xẻ nhánh tạo cảm giác khô và sắc. Kiểm tra độ rõ khi thu nhỏ.",
      "Các lưỡi lửa lệch nhịp tạo biên mềm. So sánh với nét Mảnh.",
      "Khoảng trống giữa các mảnh làm rõ hướng bay. Thử tắt vệt phụ.",
    ][i];
    draw();
  };
});
for (let i = 0; i < 8; i++) {
  const [b, c] = button("tiles", String(i + 1));
  c.width = c.height = 128;
  for (const name of ["rings", "cuts"])
    c.getContext("2d").drawImage(
      set.maps[name].image,
      (i % 4) * 256,
      Math.floor(i / 4) * 256,
      256,
      256,
      0,
      0,
      128,
      128,
    );
  b.onclick = () => {
    $("state").value = "hit";
    $("burst").checked = true;
    stop(301 + (i * 1000) / 30);
  };
}
function resize() {
  const w = $("view").clientWidth,
    h = $("view").clientHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.position.set(0, 0.05, Math.max(7.5, 13.6 / camera.aspect));
  camera.updateProjectionMatrix();
  draw();
}
window.onresize = resize;
resize();
$("inks").firstChild.click();
window.exportMasks = () =>
  Object.fromEntries(
    Object.entries(set.maps).map(([k, m]) => [k, m.image.toDataURL()]),
  );
