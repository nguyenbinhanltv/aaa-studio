import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mineralGLSL, stoneField, stoneNormal } from "./mapMaterials";

// Unit-height hanging chain, stretched as a single instance between the
// existing animated endpoints. Alternating links preserve open silhouettes.
export function chainLinks() {
  const link = new T.TorusGeometry(0.142, 0.04, 4, 10).scale(1, 1.64, 1);
  const g = mergeGeometries(
    Array.from({ length: 108 }, (_, i) =>
      link
        .clone()
        .rotateY(i % 2 ? 1.15 : -0.42)
        .translate(0, 0.38 * i + 0.23, 0),
    ),
  );
  g.scale(1, 1 / 41.12, 1);
  return g;
}
export function bridgeTrim(root: T.Group, count: number, span: number) {
  const rail = new T.BoxGeometry(0.108, 0.112, 1).translate(0, 0, 0.5);
  const metal = new T.MeshStandardMaterial({
    color: 0xa77544,
    metalness: 0.53,
    roughness: 0.39,
    emissive: 0x210e03,
  });
  const side = new T.InstancedMesh(
    mergeGeometries([
      rail.clone().scale(1, 1, span).translate(0, 0.93, 0),
      rail.clone().scale(0.8, 0.6, span).translate(0, 0.49, 0),
      new T.BoxGeometry(0.34, 0.12, 0.34).translate(0, 1.13, 0),
      new T.BoxGeometry(0.32, 0.23, 0.32).translate(0, 0.12, 0),
      new T.BoxGeometry(0.33, 0.08, 0.33).translate(0, 1.54, 0),
      new T.BoxGeometry(0.13, 0.41, 0.13).translate(0, 1.74, 0),
      ...[-0.12, 0.12].map((x) =>
        new T.BoxGeometry(0.025, 0.41, 0.19).translate(x, 1.334, 0),
      ),
    ]),
    metal,
    count * 2,
  );
  const roof = new T.BoxGeometry(8.06, 0.21, 0.82, 20, 1, 1);
  const p = roof.attributes.position;
  for (let i = 0; i < p.count; i++)
    p.setY(i, p.getY(i) + 5.76 + 0.49 * (p.getX(i) / 4) ** 4);
  roof.computeVertexNormals();
  const crowns = new T.InstancedMesh(
    mergeGeometries([
      roof,
      new T.BoxGeometry(1.02, 1.18, 0.19).translate(0, 5.13, 0.32),
      ...[-1, 1].flatMap((k) => [
        new T.BoxGeometry(0.6, 0.85, 0.6).translate(2.95 * k, 0.45, 0),
        new T.BoxGeometry(0.68, 0.17, 0.64).translate(2.95 * k, 4.48, 0),
        new T.BoxGeometry(0.16, 1.41, 0.19)
          .rotateZ(k * -0.78)
          .translate(2.39 * k, 4.99, 0),
        new T.BoxGeometry(0.14, 0.85, 0.14).translate(k * 0.68, 5.11, 0),
      ]),
    ]),
    metal,
    count,
  );
  const plate = new T.Object3D();
  side.frustumCulled = crowns.frustumCulled = false;
  side.instanceMatrix.setUsage(T.DynamicDrawUsage);
  crowns.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(side, crowns);
  return {
    set(i: number, deck: T.Matrix4, gate: boolean) {
      for (let j = 0; j < 2; j++) {
        const broken = (i + 3 * j) % 7 === 3;
        plate.position.set(j ? 2.75 : -2.75, 0, -span * 0.5 + 0.2);
        plate.scale.z = broken ? 0.47 : 1;
        plate.rotation.x = broken ? 0.29 : 0;
        plate.updateMatrix();
        side.setMatrixAt(2 * i + j, plate.matrix.premultiply(deck));
      }
      if (gate) crowns.setMatrixAt(crowns.count++, deck);
    },
    begin() {
      crowns.count = 0;
    },
    flush() {
      side.instanceMatrix.needsUpdate =
        crowns.instanceMatrix.needsUpdate = true;
    },
  };
}

export function frostLandings(
  root: T.Group,
  islands: { x: number; z: number; r: number }[],
) {
  const mat = new T.MeshStandardMaterial({
    color: 0x7395ad,
    metalness: 0.21,
    roughness: 0.55,
  });
  const strata = stoneField();
  mat.onBeforeCompile = (s) => {
    s.uniforms.strata = { value: strata };
    const vary = "varying vec3 ice,wp;\n";
    s.vertexShader =
      vary +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
   ice=position;wp=(instanceMatrix*vec4(position,1.)).xyz;`,
      );
    s.fragmentShader =
      vary +
      mineralGLSL +
      s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
    vec4 rock=stone(wp.xz);
    float relief=.26;
    float r=length(ice.xz),a=atan(ice.z,ice.x);
    float rim=stroke(r-.944,.014)+stroke(r-.81,.004);
    float veins=stroke(rock.b+.12*rock.a-.45,.012)*smoothstep(.42,1.,r);
    float points=stroke(r-.72-.056*cos(a*8.),.006);
    diffuseColor.rgb*=mix(.51,1.31,rock.b)*(.76+.22*step(-.04,ice.y));
    diffuseColor.rgb+=vec3(.08,.16,.22)*veins;
    `,
        )
        .replace("#include <normal_fragment_maps>", stoneNormal)
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
    totalEmissiveRadiance+=vec3(.18,1.25,1.6)*(.068+rim+points*.45+.49*stroke(ice.y+.24,.036));`,
        );
  };
  const discs = new T.InstancedMesh(
    new T.CylinderGeometry(1, 0.94, 0.7, 48).translate(0, -0.35, 0),
    mat,
    islands.length,
  );
  const m = new T.Matrix4();
  islands.forEach(({ x, z, r }, i) =>
    discs.setMatrixAt(i, m.makeScale(r, 1, r).setPosition(x, 0, z)),
  );
  discs.receiveShadow = true;
  root.add(discs);
}

// Shards are a visual burst only. The simulation continues to own the wall.
export function fracture(root: T.Group, z: number) {
  const age = { value: 2 };
  const batch = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.ShaderMaterial({
      uniforms: { age },
      vertexShader: `uniform float age;varying float shade;
  void main(){
   float i=float(gl_InstanceID)+1.;
   vec3 p=instanceMatrix[3].xyz;
   float theta=age*(i*.17+3.);
   vec3 w=position*vec3(.085,.37,.125)*(1.-smoothstep(.35,.94,age));
   w.xy=mat2(cos(theta),-sin(theta),sin(theta),cos(theta))*w.xy;
   p+=vec3(p.x*1.9,2.8+sin(i)*3.-age*9.,-1.-6.*fract(i*.618))*age;
   shade=.44+.5*abs(cos(theta)*normal.y);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p+w,1.);
  }`,
      fragmentShader: `varying float shade;void main(){gl_FragColor=vec4(vec3(3.7,1.31,.24)*shade,1.);}`,
    }),
    96,
  );
  const m = new T.Matrix4();
  for (let i = 0; i < 96; i++)
    batch.setMatrixAt(
      i,
      m.makeTranslation(
        ((i % 12) - 5.5) * 0.53,
        Math.floor(i / 12) * 0.71 + 0.33,
        z,
      ),
    );
  batch.frustumCulled = false;
  root.add(batch);
  return {
    reset(t = 2) {
      age.value = t;
      batch.visible = t < 1;
    },
    update(dt: number) {
      age.value += dt;
      batch.visible = age.value < 1;
    },
  };
}
