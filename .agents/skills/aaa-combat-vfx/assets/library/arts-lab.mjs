import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { textures, random } from "../../../../../src/vfxlib/textures.mjs";
import { cast, packs, spells } from "./arts.mjs";
const $ = (q) => document.querySelector(q);
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.info.autoReset = false;
$("main").prepend(renderer.domElement);
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(40, 1, 0.05, 100),
  controls = new OrbitControls(camera, renderer.domElement);
const tex = textures(),
  rng = random(20);
scene.background = new T.Color(0x070914);
const points = new T.BufferGeometry();
points.setAttribute(
  "position",
  new T.Float32BufferAttribute(
    Array.from({ length: 3600 }, (_, i) =>
      i % 3 === 2 ? -4 - rng() * 5 : (rng() - 0.5) * 25,
    ),
    3,
  ),
);
scene.add(
  new T.Points(points, new T.PointsMaterial({ size: 0.022, color: 0x4881a2 })),
);
const composer = new EffectComposer(
  renderer,
  new T.WebGLRenderTarget(1, 1, {
    type: renderer.extensions.has("EXT_color_buffer_float")
      ? T.HalfFloatType
      : T.UnsignedByteType,
  }),
);
const bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.57, 0.26, 0.68);
const lens = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    center: { value: new T.Vector2() },
    aspect: { value: 1 },
    power: { value: 0 },
    cinema: { value: 0 },
    slit: { value: 0 },
  },
  vertexShader:
    "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader: `uniform sampler2D tDiffuse;uniform vec2 center;uniform float aspect,power,cinema,slit;varying vec2 v;
 void main(){
 vec2 q=(v-center)*vec2(aspect,1.);
 vec2 axis=vec2(.89,-.455);
 float r=mix(length(q),length(vec2(dot(q,axis)*2.4,dot(q,vec2(-axis.y,axis.x)))),slit);
 float falloff=exp(-abs(r-.18)*19.)*smoothstep(.05,.17,r);
 vec2 bent=(q*.21+vec2(-q.y,q.x)*.14)*power*falloff/vec2(aspect,1.);
 vec3 c=texture2D(tDiffuse,clamp(v-bent,.001,.999)).rgb;
 float shade=smoothstep(0.,.025,min(v.y,1.-v.y)-cinema*.043);
 gl_FragColor=vec4(c*mix(1.,shade,cinema),1.);
 }`,
});
const projected = new T.Vector3();
composer.addPass(new RenderPass(scene, camera));
composer.addPass(lens);
composer.addPass(bloom);
composer.addPass(new OutputPass());
let instance,
  t,
  playing = false,
  last = 0,
  id;
function draw() {
  if (!instance) return;
  const mode = $("#mode").value;
  const push = instance.seek(t, {
    confirmed: mode === "hit",
    cancelAt: mode === "cancel" ? instance.contact * 0.72 : Infinity,
  });
  camera.fov = 40 - push * 5;
  camera.updateProjectionMatrix();
  scene.background
    .setHex(0x070914)
    .lerp(new T.Color(spells[id][1]), 0.036 * push);
  camera.updateMatrixWorld();
  projected.set(0, 0.38, -1.1).project(camera);
  lens.uniforms.center.value.set(
    0.5 + 0.5 * projected.x,
    0.5 + 0.5 * projected.y,
  );
  lens.uniforms.aspect.value = camera.aspect;
  lens.uniforms.cinema.value = push;
  lens.uniforms.slit.value = id === "rift" ? 1 : 0;
  lens.uniforms.power.value =
    instance.group.visible && (id === "void" || id === "rift")
      ? instance.group.children[0].scale.x
      : 0;
  lens.enabled = push > 0 || lens.uniforms.power.value > 0;
  renderer.info.reset();
  bloom.enabled = $("#bloom").checked;
  composer.render(0);
  $("#time").value = t;
  $("output").textContent =
    t.toFixed(2) + " / " + instance.duration.toFixed(2) + " s";
  $("#stats").textContent =
    renderer.info.render.calls +
    " lượt vẽ　·　Kéo để xoay　/　Cuộn để thu phóng";
}
function home() {
  camera.position.set(0, 1.48, 11.3 / Math.min(1, camera.aspect));
  controls.target.set(0, 0, 0);
  controls.update();
  draw();
}
function resize() {
  const { clientWidth: w, clientHeight: h } = $("main");
  const ratio = Math.min(devicePixelRatio, 1.4);
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  composer.setPixelRatio(ratio);
  composer.setSize(w, h);
  camera.aspect = w / h;
  home();
}
function play(v) {
  playing = v;
  last = performance.now();
  $("#play").textContent = v ? "Dừng" : "Phát";
}
function select(key) {
  play(false);
  instance?.dispose();
  id = key;
  instance = cast(id, tex);
  scene.add(instance.group);
  const [name, color, contact, duration, initial] = spells[id];
  t = initial;
  $("#time").max = duration;
  $("h1").textContent = name;
  document.body.style.setProperty(
    "--c",
    "#" + color.toString(16).padStart(6, "0"),
  );
  document.body.style.setProperty("--hit", (100 * contact) / duration + "%");
  document
    .querySelectorAll("nav button")
    .forEach((b) => b.classList.toggle("active", b.id === id));
  home();
}
for (const [i, [title, items]] of packs.entries()) {
  const btn = document.createElement("button");
  btn.textContent = "0" + (i + 1) + "　" + title;
  btn.onclick = () => {
    document
      .querySelectorAll("aside button")
      .forEach((b) => b.classList.toggle("active", b === btn));
    $("nav").replaceChildren();
    for (const [key, [label]] of Object.entries(items)) {
      const b = document.createElement("button");
      b.id = key;
      b.textContent = label;
      b.onclick = () => select(key);
      $("nav").append(b);
    }
    select(Object.keys(items)[0]);
  };
  $("aside").append(btn);
}
$("#mode").onchange = $("#bloom").onchange = draw;
$("#time").oninput = () => {
  play(false);
  t = Number($("#time").value);
  draw();
};
$("#play").onclick = () => play(!playing);
$("#again").onclick = () => {
  t = 0;
  play(true);
};
$("#contact").onclick = () => {
  play(false);
  t = instance.contact;
  draw();
};
$("#home").onclick = home;
controls.addEventListener("change", draw);
window.addEventListener("resize", resize);
resize();
$("aside button").click();
function tick(now) {
  if (playing) {
    t =
      (t + Math.max(0, now - last) * 0.001 * Number($("#speed").value)) %
      instance.duration;
    draw();
  }
  last = now;
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
