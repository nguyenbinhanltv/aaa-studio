// The fox's intermission: a playable chase between phase one (the Torii arena)
// and Law Incarnate (src/foxarena.ts). Two beats, about 20-25 s:
//
//  A. Collapsing Crimson Bridge: Rin sprints up a bridge that rises out of the
//     void ahead of her and falls away behind, under raining chains and
//     monolith debris, with a wide lens and speed lines. A barrier slams onto
//     the path: [E] shatters it in a slow-motion golden burst, without losing
//     her stride.
//  B. Frost Void: fractured islands over cyan mist. Highlighted anchors take a
//     grapple ([T] or [E]): a frequency tether, a launch and a mid-air flip.
//     The portal on the last island drops her onto the phase-two grid.
//
// Falling off anything tethers her gently back to the last checkpoint. Space or
// Esc skips. main.ts moves Rin with its own gait; this module only steers her
// (`drive`), lifts her clamp (`free`) and takes over her position while she is
// flying, falling or being pulled back.
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { bridgeTrim, chainLinks, fracture, frostLandings } from "./crossing";
import { currents, mineralGLSL, sentinels, stoneField, stoneNormal } from "./mapMaterials";
import * as T from "three";
import { SPARK, EMBER, INK, type havoc } from "./havoc";
import { playSlot } from "./sound";

type Vfx = ReturnType<typeof havoc>;
const V = T.Vector3;
const { sin, cos, exp, min, max, abs, floor, PI } = Math;
const rnd = Math.random;
const smooth = T.MathUtils.smoothstep;

export type ChaseHost = {
  hurt(amount: number, from: T.Vector3, heavy?: boolean): boolean;
  impact(frames: number, crimson: boolean): void;
  jolt(weight: number): void;
  notice(text: string): void;
  /** A short slow-motion burst (time dilation). */
  slow(): void;
};

// Track: the bridge runs along -z from START_Z to BRIDGE_END.
const SEG = 3,
  SEGS = 30,
  START_Z = 8,
  BRIDGE_END = START_Z - SEG * SEGS,
  HALF_W = 2.7,
  BARRIER_Z = -40;
const ISLANDS = [
  { x: 0, z: BRIDGE_END - 5, r: 5 },
  { x: -3.2, z: BRIDGE_END - 21, r: 3.6 },
  { x: 3.2, z: BRIDGE_END - 37, r: 3.6 },
  { x: 0, z: BRIDGE_END - 54, r: 5.2 },
];
const PORTAL = new V(0, 2.5, BRIDGE_END - 57);
const ANCHORS = ISLANDS.slice(0, 3).map((a, k) => {
  const b = ISLANDS[k + 1];
  return new V((a.x + b.x) / 2, 5.6, (a.z + b.z) / 2);
});
const CRIMSON = "#d0102a",
  VERMILION = "#ff3a1c",
  GOLD = "#ffc64a",
  CYAN = "#6fe6ff",
  WHITE = "#f4fbff";

const NOISE = `
float chash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float cnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(chash(i),chash(i+vec2(1,0)),f.x),mix(chash(i+vec2(0,1)),chash(i+vec2(1,1)),f.x),f.y);}
`;
const BILLBOARD = `varying vec2 vUv;
void main(){vUv=uv;
 vec2 sc=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
 vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);
 mv.xy+=position.xy*sc;
 gl_Position=projectionMatrix*mv;}`;

type Beat = "off" | "bridge" | "islands";

