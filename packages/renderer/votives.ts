import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// One suspended rope and alternating folded paper streamers across each lintel.
// Placement shares the shrine coordinates in sanctuary.ts.
export function shrineVotives(scene: T.Scene, time: { value: number }) {
  const gates = [
    [0.32, 18.1, 1.03],
    [Math.PI + 0.29, 18, 0.94],
    [1.91, 18, 0.87],
  ];
  const points = Array.from(
    { length: 21 },
    (_, k) => new T.Vector3((k - 10) * 0.3, 0.56 * ((k - 10) / 10) ** 2, 0.18),
  );
  const rope = new T.InstancedMesh(
    new T.TubeGeometry(new T.CatmullRomCurve3(points), 30, 0.054, 6),
    new T.MeshStandardMaterial({ color: 0xba813c }),
    3,
  );
  const paperMat = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    color: 0xffebbf,
    emissive: 0x3a241b,
  });
  paperMat.onBeforeCompile = (s) => {
    s.uniforms.clock = time;
    s.vertexShader =
      "uniform float clock;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
    transformed.z+=position.y*(.18+.23*sin(clock*2.1+float(gl_InstanceID)+position.y*3.));
   `,
      );
  };
  const slips = new T.InstancedMesh(
    mergeGeometries(
      Array.from({ length: 4 }, (_, j) =>
        new T.PlaneGeometry(0.124, 0.21)
          .rotateZ(j % 2 ? 0.71 : -0.31)
          .translate(j % 2 ? 0.035 : 0, -0.1 - j * 0.158, 0),
      ),
    ),
    paperMat,
    27,
  );
  const bronze = new T.MeshStandardMaterial({
    color: 0x614236,
    metalness: 0.54,
    roughness: 0.45,
  });
  const casing = mergeGeometries([
    new T.CylinderGeometry(0.23, 0.17, 0.13, 8).translate(0, -0.31, 0),
    new T.CylinderGeometry(0.09, 0.31, 0.18, 8).translate(0, 0.33, 0),
    new T.CylinderGeometry(0.035, 0.035, 0.85, 6).translate(0, 0.79, 0),
    ...Array.from({ length: 6 }, (_, i) =>
      new T.CylinderGeometry(0.014, 0.014, 0.56, 4)
        .translate(0.188, 0, 0)
        .rotateY((i * Math.PI) / 3),
    ),
  ]);
  const cage = new T.InstancedMesh(casing, bronze, 6);
  const lamp = new T.InstancedMesh(
    new T.CylinderGeometry(0.182, 0.182, 0.55, 12),
    new T.MeshBasicMaterial({ color: new T.Color(3.3, 1.24, 0.27) }),
    6,
  );
  const glow = new T.InstancedMesh(
    new T.PlaneGeometry(2.6, 2.6),
    new T.ShaderMaterial({
      uniforms: { time },
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 v;void main(){v=uv-.5;vec4 p=modelViewMatrix*instanceMatrix[3];p.xy+=position.xy;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec2 v;uniform float time;void main(){float d=dot(v,v);
   gl_FragColor=vec4(vec3(1.,.35,.05)*exp(-d*24.)*(.46+.04*sin(5.*time)),1.);}`,
    }),
    6,
  );
  const frame = new T.Matrix4(),
    m = new T.Matrix4();
  gates.forEach(([a, d, s], i) => {
    frame
      .makeRotationY(a)
      .setPosition(-Math.sin(a) * d, 1 + 3.92 * s, -Math.cos(a) * d)
      .scale(new T.Vector3(s, s, s));
    rope.setMatrixAt(i, frame);
    for (let j = 0; j < 9; j++) {
      const x = (j - 4) * 0.566;
      slips.setMatrixAt(
        9 * i + j,
        m.makeTranslation(x, 0.56 * (x / 3) ** 2, 0.19).premultiply(frame),
      );
    }
    for (let j = 0; j < 2; j++) {
      m.makeTranslation((2 * j - 1) * 2.45, -0.63, 0.19).premultiply(frame);
      for (const o of [cage, lamp, glow]) o.setMatrixAt(2 * i + j, m);
    }
  });
  scene.add(rope, slips, cage, lamp, glow);
}
