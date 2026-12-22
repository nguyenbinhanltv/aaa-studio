import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const { sin, cos, PI } = Math;
let seed = 4507;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const range = (a: number, b: number) => a + (b - a) * rand();
const wind = { value: 0 };
const waves = Array.from({ length: 4 }, () => new T.Vector4(0, 0, -100, 0));
let cursor = 0;
export function disturb(at: T.Vector3, size: number) {
  waves[cursor++ % 4].set(at.x, at.z, wind.value, size);
}
// Paint a cluster atlas once, with a different brush silhouette in each quadrant.
function maple(single = false) {
  const c = document.createElement("canvas");
  c.width = c.height = single ? 128 : 1024;
  const g = c.getContext("2d")!;
  for (let k = 0; k < (single ? 1 : 4); k++) {
    g.save();
    if (!single) g.translate((k % 2) * 512, Math.floor(k / 2) * 512);
    for (let i = 0; i < (single ? 1 : 370); i++) {
      const a = rand() * 2 * PI,
        r = Math.sqrt(rand());
      const x = single ? 64 : 256 + cos(a) * r * 207,
        y = single ? 64 : 256 + sin(a) * r * 181 - 24 * (1 - r);
      const s = single ? 54 : range(11, 29);
      g.save();
      g.translate(x, y);
      g.scale(s, s);
      g.rotate(a + range(-1.4, 1.4));
      const v = single ? 94 : range(32, 60) + i * 0.073;
      g.fillStyle = "hsl(0 0% " + v + "%)";
      g.beginPath();
      for (let j = 0; j < 7; j++) {
        const theta = (j - 3) * 0.66,
          l = 1 - 0.055 * (j - 3) ** 2;
        g.lineTo(cos(theta - 0.31) * 0.28, sin(theta - 0.31) * 0.28);
        g.lineTo(cos(theta - 0.18) * l * 0.7, sin(theta - 0.18) * l * 0.7);
        g.lineTo(cos(theta) * l, sin(theta) * l);
        g.lineTo(cos(theta + 0.13) * l * 0.62, sin(theta + 0.13) * l * 0.62);
      }
      g.fill();
      g.restore();
    }
    g.restore();
  }
  const tex = new T.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}
