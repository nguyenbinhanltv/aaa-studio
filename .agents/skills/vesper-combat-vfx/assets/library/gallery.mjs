import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { catalog, mount, shots } from "./collection.mjs";
const $ = (id) => document.getElementById(id),
  stage = document.querySelector("main");
const renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
stage.prepend(renderer.domElement);
renderer.info.autoReset = false;
const camera = new T.PerspectiveCamera(42, 1, 0.07, 1700),
  controls = new OrbitControls(camera, renderer.domElement);
const scene = new T.Scene(),
  grid = new T.GridHelper(48, 48, 0x334154, 0x182433);
scene.background = new T.Color(0x070b14);
scene.add(grid, new T.HemisphereLight(0xfff4e5, 0x547cbb, 1.3));
const light = new T.DirectionalLight(0xfff6e6, 2);
light.position.set(4, 7, 3);
scene.add(light);
grid.position.y = -0.04;
const list = Object.keys(shots).filter((id) =>
  catalog.some((a) => a.id === id),
);
let active,
  t = 0,
  duration = 1,
  playing = false,
  last = 0,
  lock = false;
function draw() {
  if (!active || lock) return;
  grid.visible = $("grid").checked;
  renderer.info.reset();
  if (active.entry.id === "stellar-explosion") {
    const k = 1 - T.MathUtils.smoothstep(t, 6.82, 7.22);
    active.fx.group.position.set(124 * 0.018 * k, -0.12 * k, -198 * 0.018 * k);
  }
  active.draw(renderer, camera, t);
  $("time").value = t;
  $("clock").textContent = t.toFixed(2) + " / " + duration.toFixed(2) + " s";
  $("info").textContent =
    active.entry.name + "  ·  " + renderer.info.render.calls + " lượt vẽ";
}
function home() {
  active.fx.group.scale.setScalar(
    active.entry.id === "stellar-explosion" ? 0.018 : 1,
  );
  const [, h, r, , yaw = 0.44, pitch = 0.28] = shots[active.entry.id];
  controls.target.set(0, h, 0);
  camera.position
    .setFromSphericalCoords(
      r / Math.min(1, camera.aspect),
      Math.PI / 2 - pitch,
      yaw,
    )
    .add(controls.target);
  controls.update();
}
function resize() {
  const w = stage.clientWidth,
    h = stage.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (active) {
    home();
    draw();
  }
}
function play(v) {
  playing = v;
  last = performance.now();
  $("play").textContent = v ? "Dừng" : "Phát";
}
function select(id) {
  play(false);
  lock = true;
  active?.dispose();
  active = mount(id, scene);
  const { entry, fx } = active;
  duration = fx.duration || entry.seconds;
  t = shots[id][3];
  $("time").max = duration;
  $("source").href = entry.page;
  document.querySelector("h1").textContent = shots[id][0];
  $("meta").textContent =
    "VFX　 /　" +
    String(list.indexOf(id) + 1).padStart(2, "0") +
    "　·　" +
    list.length;
  for (const b of document.querySelectorAll("nav button"))
    b.classList.toggle("active", b.id === id);
  home();
  lock = false;
  draw();
}
for (const [i, id] of list.entries()) {
  const b = document.createElement("button");
  b.id = id;
  b.innerHTML = "<i>" + String(i + 1).padStart(2, "0") + "</i>" + shots[id][0];
  b.onclick = () => select(id);
  document.querySelector("nav").append(b);
}
$("home").onclick = () => {
  home();
  draw();
};
$("play").onclick = () => {
  if (t >= duration) t = 0;
  play(!playing);
};
$("replay").onclick = () => {
  active.fx.reset();
  t = 0;
  play(true);
};
$("time").oninput = () => {
  play(false);
  t = Number($("time").value);
  draw();
};
$("mono").onchange = () =>
  (renderer.domElement.style.filter = $("mono").checked
    ? "grayscale(1)"
    : "none");
$("grid").onchange = draw;
controls.addEventListener("change", draw);
window.addEventListener("resize", resize);
resize();
select(list[0]);
function tick(now) {
  if (playing) {
    t += Math.max(0, now - last) * 0.001 * Number($("speed").value);
    if (t >= duration) {
      if ($("loop").checked) {
        t %= duration;
        active.fx.reset();
      } else {
        t = duration;
        play(false);
      }
    }
    draw();
  }
  last = now;
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
