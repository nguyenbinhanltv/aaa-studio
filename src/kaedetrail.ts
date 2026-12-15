// Kaede 08 step 5: the trail of her scythe's blade. A ribbon swept by the blade, from near the hub to the tip,
// sampled every frame and smoothed between frames (Catmull-Rom), so a 50 ms cut at 60 fps still reads as one arc.
// Deep crimson, hot along the edge where it is newest; only that edge is bright enough to bloom (threshold 1.77).
import * as T from "three";

const MAX = 96; // columns kept (with the in-between ones)
const SUB = 4; // columns per frame, counting the frame's own

export function kaedeTrail(scene: T.Scene) {
  const pos = new Float32Array(MAX * 2 * 3);
  const age = new Float32Array(MAX * 2);
  const side = new Float32Array(MAX * 2);
  for (let i = 0; i < MAX; i++) {
    side[i * 2] = 0;
    side[i * 2 + 1] = 1;
  }
  const index: number[] = [];
  for (let i = 0; i < MAX - 1; i++) {
    const a = i * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new T.BufferGeometry();
  const posA = new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage);
  const ageA = new T.BufferAttribute(age, 1).setUsage(T.DynamicDrawUsage);
  g.setAttribute("position", posA);
  g.setAttribute("aAge", ageA);
  g.setAttribute("aSide", new T.BufferAttribute(side, 1));
  g.setIndex(index);
  const u = { uGain: { value: 1 }, uHot: { value: 1 } };
  const mat = new T.ShaderMaterial({
    uniforms: u,
    vertexShader: /* glsl */ `
      attribute float aAge; attribute float aSide;
      varying float vAge; varying float vSide;
      void main() { vAge = aAge; vSide = aSide; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uGain; uniform float uHot;
      varying float vAge; varying float vSide;
      void main() {
        float fresh = 1.0 - vAge;
        // thin toward the hub, full at the edge; the oldest part thins out from the hub side first
        float body = smoothstep(0.0, 0.55 + 0.4 * vAge, vSide);
        float a = pow(fresh, 1.7) * body;
        float edge = smoothstep(0.78, 1.0, vSide) * pow(fresh, 3.0);
        // alpha-blended, not added: added red over the bright floor reads pink. The body stays deep crimson;
        // only the newest edge goes over the bloom threshold
        vec3 crimson = vec3(0.62, 0.02, 0.07) * (0.8 + 0.6 * fresh);
        vec3 col = mix(crimson, vec3(2.6, 0.55, 0.6) * uHot, edge);
        gl_FragColor = vec4(col * mix(1.0, uGain, edge), clamp(a * (0.7 + 0.2 * uGain), 0.0, 1.0));
      }`,
    transparent: true,
    depthWrite: false,
    blending: T.NormalBlending,
    side: T.DoubleSide,
    toneMapped: false,
  });
  const mesh = new T.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  mesh.visible = false;
  mesh.name = "KaedeTrail";
  scene.add(mesh);

  // columns: inner, outer, birth time (newest first)
  type Col = { a: T.Vector3; b: T.Vector3; t: number };
  const cols: Col[] = [];
  const spare: Col[] = [];
  const hist: Col[] = []; // the last frames' own samples, for the spline
  let now = 0;
  let life = 0.14;
  const ia = new T.Vector3(), ib = new T.Vector3();
  const take = (a: T.Vector3, b: T.Vector3, t: number): Col => {
    const c = spare.pop() ?? { a: new T.Vector3(), b: new T.Vector3(), t: 0 };
    c.a.copy(a);
    c.b.copy(b);
    c.t = t;
    return c;
  };
  const cr = (out: T.Vector3, p0: T.Vector3, p1: T.Vector3, p2: T.Vector3, p3: T.Vector3, s: number) => {
    const s2 = s * s, s3 = s2 * s;
    return out.set(0, 0, 0)
      .addScaledVector(p0, -0.5 * s3 + s2 - 0.5 * s)
      .addScaledVector(p1, 1.5 * s3 - 2.5 * s2 + 1)
      .addScaledVector(p2, -1.5 * s3 + 2 * s2 + 0.5 * s)
      .addScaledVector(p3, 0.5 * s3 - 0.5 * s2);
  };

  return {
    mesh,
    /** count of live columns (tests) */
    get columns() {
      return cols.length;
    },
    /**
     * One frame. `inner`/`outer`: the blade's hub side and tip in world space, after the skeleton moved.
     * `on`: sample this frame. `gain` brightens heavy cuts, `hold` is how long a column lasts (s).
     */
    update(dt: number, inner: T.Vector3, outer: T.Vector3, on: boolean, gain = 1, hold = 0.14) {
      now += dt;
      if (on) {
        life = hold;
        u.uGain.value = gain;
        u.uHot.value = gain > 1.2 ? 1.4 : 1;
        hist.unshift(take(inner, outer, now));
        if (hist.length > 3) spare.push(hist.pop()!);
        // the in-between columns of the span hist[1] -> hist[0], on the spline through hist[2]..hist[0]
        if (hist.length >= 2) {
          const p1 = hist[1], p2 = hist[0], p0 = hist[2] ?? p1;
          for (let k = 1; k < SUB; k++) {
            const s = k / SUB;
            cr(ia, p0.a, p1.a, p2.a, p2.a, s);
            cr(ib, p0.b, p1.b, p2.b, p2.b, s);
            cols.unshift(take(ia, ib, p1.t + (p2.t - p1.t) * s));
          }
        }
        cols.unshift(take(inner, outer, now));
      } else if (hist.length) {
        while (hist.length) spare.push(hist.pop()!);
      }
      while (cols.length > MAX || (cols.length && now - cols[cols.length - 1].t > life)) spare.push(cols.pop()!);
      mesh.visible = cols.length >= 2;
      if (!mesh.visible) return;
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i], j = i * 6, k = i * 2;
        pos[j] = c.a.x; pos[j + 1] = c.a.y; pos[j + 2] = c.a.z;
        pos[j + 3] = c.b.x; pos[j + 4] = c.b.y; pos[j + 5] = c.b.z;
        age[k] = age[k + 1] = Math.min(1, (now - c.t) / life);
      }
      posA.needsUpdate = ageA.needsUpdate = true;
      posA.clearUpdateRanges();
      posA.addUpdateRange(0, cols.length * 6);
      ageA.clearUpdateRanges();
      ageA.addUpdateRange(0, cols.length * 2);
      g.setDrawRange(0, (cols.length - 1) * 6);
    },
    clear() {
      while (cols.length) spare.push(cols.pop()!);
      while (hist.length) spare.push(hist.pop()!);
      mesh.visible = false;
    },
  };
}
