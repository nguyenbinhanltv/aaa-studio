import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { catalog, validate } from "./koi-runtime.mjs";
import { tide } from "./koi-stage.mjs";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { random } from "../../../../../src/vfxlib/textures.mjs";
const $ = (id) => document.getElementById(id),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(36, 1, 0.1, 80),
  r = new T.WebGLRenderer({ canvas: $("view") });
r.setPixelRatio(1.35);
r.info.autoReset = false;
r.toneMapping = T.ACESFilmicToneMapping;
const fx = tide(),
  composer = new EffectComposer(r);
for (let p of [
  new RenderPass(scene, camera),
  fx.distort,
  new UnrealBloomPass(new T.Vector2(1, 1), 0.25, 0.25, 0.67),
  new OutputPass(),
])
  composer.addPass(p);
scene.background = new T.Color(0x060e24);
scene.fog = new T.FogExp2(0x113756, 0.038);
scene.add(fx.root, new T.HemisphereLight(0xffeedf, 0xa4b6ff, 1.55));
const sun = new T.DirectionalLight(0xffe5c3, 2.4);
sun.position.set(3, 7, 4);
scene.add(sun);
const rng = random(831),
  stars = new T.BufferGeometry();
stars.setAttribute(
  "position",
  new T.Float32BufferAttribute(
    Array.from({ length: 2400 }, () => [
      (rng() - 0.5) * 41,
      rng() * 12,
      -3 - rng() * 14,
    ]).flat(),
    3,
  ),
);
scene.add(
  new T.Points(stars, new T.PointsMaterial({ color: 0xffd3a1, size: 0.022 })),
);
const backdrop = [];
function solid(geo, color, x, y, z) {
  const o = new T.Mesh(geo, new T.MeshBasicMaterial({ color }));
  o.position.set(x, y, z);
  backdrop.push(o);
  return o;
}
solid(new T.CircleGeometry(26, 140), 0x081425, 0, 0, 0).rotation.x =
  -Math.PI / 2;
for (let radius of [1.31, 1.38, 2.9, 3, 4.7, 6.2])
  solid(
    new T.RingGeometry(radius, radius + 0.017, 150),
    0x357087,
    0,
    0.004,
    0,
  ).rotation.x = -Math.PI / 2;
for (let radius of [1.92, 1.99, 2.49])
  solid(
    new T.RingGeometry(radius, radius + 0.013, 180),
    0xc48746,
    -0.68,
    2.24,
    -2.7,
  );
for (let i = 0; i < 55; i++) {
  let x = rng() * 27 - 13.5,
    h = 0.72 + rng() * 3.3;
  solid(
    new T.ConeGeometry(rng() * 2 + 1, h, 5),
    0x091726,
    x,
    h / 2,
    -6 - rng() * 7,
  );
}
for (let i = 0; i < 29; i++) {
  const x = rng() * 18 - 9;
  if (Math.abs(x) < 3.35) continue;
  const y = 0.5 + 3.8 * rng(),
    z = -4.8 * rng();
  solid(new T.CylinderGeometry(0.055, 0.049, 0.135, 7), 0xff9743, x, y, z);
  solid(new T.ConeGeometry(0.096, 0.056, 6), 0x211625, x, y + 0.095, z);
}
const combined = backdrop.map((o) => {
  o.updateMatrix();
  const g = o.geometry.toNonIndexed();
  g.applyMatrix4(o.matrix);
  const c = o.material.color,
    colors = new T.BufferAttribute(
      new Float32Array(3 * g.attributes.position.count),
      3,
    );
  for (let i = 0; i < colors.count; i++) colors.setXYZ(i, c.r, c.g, c.b);
  g.setAttribute("color", colors);
  o.geometry.dispose();
  o.material.dispose();
  return g;
});
scene.add(
  new T.Mesh(
    mergeGeometries(combined),
    new T.MeshBasicMaterial({ vertexColors: true }),
  ),
);
combined.forEach((g) => g.dispose());
backdrop.length = combined.length = 0;
let ms = 1130,
  index = 0,
  mode = "hit",
  playing = false,
  first = true,
  last,
  raf;
