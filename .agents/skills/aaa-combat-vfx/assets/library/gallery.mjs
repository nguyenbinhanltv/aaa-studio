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
const views = {
  "comic-ink-arcs": [0, 4, 0.22],
  "impact-frame": [1.4, 7, 0.1],
  "impact-frame-2": [1.4, 7, 0.15],
  thunderstorm: [6, 38, 3],
  "rainbow-black-hole": [3, 26, 4],
  "arcane-arrow-rain": [4, 32, 3],
  "celestial-arrow-rain": [3, 26, 2],
  "starblade-cataclysm": [6, 46, 9],
  "energy-sword-wave": [1, 17, 0.5, 1.1],
  "interactive-ground-fog": [0, 27, 1.2],
  "sacred-relic-descent": [3, 19, 1.4],
  "anime-flame-shield": [2, 17, 1.3],
  "hellfire-pillar": [3, 26, 2],
};
for (const { id, name, seconds, category } of catalog) {
  const time = seconds >= 3 ? 1 : Math.min(0.5, seconds * 0.22);
  shots[id] ??= [
    name,
    ...(views[id] ??
      (id.startsWith("spell-indicator")
        ? [0, 16, 1.2, 0, 1.1]
        : [1, category === "beam" ? 13 : 11, time])),
  ];
}
const list = Object.keys(shots);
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
  active.fx.group?.scale.setScalar(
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
  scene.background.setHex(id === "comic-ink-arcs" ? 0xf8f2df : 0x070b14);
  if (id.startsWith("impact-frame")) $("loop").checked = false;
  active = mount(id, scene);
  const { entry, fx } = active;
  duration = fx.visualDuration || fx.duration || entry.seconds;
  t = Math.min(shots[id][3], duration * 0.9);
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
  const entry = catalog.find((a) => a.id === id);
  const index = document.createElement("i");
  index.textContent = String(i + 1).padStart(2, "0");
  b.append(index, shots[id][0]);
  b.dataset.search = [id, entry.name, shots[id][0], entry.category]
    .join(" ")
    .toLowerCase();
  b.title = entry.name + " · " + entry.category;
  b.dataset.category = entry.category;
  b.onclick = () => select(id);
  document.querySelector("nav").append(b);
}
const groups = {
  projectile: "Đạn",
  beam: "Tia",
  area: "Vùng",
  burst: "Bùng nổ",
  vortex: "Xoáy",
  smoke: "Khói",
  shield: "Khiên",
  portal: "Cổng",
  environment: "Môi trường",
  screen: "Màn hình",
};
for (const key of new Set(catalog.map((a) => a.category)))
  $("category").add(new Option(groups[key] ?? key, key));
$("category").onchange = $("search").oninput = () => {
  const query = $("search").value.trim().toLowerCase();
  const category = $("category").value;
  let count = 0;
  for (const b of document.querySelectorAll("nav button")) {
    b.hidden =
      !b.dataset.search.includes(query) ||
      (!!category && category !== b.dataset.category);
    if (!b.hidden) count++;
  }
  $("empty").hidden = count > 0;
};
$("home").onclick = () => {
  home();
  draw();
};
$("play").onclick = () => {
  if (t >= duration) t = 0;
  play(!playing);
};
$("replay").onclick = () => {
  active.reset();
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
        active.reset();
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
