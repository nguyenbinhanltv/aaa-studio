import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { paintBrush } from "../../../../../src/vfxlib/brushes.mjs";
import {
  recipes,
  adaptPalette,
  validate,
  budget,
  caster,
  horizon,
  element,
} from "./prism.mjs";
const $ = (id) => document.getElementById(id),
  r = new T.WebGLRenderer({ canvas: $("view"), antialias: true }),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(36, 1, 0.1, 80);
r.setPixelRatio(1.3);
r.toneMapping = T.ACESFilmicToneMapping;
r.info.autoReset = false;
const composer = new EffectComposer(r),
  bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.47, 0.22, 1.01);
for (let pass of [new RenderPass(scene, cam), bloom, new OutputPass()])
  composer.addPass(pass);
const pad = $("mask"),
  ctx = pad.getContext("2d"),
  mask = new T.CanvasTexture(pad),
  sky = horizon(),
  units = Array.from({ length: 7 }, (_, i) => caster(mask, i));
mask.flipY = false;
scene.add(sky, ...units.map((o) => o.group));
const layers = [true, true, true, true, true, true],
  saved = [],
  undo = [];
let field,
  p,
  ms = 1340,
  playing = false,
  first = true,
  raf,
  last,
  erase = false,
  prev;
function draw() {
  $("seek").max = Math.round(3000 / p.speed);
  const count = +$("count").value,
    q = budget(count, +$("limit").value),
    aspect = $("view").clientWidth / $("view").clientHeight,
    t = ms * 0.001;
  cam.aspect = aspect;
  cam.position.set(
    0,
    2.15,
    Math.max(count > 1 ? 10 : 8.05, (count > 1 ? 18.4 : 13.3) / aspect),
  );
  cam.lookAt(0, 1.68, 0);
  cam.updateProjectionMatrix();
  sky.seek(t, p, aspect, layers[5]);
  let active = 0;
  units.forEach((o, i) => {
    o.group.visible = i < count;
    if (!o.group.visible) return;
    const j = Math.ceil(i / 2),
      s = i % 2 ? 1 : -1;
    o.group.position.set(j * 1.61 * s, 0, -j * 0.79);
    o.group.scale.setScalar(i ? 0.54 : 1);
    o.seek(t - i * 0.035, p, field, q[i], layers, !i);
    const mesh = o.group.children[1];
    if (mesh.visible) active += mesh.geometry.instanceCount;
  });
  bloom.enabled = layers[1];
  r.info.reset();
  composer.render();
  $("seek").value = ms;
  $("time").value = Math.round(ms) + " ms";
  $("stats").value =
    active +
    " / " +
    $("limit").value +
    " hạt　·　" +
    r.info.render.calls +
    " lệnh vẽ　·　" +
    r.info.render.triangles +
    " △";
}
function stop() {
  first = false;
  playing = false;
  cancelAnimationFrame(raf);
  $("play").textContent = "Phát";
}
function tick(now) {
  ms = Math.min(+$("seek").max, ms + (now - last) * Number($("rate").value));
  last = now;
  draw();
  if (ms >= +$("seek").max) stop();
  else raf = requestAnimationFrame(tick);
}
$("play").onclick = () => {
  if (playing) return stop();
  if (first || ms >= +$("seek").max) ms = 0;
  playing = true;
  last = performance.now();
  $("play").textContent = "Dừng";
  raf = requestAnimationFrame(tick);
};
$("seek").oninput = (e) => {
  stop();
  ms = +e.target.value;
  draw();
};
$("count").onchange = $("limit").oninput = draw;
$("gray").onchange = () =>
  ($("view").style.filter = $("gray").checked ? "grayscale(1)" : "");
function button(parent, label, fn) {
  const b = document.createElement("button");
  b.textContent = label;
  b.onclick = fn;
  $(parent).append(b);
  return b;
}
function noise() {
  field?.dispose();
  field = element(p.seed);
  $("noise").getContext("2d").drawImage(field.image, 0, 0);
}
function paint(img) {
  ctx.clearRect(0, 0, 1024, 256);
  ctx.drawImage(img, 0, 0);
  mask.needsUpdate = true;
}
function choose(v, img) {
  p = validate(v);
  ms = Math.round(1340 / p.speed);
  undo.length = 0;
  for (let k of ["shape", "name", "tone", "edge", "emission", "speed"])
    $(k).value = p[k];
  paint(img || paintBrush(p.shape));
  noise();
  [...$("themes").children].forEach((b, i) =>
    b.setAttribute("aria-pressed", recipes[i].name === p.name),
  );
}
recipes.forEach((v) =>
  button("themes", v.name, () => {
    stop();
    first = true;
    ms = 1340;
    choose(v);
    $("shelf").value = "";
    draw();
  }),
);
[
  "61　Vệt chém",
  "64　Bloom HDR",
  "65　Tan biến",
  "66　Mảnh GPU",
  "67　Mạch sáng",
  "68　Đổi cảnh",
].forEach((label, i) => {
  const b = button("layers", label, () => {
    layers[i] = !layers[i];
    b.setAttribute("aria-pressed", layers[i]);
    draw();
  });
  b.setAttribute("aria-pressed", true);
});
for (let k of ["tone", "edge", "emission", "speed"])
  $(k).oninput = (e) => {
    if (k === "speed") ms = Math.round((ms * p.speed) / Number(e.target.value));
    p[k] = e.target.type === "color" ? e.target.value : +e.target.value;
    draw();
  };
