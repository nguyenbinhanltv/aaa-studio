import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { library, validate, presets } from "./trinity-art.mjs";
import { signature } from "./trinity-stage.mjs";
import { random } from "../../../../../src/vfxlib/textures.mjs";
const $ = (id) => document.getElementById(id),
  r = new T.WebGLRenderer({ canvas: $("view") }),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(36, 1, 0.1, 80);
r.setPixelRatio(1.28);
r.toneMapping = T.ACESFilmicToneMapping;
r.info.autoReset = false;
const composer = new EffectComposer(r),
  bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.29, 0.25, 0.58);
for (const pass of [new RenderPass(scene, cam), bloom, new OutputPass()])
  composer.addPass(pass);
const sun = new T.DirectionalLight(0xffdfbf, 2.1);
sun.position.set(3, 6, 3);
scene.add(sun, new T.HemisphereLight(0xe3efff, 0xabb2ff, 1.55));
const rng = random(719),
  stars = new T.BufferGeometry();
stars.setAttribute(
  "position",
  new T.Float32BufferAttribute(
    Array.from({ length: 2000 }, () => [
      (rng() - 0.5) * 34,
      rng() * 12,
      -rng() * 12 - 3,
    ]).flat(),
    3,
  ),
);
scene.add(
  new T.Points(stars, new T.PointsMaterial({ color: 0xf9daae, size: 0.02 })),
);
const floor = new T.Mesh(
  new T.CircleGeometry(10, 96),
  new T.MeshStandardMaterial({
    color: 0x191b36,
    roughness: 0.45,
    metalness: 0.43,
  }),
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
for (let radius of [1.08, 1.21, 2.75, 2.8, 3.9, 5.7]) {
  const o = new T.Mesh(
    new T.RingGeometry(radius, radius + 0.012, 140),
    new T.MeshBasicMaterial({ color: 0xae8052 }),
  );
  o.rotation.x = -Math.PI / 2;
  o.position.y = 0.011;
  scene.add(o);
}
for (let radius of [0.68, 0.77, 2.12, 2.19]) {
  const o = new T.Mesh(
    new T.RingGeometry(radius, radius + 0.012, 160),
    new T.MeshBasicMaterial({ color: radius < 1 ? 0xf3c476 : 0x996245 }),
  );
  o.position.set(0, 2.27, -1.6);
  scene.add(o);
}
const kit = library(),
  configs = presets.map((p) => ({ ...p })),
  layers = [true, true, true, true, true],
  pad = $("pad"),
  brush = pad.getContext("2d");
const originals = {},
  history = {};
for (const [name, tex] of Object.entries(kit.maps)) {
  $("mask").add(
    new Option(
      {
        wing: "Cánh trên",
        tail: "Cánh dưới",
        petal: "Cánh sen",
        feather: "Lông vũ",
        flame: "Ngọn lửa",
        spark: "Tia sáng",
      }[name],
      name,
    ),
  );
  originals[name] = tex.image.getContext("2d").getImageData(0, 0, 512, 512);
  history[name] = [];
}
let t = 1.58,
  fx,
  index = 0,
  playing = false,
  first = true,
  raf,
  last,
  erase = false,
  prev,
  result = null;
$("lock").checked = matchMedia("(prefers-reduced-motion: reduce)").matches;
function render() {
  r.info.reset();
  const q = fx.seek(t, {
    camera: cam,
    aspect: $("view").clientWidth / $("view").clientHeight,
    hit: $("hit").checked,
    layers,
    locked: $("lock").checked,
  });
  composer.render();
  $("time").value =
    Math.round(t * 1000) +
    " ms · " +
    (q.age < 0 ? "Tụ lực" : q.age < 0.65 ? "Khai ấn" : "Tan biến");
  $("seek").value = t * 1000;
}
function stop() {
  playing = false;
  first = false;
  cancelAnimationFrame(raf);
  $("play").textContent = "Phát";
}
function tick(now) {
  t = Math.min(3.8, t + ((now - last) * Number($("speed").value)) / 1000);
  last = now;
  render();
  if (t >= 3.8) stop();
  else raf = requestAnimationFrame(tick);
}
$("play").onclick = () => {
  if (playing) return stop();
  if (first || t >= 3.8) t = 0;
  last = performance.now();
  playing = true;
  $("play").textContent = "Dừng";
  raf = requestAnimationFrame(tick);
};
$("seek").oninput = (e) => {
  stop();
  t = +e.target.value / 1000;
  render();
};
$("hit").onchange = $("lock").onchange = render;
$("gray").onchange = () =>
  ($("view").style.filter = $("gray").checked ? "grayscale(1)" : "");
$("bg").onchange = () => {
  scene.background = new T.Color($("bg").value);
  render();
};
function preview() {
  brush.clearRect(0, 0, 512, 512);
  brush.drawImage(kit.maps[$("mask").value].image, 0, 0);
}
function rebuild() {
  fx?.dispose();
  fx = signature(configs[index], kit);
  scene.add(fx.root);
  $("at").textContent = Math.round(configs[index].strike * 1000) + " ms";
}
function pick(i) {
  index = i;
  const p = configs[i];
  for (let k of ["tint", "accent", "strike", "spread"]) $(k).value = p[k];
  $("mask").value = ["wing", "petal", "feather"][i];
  preview();
  [...$("names").children].forEach((el, k) =>
    el.setAttribute("aria-pressed", i === k),
  );
  $("hint").textContent = [
    "Quan sát khoảng hở giữa hai tầng cánh và những đốm lửa bay lên.",
    "So viền cánh sen với các tinh thể mọc từ sàn. Quan sát đường sáng dưới chân.",
    "Tua đến 200 ms trước lúc chạm để xem nhánh sét hình thành.",
  ][i];
  t = p.strike + 0.26;
  rebuild();
}
presets.forEach((p, i) => {
  const b = document.createElement("button");
  b.textContent = p.title;
  b.onclick = () => {
    stop();
    pick(i);
    first = true;
    render();
  };
  $("names").append(b);
});
for (let k of ["tint", "accent", "spread", "strike"])
  $(k).oninput = () => {
    const p = configs[index];
    p[k] = k === "spread" || k === "strike" ? +$(k).value : $(k).value;
    rebuild();
    render();
  };
[
  "Dáng chính",
  "Hạt & nguyên tố",
  "Vết nứt",
  "Ánh sáng",
  "Góc máy",
  "Bloom",
].forEach((s, i) => {
  const b = document.createElement("button");
  b.textContent = s;
  b.setAttribute("aria-pressed", true);
  b.onclick = () => {
    let on = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", on);
    if (i === 5) bloom.enabled = on;
    else layers[i] = on;
    render();
  };
  $("layers").append(b);
});
$("mask").onchange = preview;
$("erase").onclick = () =>
  $("erase").setAttribute("aria-pressed", (erase = !erase));
function commit() {
  const tex = kit.maps[$("mask").value],
    c = tex.image.getContext("2d");
  c.clearRect(0, 0, 512, 512);
  c.drawImage(pad, 0, 0);
  tex.needsUpdate = true;
  render();
}
function remember() {
  const h = history[$("mask").value];
  h.push(brush.getImageData(0, 0, 512, 512));
  if (h.length > 5) h.shift();
}
function stroke(e) {
  const b = pad.getBoundingClientRect(),
    x = ((e.clientX - b.left) * 512) / b.width,
    y = ((e.clientY - b.top) * 512) / b.height;
  brush.globalCompositeOperation = erase ? "destination-out" : "source-over";
  brush.lineWidth = +$("size").value;
  brush.lineCap = "round";
  brush.strokeStyle = "rgb(" + Array(3).fill($("value").value).join(",") + ")";
  brush.beginPath();
  brush.moveTo(...(prev || [x, y]));
  brush.lineTo(x + 0.01, y);
  brush.stroke();
  brush.globalCompositeOperation = "source-over";
  prev = [x, y];
  commit();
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
$("undo").onclick = () => {
  const image = history[$("mask").value].pop();
  if (image) {
    brush.putImageData(image, 0, 0);
    commit();
  }
};
$("reset").onclick = () => {
  remember();
  brush.putImageData(originals[$("mask").value], 0, 0);
  commit();
};
$("import").onclick = () => $("asset").click();
$("asset").onchange = async (e) => {
  try {
    const file = e.target.files[0];
    if (file.type !== "image/png") throw Error();
    const image = await createImageBitmap(file);
    try {
      if (image.width !== 512 || image.height !== 512) throw Error();
      remember();
      brush.clearRect(0, 0, 512, 512);
      brush.drawImage(image, 0, 0);
      commit();
      $("stamp").textContent = "Đã nạp PNG.";
    } finally {
      image.close();
    }
  } catch {
    $("stamp").textContent = "Cần PNG 512 × 512.";
  } finally {
    e.target.value = "";
  }
};
function save(name, data) {
  const a = document.createElement("a");
  a.download = name;
  a.href =
    typeof data === "string"
      ? data
      : "data:application/json;charset=utf-8," +
        encodeURIComponent(JSON.stringify(data, null, 2));
  a.click();
}
$("png").onclick = () => save($("mask").value + ".png", pad.toDataURL());
$("save").onclick = () => save(configs[index].style + ".json", configs[index]);
$("load").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  try {
    const p = validate(JSON.parse(await e.target.files[0].text()));
    let k = presets.findIndex((x) => x.style === p.style);
    configs[k] = p;
    stop();
    pick(k);
    render();
  } catch {
    $("stamp").textContent = "Cấu hình không hợp lệ.";
  } finally {
    e.target.value = "";
  }
};
const gl = r.getContext();
function inspect(bench) {
  stop();
  const old = t,
    p = configs[index],
    samples = [],
    times = [],
    px = new Uint8Array(4);
  const info = {
    preset: { ...p },
    size: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    hit: $("hit").checked,
    locked: $("lock").checked,
    layers: [...layers, bloom.enabled],
    background: $("bg").value,
  };
  for (let k = 0; k < (bench ? 33 : 3); k++) {
    t = bench
      ? (3.8 * Math.max(0, k - 3)) / 29
      : [p.strike * 0.65, p.strike + 0.26, p.strike + 1.13][k];
    let start = performance.now();
    render();
    if (bench) {
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      if (k >= 3) times.push(performance.now() - start);
    } else {
      let [w, h] = info.size,
        a = new Uint8Array(w * h * 4),
        bright = 0,
        sum = 0;
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a);
      for (let j = 0; j < a.length; j += 4) {
        let l = 0.2126 * a[j] + 0.7152 * a[j + 1] + 0.0722 * a[j + 2];
        sum += l;
        if (l >= 245) bright++;
      }
      samples.push({
        ms: Math.round(t * 1000),
        mean: +(sum / (255 * w * h)).toFixed(4),
        brightPercent: +((100 * bright) / (w * h)).toFixed(3),
        draws: r.info.render.calls,
        triangles: r.info.render.triangles,
      });
    }
  }
  t = old;
  render();
  if (bench) {
    let sorted = [...times].sort((a, b) => a - b);
    result = {
      ...info,
      method: "render + synchronous readPixels, ms",
      median: (sorted[14] + sorted[15]) / 2,
      p95: sorted[28],
      times,
    };
    $("report").value =
      p.title +
      " · 30 khung gồm đọc GPU · trung vị " +
      result.median.toFixed(1) +
      " ms · p95 " +
      result.p95.toFixed(1) +
      " ms";
  } else {
    result = { ...info, samples };
    $("report").value =
      p.title +
      " · Tỉ lệ điểm sáng ≥ 245/255 · " +
      samples.map((s) => s.ms + " ms → " + s.brightPercent + "%").join("  /  ");
  }
}
$("review").onclick = () => inspect(false);
$("bench").onclick = () => inspect(true);
$("export").onclick = () => {
  if (!result) inspect(false);
  save(
    result.preset.style + (result.times ? "-timing.json" : "-review.json"),
    result,
  );
};
pick(0);
scene.background = new T.Color($("bg").value);
window.onresize = () => {
  const w = $("view").clientWidth,
    h = $("view").clientHeight;
  r.setSize(w, h, false);
  composer.setSize(w, h);
  render();
};
window.onresize();
