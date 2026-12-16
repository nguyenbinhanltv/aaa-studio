import * as T from "three";
// All particles and feathers are evaluated from the clip clock, including after seeking.
const vertexShader = `varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const feather = `varying vec2 v;uniform float intensity,clock;
void main(){
 float x=v.x,y=v.y*2.-1.,u=abs(y);
 float ridges=sin((x-.13*u)*107.+clock*2.);
 float gaps=smoothstep(.35,.93,u)*smoothstep(.65,1.,ridges);
 float shaft=exp(-u*32.);
 float edge=exp(-abs(u-.9)*31.);
 float light=pow(max(0.,sin(7.*x-5.*clock)),5.);
 vec3 c=mix(vec3(.30,.005,.085),vec3(.97,.025,.105),x*.8+(1.-u)*.3);
 c+=vec3(.99,.45,.12)*(shaft*(.26+.64*x)+edge*(.41+.42*light));
 c+=vec3(.91,.56,.27)*pow(x,5.)+vec3(.58,.095,.11)*light*(1.-u);
 float opacity=smoothstep(0.,.26,x)*(1.-smoothstep(.86,1.,u))*(1.-gaps);
 gl_FragColor=vec4(c,opacity*intensity);
}`;
const facet = `varying vec2 v;uniform float intensity,clock;
void main(){
 vec2 q=v*2.-1.;float r=length(q);
 float star=exp(-abs(q.x*q.y)*139.)*(1.-smoothstep(.03,.96,r));
 float fine=exp(-abs(q.y)*67.-4.*abs(q.x));
 vec3 c=vec3(1.,.008,.067)*exp(-5.*r)+vec3(.99,.54,.21)*(star*.77+fine);
 gl_FragColor=vec4(c,intensity*(1.-smoothstep(.58,.99,r)));
}`;
export function corona(scene, camera) {
  const wingGeo = new T.BufferGeometry(),
    ids = [],
    uv = [],
    count = 18,
    steps = 32;
  const position = new T.BufferAttribute(new Float32Array(count * 2 * (steps + 1) * 3), 3).setUsage(
    T.DynamicDrawUsage,
  );
  for (let j = 0; j < count; j++)
    for (let i = 0; i <= steps; i++) {
      const a = (j * (steps + 1) + i) * 2;
      uv.push(i / steps, 0, i / steps, 1);
      if (i) ids.push(a - 2, a - 1, a, a - 1, a + 1, a);
    }
  wingGeo.setIndex(ids);
  wingGeo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  wingGeo.setAttribute("position", position);
  function make(g, fragmentShader, blend) {
    const o = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms: { intensity: { value: 0 }, clock: { value: 0 } },
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: blend,
      }),
    );
    o.frustumCulled = false;
    o.visible = false;
    scene.add(o);
    return o;
  }
  const wings = make(wingGeo, feather, T.NormalBlending),
    flare = make(new T.PlaneGeometry(2, 2), facet, T.AdditiveBlending);
  wings.renderOrder = 3;
  flare.renderOrder = 8;
  const traceGeo = new T.BufferGeometry(),
    path = new T.BufferAttribute(new Float32Array(2 * 3 * 66), 3).setUsage(T.DynamicDrawUsage);
  const uv2 = [],
    idx = [];
  for (let i = 0; i < 66; i++) {
    uv2.push(i / 65, 0, i / 65, 1);
    const a = 2 * i;
    if (i) idx.push(a - 2, a - 1, a, a - 1, a + 1, a);
  }
  traceGeo.setIndex(idx);
  traceGeo.setAttribute("uv", new T.Float32BufferAttribute(uv2, 2));
  traceGeo.setAttribute("position", path);
  const trace = make(
    traceGeo,
    `varying vec2 v;uniform float intensity,clock;
 void main(){
  float d=abs(v.y-.5)*2.,p=abs(v.x-clock);
  float h=exp(-28.*p*p);
  vec3 c=vec3(1.,.017,.08)*exp(-4.*d)*(.54+h)+vec3(1.,.59,.27)*h*exp(-18.*d);
  gl_FragColor=vec4(c,intensity*(1.-d)*sin(3.14159*v.x));
 }`,
    T.AdditiveBlending,
  );
  trace.renderOrder = 7;
  const origin = new T.Vector3(),
    end = new T.Vector3(),
    p = new T.Vector3(),
    tangent = new T.Vector3(),
    normal = new T.Vector3(),
    dir = new T.Vector3();
  function uniforms(o, t, intensity) {
    o.material.uniforms.clock.value = t;
    o.material.uniforms.intensity.value = intensity;
  }
  function update(m, t, enabled, hit, relic, nodes) {
    const active = enabled && m?.held && m.beats;
    wings.visible = trace.visible = flare.visible = false;
    if (!active) return;
    const i = m.style,
      f = t * 60,
      a = m.beats[0],
      b = m.beats[1],
      c = m.beats[2],
      d = m.beats[3],
      smooth = T.MathUtils.smoothstep;
    const charge = smooth(f, 1, b),
      fade = 1 - smooth(f, d, m.end - 2),
      wave = smooth(f, a, d);
    const energy = charge * fade,
      peak = hit ? smooth(f, c - 4, c + 1) * (1 - smooth(f, c + 1, c + 16)) : 0;
    if (relic.visible && energy > 0.0001) {
      scene.worldToLocal(origin.setFromMatrixPosition(nodes[0].matrixWorld));
      scene.worldToLocal(end.setFromMatrixPosition(nodes[17].matrixWorld));
      origin.lerp(end, 0.16);
      tangent.subVectors(end, origin).normalize();
      camera.getWorldDirection(dir);
      normal.crossVectors(tangent, dir).normalize();
      trace.visible = flare.visible = true;
      flare.position.copy(origin).addScaledVector(dir, -0.064);
      flare.quaternion.copy(camera.quaternion);
      flare.scale.setScalar(0.15 + 0.084 * peak + 0.052 * energy);
      uniforms(flare, t, 0.77 * energy + 0.3 * peak);
      uniforms(trace, wave, 0.72 * energy + 0.16 * peak);
      for (let j = 0; j < 66; j++) {
        const u = j / 65,
          theta = (u * 2.5 - wave) * Math.PI * 2,
          swirl = 0.061 * Math.sin(u * Math.PI) * energy;
        p.lerpVectors(origin, end, u)
          .addScaledVector(normal, Math.sin(theta) * swirl)
          .addScaledVector(dir, -0.037 + swirl * Math.cos(theta));
        const w = 0.047 + 0.046 * Math.sin(Math.PI * u);
        path.setXYZ(j * 2, p.x - normal.x * w, p.y - normal.y * w, p.z - normal.z * w);
        path.setXYZ(j * 2 + 1, p.x + normal.x * w, p.y + normal.y * w, p.z + normal.z * w);
      }
      path.needsUpdate = true;
    }
    if (i < 3 || energy < 0.001) return;
    const open = smooth(f, a, c + 4) * (1 - smooth(f, d, m.end - 1));
    wings.visible = open > 0.004;
    if (!wings.visible) return;
    uniforms(
      wings,
      t,
      (i === 4 ? 0.94 : 0.59) *
        open *
        (0.57 + 0.43 * T.MathUtils.smoothstep(camera.matrixWorld.elements[10], -0.6, 0.3)),
    );
    for (let j = 0; j < count; j++) {
      const side = j < 9 ? -1 : 1,
        v = (j % 9) / 8;
      const angle = (0.73 - 1.56 * v) * open + (1 - open) * 1.33 + 0.055 * Math.sin(5 * t + v * 5);
      const length =
        (i === 4 ? 1.13 : 0.88) *
        (0.98 - 0.33 * v + 0.09 * Math.cos(v * 8)) *
        (0.32 + 0.68 * open + 0.045 * peak);
      for (let k = 0; k <= steps; k++) {
        const u = k / steps,
          g = Math.pow(Math.sin(u * Math.PI), 0.78),
          w = (0.049 + 0.027 * v) * g * (1.19 - 0.48 * u);
        const x = side * (0.365 + Math.cos(angle) * length * u),
          y = 1.27 + (0.5 - v) * 0.19 + Math.sin(angle) * length * u - 0.113 * g;
        const z = -0.65 + 0.22 * u + 0.055 * Math.cos(6 * v + t);
        const index = 2 * (j * (steps + 1) + k);
        position.setXYZ(index, x - side * w * Math.sin(angle), y + w * Math.cos(angle), z);
        position.setXYZ(index + 1, x + side * w * Math.sin(angle), y - w * Math.cos(angle), z);
      }
    }
    position.needsUpdate = true;
  }
  return { update };
}