const variants = catalog.map((p) => ({ ...p })),
  layers = [true, true, true, true, true, true];
if (matchMedia("(prefers-reduced-motion: reduce)").matches)
  layers[2] = layers[3] = false;
function draw() {
  r.info.reset();
  const q = fx.seek(ms / 1000, variants[index], {
    camera,
    aspect: $("view").clientWidth / $("view").clientHeight,
    mode,
    layers,
  });
  composer.render();
  $("time").value = Math.round(ms) + " ms";
  $("seek").value = ms;
  $("stat").value =
    "Va chạm " +
    q.active +
    "/3　·　" +
    r.info.render.calls +
    " lệnh vẽ　·　" +
    r.info.render.triangles +
    " △";
}
function stop() {
  playing = false;
  first = false;
  cancelAnimationFrame(raf);
  $("play").textContent = "Phát";
}
function loop(now) {
  ms = Math.min(2400, ms + (now - last) * Number($("speed").value));
  last = now;
  draw();
  if (ms >= 2400) stop();
  else raf = requestAnimationFrame(loop);
}
$("play").onclick = () => {
  if (playing) return stop();
  if (first || ms >= 2400) ms = 0;
  playing = true;
  last = performance.now();
  $("play").textContent = "Dừng";
  raf = requestAnimationFrame(loop);
};
function seek(t) {
  stop();
  ms = t;
  draw();
}
$("seek").oninput = (e) => seek(+e.target.value);
function button(id, text, fn) {
  let b = document.createElement("button");
  b.textContent = text;
  b.onclick = fn;
  $(id).append(b);
  return b;
}
function mark(id, index) {
  [...$(id).children].forEach((b, i) =>
    b.setAttribute("aria-pressed", i === index),
  );
}
["Trúng", "Trượt", "Hủy"].forEach((s, i) =>
  button("modes", s, () => {
    mode = ["hit", "miss", "cancel"][i];
    mark("modes", i);
    draw();
  }),
);
mark("modes", 0);
["Tụ lực", "Mở vệt", "Hủy đòn", "Chạm", "Hậu chấn", "Thu kiếm"].forEach(
  (s, i) =>
    button("marks", s, () => seek([330, 690, 830, 1060, 1150, 1760][i])),
);
[
  "52　Vệt kiếm",
  "54　Tia lửa",
  "55　Khúc xạ",
  "56　Máy quay",
  "57　Linh thú",
  "58　Biến đổi",
].forEach((s, i) => {
  let b = button("layers", s, () => {
    layers[i] = !layers[i];
    b.setAttribute("aria-pressed", layers[i]);
    draw();
  });
  b.setAttribute("aria-pressed", layers[i]);
});
const fields = ["tint", "edge", "history", "flow", "force"];
function choose(i) {
  index = i;
  mark("list", i);
  for (let k of fields) $(k).value = variants[i][k];
}
function icon(i) {
  const c = $("list").children[i].firstChild,
    b = c.getContext("2d"),
    p = variants[i];
  b.clearRect(0, 0, 156, 68);
  for (let j = 0; j < 5; j++) {
    b.strokeStyle = j === 0 ? p.edge : p.tint;
    b.lineWidth = j === 2 ? 10 : 2;
    b.beginPath();
    b.moveTo(3, 50 + j);
    b.quadraticCurveTo(
      83,
      52 + 25 * p.flow + j * 3,
      100 + p.history * 90,
      6 + j * 5,
    );
    b.stroke();
  }
}
variants.forEach((v, i) => {
  let b = button("list", v.name, () => {
      choose(i);
      draw();
    }),
    c = document.createElement("canvas");
  c.width = 156;
  c.height = 68;
  b.prepend(c);
  icon(i);
});
$("find").oninput = (e) =>
  [...$("list").children].forEach(
    (b, i) =>
      (b.hidden = !variants[i].name
        .toLowerCase()
        .includes(e.target.value.trim().toLowerCase())),
  );
