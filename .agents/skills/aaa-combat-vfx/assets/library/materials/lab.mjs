import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import manifest from "./manifest.json";
const $ = (id) => document.getElementById(id),
  canvas = document.querySelector("canvas");
const renderer = new T.WebGLRenderer({ canvas, antialias: true });
renderer.info.autoReset = false;
const lessons = [
  [
    "smear sweep spatialSweep trail",
    "Kiếm · So đường lưỡi với phần đuôi khi đổi hướng. Lấy hai đầu vệt sau khi đã cập nhật tư thế vũ khí.",
  ],
  [
    "spellIndicator ground sigil relicCracks arcaneCracks fireAftermath",
    "Mặt sân · Giữ mép cảnh báo rõ trên nền sáng và tối. Tách thời gian báo đòn khỏi vết nứt lưu lại sau va chạm.",
  ],
  [
    "beam projectile lightning electricArrow arcaneArrow",
    "Đạn và tia · Giữ trục chính rõ ở tốc độ thật. Tách tín hiệu bay khỏi sự kiện trúng đích.",
  ],
  [
    "impact burst particles arcaneContactSparks glow",
    "Va chạm · So lõi sáng với mảnh văng. Chỉ phát lớp trúng đích khi game xác nhận va chạm.",
  ],
  [
    "inkAura goldenChain darkchain goldenRipple",
    "Xích và mực · Giữ nhịp mắt xích khi thay đổi chiều dài. Tách vòng lan khỏi đường dẫn tới mục tiêu.",
  ],
  [
    "lensing distortion accretion vortex",
    "Xoáy và khúc xạ · Kiểm tra tâm, độ cong và phần che khuất. Giới hạn biến dạng bên trong hiệu ứng để giữ rõ vùng né.",
  ],
  [
    "aura shield healingWave healingSmoke",
    "Hồi phục và khiên · Nhìn từ cạnh và phía sau. Giữ mặt nhân vật và đường bao khiên tách biệt.",
  ],
  [
    "fire groundSmoke cloud",
    "Lửa và khói · So màu chân lửa với phần tan. Kiểm tra ranh giới khi cắt qua mặt đất và chi phí lớp trong suốt.",
  ],
  [
    "grass flowers painterly-vegetation",
    "Cỏ hoa · Ghim gốc, tăng biên độ gió về ngọn. Khi nhân bản nhiều cụm cần đo chi phí và kiểm tra nhịp lặp.",
  ],
  [
    "watercolor toon",
    "Vật liệu · So mảng sáng tối và vân màu khi xoay. Kiểm tra dưới ánh sáng game trước khi áp dụng lên đạo cụ.",
  ],
  [
    "pixel-outline",
    "Viền pixel · Mẫu dành cho vật thể cứng, đục. Kênh alpha chứa độ sáng. Tách khỏi nhân vật có xương, biểu cảm và lụa trong suốt.",
  ],
  [
    "oil-paint",
    "Sơn dầu · Thử trên cảnh HDR trước OutputPass. So độ rõ của cạnh và vệt cọ khi xoay máy. HUD được vẽ sau hiệu ứng.",
  ],
];
const assets = manifest.assets;
function lesson(a) {
  if (a.kind === "shader")
    return lessons.find(([ids]) =>
      ids.split(" ").includes(a.id.replace(/^custom-/, "")),
    )[1];
  if (a.animations.length)
    return (
      (a.id.includes("dragon") ? "Rồng · " : "Quái · ") +
      "Đổi động tác để xem điểm phát và thời điểm ra đòn. Sự kiện hoạt ảnh chỉ gợi ý thời điểm phát VFX."
    );
  if (a.id === "lightweight-sword")
    return "Kiếm nhẹ · Gốc ở đáy chuôi. Trục +X đi về mũi. Mẫu thử vệt kiếm dùng đoạn từ 0,65 đến 3 m theo trục này.";
  if (a.origin === "grip")
    return "Vũ khí · Gốc tại tay cầm. Đối chiếu hướng và chiều dài từng mẫu trước khi gắn vệt hoặc khiên.";
  if (a.category === "plants")
    return "Cây cỏ · Kiểm tra chân cây, chuyển động gió và độ phủ lá. Tránh che đường báo đòn của boss.";
  if (a.id === "scout-drone")
    return "Mục tiêu tập · Kiểm tra độ rõ của vệt đạn và điểm va chạm khi mục tiêu lơ lửng.";
  return "Đạo cụ · Gốc ở giữa đáy. Kiểm tra tiếp xúc với nền, kích thước và bảng màu trước khi đặt trong đấu trường.";
}
const labels = {
  creatures: "Sinh vật",
  plants: "Thực vật",
  nature: "Tự nhiên",
  building: "Kiến trúc",
  weapons: "Vũ khí",
  pickups: "Vật phẩm",
  "sci-fi": "Cơ giới",
  turrets: "Trụ",
};
const norm = (s) =>
  s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
let filter = "",
  selected,
  active,
  orbit,
  playing = true,
  busy = false,
  dirty = true,
  epoch = 0;
