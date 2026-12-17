import * as T from "three";
import { createStudy } from "./brushes.js";
import { chapters, cues } from "./cues.js";
const $ = (id) => document.getElementById(id);
const seek = $("seek"),
  select = $("chapter");
const scene = new T.Scene(),
  cam = new T.OrthographicCamera(0, 1600, 0, 900, 1, 5000);
cam.position.z = 2000;
const renderer = new T.WebGLRenderer({
  canvas: $("fx"),
  alpha: false,
  preserveDrawingBuffer: true,
});
renderer.setSize(1280, 720, false);
const fx = createStudy(JSON.parse(TRACK_DATA));
scene.add(fx.mesh);

const step = 1 / 60,
  end = 5772 / 60;
for (const [s, name] of chapters) select.add(new Option(name, s));
let t = 19.48,
  playing = false,
  prev = 0,
  speed = 1;
function render(time) {
  t = Math.min(end, Math.max(0, time));
  const frame = Math.round(t * 60);
  fx.update(frame / 60);
  renderer.render(scene, cam);
  $("time").textContent = t.toFixed(3) + " s  ·  " + frame + " / 5772";
  seek.value = frame;
  select.value = chapters.filter((a) => a[0] <= t).at(-1)?.[0] ?? "";
}
function jump(time) {
  render(time);
}
function toggle() {
  playing = !playing;
  $("play").textContent = playing ? "Dừng" : "Phát";
  prev = performance.now();
}
function tick(now) {
  if (playing) {
    let next = t + Math.max(0, now - prev) * 0.001 * speed;
    render(next > end ? 13.8 : next);
  }
  prev = now;
  requestAnimationFrame(tick);
}
select.onchange = () => jump(+select.value);
seek.oninput = () => jump(+seek.value / 60);
$("play").onclick = toggle;
$("speed").onchange = (e) => {
  speed = +e.target.value;
};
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
window.testRin = { render, jump, cues, fx, renderer };
jump(t);
requestAnimationFrame(tick);
