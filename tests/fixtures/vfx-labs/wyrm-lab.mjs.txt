import * as T from "three";
import { shrine } from "./wyrm-stage.mjs";
import { levels } from "./wyrm-art.mjs";
const $ = (id) => document.getElementById(id),
  r = new T.WebGLRenderer({ canvas: $("view"), antialias: true }),
  camera = new T.PerspectiveCamera(36, 1, 0.1, 80),
  scene = new T.Scene(),
  fx = shrine();
const light = new T.DirectionalLight(0xffdfad, 2.4);
light.position.set(3, 6, 4);
scene.add(fx.root, light, new T.HemisphereLight(0xe3ffff, 0x7393cf, 1.6));
let t = 2320,
  last,
  playing = false,
  first = true,
  raf,
  idx = 0;
const layers = [true, true, true, true, true, false, true, true],
  canvas = fx.map.image,
  ctx = canvas.getContext("2d"),
  pad = $("pad"),
  brush = pad.getContext("2d"),
  original = ctx.getImageData(0, 0, 768, 128);
$("lock").checked = matchMedia("(prefers-reduced-motion: reduce)").matches;
function draw() {
  const q = fx.seek(t / 1000, {
    camera,
    aspect: $("view").clientWidth / $("view").clientHeight,
    layers,
    hit: $("hit").checked,
    motion: !$("lock").checked,
    quality: $("quality").value,
  });
  r.render(scene, camera);
  $("seek").value = t;
  $("clock").value = Math.round(t) + " ms";
  $("stats").value =
    r.domElement.width +
    " × " +
    r.domElement.height +
    " · " +
    r.info.render.calls +
    " calls · " +
    r.info.render.triangles +
    " △";
  if (q.frame >= 0 && idx !== q.frame) {
    idx = q.frame;
    preview();
  }
}
function stop() {
  first = false;
  playing = false;
  cancelAnimationFrame(raf);
  $("play").textContent = "Phát";
}
function loop(now) {
  t = Math.min(4000, t + (now - last) * Number($("speed").value));
  last = now;
  draw();
  if (t === 4000) stop();
  else raf = requestAnimationFrame(loop);
}
$("play").onclick = () => {
  if (playing) return stop();
  if (first || t === 4000) t = 0;
  playing = true;
  last = performance.now();
  $("play").textContent = "Dừng";
  raf = requestAnimationFrame(loop);
};
$("seek").oninput = (e) => {
  stop();
  t = +e.target.value;
  draw();
};
$("lock").onchange = $("hit").onchange = draw;
const hints = [
  "Tua 1.760–2.910 ms để so thân nét, mép sáng và sợi vàng.",
  "Mỗi ô giữ trong 1/12 giây. Bật Trúng đòn để xem.",
  "Thử đổi nguồn vân và đường cong ở mục 39.",
  "Quan sát đường cong của thân, sừng và râu ở 1.900 ms.",
  "So nền núi tại 900 và 1.600 ms.",
  "Tia ở rìa màn hình chỉ xuất hiện khi trúng đòn trong 140 ms đầu.",
  "Đổi màu lõi ở mục 39 rồi xem áo lúc 1.700 ms. Cần bật lớp 33.",
  "Tắt để giữ các lớp chính ở tư thế mở và khóa máy.",
];
[
  "Vệt chém",
  "Vẽ từng khung",
  "Lõi năng lượng",
  "Linh long",
  "Đổi cảnh",
  "Tia va chạm",
  "Ánh lên áo",
  "Biên đạo",
].forEach((name, i) => {
  const b = document.createElement("button");
  b.textContent = 31 + i + "　" + name;
  b.setAttribute("aria-pressed", layers[i]);
  b.onclick = () => {
    layers[i] = !layers[i];
    b.setAttribute("aria-pressed", layers[i]);
    $("hint").textContent = hints[i];
    draw();
  };
  $("layers").append(b);
});
function pick(i) {
  stop();
  idx = i;
  t = 2251 + (i * 1000) / 12;
  $("hit").checked = true;
  if (!layers[1]) $("layers").children[1].click();
  preview();
  draw();
}
for (let i = 0; i < 6; i++) {
  let b = document.createElement("button"),
    c = document.createElement("canvas");
  c.width = c.height = 64;
  b.append(c, String(i + 1));
  b.onclick = () => pick(i);
  $("tiles").append(b);
}
function preview() {
  brush.clearRect(0, 0, 128, 128);
  if (idx && $("onion").checked) {
    brush.globalAlpha = 0.21;
    brush.drawImage(canvas, 128 * (idx - 1), 0, 128, 128, 0, 0, 128, 128);
    brush.globalAlpha = 1;
  }
  brush.drawImage(canvas, 128 * idx, 0, 128, 128, 0, 0, 128, 128);
  [...$("tiles").children].forEach((b, i) => {
    b.setAttribute("aria-pressed", idx === i);
    let c = b.firstChild.getContext("2d");
    c.clearRect(0, 0, 64, 64);
    c.drawImage(canvas, 128 * i, 0, 128, 128, 0, 0, 64, 64);
  });
}
$("onion").onchange = preview;
let prev,
  erase = false;
