import { currents, mineralGLSL, stoneField, stoneNormal } from "./mapMaterials";
import { shrineVotives } from "./votives";
import { grove } from "./grove";
import * as T from "three";
import { sanctuary, clock, occlusion } from "./sanctuary";
import { noise, air, atmosphere, eclipse, phase2, drift } from "./sky";
export { noise };
const pi = Math.PI,
  tau = 2 * pi,
  { sin, cos } = Math;
let seed = 1918;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const R = (a: number, b: number) => a + (b - a) * rand();
function pavement() {
  const c = document.createElement("canvas");
  c.width = c.height = 2048;
  const g = c.getContext("2d")!;
  g.fillStyle = "#192332";
  g.fillRect(0, 0, 2048, 2048);
  g.translate(1024, 1024);
  function ring(r: number, w: number, col: string, start = 0, end = tau) {
    g.beginPath();
    g.arc(0, 0, r, start, end);
    g.lineWidth = w;
    g.strokeStyle = col;
    g.stroke();
  }
  const brass = "#c9ae7b";
  for (let j = 0; j < 10; j++) {
    let n = Math.max(8, Math.floor((j + 1) * 0.8) * 8);
    for (let i = 0; i < n; i++) {
      const a = ((i + (j % 2) * 0.5) * tau) / n;
      const l = R(39, 51);
      ring(
        j * 102 + 51,
        100,
        "hsl(203 10% " + l + "%)",
        a + 0.0018,
        a + tau / n - 0.0018,
      );
      ring(j * 102 + 1.7, 1.4, "#bac5c6", a + 0.002, a + tau / n - 0.002);
      g.save();
      g.rotate(a);
      g.fillStyle = "#b3b7b3";
      g.fillRect(102 * j, 2, 102, 1);
      g.restore();
    }
  }
  for (let r of [106, 207, 504, 526, 910, 960, 993]) {
    ring(r, 8, "#384349");
    ring(r, 3, brass);
    ring(r + 6, 1.5, "#e3ccb1");
  }
  for (let k = 0; k < 96; k++) {
    g.rotate(tau / 96);
    g.fillStyle = brass;
    g.fillRect(915, -1, k % 4 ? 14 : 34, 2);
    if (k % 4 == 0) {
      g.beginPath();
      g.moveTo(450, 0);
      g.lineTo(515, 13);
      g.lineTo(557, 0);
      g.lineTo(515, -13);
      g.closePath();
      g.fill();
      g.fillStyle = "#45505b";
      g.fillRect(507, -4, 16, 8);
    }
    if (k % 12 == 0) {
      g.beginPath();
      g.moveTo(5, 0);
      g.lineTo(91, 23);
      g.lineTo(263, 0);
      g.lineTo(91, -23);
      g.closePath();
      g.strokeStyle = brass;
      g.lineWidth = 3;
      g.stroke();
    }
  }
  // Paired incised lotus petals inside the original compass. Keep the
  // outside of the seal fine so that it never reads like a damage zone.
  for (let i=0;i<16;i++){
    g.rotate(tau/16)
    for (const side of [-1,1]){
      g.beginPath()
      g.moveTo(115,0)
      g.bezierCurveTo(198,side*17,249,side*93,390,0)
      g.quadraticCurveTo(266,side*58,214,0)
      g.strokeStyle="#b09d777f";g.lineWidth=2;g.stroke()
    }
  }
  for (let i = 0; i < 320; i++) {
    let x = R(-1024, 1024),
      y = R(-1024, 1024),
      a = rand() * tau;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 12; k++) {
      a += R(-1, 1);
      x += cos(a) * rand() * 13;
      y += sin(a) * rand() * 13;
      g.lineTo(x, y);
    }
    g.strokeStyle = "#0c1421cf";
    g.lineWidth = R(0.4, 2.4);
    g.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export async function world(
  scene: T.Scene,
  device: T.WebGLRenderer,
  hero: T.Vector3,
) {
  const landscape = new T.Scene();
  const sun = new T.DirectionalLight(0xffcf97, 3.05);
  sun.position.set(-4.6, 13, -24);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -14.6,
    right: 14.6,
    top: 14.6,
    bottom: -14.6,
    near: 0.4,
    far: 54,
  });
  sun.shadow.normalBias = 0.014;
  sun.shadow.bias = -0.00011;
  const ambient = new T.HemisphereLight(0xc7ddff, 0x896066, 1.23);
  landscape.add(sun, ambient);
  const { crowns, spires } = await sanctuary(landscape);
  const sway = grove(landscape, occlusion, crowns, hero);
  atmosphere(landscape, clock, spires);
  // Capture the rendered sky and landmarks once, excluding actors and reflective ground.
  const generator = new T.PMREMGenerator(device);
  landscape.updateMatrixWorld(true);
  const env = generator.fromScene(landscape, 0, 0.12, 186, {
    size: 256,
    position: new T.Vector3(0, 0.42, 0),
  });
  scene.environment = env.texture;
  scene.environmentIntensity = 0.51;
  generator.dispose();
  scene.add(...landscape.children.slice());
  shrineVotives(scene, clock);
  currents(scene,clock,"shrine");
  const map = pavement();
  const strata = stoneField();
  const mat = new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.016,
    roughness: 0.74,
  });
  mat.onBeforeCompile = (s) => {
    s.uniforms.strata = {value:strata};
    s.uniforms.time = clock;
    s.uniforms.ecl = eclipse;
    s.uniforms.ph2 = phase2;
    s.vertexShader =
      "varying vec3 wp;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;",
      );
    s.fragmentShader =
      "uniform float time;varying vec3 wp;\n" +
      mineralGLSL + noise +
      air +
      s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 vec2 q=wp.xz;float r=length(q);
 float metal=smoothstep(.038,.189,diffuseColor.r-diffuseColor.b);
 float joint=1.-smoothstep(.019,.109,diffuseColor.g);
 vec4 rock=stone(q);
 float pits=rock.a;
 float patina=rock.b;
 float basin=noise2(q*vec2(.53,.94)+patina*.32);
 float wet=smoothstep(.55,.69,basin)*smoothstep(5.6,10.6,r)*(1.-metal);
 float dust=smoothstep(.29,.75,patina);
 float relief=(.115+.13*joint)*(1.-metal*.8)*(1.-wet*.8);
 float moss=joint*smoothstep(.48,.73,patina)*smoothstep(4.,12.,r);
 diffuseColor.rgb*=mix(vec3(.76,.86,.95),vec3(1.52,1.18,.76),metal)*(.55+patina*.72);
 diffuseColor.rgb*=1.-joint*.31-wet*.29;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.115,.049)*(.63+pits),moss*.87);
 diffuseColor.rgb+=vec3(.042,.037,.029)*pits*clamp(fwidth(joint),0.,1.);
  `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
 roughnessFactor=mix(mix(.48+.32*dust+.125*joint,.36+.13*pits,metal),.29,wet);`,
        )
        .replace(
          "#include <metalnessmap_fragment>",
          `#include <metalnessmap_fragment>
 metalnessFactor=metal*.71+wet*.075;`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `\n${stoneNormal}\n`,
        )
        .replace(
          "#include <opaque_fragment>",
          `outgoingLight=min(outgoingLight,vec3(.86));
 // Phase two: the brass inlays of the court light up as runes, pulsing outward.
 float rune=metal*(.4+.6*smoothstep(.2,.9,sin(time*2.6-r*.95)*.5+.5))*smoothstep(13.9,12.6,r);
 outgoingLight+=vec3(2.6,.42,.1)*rune*ph2*(.7+.3*pits);
 #include <opaque_fragment>`,
        )
        .replace(
          "#include <fog_fragment>",
          "gl_FragColor.rgb=atmosphere(gl_FragColor.rgb,wp,.7);",
        );
  };
  const floor = new T.Mesh(new T.CircleGeometry(14.05, 192), mat);
  floor.rotation.x = -pi / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const sunDay = sun.color.clone(),
    sunBlood = new T.Color(0xff6a3c),
    skyDay = ambient.color.clone(),
    skyBlood = new T.Color(0xd98a96),
    groundDay = ambient.groundColor.clone(),
    groundBlood = new T.Color(0x7c2a2c);
  // ult: Liberation's lighting domain, 0..1 for a moment. phase: the boss's
  // phase-two eclipse atmosphere, 0..1 and then there to stay.
  const fill=new T.DirectionalLight(0xadcaff,.28);
  fill.position.set(6,5,3);
  scene.add(fill,sun.target);
  const frost=new T.Color(0xa9eaff), rose=new T.Color(0xffac96);
  return (dt: number, ult: number, cameraDistance: number, phase = 0, chase=false, cool=0, abyss=false) => {
    clock.value += dt;
    eclipse.value = ult;
    phase2.value = phase;
    drift.value += dt * phase * 1.3;
    occlusion.value = cameraDistance - 0.21;
    if (!chase&&!abyss) sway(dt);
    // Keep the orthographic shadow frustum around the runner along the 147m route.
    const z=chase?hero.z:0;
    sun.position.z=z-24;sun.target.position.z=z;
    fill.color.lerpColors(rose,frost,chase?cool:1);
    fill.intensity=(chase?.83:abyss?.78:.24)*(1-ult*.78);
    sun.color.lerpColors(sunDay, sunBlood, phase);
    ambient.color.lerpColors(skyDay, skyBlood, phase);
    ambient.groundColor.lerpColors(groundDay, groundBlood, phase);
    if(chase){sun.color.lerp(frost,cool);ambient.color.lerp(frost,cool*.58)}
    sun.intensity = 3.05 - phase * 0.85 - ult * (2.67 - phase * 0.7);
    ambient.intensity = 1.23 - phase * 0.33 - ult * (0.69 - phase * 0.2);
    scene.environmentIntensity = 0.51 - phase * 0.13 - ult * 0.35;
  };
}
