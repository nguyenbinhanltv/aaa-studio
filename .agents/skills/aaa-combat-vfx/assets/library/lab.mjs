import { duel } from "./duel.mjs";
import * as T from "three";
import { textures, random } from "./textures.mjs";
import { energy } from "./shaders.mjs";
import { ribbon } from "./slash.mjs";
import { particles } from "./particles.mjs";
import { impact } from "./impact.mjs";
import { cinematic } from "./cinematic.mjs";
const $ = (id) => document.getElementById(id);
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.info.autoReset = false;
document.querySelector("main").prepend(renderer.domElement);
const target = new T.WebGLRenderTarget(1, 1, {
  type: renderer.extensions.has("EXT_color_buffer_float")
    ? T.HalfFloatType
    : T.UnsignedByteType,
});
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(40, 1, 0.1, 40);
scene.background = new T.Color(0x060c19);
const tex = textures(),
  post = cinematic(),
  cut = ribbon(tex),
  hit = impact(tex),
  dust = particles({ mode: "vortex", count: 260, color: 0x36bdff }),
  core = new T.Mesh(new T.OctahedronGeometry(1, 0), energy(tex));
core.scale.set(0.58, 1.18, 0.58);
const showcase = duel(tex);
const tilt = new T.Group();
tilt.rotation.set(1.08, 0.1, 0.38);
tilt.add(cut.mesh);
scene.add(tilt, hit.mesh, dust.mesh, core);
const rng = random(),
  stars = new T.BufferGeometry();
stars.setAttribute(
  "position",
  new T.Float32BufferAttribute(
    Array.from({ length: 1800 }, (_, i) =>
      i % 3 === 2 ? -1 - rng() * 6 : (rng() - 0.5) * 19,
    ),
    3,
  ),
);
scene.add(
  new T.Points(stars, new T.PointsMaterial({ size: 0.023, color: 0x6282a6 })),
);
const orbit = new T.Group();
for (const r of [1.72, 1.78, 2.55]) {
  const ring = new T.Mesh(
    new T.RingGeometry(r, r + 0.006, 192),
    new T.MeshBasicMaterial({ color: 0x375471, side: T.DoubleSide }),
  );
  orbit.add(ring);
}
const marks = new T.InstancedMesh(
  new T.OctahedronGeometry(1),
  new T.MeshBasicMaterial(),
  48,
);
orbit.add(marks);
for (let i = 0; i < 48; i++) {
  const a = (i * Math.PI) / 24,
    d = new T.Object3D();
  d.scale.setScalar(i % 6 ? 0.017 : 0.065);
  d.position.set(Math.cos(a) * 1.75, Math.sin(a) * 1.75, 0);
  d.updateMatrix();
  marks.setMatrixAt(i, d.matrix);
  marks.setColorAt(i, new T.Color(i % 6 ? 0x69b6c8 : 0xffce82));
}
orbit.rotation.set(0.42, 0.23, 0.2);
scene.add(orbit);
const on = {};
for (const [key, label] of Object.entries({
  energy: "Năng lượng",
  slash: "Vệt kiếm",
  dust: "Hạt nền",
  hit: "Va chạm",
  post: "Không gian",
})) {
  const l = document.createElement("label"),
    el = document.createElement("input");
  el.type = "checkbox";
  el.checked = true;
  el.id = key;
  l.append(el, " " + label);
  $("layers").append(l);
  on[key] = el;
}
let t = 0,
  playing = true,
  last = performance.now();
function resize() {
  const { clientWidth: w, clientHeight: h } = document.querySelector("main");
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(w, h, false);
  target.setSize(renderer.domElement.width, renderer.domElement.height);
  camera.aspect = w / h;
  camera.position.z = Math.max(8, 8.8 / camera.aspect);
  camera.updateProjectionMatrix();
}
resize();
window.addEventListener("resize", resize);
const smooth = T.MathUtils.smoothstep,
  point = new T.Vector3(),
  origin = new T.Vector2();
const angle = (s) => 0.1 + Math.min(0.3, s - 0.77) * 9.6 + 0.17;
function draw() {
  const mode = $("mode").value,
    cancel = mode === "cancel" && t >= 0.61,
    age = t - 0.77,
    confirmed = mode === "hit" && on.hit.checked;
  const charge =
    smooth(t, 0, 0.45) *
    (1 - smooth(t, 1.25, 2.15)) *
    (mode === "cancel" ? 1 - smooth(t, 0.61, 0.89) : 1);
  const duelMode = $("scene").value === "duel";
  $("variant").hidden = duelMode;
  if (duelMode) {
    showcase.render(renderer, target, post, camera, t, mode, on);
  } else {
    core.rotation.set(0.14, t * 1.9, 0.12);
    core.visible = on.energy.checked;
    core.material.uniforms.cut.value = 0.84 - charge * 0.99;
    core.material.uniforms.age.value = t;
    dust.mesh.material.uniforms.kind.value = Number($("variant").value);
    dust.seek(t - 0.09);
    dust.mesh.visible &&= on.dust.checked && !cancel;
    cut.mesh.visible = on.slash.checked && !cancel && t > 0.45 && t < 1.4;
    if (cut.mesh.visible) {
      cut.arc(angle(t), 0.1 + 4.35 * smooth(t, 0.45, 0.81), 2.47, 0.79);
      cut.mesh.material.uniforms.age.value = t;
      cut.mesh.material.uniforms.gain.value = 1 - smooth(t, 1.04, 1.4);
    }
    hit.mesh.position
      .set(Math.cos(0.1) * 2.29, Math.sin(0.1) * 2.29, 0)
      .applyEuler(tilt.rotation);
    hit.seek(age, confirmed);
    renderer.info.reset();
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    point.copy(hit.mesh.position).project(camera);
    origin.set(point.x * 0.5 + 0.5, point.y * 0.5 + 0.5);
    post.render(
      renderer,
      target,
      on.post.checked ? charge : 0,
      on.post.checked && confirmed ? age : -1,
      origin,
    );
  }
  $("stats").textContent =
    renderer.info.render.calls +
    " DRAW CALLS · " +
    target.width +
    " × " +
    target.height;
  $("seek").value = Math.round(t * 1000);
  $("clock").value = t.toFixed(3) + " s";
}
function play(v) {
  playing = v;
  $("play").textContent = v ? "Tạm dừng" : "Tiếp tục";
  last = performance.now();
}
$("play").onclick = () => play(!playing);
$("reset").onclick = () => {
  t = 0;
  play(true);
};
$("seek").oninput = () => {
  play(false);
  t = Number($("seek").value) / 1000;
  draw();
};
$("scene").onchange = () => {
  const duelMode = $("scene").value === "duel";
  document.querySelector("h1").textContent = duelMode
    ? "Nhật thực"
    : "Quỹ đạo lam";
  on.energy.parentElement.lastChild.textContent = duelMode
    ? "Vòng ấn"
    : "Năng lượng";
  draw();
};
$("scene").onchange();
$("variant").onchange = $("layers").onchange = $("mode").onchange = draw;
window.addEventListener("resize", draw);
function tick(now) {
  if (playing) {
    t = (t + Math.max(0, now - last) * 0.001 * Number($("speed").value)) % 2.2;
    draw();
  }
  last = now;
  requestAnimationFrame(tick);
}
draw();
requestAnimationFrame(tick);