export function foxChase(scene: T.Scene, vfx: Vfx, host: ChaseHost | null) {
  const root = new T.Group();
  root.name = "fox_chase";
  root.visible = false;
  scene.add(root);
  const u = { time: { value: 0 }, cool: { value: 0 }, speed: { value: 0 } };
  const m4 = new T.Matrix4(),
    m5 = new T.Matrix4(),
    quat = new T.Quaternion(),
    scl = new V(),
    a = new V(),
    b = new V(),
    c = new V(),
    up = new V(0, 1, 0),
    euler = new T.Euler();

  sentinels(root,u.time,u.cool);
  currents(root,u.time,"chase",u.cool,u.speed);
  const shards=fracture(root,BARRIER_Z);
  const trim=bridgeTrim(root,SEGS,SEG);
  // ---------------------------------------------------------------- sky
  const dome = new T.Mesh(
    new T.SphereGeometry(170, 40, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { time: u.time, cool: u.cool },
      vertexShader: `varying vec3 vD;
 void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}`,
      fragmentShader: `varying vec3 vD;uniform float time,cool;${NOISE}
 void main(){
  float y=vD.y,az=atan(vD.z,vD.x);
  float clouds=cnoise(vec2(az*5.+time*.06,y*7.-time*.12))*.6+cnoise(vec2(az*13.-time*.1,y*19.))*.4;
  vec3 hotH=vec3(.42,.035,.04),hotT=vec3(.02,.002,.01),hotB=vec3(.16,.01,.02);
  vec3 coldH=vec3(.16,.4,.58),coldT=vec3(.006,.02,.05),coldB=vec3(.07,.2,.3);
  vec3 H=mix(hotH,coldH,cool),Tp=mix(hotT,coldT,cool),B=mix(hotB,coldB,cool);
  vec3 c=mix(H,Tp,smoothstep(0.,.35,y));
  c=mix(c,B,smoothstep(0.,-.35,y));
  c*=.65+.7*clouds*smoothstep(.6,0.,abs(y));
  // Bright rift ahead (down the track).
  c+=mix(vec3(1.2,.2,.1),vec3(.6,1.,1.3),cool)*pow(max(0.,dot(vD,normalize(vec3(0.,.08,-1.)))),14.)*.6;
  float curtain=cnoise(vec2(az*12.+time*.04,y*1.2));
  c+=cool*vec3(.08,.34,.39)*smoothstep(.46,.9,curtain)*exp(-abs(y-.17)*5.);
  gl_FragColor=vec4(c,1.);}`,
    }),
  );
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  root.add(dome);
  const mist = new T.Mesh(
    new T.PlaneGeometry(340, 340).rotateX(-PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { time: u.time, cool: u.cool },
      vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `varying vec3 vW;uniform float time,cool;${NOISE}
 void main(){
  vec2 q=vW.xz*.04+vec2(time*.03,time*.07);
  float n=cnoise(q)*.55+cnoise(q*2.4+5.)*.3+cnoise(q*5.3-2.)*.15;
  float m=smoothstep(.34,.82,n);
  m+=.52*smoothstep(.32,.88,cnoise(q*.61-vec2(time*.081,0.)))*cool;
  vec3 col=mix(vec3(1.,.09,.07),vec3(.35,.8,1.),cool);
  gl_FragColor=vec4(col*m*.32,1.);}`,
    }),
  );
  mist.position.y = -11;
  mist.renderOrder = -5;
  mist.frustumCulled = false;
  root.add(mist);

  // ---------------------------------------------------------------- bridge
  const deckMat = new T.MeshStandardMaterial({
    color: 0x514152,
    roughness: 0.66,
    metalness: 0.1,
  });
  deckMat.customProgramCacheKey = () => "chase-deck";
  const danger=new T.InstancedBufferAttribute(new Float32Array(SEGS),1).setUsage(T.DynamicDrawUsage);
  const strata=stoneField();
  deckMat.onBeforeCompile = (s) => {
    s.uniforms.strata={value:strata};
    s.uniforms.chTime = u.time;
    s.vertexShader =
      "attribute float danger;varying float risk;varying vec3 vDeck,deckWorld;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vDeck=position;risk=danger;deckWorld=(instanceMatrix*vec4(position,1.)).xyz;",
      );
    s.fragmentShader =
      mineralGLSL+"uniform float chTime;varying float risk;varying vec3 vDeck,deckWorld;\n" +
      s.fragmentShader
       .replace("#include <color_fragment>",`#include <color_fragment>
 vec4 rock=stone(deckWorld.xz);
 float relief=.26;
 float top=smoothstep(-.07,-.012,vDeck.y);
 float x=abs(vDeck.x);
 float rail=stroke(x-2.56,.046)+.35*stroke(x-2.36,.013);
 float seam=stroke(abs(vDeck.z)-1.376,.019);
 float joint=stroke(abs(vDeck.z)-.48,.014)+stroke(fract((vDeck.x+step(.48,abs(vDeck.z))*.69)/1.38)-.5,.009);
 float stud=stroke(abs(x-2.13)+abs(vDeck.z)-.15,.018);
 diffuseColor.rgb*=(.52+rock.b*.86)*(1.-.64*joint);
 diffuseColor.rgb+=vec3(.17,.075,.021)*(rail+stud);
 `)
       .replace("#include <normal_fragment_maps>",stoneNormal)
       .replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
 float arrow=stroke(vDeck.z-x*.54+.28,.044)*(1.-smoothstep(.52,.76,x));
 float flow=.38+.62*pow(.5+.5*cos(deckWorld.z*1.4+chTime*11.),3.);
 vec3 clear=vec3(1.68,.69,.16)*(rail*.53+stud*.54+seam*.24+arrow*flow*.78);
 vec3 fall=vec3(2.6,.035,.013)*(.26+rail+seam+joint*.36+arrow);
 totalEmissiveRadiance+=mix(clear,fall,risk)*top+vec3(.25,.028,.007)*(1.-top);`);
  };
  const decks = new T.InstancedMesh(
    new RoundedBoxGeometry(5.6, 0.5, SEG * 0.97,1,.064).translate(0, -0.25, 0),
    deckMat,
    SEGS,
  );
  // Lacquered posts and the torii-style arches, as scaled unit boxes.
  const ARCH_EVERY = 6,
    ARCHES = Math.floor(SEGS / ARCH_EVERY),
    LACQUER = SEGS * 2 + ARCHES * 4;
  const lacquer = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    new T.MeshStandardMaterial({ color: 0x8c1218, roughness: 0.45, metalness: 0.05 }),
    LACQUER,
  );
  const lanterns = new T.InstancedMesh(
    new T.SphereGeometry(0.12, 10, 8),
    new T.MeshBasicMaterial({ color: new T.Color(1.6, 0.45, 0.16) }),
    SEGS * 2,
  );
  for (const mesh of [decks, lacquer, lanterns]) {
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    root.add(mesh);
  }
  decks.geometry.setAttribute("danger",danger);
  decks.receiveShadow = true;
  const frameParts=[
          [-2.95, 0, 0.42, 5.4, 0.42],
          [2.95, 0, 0.42, 5.4, 0.42],
          [0, 5.25, 7.6, 0.42, 0.62],
          [0, 4.55, 6.4, 0.26, 0.38],
        ];
  const segY = new Float32Array(SEGS),
    segV = new Float32Array(SEGS),
    segRX = new Float32Array(SEGS),
    segRZ = new Float32Array(SEGS),
    segState = new Uint8Array(SEGS); // 0 sunk, 1 risen, 2 falling
  const segZ = (i: number) => START_Z - (i + 0.5) * SEG;
  const segAt = (z: number) => floor((START_Z - z) / SEG);
  function updateBridge(dt: number, heroZ: number, safeZ: number) {
    trim.begin();
    let n = 0,
      l = 0;
    for (let i = 0; i < SEGS; i++) {
      const z = segZ(i);
      // Rises out of the void ahead of her, falls away behind her.
      if (segState[i] === 0 && z > heroZ - 30) segState[i] = 1;
      if (segState[i] === 1 && z > max(heroZ, safeZ) + 9 && i < SEGS - 1) {
        segState[i] = 2;
        segV[i] = -1;
      }
      if (segState[i] === 1) {
        segY[i] += (0 - segY[i]) * (1 - exp(-dt * 6));
      } else if (segState[i] === 2) {
        segV[i] -= 22 * dt;
        segY[i] += segV[i] * dt;
        segRX[i] += dt * (0.6 + (i % 3) * 0.3);
        segRZ[i] += dt * ((i % 2) - 0.5) * 1.2;
        if (segY[i] < -60) segY[i] = -60;
      }
      euler.set(segRX[i], 0, segRZ[i]);
      quat.setFromEuler(euler);
      m4.compose(a.set(0, segY[i], z), quat, scl.set(1, 1, 1));
      decks.setMatrixAt(i, m4);
      trim.set(i,m4,i%ARCH_EVERY===2);
      danger.setX(i,segState[i]===2?1:segState[i]===1&&i<SEGS-1?smooth(z-max(heroZ,safeZ),5,9):0);
      // Posts and lanterns at its front edge.
      for (let side=-1;side<=1;side+=2) {
        m5.compose(b.set(side * 2.75, 0, -SEG / 2 + 0.2), quat.identity(), scl.set(0.24, 1.15, 0.24));
        lacquer.setMatrixAt(n++, m5.premultiply(m4));
        m5.makeTranslation(side * 2.75, 1.32, -SEG / 2 + 0.2);
        lanterns.setMatrixAt(l++, m5.premultiply(m4));
      }
      if (i % ARCH_EVERY === 2) {
        for (let j=0;j<frameParts.length;j++) {
          const part=frameParts[j],x=part[0],y=part[1],sx=part[2],sy=part[3],sz=part[4];
          m5.compose(b.set(x, y, 0), quat.identity(), scl.set(sx, sy, sz));
          lacquer.setMatrixAt(n++, m5.premultiply(m4));
        }
      }
    }
    trim.flush();
    danger.needsUpdate=true;
    decks.instanceMatrix.needsUpdate = true;
    lacquer.instanceMatrix.needsUpdate = true;
    lanterns.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- chains
  const chainMat = new T.MeshStandardMaterial({ color: 0x1c1618, roughness: 0.5, metalness: 0.7 });
  chainMat.customProgramCacheKey = () => "chase-chain";
  chainMat.onBeforeCompile = (s) => {
    s.uniforms.chTime = u.time;
    s.vertexShader =
      "varying vec3 vCw;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vCw=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;",
      );
    s.fragmentShader =
      "uniform float chTime;varying vec3 vCw;\n" +
      s.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
 float link=.19+.6*smoothstep(.6,1.,cos(vCw.y*1.1));
 totalEmissiveRadiance+=vec3(1.4,.1,.06)*link*(.35+.3*sin(chTime*3.+vCw.y));`,
      );
  };
  const CHAINS = 14;
  const chains = new T.InstancedMesh(
    chainLinks(),
    chainMat,
    CHAINS,
  );
  chains.instanceMatrix.setUsage(T.DynamicDrawUsage);
  chains.frustumCulled = false;
  root.add(chains);
  const chainBase = Array.from({ length: 10 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    return {
      bottom: new V(side * (3.8 + rnd() * 3), -8, START_Z - 6 - i * 8.5),
      top: new V(side * (9 + rnd() * 8), 48, START_Z - 16 - i * 8.5),
      phase: rnd() * 6,
    };
  });
  function setChain(i: number, from: T.Vector3, to: T.Vector3) {
    c.subVectors(to, from);
    const len = c.length();
    quat.setFromUnitVectors(up, c.normalize());
    m4.compose(from, quat, scl.set(1, len, 1));
    chains.setMatrixAt(i, m4);
  }

  // ---------------------------------------------------------------- barrier
  const barrierU = { time: u.time, amount: { value: 0 } };
  const barrier = new T.Mesh(
    new T.PlaneGeometry(6.4, 6.2).translate(0, 3.1, 0),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      uniforms: barrierU,
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vUv;uniform float time,amount;${NOISE}
 void main(){
  vec2 p=vUv*vec2(6.4,6.2);
  vec2 h=vec2(p.x*1.6+p.y*.8,p.y*1.4);
  vec2 g=abs(fract(h)-.5);
  float cell=smoothstep(.42,.5,max(g.x,g.y));
  float n=cnoise(p*1.3+vec2(0.,-time*1.5));
  float edge=smoothstep(.9,1.,max(abs(vUv.x*2.-1.),abs(vUv.y*2.-1.)));
  float glyph=step(.86,cnoise(floor(p*5.)+floor(time*6.)))*.35;
  vec3 c=vec3(2.4,.16,.1)*(cell*.8+n*.35+edge*1.4)+vec3(2.2,1.4,.4)*glyph;
  gl_FragColor=vec4(c*amount*(.75+.25*sin(time*14.)),1.);}`,
    }),
  );
  barrier.position.set(0, 18, BARRIER_Z);
  barrier.frustumCulled = false;
  root.add(barrier);
  let barrierState = 0, // 0 waiting, 1 slamming, 2 down, 3 shattered
    barrierY = 18,
    barrierV = 0;

  // ---------------------------------------------------------------- debris
  const DEBRIS = 12;
  const debrisMat = new T.MeshStandardMaterial({ color: 0x0d0a10, roughness: 0.55, metalness: 0.25 });
  debrisMat.customProgramCacheKey = () => "chase-debris";
  debrisMat.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 vDb;\n" +
      s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vDb=position;");
    s.fragmentShader =
      "varying vec3 vDb;\n" +
      s.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
 vec3 e=abs(vDb)/vec3(.5,.9,.5);
 totalEmissiveRadiance+=vec3(2.2,.18,.1)*step(1.5,step(.9,e.x)+step(.94,e.y)+step(.9,e.z));`,
      );
  };
  const debris = new T.InstancedMesh(new T.BoxGeometry(1, 1.8, 1), debrisMat, DEBRIS);
  debris.instanceMatrix.setUsage(T.DynamicDrawUsage);
  debris.frustumCulled = false;
  debris.castShadow = true;
  root.add(debris);
  const rocks = Array.from({ length: DEBRIS }, () => ({
    on: 0, // 0 idle, 1 falling, 2 landed
    p: new V(),
    v: 0,
    t: 0,
    axis: new V(1, 0, 0),
    spin: 0,
  }));
  let debrisAcc = 0;
  const idleRock = (r:typeof rocks[number])=>!r.on;
  const wake:import("./havoc").Emit={radius:.3,speed:[.2,1],color:CYAN,alt:WHITE,life:[.3,.7]};

  // ---------------------------------------------------------------- islands
  const stone = new T.MeshStandardMaterial({ color: 0x4c5a6c, roughness: 0.9, flatShading: true });
  frostLandings(root,ISLANDS);
  const sections:T.BufferGeometry[]=[];
  for (const isl of ISLANDS) {
    const under = new T.ConeGeometry(isl.r * 0.94, isl.r * 2.3, 16, 4);
    under.rotateX(PI).translate(0, -0.7 - isl.r * 1.15, 0);
    const pos = under.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > -0.75) continue;
      pos.setXYZ(i, pos.getX(i) + (rnd() - 0.5) * 0.7, pos.getY(i) + (rnd() - 0.5) * 0.5, pos.getZ(i) + (rnd() - 0.5) * 0.7);
    }
    under.computeVertexNormals();
    sections.push(under.translate(isl.x,0,isl.z));
  }
  root.add(new T.Mesh(mergeGeometries(sections),stone));
  // Floating fragments around the island path.
  const FRAGS = 34;
  const frags = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), stone, FRAGS);
  const fragData = Array.from({ length: FRAGS }, (_, i) => {
    const ang = rnd() * PI * 2,
      r = 9 + rnd() * 30;
    return {
      p: new V(sin(ang) * r, -6 + rnd() * 16, BRIDGE_END - 4 - (i / FRAGS) * 70 + cos(ang) * 6),
      s: 0.4 + rnd() * 1.8,
      ph: rnd() * 6,
    };
  });
  frags.instanceMatrix.setUsage(T.DynamicDrawUsage);
  frags.frustumCulled = false;
  root.add(frags);

  // Anchors: a glowing core and a billboard ring that turns gold when live.
  const anchorRingMat = (color: T.Color) =>
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.NormalBlending,
      uniforms: { time: u.time, color: { value: color }, live: { value: 0 } },
      vertexShader: BILLBOARD,
      fragmentShader: `varying vec2 vUv;uniform float time,live;uniform vec3 color;
 void main(){
  float r=length(vUv-.5)*2.;
  vec2 q=abs(vUv-.5)*2.;
  float band=abs(r-.69-.042*live*sin(time*6.));
  float tick=abs(q.x+q.y-.895);
  float crosshair=(1.-smoothstep(.021,.05,tick))*smoothstep(.74,.83,r);
  float alpha=max(1.-smoothstep(.062,.102,band),crosshair);
  float shine=1.-smoothstep(.015,.039,band);
  vec3 light=mix(color,vec3(2.65,1.54,.29),live);
  gl_FragColor=vec4(mix(vec3(.008,.039,.081),light,max(shine,crosshair)),alpha*(.66+.34*live));}`,
    });
  const anchors = ANCHORS.map((at) => {
    const core = new T.Mesh(
      new T.OctahedronGeometry(0.42),
      new T.MeshBasicMaterial({ color: new T.Color(0.6, 2.2, 2.6) }),
    );
    const ringMat = anchorRingMat(new T.Color(0.4, 1.6, 2.2));
    const ring = new T.Mesh(new T.PlaneGeometry(1, 1), ringMat);
    ring.scale.setScalar(2.2);
    ring.frustumCulled = false;
    core.position.copy(at);
    ring.position.copy(at);
    root.add(core, ring);
    return { core, ring, live: ringMat.uniforms.live as { value: number } };
  });

  // Tether: a stretched cylinder with bands flowing toward the anchor.
  const tether = new T.Mesh(
    new T.CylinderGeometry(0.05, 0.05, 1, 6, 1, true).translate(0, 0.5, 0),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { time: u.time },
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vUv;uniform float time;
 void main(){float band=.55+.45*sin(vUv.y*60.-time*40.);
  gl_FragColor=vec4(vec3(.7,2.2,2.8)*band,1.);}`,
    }),
  );
  tether.visible = false;
  tether.frustumCulled = false;
  root.add(tether);
  function setTether(from: T.Vector3, to: T.Vector3) {
    c.subVectors(to, from);
    tether.position.copy(from);
    tether.scale.set(1, c.length(), 1);
    tether.quaternion.setFromUnitVectors(up, c.normalize());
    tether.visible = true;
  }

  // Portal: ring and swirl, crimson Law Incarnate glowing through it.
  const portal = new T.Group();
  const portalRing = new T.Mesh(
    new T.TorusGeometry(2.3, 0.16, 12, 72),
    new T.MeshBasicMaterial({ color: new T.Color(1.6, 2.4, 2.8) }),
  );
  const portalDisc = new T.Mesh(
    new T.CircleGeometry(2.25, 64),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { time: u.time },
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vUv;uniform float time;${NOISE}
 void main(){vec2 p=(vUv-.5)*2.;float r=length(p),an=atan(p.y,p.x);
  float sw=.5+.5*sin(an*4.-log(r+.03)*6.+time*4.);
  vec3 c=mix(vec3(1.8,.14,.1),vec3(.6,1.9,2.4),smoothstep(.15,.95,r));
  c*=.45+.8*sw*(.6+.4*cnoise(vec2(an*3.,r*5.-time)));
  gl_FragColor=vec4(c,.92*smoothstep(1.,.85,r));}`,
    }),
  );
  portal.add(portalRing, portalDisc);
  portal.position.copy(PORTAL);
  root.add(portal);

  // Speed lines: a screen-space quad drawn over everything in the scene pass.
  const speedLines = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { time: u.time, amount: u.speed, cool: u.cool },
      vertexShader: `varying vec2 vP;void main(){vP=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 vP;uniform float time,amount,cool;${NOISE}
 void main(){
  vec2 p=vP*vec2(1.6,1.);float r=length(p),an=atan(p.y,p.x);
  float id=floor(an*70.);
  float pick=step(.72,chash(vec2(id,3.)));
  float run=fract(r*.9-time*(2.2+chash(vec2(id,7.))*2.)+chash(vec2(id,1.)));
  float streak=pick*smoothstep(.0,.15,run)*(1.-smoothstep(.15,.55,run));
  float thin=1.-smoothstep(.0,.5,abs(fract(an*70.)-.5)*2.);
  float mask=smoothstep(.55,1.25,r);
  vec3 col=mix(vec3(1.4,.75,.6),vec3(.8,1.5,1.8),cool);
  gl_FragColor=vec4(col*streak*thin*mask*amount*.55,1.);}`,
    }),
  );
  speedLines.renderOrder = 999;
  speedLines.frustumCulled = false;
  root.add(speedLines);

  // ---------------------------------------------------------------- prompt
  const prompt = document.createElement("div");
  prompt.id = "foxPrompt";
  Object.assign(prompt.style, {
    position: "fixed",
    left: "50%",
    top: "62%",
    transform: "translate(-50%,-50%) scale(1)",
    padding: "10px 22px",
    font: "600 20px/1.2 Georgia, serif",
    letterSpacing: "0.06em",
    color: "#fff6e0",
    background: "rgba(20,4,8,.62)",
    border: "1px solid #ffc64a",
    borderRadius: "3px",
    pointerEvents: "none",
    zIndex: "40",
    // Shown and hidden by visibility only: creating or destroying a DOM layer
    // mid-fight stalls Chrome's raster (see the HUD notes). No box-shadow.
    visibility: "hidden",
    whiteSpace: "nowrap",
  } as Partial<CSSStyleDeclaration>);
  const skipHint = document.createElement("div");
  Object.assign(skipHint.style, {
    position: "fixed",
    right: "18px",
    bottom: "120px",
    font: "500 12px/1 system-ui, sans-serif",
    letterSpacing: "0.12em",
    color: "rgba(255,240,230,.7)",
    pointerEvents: "none",
    zIndex: "40",
    visibility: "hidden",
  } as Partial<CSSStyleDeclaration>);
  skipHint.textContent = "SPACE / ESC · SKIP";
  document.body.append(prompt, skipHint);
  const grappleLabels=Array.from({length:40},(_,m)=>"<b style='color:#ffcf72'>◆ LOCKED</b> &nbsp; "+m+" m &nbsp; [T] / [E] &nbsp; Grapple");
  let promptShown = "";
  function showPrompt(text: string, color = "#ffc64a") {
    if (text === promptShown) return;
    promptShown = text;
    prompt.style.visibility = text ? "visible" : "hidden";
    if (text) prompt.innerHTML = text; // static strings from this module only
    prompt.style.borderColor = color;
  }

  // ---------------------------------------------------------------- state
  let beat: Beat = "off",
    time = 0,
    done = false,
    falling = false,
    fallV = 0,
    recoverT = -1,
    grapple = -1, // anchor index while flying
    flyT = 0,
    flip = 0,
    island = 0,
    cooled = false,
    lensNow = 0,
    liftNow = 0;
  const drive = new V(),
    checkpoint = new V(),
    fallFrom = new V(),
    flyFrom = new V(),
    flyTo = new V(),
    flee = new V(),
    heroRef = { v: new V() };
  const held = new Set<string>();
  let request: "" | "act" | "skip" = "";
  let heroObject: T.Object3D | null = null;

  // Keys: E / T act, Space / Esc skip. Taken before main.ts sees them while the
  // chase runs, so E is not a Resonance dash and T does not toggle training.
  const onKey = (e: KeyboardEvent) => {
    if (beat === "off") return;
    if (e.type === "keyup") {
      held.delete(e.code);
      return;
    }
    held.add(e.code);
    if (["KeyE", "KeyT", "Space", "Escape"].includes(e.code)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      request = e.code === "Space" || e.code === "Escape" ? "skip" : "act";
    }
  };
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("keyup", onKey, true);

  function supported(p: T.Vector3) {
    if (p.z <= START_Z && p.z >= BRIDGE_END && abs(p.x) <= HALF_W) {
      const i = segAt(p.z);
      if (i >= 0 && i < SEGS && segState[i] === 1 && abs(segY[i]) < 0.6) return -1;
    }
    for (let k = 0; k < ISLANDS.length; k++) {
      const isl = ISLANDS[k];
      if (Math.hypot(p.x - isl.x, p.z - isl.z) <= isl.r + 0.15) return k;
    }
    return -2;
  }

  function start(hero: T.Vector3, heroObj: T.Object3D | null) {
    heroObject = heroObj;
    heroRef.v = hero;
    beat = "bridge";
    time = 0;
    done = false;
    falling = false;
    recoverT = grapple = -1;
    island = 0;
    cooled = false;
    request = "";
    u.cool.value = 0;
    root.visible = true;
    hero.set(0, 0, START_Z - 2);
    checkpoint.copy(hero);
    flee.set(0, 2.2, hero.z - 15);
    for (let i = 0; i < SEGS; i++) {
      const near = segZ(i) > hero.z - 22;
      segState[i] = near ? 1 : 0;
      segY[i] = near ? 0 : -14 - rnd() * 6;
      segV[i] = segRX[i] = segRZ[i] = 0;
    }
    barrierState = 0;
    shards.reset();
    barrier.scale.setScalar(1);
    barrierY = 18;
    barrierU.amount.value = 1;
    barrier.visible = true;
    for (const r of rocks) r.on = 0;
    skipHint.style.visibility = "visible";
    showPrompt("");
    host?.notice("Chase · the bridge is collapsing");
  }
  function inspectIslands(hero:T.Vector3){
    beat="islands";
    island=0;
    const first=ISLANDS[0];
    hero.set(first.x,0,first.z);
    checkpoint.copy(hero);
    cooled=true;u.cool.value=1;
    barrierState=3;barrier.visible=false;
    barrierU.amount.value=0;
    flee.copy(PORTAL);
    showPrompt("");
  }
  function stop() {
    beat = "off";
    root.visible = false;
    tether.visible = false;
    showPrompt("");
    skipHint.style.visibility = "hidden";
    held.clear();
    if (heroObject) heroObject.rotation.x = 0;
    lensNow = liftNow = 0;
    u.speed.value = 0;
  }

  // ---------------------------------------------------------------- per frame
  /**
   * Advance the chase. `hero` is main.ts's position vector (changed in place);
   * `invincible` / `armed` gate damage. Returns true once she is through the
   * portal (or skipped).
   */
  function update(dt: number, hero: T.Vector3, heroSpeed: number) {
    u.time.value += dt;
    if (beat === "off") return false;
    time += dt;
    shards.update(dt);
    dome.position.copy(hero);
    mist.position.x = hero.x;
    mist.position.z = hero.z;
    if (request === "skip") {
      request = "";
      done = true;
      return true;
    }
    const act = request === "act";
    request = "";
    const where = supported(hero);

    // ---- Segment A: the bridge.
    if (beat === "bridge") {
      // Steering: A / D across the bridge; the run itself never stops.
      const steer = +held.has("KeyD") - +held.has("KeyA");
      drive.set(steer * 0.55, 0, -1).normalize();
      // The barrier slams down ahead; [E] shatters it.
      if (barrierState === 0 && hero.z < BARRIER_Z + 17) {
        barrierState = 1;
        barrierV = 0;
      }
      if (barrierState === 1) {
        barrierV -= 70 * dt;
        barrierY = max(0, barrierY + barrierV * dt);
        if (barrierY <= 0) {
          barrierState = 2;
          host?.impact(2, true);
          host?.jolt(0.7);
          playSlot("sfx_boss_cataclysm_slam", 1.22, 0.82);
          a.set(0, 0.3, BARRIER_Z);
          vfx.shock(a, 0.9, 0.5);
          vfx.emit(SPARK, 50, a, { dir: b.set(0, 1, 0.3), cone: 1, speed: [5, 14], color: VERMILION, alt: GOLD });
          vfx.emit(INK, 14, a, { speed: [2, 6], color: "#1a0408" });
        }
      }
      if (barrierState === 2) {
        showPrompt("Press <b style='color:#ffc64a'>[E]</b> — Shatter Chains");
        if (act && hero.z - BARRIER_Z < 18) shatter();
        // Until it breaks, the wall holds her (no fail, no soft-lock).
        else if (hero.z < BARRIER_Z + 0.9) hero.z = BARRIER_Z + 0.9;
      }
      barrier.position.y = barrierY;
      if (barrierState === 3) {
        barrierU.amount.value = max(0, barrierU.amount.value - dt * 3.5);
        barrier.scale.set(1 + (1 - barrierU.amount.value) * 0.6, barrierU.amount.value, 1);
        barrier.visible = barrierU.amount.value > 0.01;
      }
      // Debris raining onto the path ahead.
      debrisAcc += dt;
      if (debrisAcc > 0.5 && hero.z > BRIDGE_END + 14) {
        debrisAcc = 0;
        const r = rocks.find(idleRock);
        if (r) {
          r.on = 1;
          r.p.set((rnd() - 0.5) * 9, 22 + rnd() * 6, hero.z - 10 - rnd() * 22);
          r.v = -3;
          r.t = 0;
          r.axis.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
          r.spin = 3 + rnd() * 4;
        }
      }
      // Off the end of the bridge: the frost void.
      if (hero.z < BRIDGE_END + 1.5 && !cooled) {
        cooled = true;
        host?.impact(1, false);
        host?.notice("Frost Void · grapple the anchors");
        playSlot("sfx_cutscene_whoosh", 1.08, 0.88);
        a.copy(hero).setY(1);
        vfx.shock(a, 1, 0.6);
      }
      if (where >= 0 && hero.z < BRIDGE_END - 0.5) {
        beat = "islands";
        island = where;
        drive.set(0, 0, 0);
      }
      flee.lerp(a.set(0, 2.4, max(hero.z - 15, PORTAL.z - 4)), 1 - exp(-dt * 3));
    }
    u.cool.value += ((cooled ? 1 : 0) - u.cool.value) * (1 - exp(-dt * 2.5));

    // ---- Segment B: islands and grapples.
    let live = -1;
    if (beat === "islands") {
      if (where >= 0 && grapple < 0 && !falling) island = where;
      if (grapple < 0 && !falling && recoverT < 0 && where >= 0 && where < ANCHORS.length)
        live = where;
      flee.lerp(a.set(PORTAL.x, 3.2, PORTAL.z - 4), 1 - exp(-dt * 2));
      if (live >= 0) {
        showPrompt(grappleLabels[min(39,Math.round(hero.distanceTo(ANCHORS[live])))], CYAN);
        if (act) launch(live, hero);
      } else if (grapple < 0) showPrompt("");
      // Through the portal: on to Law Incarnate.
      if (where === ISLANDS.length - 1 && Math.hypot(hero.x - PORTAL.x, hero.z - PORTAL.z) < 1.8) {
        done = true;
        return true;
      }
    }
    for (let k = 0; k < anchors.length; k++) {
      const an = anchors[k];
      an.live.value += ((k === live ? 1 : 0) - an.live.value) * (1 - exp(-dt * 10));
      an.core.rotation.y += dt * 2;
      an.core.scale.setScalar(1 + 0.25 * an.live.value * sin(time * 9));
    }

    // ---- Her body: flying, falling, being pulled back, or on her feet.
    if (grapple >= 0) {
      flyT += dt;
      const t = min(1, flyT / 1.1);
      a.lerpVectors(flyFrom, flyTo, t);
      a.y = 4.2 * 4 * t * (1 - t) * (1 - t * 0.15);
      // Forward flip about her hips.
      flip = -2 * PI * smooth(t, 0.12, 0.86);
      const hip = 0.95;
      hero.set(a.x, a.y + hip - hip * cos(flip), a.z - hip * sin(flip));
      if (t < 0.55) setTether(b.copy(hero).setY(hero.y + 1.2), ANCHORS[grapple]);
      else tether.visible = false;
      if (dt > 0) {
        vfx.emit(EMBER, 3, b.copy(hero).setY(hero.y + 1), wake);
      }
      if (t >= 1) {
        grapple = -1;
        flip = 0;
        hero.y = 0;
        tether.visible = false;
        a.copy(hero).setY(0.2);
        vfx.shock(a, 0.5, 0.4);
        vfx.emit(EMBER, 24, a, { ring: 0.8, up: 1.5, color: CYAN, alt: WHITE });
        playSlot("sfx_dodge_whoosh", 0.82, 0.72);
        host?.jolt(0.3);
        checkpoint.copy(hero);
      }
      drive.set(0, 0, 0);
    } else if (recoverT >= 0) {
      recoverT += dt;
      const t = min(1, recoverT / 0.75);
      const e = smooth(t, 0, 1);
      hero.lerpVectors(fallFrom, checkpoint, e);
      hero.y = fallFrom.y * (1 - e) + 3 * sin(PI * e);
      setTether(b.copy(hero).setY(hero.y + 1.2), a.copy(checkpoint).setY(4));
      if (t >= 1) {
        recoverT = -1;
        hero.copy(checkpoint).setY(0);
        tether.visible = false;
        vfx.rune(a.copy(hero).setY(0.05), 1.1, 0.7, CYAN, 1);
      }
      drive.set(0, 0, 0);
    } else if (where === -2) {
      // Nothing under her: fall (main's gait keeps moving x/z, held here).
      if (!falling) {
        falling = true;
        fallV = 0;
        fallFrom.copy(hero);
      }
      fallV -= 24 * dt;
      fallFrom.y += fallV * dt;
      hero.copy(fallFrom);
      drive.set(0, 0, 0);
      if (fallFrom.y < -6) {
        falling = false;
        recoverT = 0;
        host?.notice("Recovered");
      }
    } else {
      falling = false;
      hero.y = 0;
      // Last safe ground: toward the middle of the bridge, or the island centre.
      if (where === -1) checkpoint.set(max(-1.2, min(1.2, hero.x)), 0, hero.z);
      else if (where >= 0) checkpoint.set(ISLANDS[where].x, 0, ISLANDS[where].z);
    }
    if (heroObject) heroObject.rotation.x = flip;

    // ---- World props.
    updateBridge(dt, hero.z, checkpoint.z);
    for (let i = 0; i < CHAINS; i++) {
      if (i < chainBase.length) {
        const ch = chainBase[i];
        b.copy(ch.top);
        b.x += sin(time * 0.6 + ch.phase) * 2;
        setChain(i, ch.bottom, b);
      } else {
        // The barrier's own chains: up into the sky until they shatter.
        const k = i - chainBase.length,
          side = k % 2 ? 1 : -1;
        if (barrierState === 3) {
          m4.makeScale(0, 0, 0);
          chains.setMatrixAt(i, m4);
        } else {
          a.set(side * (2.6 + floor(k / 2) * 0.4), barrierY + 6, BARRIER_Z);
          b.set(side * (10 + k * 3), barrierY + 40, BARRIER_Z - 12);
          setChain(i, a, b);
        }
      }
    }
    chains.instanceMatrix.needsUpdate = true;
    updateDebris(dt, hero);
    for (let i = 0; i < FRAGS; i++) {
      const f = fragData[i];
      quat.setFromEuler(euler.set(time * 0.1 + f.ph, time * 0.15, 0));
      m4.compose(a.copy(f.p).setY(f.p.y + sin(time * 0.5 + f.ph) * 0.6), quat, scl.setScalar(f.s));
      frags.setMatrixAt(i, m4);
    }
    frags.instanceMatrix.needsUpdate = true;
    portalDisc.rotation.z += dt * 0.6;

    // ---- Lens, speed lines, camera lift.
    const moving = beat === "bridge" ? smooth(heroSpeed, 2, 7) : 0;
    const lensGoal = grapple >= 0 ? 10 : beat === "bridge" ? 4 + 6 * moving : 4;
    lensNow += (lensGoal - lensNow) * (1 - exp(-dt * 4));
    u.speed.value += ((grapple >= 0 ? 1 : moving) - u.speed.value) * (1 - exp(-dt * 6));
    liftNow += (max(0, grapple >= 0 || recoverT >= 0 ? hero.y : 0) * 0.7 - liftNow) * (1 - exp(-dt * 6));
    return false;
  }

  function shatter() {
    barrierState = 3;
    shards.reset(0);
    showPrompt("");
    host?.slow();
    host?.jolt(0.8);
    host?.notice("Chains shattered");
    playSlot("sfx_stagger_break", 1.06, 0.98);
    playSlot("sfx_perfect_dodge_slowmo", 1.08, 0.72);
    // The burst opens ahead of her, so the camera behind her sees it break.
    a.set(0, 2.2, BARRIER_Z - 2.5);
    vfx.shock(a, 1.4, 0.7);
    vfx.sphere(a, 0.4, 3.2, 0.45, GOLD, 0);
    vfx.flare(a, GOLD, 40);
    vfx.emit(SPARK, 110, a, { dir: b.set(0, 0.3, -1), cone: 1.6, speed: [6, 20], color: GOLD, alt: WHITE });
    vfx.emit(EMBER, 80, a, { radius: 2.6, up: 3, speed: [2, 9], color: GOLD, alt: VERMILION });
    vfx.rune(a.setY(0.06), 3.4, 0.8, GOLD, 2);
  }
  function launch(k: number, hero: T.Vector3) {
    grapple = k;
    flyT = 0;
    flyFrom.copy(hero).setY(0);
    const next = ISLANDS[k + 1];
    flyTo.set(next.x, 0, next.z);
    // Land a little inside the near edge.
    a.subVectors(flyFrom, flyTo).setY(0).normalize();
    flyTo.addScaledVector(a, next.r * 0.35);
    showPrompt("");
    host?.jolt(0.35);
    playSlot("sfx_env_grapple_hook", 1, 0.96);
    vfx.flare(b.copy(ANCHORS[k]), CYAN, 40);
    vfx.emit(SPARK, 30, b, { cone: 2, speed: [3, 9], color: CYAN, alt: WHITE });
  }
  function updateDebris(dt: number, hero: T.Vector3) {
    for (let i = 0; i < DEBRIS; i++) {
      const r = rocks[i];
      if (!r.on) {
        m4.makeScale(0, 0, 0);
        debris.setMatrixAt(i, m4);
        continue;
      }
      r.t += dt;
      if (r.on === 1) {
        r.v -= 26 * dt;
        r.p.y += r.v * dt;
        const seg = segAt(r.p.z);
        const deck = abs(r.p.x) <= HALF_W && seg >= 0 && seg < SEGS && segState[seg] === 1;
        if (deck && r.p.y <= 0.9) {
          r.p.y = 0.9;
          r.on = 2;
          r.t = 0;
          a.copy(r.p).setY(0.3);
          vfx.emit(SPARK, 18, a, { dir: b.set(0, 1, 0), cone: 1, speed: [3, 10], color: VERMILION, alt: GOLD });
          vfx.emit(EMBER, 10, a, { radius: 0.6, up: 2, color: CRIMSON, alt: VERMILION });
          vfx.shock(a, 0.45, 0.35);
          playSlot("sfx_env_tile_shift", 0.92, 0.52);
          if (Math.hypot(r.p.x - hero.x, r.p.z - hero.z) < 1.5) host?.hurt(500, r.p, false);
        } else if (r.p.y < -40) r.on = 0;
        quat.setFromAxisAngle(r.axis, r.spin * r.t);
        m4.compose(r.p, quat, scl.setScalar(1));
      } else {
        // Crumbles quickly, so a block she ran past never fills the camera.
        const sink = max(0, r.t - 0.45);
        a.copy(r.p).setY(r.p.y - sink * 4);
        quat.setFromAxisAngle(r.axis, 0.4);
        m4.compose(a, quat, scl.setScalar(max(0, 1 - sink * 2.5)));
        if (sink > 0.4 || r.p.z > hero.z + 3) r.on = 0;
      }
      debris.setMatrixAt(i, m4);
    }
    debris.instanceMatrix.needsUpdate = true;
  }

  /** Everything on once behind the loading screen so the programs compile. */
  function warm(on: boolean) {
    root.visible = on;
    shards.reset(on?.1:2);
    // Raster the prompt and the skip hint once under the loading screen.
    skipHint.style.visibility = on ? "visible" : "hidden";
    showPrompt(on ? "Press <b style='color:#ffc64a'>[E]</b> — Shatter Chains" : "");
    if (on) {
      tether.visible = true;
      barrier.visible = true;
      setTether(a.set(0, 1, 0), b.set(0, 4, -4));
      rocks[0].on = 1;
      rocks[0].p.set(0, 3, -6);
      updateDebris(0.016, a.set(0, 0, 50));
      updateBridge(0.016, START_Z, START_Z);
    } else {
      tether.visible = false;
      rocks[0].on = 0;
    }
  }

  return {
    root,
    start,
    inspectIslands,
    stop,
    update,
    warm,
    get active() {
      return beat !== "off";
    },
    get beat() {
      return beat;
    },
    get done() {
      return done;
    },
    /** Where main.ts should run her this frame (null: the player's own input). */
    get drive(): T.Vector3 | null {
      return beat === "bridge" && grapple < 0 && recoverT < 0 && !falling ? drive : null;
    },
    /** Extra lens (degrees): 56-62 on the bridge, wider in flight. */
    get lens() {
      return lensNow;
    },
    /** How far the camera rises with her (grapple arcs). */
    get lift() {
      return liftNow;
    },
    /** Where the fleeing fox floats. */
    flee,
    /** 0..1: crimson (bridge) to cyan (frost void). */
    get cool() {
      return u.cool.value;
    },
    state: () => ({
      beat,
      time,
      barrier: barrierState,
      island,
      grapple,
      falling,
      recovering: recoverT >= 0,
    }),
  };
}
export type FoxChase = ReturnType<typeof foxChase>;