for (let k of fields)
  $(k).oninput = (e) => {
    variants[index][k] =
      e.target.type === "color" ? e.target.value : +e.target.value;
    icon(index);
    draw();
  };
$("reset").onclick = () => {
  variants[index] = { ...catalog[index] };
  choose(index);
  icon(index);
  draw();
};
const pad = $("map"),
  ctx = pad.getContext("2d"),
  history = [];
ctx.drawImage(fx.map.image, 0, 0);
fx.map.image = pad;
let prev;
function remember() {
  history.push(ctx.getImageData(0, 0, 512, 128));
  if (history.length > 8) history.shift();
}
function refresh() {
  fx.map.needsUpdate = true;
  draw();
}
function xy(e) {
  const rect = pad.getBoundingClientRect();
  return [
    ((e.clientX - rect.left) * 512) / rect.width,
    ((e.clientY - rect.top) * 128) / rect.height,
  ];
}
pad.onpointerdown = (e) => {
  pad.setPointerCapture(e.pointerId);
  prev = xy(e);
  remember();
};
pad.onpointermove = (e) => {
  if (!pad.hasPointerCapture(e.pointerId)) return;
  let [x, y] = xy(e),
    dx = x - prev[0],
    dy = y - prev[1],
    d = Math.hypot(dx, dy);
  if (d < 0.1) return;
  ctx.strokeStyle =
    "rgb(" +
    Math.round(128 + (127 * dx) / d) +
    "," +
    Math.round(128 + (127 * dy) / d) +
    ",0)";
  ctx.lineCap = "round";
  ctx.lineWidth = +$("size").value;
  ctx.beginPath();
  ctx.moveTo(...prev);
  ctx.lineTo(x, y);
  ctx.stroke();
  prev = [x, y];
  refresh();
};
$("undo").onclick = () => {
  const a = history.pop();
  if (a) {
    ctx.putImageData(a, 0, 0);
    refresh();
  }
};
function save(name, url) {
  const a = document.createElement("a");
  a.download = name;
  a.href = url;
  a.click();
}
$("save").onclick = () =>
  save(
    variants[index].id + ".json",
    "data:application/json;charset=utf-8," +
      encodeURIComponent(JSON.stringify(variants[index])),
  );
$("png").onclick = () => save("flow.png", pad.toDataURL());
for (let [id, ext] of [
  ["load", ".json"],
  ["upload", ".png"],
])
  $(id).onclick = () => {
    $("file").accept = ext;
    $("file").click();
  };
$("file").onchange = async (e) => {
  try {
    let f = e.target.files[0];
    if (e.target.accept === ".json") {
      let v = validate(JSON.parse(await f.text())),
        i = variants.findIndex((x) => x.id === v.id);
      variants[i] = v;
      choose(i);
      icon(i);
    } else {
      const img = await createImageBitmap(f);
      try {
        if (img.width !== 512 || img.height !== 128 || f.type !== "image/png")
          throw Error();
        remember();
        ctx.clearRect(0, 0, 512, 128);
        ctx.drawImage(img, 0, 0);
      } finally {
        img.close();
      }
    }
    $("note").textContent = "Đã nạp " + f.name;
    refresh();
  } catch {
    $("note").textContent = "Cần preset hợp lệ hoặc PNG 512 × 128.";
  } finally {
    e.target.value = "";
  }
};
choose(0);
window.onresize = () => {
  const w = $("view").clientWidth,
    h = $("view").clientHeight;
  r.setSize(w, h, false);
  composer.setSize(w, h);
  draw();
};
window.onresize();