$("erase").onclick = () =>
  $("erase").setAttribute("aria-pressed", (erase = !erase));
function paint(e) {
  const rect = pad.getBoundingClientRect(),
    x = ((e.clientX - rect.left) * 128) / rect.width,
    y = ((e.clientY - rect.top) * 128) / rect.height;
  ctx.save();
  ctx.translate(idx * 128, 0);
  ctx.beginPath();
  ctx.rect(0, 0, 128, 128);
  ctx.clip();
  ctx.globalCompositeOperation = erase ? "destination-out" : "source-over";
  ctx.lineWidth = erase ? 11 : 4;
  ctx.lineCap = "round";
  ctx.strokeStyle = "white";
  ctx.beginPath();
  ctx.moveTo(...(prev || [x, y]));
  ctx.lineTo(x + 0.01, y);
  ctx.stroke();
  ctx.restore();
  prev = [x, y];
  fx.map.needsUpdate = true;
  preview();
  draw();
}
pad.onpointerdown = (e) => {
  pick(idx);
  pad.setPointerCapture(e.pointerId);
  prev = null;
  paint(e);
};
pad.onpointermove = (e) => {
  if (pad.hasPointerCapture(e.pointerId)) paint(e);
};
$("reset").onclick = () => {
  ctx.putImageData(original, 0, 0, 128 * idx, 0, 128, 128);
  fx.map.needsUpdate = true;
  preview();
  draw();
};
function graph() {
  return {
    source: $("source").value,
    second: $("second").value,
    blend: $("blend").value,
    curve: $("curve").value,
    color: $("hue").value,
    power: +$("power").value,
  };
}
for (let id of ["source", "second", "blend", "curve", "hue", "power"])
  $(id).oninput = () => {
    fx.change(graph());
    draw();
  };
function download(name, url) {
  let a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}
$("save").onclick = () =>
  download(
    "core.json",
    "data:application/json;charset=utf-8," +
      encodeURIComponent(JSON.stringify(graph())),
  );
$("png").onclick = () => download("strike.png", canvas.toDataURL());
$("load").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  try {
    const v = JSON.parse(await e.target.files[0].text());
    fx.change(v);
    $("source").value = v.source;
    $("blend").value = v.blend;
    $("second").value = v.second;
    $("curve").value = v.curve;
    $("hue").value = v.color;
    $("power").value = v.power;
    draw();
  } catch {
    $("hint").textContent = "Tệp vật liệu không hợp lệ.";
  } finally {
    e.target.value = "";
  }
};
$("quality").onchange = window.onresize = () => {
  r.setPixelRatio(levels[$("quality").value][0]);
  r.setSize($("view").clientWidth, $("view").clientHeight, false);
  draw();
};
preview();
window.onresize();