$("roll").onclick = () => {
  p.seed = (p.seed % 255) + 1;
  noise();
  draw();
};
function remember() {
  undo.push(ctx.getImageData(0, 0, 1024, 256));
  if (undo.length > 5) undo.shift();
}
$("shape").onchange = () => {
  p.shape = $("shape").value;
  undo.length = 0;
  paint(paintBrush(p.shape));
  draw();
};
$("restore").onclick = () => {
  remember();
  paint(paintBrush(p.shape));
  draw();
};
$("undo").onclick = () => {
  let a = undo.pop();
  if (a) {
    ctx.putImageData(a, 0, 0);
    mask.needsUpdate = true;
    draw();
  }
};
$("erase").onclick = () =>
  $("erase").setAttribute("aria-pressed", (erase = !erase));
function stroke(e) {
  const box = pad.getBoundingClientRect(),
    x = ((e.clientX - box.left) * 1024) / box.width,
    y = ((e.clientY - box.top) * 256) / box.height;
  ctx.globalCompositeOperation = erase ? "destination-out" : "source-over";
  ctx.lineCap = "round";
  ctx.strokeStyle = "white";
  ctx.lineWidth = +$("size").value;
  ctx.beginPath();
  ctx.moveTo(...(prev || [x, y]));
  ctx.lineTo(x + 0.01, y);
  ctx.stroke();
  ctx.globalCompositeOperation = "source-over";
  prev = [x, y];
  mask.needsUpdate = true;
  draw();
}
pad.onpointerdown = (e) => {
  remember();
  pad.setPointerCapture(e.pointerId);
  prev = null;
  stroke(e);
};
pad.onpointermove = (e) => {
  if (pad.hasPointerCapture(e.pointerId)) stroke(e);
};
function save(name, url) {
  const a = document.createElement("a");
  a.download = name;
  a.href = url;
  a.click();
}
$("capture").onclick = () => {
  draw();
  save("scene.png", r.domElement.toDataURL());
};
$("ink").onclick = () => save("slash.png", pad.toDataURL());
$("texture").onclick = () => save("element.png", field.image.toDataURL());
$("upload").onclick = () => $("image").click();
$("image").onchange = async (e) => {
  try {
    const f = e.target.files[0];
    if (f.type !== "image/png") throw Error();
    const img = await createImageBitmap(f);
    try {
      if (img.width !== 1024 || img.height !== 256) throw Error();
      remember();
      paint(img);
      draw();
      $("msg").textContent = "Đã nạp mặt nạ PNG.";
    } finally {
      img.close();
    }
  } catch {
    $("msg").textContent = "Cần PNG 1024 × 256 có kênh alpha.";
  } finally {
    e.target.value = "";
  }
};
function snapshot() {
  return {
    p: validate({ ...p, name: $("name").value.trim() || p.name }),
    mask: pad.toDataURL(),
    layers: [...layers],
  };
}
function add(v) {
  if (saved.length >= 24) throw Error("Tối đa 24 bản.");
  saved.push(v);
  $("shelf").add(
    new Option(saved.length + " · " + v.p.name, String(saved.length - 1)),
  );
}
$("add").onclick = () => {
  try {
    add(snapshot());
    $("shelf").value = String(saved.length - 1);
    $("msg").textContent = "Đã giữ " + saved.length + " bản trong phiên.";
  } catch (e) {
    $("msg").textContent = e.message;
  }
};
async function decode(v) {
  const cfg = validate(v.p);
  if (
    !Array.isArray(v.layers) ||
    v.layers.length !== 6 ||
    v.layers.some((x) => typeof x !== "boolean") ||
    typeof v.mask !== "string" ||
    !v.mask.startsWith("data:image/png;base64,") ||
    v.mask.length > 1600000
  )
    throw Error();
  const img = new Image();
  img.src = v.mask;
  await img.decode();
  if (img.width !== 1024 || img.height !== 256) throw Error();
  return { cfg, img };
}
$("shelf").onchange = async () => {
  if ($("shelf").value === "") return;
  const v = saved[+$("shelf").value],
    { cfg, img } = await decode(v);
  choose(cfg, img);
  v.layers.forEach((on, i) => {
    layers[i] = on;
    $("layers").children[i].setAttribute("aria-pressed", on);
  });
  draw();
};
$("export").onclick = () => {
  const items = saved.length ? saved : [snapshot()];
  const url = URL.createObjectURL(
    new Blob([JSON.stringify({ version: 1, items })], {
      type: "application/json",
    }),
  );
  save("vesper-presets.json", url);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};
$("import").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  try {
    const file = e.target.files[0];
    if (file.size > 40000000) throw Error();
    const doc = JSON.parse(await file.text());
    if (doc.version === undefined) {
      const colors = adaptPalette(doc);
      p = { ...p, name: colors.name, tone: colors.tone, edge: colors.edge };
      for (let k of ["name", "tone", "edge"]) $(k).value = p[k];
      draw();
      $("msg").textContent = "Đã chuyển màu. Lưu bản để giữ thay đổi.";
      return;
    }
    if (
      doc.version !== 1 ||
      !Array.isArray(doc.items) ||
      !doc.items.length ||
      doc.items.length + saved.length > 24
    )
      throw Error();
    const incoming = [];
    for (let v of doc.items) {
      let { cfg } = await decode(v);
      incoming.push({ p: cfg, mask: v.mask, layers: v.layers });
    }
    const start = saved.length;
    incoming.forEach(add);
    $("shelf").value = String(start);
    await $("shelf").onchange();
    $("msg").textContent = "Đã nạp " + incoming.length + " bản.";
  } catch {
    $("msg").textContent = "Kiểm tra JSON và giới hạn 24 bản.";
  } finally {
    e.target.value = "";
  }
};
choose(recipes[0]);
window.onresize = () => {
  const w = $("view").clientWidth,
    h = $("view").clientHeight;
  if (!w || !h) return;
  r.setSize(w, h, false);
  composer.setSize(w, h);
  draw();
};
window.onresize();