let single: T.Texture | undefined;
// One shared single-leaf sprite for the falling drift and combat leaf bursts.
export const leafTexture = () => (single ??= maple(true));
export function petal() {
  const g = new T.PlaneGeometry(1, 1, 4, 4),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++)
    p.setZ(i, p.getX(i) ** 2 * 0.61 + p.getY(i) * p.getX(i) * 0.5);
  g.computeVertexNormals();
  return g;
}
export function grove(
  scene: T.Scene,
  depth: { value: number },
  crowns: T.Vector3[],
  hero: T.Vector3,
) {
  const centers = new T.InstancedBufferAttribute(
    new Float32Array(crowns.length * 12 * 3),
    3,
  );
  const atlas = maple(),
    obj = new T.Object3D();
  const uniforms = { wind, depthLimit: depth, leafMap: { value: atlas } };
  const leaves = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1, 4, 3).setAttribute("centerPoint", centers),
    new T.ShaderMaterial({
      uniforms,
      side: T.DoubleSide,
      vertexShader: `attribute vec3 centerPoint;uniform float wind; varying vec2 st;varying float glow,dist;
 void main(){
 vec4 w=instanceMatrix*vec4(position,1.);float id=float(gl_InstanceID);
 st=.5*(uv+vec2(mod(id,2.),mod(floor(id*.5),2.)));
 float gust=sin(w.x*.82+w.z*.58+wind*1.7)+.68*sin(w.y*.29+wind*.65);
 w.x+=.105*gust+.068*sin(w.y*3.+wind*2.);
 w.y+=.07*gust+.044*uv.x*sin(id+wind*7.5+uv.y*3.);
 vec3 view=normalize(w.xyz-cameraPosition);
 float back=pow(max(0.,dot(view,normalize(vec3(-.14,.3,-1.)))),6.);
 vec3 spherical=normalize((w.xyz-centerPoint)*vec3(1.,1.68,1.));
 float diffuse=dot(spherical,normalize(vec3(-.17,.68,-.96)));
 float rim=pow(1.-abs(dot(view,spherical)),2.);
 glow=.39+.27*diffuse+.13*fract(id*.382)+.56*back*(.43+rim)+.13*spherical.y;
 vec4 mv=viewMatrix*w;dist=-mv.z;gl_Position=projectionMatrix*mv;
 }`,
      fragmentShader: `uniform sampler2D leafMap;uniform float depthLimit;varying vec2 st;varying float glow,dist;
 void main(){vec4 leaf=texture2D(leafMap,st);if(leaf.a<.43||dist<depthLimit)discard;
 float v=glow*(.72+.32*leaf.r);
 vec3 c=mix(vec3(.062,.003,.023),vec3(.71,.023,.018),smoothstep(.11,.68,v));
 c+=vec3(1.12,.251,.045)*smoothstep(.57,1.1,v);
 gl_FragColor=vec4(mix(c,vec3(.37,.435,.51),smoothstep(9.,54.,dist)*.82),1.);
 }`,
    }),
    crowns.length * 12,
  );
  const v = new T.Vector3();
  let idx = 0;
  for (const pt of crowns)
    for (let k = 0; k < 12; k++) {
      centers.setXYZ(idx, pt.x, pt.y, pt.z);
      const a = k * 2.4,
        u = (k + 0.5) / 6 - 1,
        r = Math.sqrt(1 - u * u);
      obj.position
        .copy(pt)
        .addScaledVector(
          v.set(Math.cos(a) * r, u * 0.49, Math.sin(a) * r),
          1.19,
        );
      obj.rotation.set(
        range(-1.1, 1.1),
        range(-1.22, 1.22) + k,
        range(-0.55, 0.55),
      );
      obj.scale.set(range(1.9, 2.94), range(1.2, 1.86), 1);
      obj.updateMatrix();
      leaves.setMatrixAt(idx++, obj.matrix);
    }
  Object.assign(leaves.material, { map: atlas, alphaTest: 0.43 });
  leaves.customDepthMaterial = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking,
    map: atlas,
    alphaTest: 0.56,
    side: T.DoubleSide,
  });
  leaves.customDepthMaterial.onBeforeCompile = (s) => {
    s.uniforms.wind = wind;
    s.vertexShader =
      "uniform float wind;\n" +
      s.vertexShader
        .replace(
          "#include <uv_vertex>",
          `#include <uv_vertex>
 #ifdef USE_MAP
 float id=float(gl_InstanceID);
 vMapUv=.5*(uv+vec2(mod(id,2.),mod(floor(id*.5),2.)));
 #endif`,
        )
        .replace(
          "#include <project_vertex>",
          `
 vec4 w=instanceMatrix*vec4(transformed,1.);
 float gust=sin(w.x*.82+w.z*.58+wind*1.7)+.68*sin(w.y*.29+wind*.65);
 w.x+=.105*gust+.068*sin(w.y*3.+wind*2.);
 w.y+=.07*gust+.044*uv.x*sin(float(gl_InstanceID)+wind*7.5+uv.y*3.);
 vec4 mvPosition=viewMatrix*w;
 gl_Position=projectionMatrix*mvPosition;`,
        );
  };
  leaves.castShadow = true;
  scene.add(leaves);
  const blades: T.BufferGeometry[] = [];
  for (let b = 0; b < 7; b++) {
    const g = new T.PlaneGeometry(1, 1, 1, 5),
      p = g.attributes.position;
    const h = range(0.45, 1),
      a = b * 2.4,
      r = range(0.06, 0.17);
    for (let j = 0; j < p.count; j++) {
      const t = g.attributes.uv.getY(j),
        u = ((j % 2) - 0.5) * (0.038 * (1 - t * t) + 0.002);
      p.setXYZ(j, u, r + t * h, t * t * 0.215 + r);
    }
    g.translate(0, -r, 0);
    g.rotateY(a);
    blades.push(g);
  }
  const grass = new T.InstancedMesh(
    mergeGeometries(blades),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: {
        wind,
        hero: { value: hero },
        waves: { value: waves },
        depthLimit: depth,
      },
      vertexShader: `uniform float wind;uniform vec3 hero;uniform vec4 waves[4];varying vec3 tint;varying float dist;
 void main(){
 vec4 w=instanceMatrix*vec4(position,1.);
 float sway=sin(w.x*.9+w.z+wind*2.1)+.34*sin(w.z*4.+wind*3.);
 vec2 deltaHero=w.xz-hero.xz;
 float l=length(deltaHero);
 vec2 bend=vec2(.16+.125*sway,.048*sway)+deltaHero/(l+.03)*(1.-smoothstep(.14,1.63,l))*.74;
 for(int i=0;i<4;i++){
 vec2 delta=w.xz-waves[i].xy;float d=length(delta);float age=wind-waves[i].z;
 float pulse=max(0.,1.-abs(age*22.-d)*.45)*max(0.,1.-d/max(1.,waves[i].w));
 bend+=delta/(d+.01)*pulse*1.4;
 }
 w.xz+=bend*uv.y*uv.y;w.y-=min(.47,length(bend)*.36)*position.y;
 tint=mix(vec3(.046,.044,.029),mix(vec3(.41,.26,.106),vec3(1.02,.76,.33),fract(float(gl_InstanceID)*.127)),uv.y*uv.y);
 vec4 mv=viewMatrix*w;dist=-mv.z;gl_Position=projectionMatrix*mv;
 }`,
      fragmentShader: `uniform float depthLimit;varying vec3 tint;varying float dist;void main(){if(dist<depthLimit-1.)discard;gl_FragColor=vec4(mix(tint,vec3(.32,.34,.39),smoothstep(7.,40.,dist)),1.);}`,
    }),
    2150,
  );
  for (let j = 0; j < grass.count; j++) {
    const a = (Math.floor(rand() * 45) * PI * 2) / 45 + range(-0.075, 0.075),
      r = range(11.65, 14.35);
    const path =
      Math.max(cos(a - PI - 0.32), cos(a - PI - 1.91), cos(a - 0.29)) > 0.973;
    if (path) {
      obj.scale.setScalar(0.001);
      obj.updateMatrix();
      grass.setMatrixAt(j, obj.matrix);
      continue;
    }
    obj.position.set(sin(a) * r, -0.03, cos(a) * r);
    obj.rotation.set(0, rand() * 6, 0);
    obj.scale.setScalar(range(0.35, 1.07) * Math.min(1, (r - 11.2) * 0.77));
    obj.updateMatrix();
    grass.setMatrixAt(j, obj.matrix);
  }
  scene.add(grass);
  // Cluster fallen leaves at the perimeter, keeping the central inlays clear.
  const litter = new T.InstancedMesh(
    petal(),
    new T.MeshLambertMaterial({
      map: leafTexture(),
      alphaTest: 0.45,
      side: T.DoubleSide,
    }),
    1180,
  );
  for (let i = 0; i < litter.count; i++) {
    const a = range(-0.117, 0.117) + (Math.floor(rand() * 23) * 2 * PI) / 23,
      r = i < 154 ? range(2, 10.72) : range(10.2, 13.63);
    obj.position.set(r * cos(a), 0.015 + rand() * 0.012, r * sin(a));
    obj.rotation.set(-PI / 2, 0, rand() * 6.28);
    obj.scale.set(range(0.068, 0.225), range(0.068, 0.18), 0.042);
    obj.updateMatrix();
    litter.setMatrixAt(i, obj.matrix);
    litter.setColorAt(
      i,
      new T.Color([0xf06027, 0xb71920, 0x6d1418, 0xd68d33][i % 4]),
    );
  }
  scene.add(litter);
  const drift = new T.InstancedMesh(
    petal(),
    new T.MeshBasicMaterial({
      map: leafTexture(),
      alphaTest: 0.45,
      side: T.DoubleSide,
    }),
    276,
  );
  const spots = Array.from({ length: drift.count }, (_, i) => {
    drift.setColorAt(i, new T.Color(i % 3 ? 0xde341e : 0xff8c38));
    const depth = 1 + (i % 3) * 0.48;
    return new T.Vector3(
      range(-17, 17) * depth,
      range(0, 16),
      range(-18, 16) * depth,
    );
  });
  drift.frustumCulled = false;
  scene.add(drift);
  return (dt: number) => {
    const t = (wind.value += dt);
    for (let i = 0; i < spots.length; i++) {
      const v = spots[i];
      v.y -= dt * (0.5 + (i % 6) * 0.14);
      v.x += dt * (1.06 + 0.48 * sin(t + i));
      if (v.y < 0) v.set(range(-24, 11), 15, v.z);
      obj.position.copy(v);
      obj.position.z += sin(t * 1.6 + i) * 0.78;
      obj.position.x += cos(t * 1.6 + i) * 0.77;
      obj.position.y += 0.14 * sin(i + t * 2.3);
      obj.rotation.set(i + t * 2.2, i + t * 1.3, t + i);
      obj.scale.setScalar(0.075 + 0.021 * (i % 4));
      obj.updateMatrix();
      drift.setMatrixAt(i, obj.matrix);
    }
    drift.instanceMatrix.needsUpdate = true;
  };
}
