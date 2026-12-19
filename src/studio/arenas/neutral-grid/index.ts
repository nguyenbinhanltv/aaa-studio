// Studio v2 A1, arena 1: Lưới trung tính. The old studio backdrop (src/studio/stage.ts before A1): a seamless sweep, the
// matte floor disc with the subject's shadow, and now a grid on it drawn without lights (fine lines every 0.5 m, bold
// every 1 m). Light ground (#e6e8ec, the disc as it was) or dark (#1c1c1c): the switch changes uniforms, the floor's
// colour and the background texture only, so it links no program.
import * as T from "three";
import type { Arena, Ground } from "../index";

function sweep(stops: [number, string][]) {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 512;
  const g = c.getContext("2d")!,
    grad = g.createLinearGradient(0, 0, 0, 512);
  for (const [at, colour] of stops) grad.addColorStop(at, colour);
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 512);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

const GRID_VERTEX = /* glsl */ `
varying vec2 vXZ;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vXZ = world.xz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
// Anti-aliased lines from the screen-space size of a metre (fwidth), faded out towards the disc's rim.
const GRID_FRAGMENT = /* glsl */ `
uniform vec3 uLine;
uniform float uMinor;
uniform float uMajor;
uniform float uRadius;
uniform vec2 uCentre;
varying vec2 vXZ;
float lines(vec2 p, float step, float width) {
  vec2 d = abs(fract(p / step - 0.5) - 0.5) * step;
  vec2 w = fwidth(p) * width;
  vec2 a = 1.0 - smoothstep(w * 0.5, w * 1.5, d);
  return max(a.x, a.y);
}
void main() {
  float r = length(vXZ - uCentre);
  float fade = 1.0 - smoothstep(uRadius * 0.55, uRadius, r);
  float a = max(lines(vXZ, 0.5, 1.0) * uMinor, lines(vXZ, 1.0, 1.6) * uMajor) * fade;
  gl_FragColor = vec4(uLine, a);
}`;

const GROUNDS = {
  light: { floor: 0xe6e8ec, line: 0x8b919c, minor: 0.28, major: 0.55, shade: 0.22 },
  dark: { floor: 0x1c1c1c, line: 0x7d838d, minor: 0.22, major: 0.45, shade: 0.45 },
};

export function neutralGrid(scene: T.Scene): Arena & { setGround(g: "light" | "dark"): void } {
  const backgrounds = {
    light: sweep([
      [0, "#d9dde4"],
      [0.55, "#eceef1"],
      [1, "#c9ccd2"],
    ]),
    dark: sweep([
      [0, "#2a2b2e"],
      [0.55, "#1f2022"],
      [1, "#151516"],
    ]),
  };
  const root = new T.Group();
  root.name = "arena:neutral-grid";
  // A matte disc to stand on.
  const floorMaterial = new T.MeshStandardMaterial({ color: GROUNDS.light.floor, roughness: 0.92 });
  const floor = new T.Mesh(new T.CircleGeometry(7, 96), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const grid = new T.Mesh(
    new T.CircleGeometry(7, 96),
    new T.ShaderMaterial({
      name: "studio-grid",
      vertexShader: GRID_VERTEX,
      fragmentShader: GRID_FRAGMENT,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uLine: { value: new T.Color(GROUNDS.light.line) },
        uMinor: { value: GROUNDS.light.minor },
        uMajor: { value: GROUNDS.light.major },
        uRadius: { value: 7 },
        uCentre: { value: new T.Vector2() },
      },
    }),
  );
  grid.rotation.x = -Math.PI / 2;
  grid.position.y = 0.001;
  grid.renderOrder = 1;
  const shadeMaterial = new T.ShadowMaterial({ opacity: GROUNDS.light.shade });
  const shade = new T.Mesh(new T.CircleGeometry(7, 96), shadeMaterial);
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = 0.002;
  shade.receiveShadow = true;
  shade.renderOrder = 2;
  root.add(floor, grid, shade);
  root.visible = false;
  scene.add(root);

  let ground: "light" | "dark" = "light";
  let on = false;
  const u = (grid.material as T.ShaderMaterial).uniforms;
  function setGround(g: "light" | "dark") {
    ground = g;
    const s = GROUNDS[g];
    floorMaterial.color.set(s.floor);
    (u.uLine.value as T.Color).set(s.line);
    u.uMinor.value = s.minor;
    u.uMajor.value = s.major;
    shadeMaterial.opacity = s.shade;
    if (on) scene.background = backgrounds[g];
  }
  return {
    id: "neutral-grid",
    label: "Lưới trung tính",
    key: "1",
    root,
    lights: { fill: 0.9 },
    get ground(): Ground {
      return ground;
    },
    enter() {
      on = true;
      root.visible = true;
      scene.background = backgrounds[ground];
    },
    leave() {
      on = false;
      root.visible = false;
    },
    setGround,
  };
}
