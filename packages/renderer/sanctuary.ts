import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { noise, air, eclipse, phase2 } from "./sky";
const { sin, cos, PI } = Math,
  tau = 2 * PI;
let seed = 7103;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const range = (a: number, b: number) => a + (b - a) * rand();
export const clock = { value: 0 },
  occlusion = { value: 0 };
const v = new T.Vector3(),
  matrix = new T.Object3D();
function material(name: string, normalMap: T.Texture, weather: T.Texture) {
  const flame = name === "Flame",
    cloth = name === "Silk",
    orbit = name === "Orbit",
    bark = name === "Maple";
  const mat = new T.MeshStandardMaterial({
    vertexColors: !cloth,
    roughness: bark ? 0.95 : 0.71,
    side: cloth ? T.DoubleSide : T.FrontSide,
  });
  if (!cloth && !flame && !orbit && name !== "Shard") {
    mat.normalMap = normalMap;
    mat.normalScale.setScalar(bark ? 0.84 : 0.66);
    mat.roughnessMap = mat.aoMap = weather;
    mat.aoMapIntensity = 0.94;
  }
  mat.customProgramCacheKey = () =>
    bark || cloth || flame || orbit || name === "Spire" || name === "Shard"
      ? name
      : "Masonry";
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      time: clock,
      obstruction: occlusion,
      ecl: eclipse,
      ph2: phase2,
    });
    const common =
      "uniform float time; varying vec3 wp;varying vec3 wn; varying vec2 st;varying float id;\n";
    s.vertexShader =
      common +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 st=uv;id=float(gl_InstanceID);
 ${
   cloth
     ? `float u=1.-uv.y;
 transformed.z+=u*(sin(uv.y*6.+time*3.+id)*.15+.36+.075*sin(uv.x*11.+time*2.));
 transformed.x+=u*(.17+.36*sin(uv.y*5.-time*2.+id*1.7));`
     : ""
 }
 ${orbit || name === "Shard" ? `transformed.y+=sin(time*.47+id)*.014;` : ""}
 wp=(instanceMatrix*vec4(transformed,1.)).xyz;wn=normalize(mat3(instanceMatrix)*normal);`,
      );
    s.fragmentShader =
      common +
      "uniform float obstruction;\n" +
      noise +
      air +
      s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 if(wp.y>.06&&1./gl_FragCoord.w<obstruction)discard;
 float pits=noise2(st*35.);
 float wear=fb(st*1.7+wp.y*.15);
 float rim=pow(max(0.,1.-abs(dot(normalize(vViewPosition),normalize(vNormal)))),3.);
 float gilded=smoothstep(.12,.37,diffuseColor.r-diffuseColor.b)*smoothstep(.085,.26,diffuseColor.g);
 ${
   cloth
     ? `
 float edge=min(st.x,1.-st.x);
 float rip=noise2(vec2(st.x*27.,id))*.14+.025*noise2(st*132.);
 if(st.y<rip||noise2(st*86.)>.945&&st.y<.37)discard;
 float mark=abs(abs(st.x-.5)+abs(st.y-.64)*3.4-.28);
 diffuseColor.rgb=mix(vec3(.48,.013,.017),vec3(1.,.58,.19),max(1.-smoothstep(.012,.023,mark),1.-smoothstep(.018,.029,abs(edge-.068))));
 diffuseColor.rgb*=.64+.33*wear+.14*cos(st.x*21.+st.y*3.);`
     : bark
       ? `
 diffuseColor.rgb*=.38+fb(vec2(st.x*19.,st.y*2.)+wear*2.)*1.55;`
       : `
 float moss=smoothstep(.48,.72,wear)*smoothstep(.2,.74,wn.y)*(1.-gilded);
 diffuseColor.rgb*=.46+.87*wear+.2*pits;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.089,.105,.037),moss*.76);
 diffuseColor.rgb*=.91+.15*fract(id*.618);`
 }
 `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
 roughnessFactor=clamp(roughnessFactor+.19-.39*gilded+.14*(wear-.5),.24,.97);`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
 vec3 grit=vec3(dFdx(wear+.13*pits),dFdy(wear+.13*pits),0.);
 normal=normalize(normal-grit*.21);`,
        )
        .replace(
          "#include <opaque_fragment>",
          `
 outgoingLight+=vec3(.26,.156,.067)*rim*max(0.,normal.y+.33);
 ${
   flame
     ? "outgoingLight=vec3(4.9,1.72,.268)*(.87+.065*sin(time*5.+id)+.046*sin(time*11.+id*8.));"
     : orbit
       ? "outgoingLight+=vec3(1.26,.64,.24)*gilded;"
       : name === "Spire"
         ? "outgoingLight+=vec3(1.07,.41,.09)*gilded*(.7+.3*sin(time*1.9+wp.y));"
         : ""
 }
 #include <opaque_fragment>`,
        )
        .replace(
          "#include <fog_fragment>",
          `gl_FragColor.rgb=atmosphere(gl_FragColor.rgb,wp,${orbit ? "1.04" : "1."});`,
        );
  };
  return mat;
}
type SetPiece = { geo: T.BufferGeometry; matrices: T.Matrix4[] };
export async function sanctuary(scene: T.Scene) {
  const textures = new T.TextureLoader();
  const [normalMap, weather, kit, sockets] = await Promise.all([
    textures.loadAsync("/assets/env/relief.png"),
    textures.loadAsync("/assets/env/weather.png"),
    new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .loadAsync("/assets/env/sanctuary.glb"),
    fetch("/assets/env/crowns.json").then(
      (r) => r.json() as Promise<number[][]>,
    ),
  ]);
  for (const tex of [normalMap, weather]) {
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(0.5, 0.5);
    tex.anisotropy = 4;
  }
  const book = new Map<string, SetPiece>();
  kit.scene.updateMatrixWorld();
  kit.scene.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const g = o.geometry as T.BufferGeometry;
    // Expand Meshopt's normalized coordinates once, retaining the authored pivots.
    const attr = g.attributes.position,
      xyz = new T.Float32BufferAttribute(new Float32Array(attr.count * 3), 3);
    for (let j = 0; j < attr.count; j++) {
      v.fromBufferAttribute(attr, j).applyMatrix4(o.matrixWorld);
      xyz.setXYZ(j, v.x, v.y, v.z);
    }
    g.setAttribute("position", xyz);
    g.computeBoundingSphere();
    g.computeBoundingBox();
    book.set(o.name, { geo: g, matrices: [] });
  });
  book.set("Silk", {
    geo: new T.PlaneGeometry(1, 1, 8, 22).translate(0, -0.5, 0),
    matrices: [],
  });
  const crowns: T.Vector3[] = [],
    contacts: T.Matrix4[] = [],
    spires: T.Vector3[] = [];
  function place(
    name: string,
    x: number,
    y: number,
    z: number,
    angle = 0,
    sx = 1,
    sy = sx,
    sz = sx,
    roll = 0,
    pitch = 0,
  ) {
    matrix.position.set(x, y, z);
    matrix.rotation.set(pitch, angle, roll, "YXZ");
    matrix.scale.set(sx, sy, sz);
    matrix.updateMatrix();
    book.get(name)!.matrices.push(matrix.matrix.clone());
    if (name === "Maple")
      for (const socket of sockets)
        crowns.push(
          new T.Vector3().fromArray(socket).applyMatrix4(matrix.matrix),
        );
    if (name === "Spire") spires.push(matrix.position.clone());
  }
  function shade(x: number, z: number, r: number) {
    matrix.position.set(x, 0.018, z);
    matrix.rotation.set(-PI / 2, 0, 0);
    matrix.scale.set(r, r, 1);
    matrix.updateMatrix();
    contacts.push(matrix.matrix.clone());
  }
  function cliff(x: number, y: number, z: number, s: number, h: number, d = s) {
    place("Karst" + Math.floor(rand() * 4), x, y, z, rand() * tau, s, h, d);
  }
  // Positive local Z is the entrance side.
  function shrine(angle: number, dist: number, scale: number, broken = false) {
    const sx = sin(angle),
      cz = cos(angle);
    function local(
      name: string,
      x: number,
      y: number,
      z: number,
      w = 1,
      h = w,
      d = w,
    ) {
      place(
        name,
        -sx * (dist - z) + x * cz,
        y,
        -cz * (dist - z) - x * sx,
        angle,
        w * scale,
        h * scale,
        d * scale,
      );
    }
    cliff(-sx * (dist + 2.71), 0.12, -cz * (dist + 2.71), 5.38, 8.2, 3.6);
    for (let j = 0; j < 9; j++)
      for (let k = -2; k <= 2; k++)
        local("Step", k * 2.24, 0.774, -0.17 + 0.643 * (j - 5), 1 / scale);
    for (const k of [-1, 1])
      for (let j = 0; j < 4; j++)
        local(
          "Kerb",
          k * 3.68,
          j * 0.225 + 0.05,
          dist - 14.32 - 0.79 * j,
          0.96 / scale,
          1.05 / scale,
          1.2 / scale,
        );
    local(broken ? "Arch" : "Torii", 0, 1, -0.26);
    for (const k of [-1, 1]) {
      local(
        "Silk",
        k * 4.34 * scale,
        5.27 * scale + 1,
        0.12,
        0.8,
        k === 1 ? 3.98 : 3.18,
        0.91,
      );
      local("Lantern", k * 2.85, 1, 1.34, 0.77);
      local("Flame", k * 2.85, 1, 1.34, 0.77);
    }
    for (let j = 0; j < 7; j++)
      for (let k = -1; k <= 1; k++)
        local(
          "Step",
          k * 2.24,
          j * 0.15 - 0.1,
          dist - 13.75 - 0.507 * j,
          1 / scale,
        );
  }
  shrine(0.32, 18.1, 1.03);
  shrine(PI + 0.29, 18, 0.94, true);
  shrine(1.91, 18, 0.87, true);
  function road(a: number) {
    return [0.32, PI + 0.29, 1.91].some((x) => Math.cos(a - x) > 0.964);
  }
  for (let j = 0; j < 52; j++) {
    const a = (j * tau) / 52,
      x = -sin(a),
      z = -cos(a);
    if (!road(a)) {
      place(
        "Kerb",
        x * 13.66,
        -0.034 + range(-0.065, 0.02),
        z * 13.66,
        a,
        0.98,
        range(0.72, 1.21),
        1,
        range(-0.029, 0.029),
      );
      if (j % 4 === 0) {
        const s = range(0.69, 0.94);
        place("Lantern", x * 12.94, 0, z * 12.94, a, s);
        place("Flame", x * 12.94, 0, z * 12.94, a, s);
        shade(x * 12.94, z * 12.94, 2.25);
      }
      if (j % 4 === 1) {
        const h = range(0.37, 1.06);
        place(
          "Pillar",
          x * 14.38,
          -0.28,
          z * 14.38,
          a,
          0.9,
          h,
          0.9,
          range(-0.17, 0.17),
        );
        if (h > 0.83)
          place(
            "Silk",
            x * 13.96,
            h * 4 - 0.23,
            z * 13.96,
            a,
            0.53,
            h * 2,
            0.68,
          );
      }
    }
    cliff(
      x * 13.19,
      road(a) ? -1.34 : range(-0.56, -0.16),
      z * 13.19,
      2.16,
      range(5.1, 10.1),
    );
    if (!road(a) && j % 2 === 1) {
      const r = range(14.9, 16.15);
      cliff(x * r, range(0.18, 1.18), z * r, range(1.42, 2.37), 4.22);
      shade(x * 13.73, z * 13.73, 3.98);
    }
  }
  for (let i = 0; i < 550; i++) {
    const a = rand() * tau,
      s = range(0.031, 0.226),
      r = range(11.58, 14.14);
    if (!road(a))
      place(
        "Scree" + (i % 2),
        -sin(a) * r,
        0.007,
        -cos(a) * r,
        a * 13,
        s,
        s * 0.78,
        s * 0.76,
      );
  }
  for (const [x, z, yaw, s] of [
    [-12.6, -9, 1.56, 0.91],
    [6.6, -13, 2.7, 1.12],
    [-14, 3, 1.86, 1.2],
    [14, 2, -1.45, 1.17],
    [-10, 12, 3.42, 1.16],
    [11, 10, 2.76, 1.07],
    [16, 10, 1.6, 1.01],
    [-20, -20, 3, 1.63],
    [18, -19, 0.7, 1.41],
  ]) {
    cliff(x, 0.32, z, 2.53, 6);
    place("Maple", x, 0.11, z, yaw, s);
    shade(x, z, 5.4);
  }
  // Separate ridges with gaps left between them for the valleys.
  for (let j = 0; j < 46; j++) {
    const a = (tau * j) / 46,
      r = range(33, 69),
      h = range(1, 16) + sin(a * 5) * 4;
    if (
      Math.cos(a - 0.263) > 0.975 ||
      Math.cos(a - 0.81) > 0.965 ||
      Math.cos(a + 0.11) > 0.976 ||
      Math.cos(a - 3.36) > 0.966
    )
      continue;
    cliff(-r * sin(a), h, -r * cos(a), range(4, 9), range(13, 25), range(4, 8));
  }
  for (const [a, r, y, s] of [
    [-0.099, 45, 1.58, 0.737],
    [0.73, 41, 5.38, 0.84],
    [2.61, 46, 4, 1.33],
    [3.4, 56, 1.13, 0.89],
    [5.62, 48, 8, 1.15],
  ]) {
    const x = -sin(a) * r,
      z = -cos(a) * r;
    cliff(x, y, z, 6.75, 13);
    place("Pagoda", x, y - 0.71, z, a, s);
    for (let i = 1; i < 4; i++)
      cliff(x + i * 3, y - i * 2.07, z - i * 2, 4.26, 11);
  }
  for (let j = 0; j < 12; j++) {
    const a = (j * tau) / 12 + 0.04;
    if (road(a)) continue;
    const x = -sin(a) * 24,
      z = -cos(a) * 24;
    cliff(x, -2, z, 3.61, 9);
    place("Spire", x, -2, z, a, 1.08, range(0.9, 2.19), 1.2, range(-0.3, 0.3));
    for (let k = 0; k < 7; k++)
      place(
        "Shard",
        x + range(-4, 4),
        range(1, 15),
        z + range(-5, 5),
        rand() * 6,
        range(0.18, 0.83),
        range(0.35, 1.83),
        0.57,
        range(-0.69, 0.69),
      );
  }
  for (const [yaw, y, r] of [
    [0.416, 7.8, 19.3],
    [3.36, 9.3, 19.1],
    [5.29, 10, 18.4],
  ]) {
    for (let k = 0; k < 12; k++) {
      if (k === 2 || k === 8) continue;
      const a = (k * PI) / 6,
        d = r + range(-0.43, 0.43);
      place("Orbit", -sin(yaw) * 78, y, -cos(yaw) * 78, yaw, d, d, d, -a, 0.33);
      if (k % 3 === 1)
        place(
          "Orbit",
          -sin(yaw) * 78,
          y,
          -cos(yaw) * 78,
          yaw,
          d * 0.81,
          d * 0.81,
          d * 0.56,
          -a - 0.22,
          0.33,
        );
    }
  }
  for (const [name, { geo, matrices }] of book) {
    if (!matrices.length) continue;
    const mesh = new T.InstancedMesh(
      geo,
      material(name, normalMap, weather),
      matrices.length,
    );
    mesh.name = name;
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.castShadow = !/Flame|Silk|Orbit|Pagoda|Shard|Scree/.test(name);
    mesh.receiveShadow = mesh.castShadow;
    scene.add(mesh);
  }
  const contact = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        "varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 p;void main(){gl_FragColor=vec4(.008,.009,.023,.68*pow(max(0.,1.-dot(p,p)*4.),2.));}",
    }),
    contacts.length,
  );
  contacts.forEach((m, i) => contact.setMatrixAt(i, m));
  scene.add(contact);
  return { crowns, spires };
}