function list() {
  const q = norm($("search").value.trim());
  const nodes = [];
  for (const a of assets) {
    const label =
      lesson(a).split(" · ")[0] +
      (a.id === "sword"
        ? " kiếm"
        : a.id === "custom-fire"
          ? " lửa"
          : a.id.includes("shield")
            ? " khiên"
            : "");
    if (
      (filter && filter !== a.kind) ||
      !norm(
        [a.name, a.id, a.sourceEffect, label, labels[a.category]].join(" "),
      ).includes(q)
    )
      continue;
    const btn = document.createElement("button"),
      num = document.createElement("span");
    num.textContent = String(assets.indexOf(a) + 1).padStart(2, "0");
    btn.append(num, a.name.replace(/ shader$/i, ""));
    btn.classList.toggle("active", a === selected);
    btn.dataset.id = a.id;
    btn.onclick = () => select(a);
    nodes.push(btn);
  }
  $("list").replaceChildren(
    ...(nodes.length ? nodes : ["Không tìm thấy mẫu."]),
  );
}
for (const [kind, name] of [
  ["", "Tất cả"],
  ["shader", "Shader"],
  ["object", "Object"],
]) {
  const btn = document.createElement("button");
  btn.textContent =
    name + " " + assets.filter((a) => !kind || kind === a.kind).length;
  btn.classList.toggle("active", kind === filter);
  btn.onclick = () => {
    filter = kind;
    for (const b of $("filters").children)
      b.classList.toggle("active", b === btn);
    list();
  };
  $("filters").append(btn);
}
$("search").oninput = list;
function objectStudy(mod, oil) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(40, 1, 0.01, 500);
  scene.background = new T.Color(0x18212b);
  scene.add(new T.HemisphereLight(0xffffff, 0x9293ba, 1.7));
  const sun = new T.DirectionalLight(0xffeee0, 2.1);
  sun.position.set(4, 9, 5);
  scene.add(sun);
  const obj = mod.default();
  const unsubscribe = obj.onAnimationEvent?.((ev) => {
    $("event").textContent = ev.name + " · " + ev.time.toFixed(2) + " s";
  });
  scene.add(obj.group);
  obj.group.updateMatrixWorld(true);
  const box =
    obj.animationBounds?.clone() ??
    obj.modelBounds?.clone() ??
    new T.Box3().setFromObject(obj.group);
  const sphere = box.getBoundingSphere(new T.Sphere());
  const radius = sphere.radius,
    center = sphere.center;
  if (!(radius > 0 && Number.isFinite(radius)))
    throw Error("Phạm vi vật thể không hợp lệ");
  const composer = oil ? new EffectComposer(renderer) : null;
  const passes = oil
    ? [new RenderPass(scene, camera), oil.default(), new OutputPass()]
    : [];
  for (const pass of passes) composer.addPass(pass);
  camera.near = radius / 100;
  camera.far = radius * 100;
  const dir = new T.Vector3(0.52, 0.31, 1).normalize();
  function frame() {
    const fit = Math.atan(
      Math.tan(T.MathUtils.degToRad(20)) * Math.min(1, camera.aspect),
    );
    camera.position
      .copy(center)
      .addScaledVector(dir, (radius * 1.04) / Math.sin(fit));
    camera.lookAt(center);
  }
  frame();
  return {
    obj,
    camera,
    orbitTarget: center,
    resize(w, h) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      composer?.setSize(w, h);
      frame();
    },
    update(dt) {
      obj.update(dt);
    },
    render({ view }) {
      if (composer && view !== "before") composer.render(0);
      else renderer.render(scene, camera);
    },
    dispose() {
      unsubscribe?.();
      for (const pass of passes) pass.dispose();
      composer?.dispose();
      obj.group.removeFromParent();
      obj.dispose();
    },
  };
}
function resize() {
  if (!active) return;
  const w = $("stage").clientWidth,
    h = $("stage").clientHeight,
    ratio = Math.min(devicePixelRatio, 1.5, 1440 / w, 900 / h);
  const width = Math.max(1, Math.round(w * ratio)),
    height = Math.max(1, Math.round(h * ratio));
  renderer.setSize(width, height, false);
  active.resize(width, height, 1);
  orbit.target.copy(active.orbitTarget ?? new T.Vector3());
  orbit.update();
  orbit.saveState();
  dirty = true;
}
new ResizeObserver(resize).observe($("stage"));
function release() {
  orbit?.dispose();
  orbit = null;
  active?.dispose();
  active = null;
  renderer.setRenderTarget(null);
  renderer.setScissorTest(false);
}
// Transmission needs an opaque reference behind the cut. The demo owns these resources.
function addBackdrop(scene) {
  const pattern = document.createElement("canvas");
  pattern.width = pattern.height = 512;
  const ctx = pattern.getContext("2d");
  ctx.fillStyle = "#213449";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 512; i += 32) {
    ctx.fillStyle = i % 128 ? "#41647c" : "#73b9bd";
    ctx.fillRect(i, 0, 2, 512);
    ctx.fillRect(0, i, 512, 2);
  }
  ctx.strokeStyle = "#e6b678";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(256, 256, 103, 0, Math.PI * 2);
  ctx.stroke();
  const map = new T.CanvasTexture(pattern);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(6, 4);
  const wall = new T.Mesh(
    new T.PlaneGeometry(48, 32),
    new T.MeshBasicMaterial({ map, side: T.DoubleSide }),
  );
  wall.position.z = -4;
  scene.add(wall);
}
function fail(err) {
  console.error(err);
  $("status").textContent = String(err).slice(0, 140);
  playing = false;
  $("play").textContent = "Phát";
}
async function select(a) {
  const current = ++epoch;
  selected = a;
  list();
  $("status").textContent = "Đang tải…";
  busy = true;
  try {
    release();
    $("event").textContent = "";
    const m = await loaders[a.id]();
    if (current !== epoch) return;
    const demo =
      a.kind === "object"
        ? objectStudy(m)
        : a.id === "oil-paint"
          ? objectStudy(await loaders["watercolor-tree-v4"](), m)
          : await m.default(renderer);
    if (current !== epoch) {
      demo.dispose();
      return;
    }
    active = demo;
    $("grid").hidden = a.id !== "custom-distortion";
    $("grid").textContent = "Ẩn hiệu ứng";
    if (!$("grid").hidden) addBackdrop(demo.scene);
    const colorKey = ["color", "primary", "leafLightColor"].find(
      (k) => typeof m.defaultOptions?.[k] === "string",
    );
    $("tint").hidden = !colorKey;
    if (colorKey) {
      $("tint").value = m.defaultOptions[colorKey];
      $("tint").oninput = () => {
        (demo.obj ?? demo).setOptions({ [colorKey]: $("tint").value });
        dirty = true;
      };
    }
    orbit = new OrbitControls(demo.camera, canvas);
    orbit.enablePan = false;
    orbit.addEventListener("change", () => {
      dirty = true;
    });
    $("kind").textContent =
      a.kind === "shader"
        ? "SHADER  /  " + a.id
        : "OBJECT  /  " + labels[a.category] + "  /  " + a.origin;
    $("title").textContent = a.name;
    $("source").href = a.url;
    $("lesson").textContent = lesson(a);
    const anim = $("anim");
    anim.hidden = !a.animations?.length;
    anim.replaceChildren(
      ...(a.animations || []).map(
        (id) => new Option(id.replaceAll("_", " "), id),
      ),
    );
    if (demo.obj?.currentAnimation) anim.value = demo.obj.currentAnimation;
    $("view").hidden = a.kind !== "shader";
    $("view").value = "after";
    $("view").options[2].disabled = a.id === "oil-paint";
    $("view").options[0].textContent =
      a.id === "oil-paint" ? "Sơn dầu" : "Shader riêng";
    const sockets = Object.keys(demo.obj?.sockets ?? {});
    $("info").textContent = sockets.length
      ? "Điểm gắn · " + sockets.join(", ")
      : a.sourceEffect
        ? "Mẫu nguồn · " + a.sourceEffect + "  /  " + a.version
        : "Kéo để xoay · Cuộn để thu phóng";
    resize();
    draw(0);
  } catch (e) {
    if (current === epoch) fail(e);
  } finally {
    if (current === epoch) busy = false;
  }
}
function draw(dt) {
  renderer.info.reset();
  if (dt > 0) active.update(dt);
  active.render({ view: $("view").value });
  $("status").textContent =
    renderer.info.render.calls +
    " lệnh vẽ · " +
    renderer.info.render.triangles.toLocaleString("vi-VN") +
    " tam giác";
  dirty = false;
}
$("view").onchange = () => {
  dirty = true;
};
$("anim").onchange = () => {
  $("event").textContent = "";
  active.obj.setAnimation($("anim").value, { fade: false });
  dirty = true;
};
$("play").onclick = () => {
  playing = !playing;
  $("play").textContent = playing ? "Dừng" : "Phát";
};
$("reset").onclick = () => {
  const name = $("anim").value;
  select(selected).then(() => {
    if (
      name &&
      active?.obj?.setAnimation &&
      selected.animations.includes(name)
    ) {
      $("anim").value = name;
      $("anim").onchange();
    }
  });
};
$("center").onclick = () => orbit?.reset();
$("grid").onclick = () => {
  const materials = active.pipeline.selectedMaterials;
  const visible = !materials[0].visible;
  for (const m of materials) m.visible = visible;
  $("grid").textContent = visible ? "Ẩn hiệu ứng" : "Hiện hiệu ứng";
  dirty = true;
};
let last = performance.now();
function tick(t) {
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  if (active && !busy && (playing || dirty)) {
    try {
      draw(playing ? dt * Number($("speed").value) : 0);
    } catch (e) {
      dirty = false;
      fail(e);
    }
  }
  requestAnimationFrame(tick);
}
window.addEventListener(
  "pagehide",
  () => {
    epoch++;
    release();
    renderer.dispose();
  },
  { once: true },
);
select(assets.find((a) => a.id === "pixel-outline"));
requestAnimationFrame(tick);
