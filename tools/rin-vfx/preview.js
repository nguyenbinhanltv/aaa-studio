import * as T from "three";
import { createEffects } from "./effects.js";
import { chapters, cues } from "./cues.js";
const $ = (id) => document.getElementById(id);
const ref = $("ref"),
  light = $("light"),
  stage = $("stage"),
  seek = $("seek"),
  select = $("chapter");
const scene = new T.Scene(),
  cam = new T.OrthographicCamera(0, 1600, 0, 900, 1, 5000);
cam.position.z = 2000;
const renderer = new T.WebGLRenderer({
  canvas: $("fx"),
  alpha: true,
  preserveDrawingBuffer: true,
});
renderer.setSize(1280, 720, false);
const fx = createEffects();
scene.add(fx.mesh);
const track = TRACK_DATA;
const step = 1 / 60,
  end = 5772 / 60;
for (const [s, name] of chapters) select.add(new Option(name, s));
let t = 19.48,
  playing = false,
  prev = 0,
  mode = 0;
function render(time) {
  t = Math.min(end, Math.max(0, time));
  const frame = Math.round(t * 60);
  const [x, y, energy] = track[frame];
  fx.update(t);
  // Small screen-space correction for motion between annotated accents.
  const w = Math.min(1, energy / 60);
  fx.mesh.position.set((x / 255 - 0.5) * 165 * w, (y / 255 - 0.5) * 76 * w, 0);
  renderer.render(scene, cam);
  $("time").textContent = t.toFixed(3) + " s  ·  " + frame + " / 5772";
  seek.value = frame;
  select.value = chapters.filter((a) => a[0] <= t).at(-1)?.[0] ?? "";
}
function jump(time) {
  render(time);
  for (const v of [ref, light]) v.currentTime = t;
}
function toggle() {
  playing = !playing;
  $("play").textContent = playing ? "Dừng" : "Phát";
  for (const v of [ref, light]) {
    if (playing) v.play().catch(() => {});
    else v.pause();
  }
}
function tick(now) {
  if (playing) {
    let next =
      ref.readyState >= 2 && !ref.paused
        ? ref.currentTime
        : t + (now - prev) * 0.001 * ref.playbackRate;
    if (next >= 92.36) {
      jump(13.8);
      next = t;
    }
    if (Math.abs(light.currentTime - next) > 0.065) light.currentTime = next;
    render(next);
  }
  prev = now;
  requestAnimationFrame(tick);
}
function show(m) {
  mode = m;
  stage.className = "mode" + m;
  $("label").textContent = [
    "Three.js + lớp sáng",
    "Three.js độc lập",
    "Lớp sáng tách từ video",
    "Nền sạch",
  ][m];
  document
    .querySelectorAll("[data-mode]")
    .forEach((b) => b.classList.toggle("on", +b.dataset.mode === m));
}
select.onchange = () => jump(+select.value);
seek.oninput = () => jump(+seek.value / 60);
$("play").onclick = toggle;
$("speed").onchange = (e) => {
  ref.playbackRate = light.playbackRate = +e.target.value;
};
$("solo").onclick = () => stage.classList.toggle("solo");
for (const b of document.querySelectorAll("[data-mode]"))
  b.onclick = () => show(+b.dataset.mode);
onkeydown = (e) => {
  if (e.target.tagName === "SELECT") return;
  if (e.code === "Space") {
    e.preventDefault();
    toggle();
  }
  if (["ArrowLeft", "ArrowRight"].includes(e.code)) {
    e.preventDefault();
    if (playing) toggle();
    jump(t + step * (e.code === "ArrowLeft" ? -1 : 1));
  }
};
for (const v of [ref, light]) {
  v.muted = true;
  v.onloadedmetadata = () => (v.currentTime = t);
}
window.testRin = { render, jump, show, cues, fx, renderer };
show(0);
jump(t);
requestAnimationFrame(tick);
