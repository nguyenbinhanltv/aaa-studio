import * as T from "three";
import { shader, plane } from "../../../../../src/vfxlib/shaders.mjs";
import { random } from "../../../../../src/vfxlib/textures.mjs";
const clamp = (x) => Math.min(1, Math.max(0, x));
export function swing({ maps }) {
  const group = new T.Group();
  function mesh(g, m) {
    const o = new T.Mesh(g, m);
    o.frustumCulled = false;
    group.add(o);
    return o;
  }
  const arcs = [0, 1, 2].map((i) =>
    mesh(
      new T.PlaneGeometry(1, 1, 112, 8),
      shader(
        `
varying vec2 v; uniform float progress,layer;
void main(){
 v=uv;float t=uv.x*progress;
 float a=mix(-1.58,.78,t);
 float w=(.5-uv.y)*(layer==0.?1.1:.25);
 float r=w+layer*.36*sin(t*3.14159);
 vec3 p=vec3((3.55+r)*sin(a)-.55,1.55-(2.2+r)*cos(a)+1.35*(t-.68),.8*cos(a)+.24*layer);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`,
        `
varying vec2 v; uniform sampler2D ink; uniform float fade,layer;
void main(){
vec2 st=vec2(v.x,1.-v.y);
float m=texture2D(ink,st).a;
float k=smoothstep(.28,.51,v.y);
vec3 c=mix(vec3(.016,.082,.6),vec3(.02,1.15,1.38),k);
c+=vec3(1.05,.73,.57)*smoothstep(.565,.68,v.y);
if(layer>1.5)c=vec3(1.65,.68,.17);
gl_FragColor=vec4(c,m*fade*smoothstep(0.,.35,v.x));
`,
        { ink: maps.silk, progress: 1, layer: i, fade: 1 },
      ),
    ),
  );
  const origin = new T.Vector3(1.95, 0.43, 0.61);
  const plates = ["cuts", "rings"].map((name, i) => {
    const o = mesh(
      new T.PlaneGeometry(1, 1),
      shader(
        plane,
        `
varying vec2 v; uniform sampler2D sheet;uniform float frame;uniform vec3 tint;
void main(){
vec2 cell=vec2(mod(frame,4.),floor(frame/4.));
vec2 uv=(cell+(vec2(v.x,1.-v.y)*255.+.5)/256.)/vec2(4.,2.);
gl_FragColor=vec4(tint,texture2D(sheet,uv).a);
`,
        {
          sheet: maps[name],
          frame: 0,
          tint: i
            ? new T.Vector3(0.21, 0.86, 1.4)
            : new T.Vector3(1.9, 1.1, 0.36),
        },
      ),
    );
    o.position.copy(origin);
    o.scale.setScalar(i ? 3.4 : 3.1);
    o.rotation.z = 0.45;
    return o;
  });
  const rng = random(74),
    data = Array.from({ length: 52 }, () => [
      rng() * 6.283,
      rng() * 2.6 + 0.6,
      rng() * 0.25 + 0.13,
      rng() - 0.5,
    ]);
  const sparks = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({
      color: new T.Color(2, 1.12, 0.4),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    data.length,
  );
  group.add(sparks);
  sparks.frustumCulled = false;
  const tmp = new T.Object3D();
  function seek(
    ms,
    {
      brush = "silk",
      confirmed = false,
      cancelled = false,
      echo = true,
      burst = true,
      freeze = true,
    } = {},
  ) {
    if (!maps[brush] || ["cuts", "rings"].includes(brush))
      throw Error("Unknown brush");
    const age = ms - 300,
      hit = confirmed && !cancelled && age >= 0;
    const time = cancelled
      ? Math.min(210, ms)
      : ms - (freeze && hit ? Math.min(age, 48) : 0);
    arcs.forEach((o, i) => {
      const u = o.material.uniforms,
        t = time - 72 - i * 21;
      u.ink.value = maps[brush];
      u.progress.value = clamp(t / 228) ** 1.65;
      u.fade.value =
        clamp(t / 65) *
        clamp(1 - (t - 228) / 205) *
        (cancelled ? clamp((280 - ms) / 70) : 1);
      o.visible = (!i || echo) && u.fade.value > 0;
    });
    const frame = Math.floor((age * 30) / 1000);
    plates.forEach((o) => {
      o.visible = hit && frame < 8 && burst;
      o.material.uniforms.frame.value = frame;
    });
    sparks.visible = hit && age < 380 && burst;
    if (sparks.visible) {
      data.forEach(([a, r, life, z], i) => {
        const f = clamp(age / (1000 * life)),
          d = r * (1 - (1 - f) ** 3);
        tmp.position
          .copy(origin)
          .add(
            new T.Vector3(
              Math.cos(a) * d,
              Math.sin(a) * d - 0.33 * f * f,
              z * d,
            ),
          );
        tmp.rotation.z = a;
        tmp.scale.set(0.18 * r, 0.026, 0.023).multiplyScalar((1 - f) ** 2);
        tmp.updateMatrix();
        sparks.setMatrixAt(i, tmp.matrix);
      });
      sparks.instanceMatrix.needsUpdate = true;
    }
    return {
      hit,
      frame: plates[0].visible ? frame : -1,
      kick: hit ? 0.064 * Math.sin(age * 0.104) * clamp(1 - age / 130) ** 2 : 0,
    };
  }
  seek(0);
  return {
    group,
    seek,
    dispose() {
      group.removeFromParent();
      group.children.forEach((o) => {
        o.geometry.dispose();
        o.material.dispose();
        o.dispose?.();
      });
    },
  };
}
