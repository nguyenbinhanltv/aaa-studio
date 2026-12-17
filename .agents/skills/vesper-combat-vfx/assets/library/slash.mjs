import * as T from "three";
import { shader, plane } from "./shaders.mjs";
// Pairs are local coordinates, oldest to newest. Caller splits teleports.
export function ribbon(tex, color = 0x44eaff, capacity = 128) {
  const geo = new T.BufferGeometry(),
    pos = new T.BufferAttribute(new Float32Array(capacity * 6), 3).setUsage(
      T.DynamicDrawUsage,
    );
  const uv = new T.BufferAttribute(new Float32Array(capacity * 4), 2),
    indices = [];
  for (let i = 0; i < capacity - 1; i++) {
    const k = i * 2;
    indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }
  geo.setIndex(indices);
  geo.setAttribute("position", pos);
  geo.setAttribute("uv", uv);
  const mat = shader(
    plane,
    `
varying vec2 v;uniform sampler2D field;uniform vec3 tint;uniform float age,gain;
void main(){
float x=v.x,y=v.y;
float n=texture2D(field,vec2(x*.7-age*.55,y*.75)).r;
float tail=smoothstep(.0,.6,x)*smoothstep(0.,.045,1.-x);
float d=abs(y-.79);
float core=1.-smoothstep(.006,.028+fwidth(y),d);
float glow=exp(-d*7.);
float fil=pow(.5+.5*cos(y*93.+n*5.),9.);
float fade=smoothstep(.0,.25,y)*smoothstep(0.,.15,1.-y);
vec3 c=tint*(glow*.9+fil*n*.85+pow(n,3.)*1.1)+vec3(core*1.6);
gl_FragColor=vec4(c,tail*fade*gain);`,
    { field: tex.field, tint: new T.Color(color), age: 0, gain: 1 },
  );
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  geo.setDrawRange(0, 0);
  function setPairs(n, write) {
    if (!Number.isInteger(n) || n < 0 || n > capacity)
      throw RangeError("Ribbon capacity");
    for (let i = 0; i < n; i++) {
      const u = i / Math.max(1, n - 1);
      write(pos, i * 2, u);
      uv.setXY(i * 2, u, 0);
      uv.setXY(i * 2 + 1, u, 1);
    }
    pos.needsUpdate = uv.needsUpdate = true;
    geo.setDrawRange(0, Math.max(0, n - 1) * 6);
  }
  function arc(head, length, radius, width) {
    setPairs(capacity, (p, k, u) => {
      const a = head - length * (1 - u),
        x = Math.cos(a),
        y = Math.sin(a),
        w = width * Math.sin(u * Math.PI) ** 0.55;
      p.setXYZ(k, x * (radius - w), y * (radius - w), 0);
      p.setXYZ(k + 1, x * radius, y * radius, 0);
    });
  }
  return {
    mesh,
    setPairs,
    arc,
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
