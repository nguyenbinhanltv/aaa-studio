// Law Incarnate: the fox's phase-two arena and the set-piece props that play on
// it. An 18x18 grid of bevelled obsidian tiles (one InstancedMesh, one draw
// call) hangs over a crimson void ringed by monolith silhouettes and light
// beams. Every tile springs between Normal, WarningRed, RaisedPillar and
// CollapsedVoid, and the grid answers Rin's floor collision (pillars push her
// out, a collapsed tile drops her unless she is mid-dash).
//
// The props are driven from src/foxboss.ts, which owns the timeline: the
// crimson vortex, hurled monolith cubes, the energy sun and its floor
// shockwave, the lockdown barrier and the nine-tailed spirit silhouette.
import { currents, mineralGLSL, sentinels, stoneField, stoneNormal } from "./mapMaterials";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { SPARK, EMBER, INK, type havoc } from "./havoc";

type Vfx = ReturnType<typeof havoc>;
const V = T.Vector3;
const { sin, cos, exp, min, max, abs, floor, PI } = Math;
const rnd = Math.random;

export const GRID = 18;
/** The grid spans the same 24.5 m as the hero's movement clamp (r = 12.25). */
export const TILE = 24.5 / GRID;
export const HALF = (GRID * TILE) / 2;
const COUNT = GRID * GRID;
const DEPTH = 7;
export const NORMAL = 0,
  WARNING = 1,
  PILLAR = 2,
  VOID = 3;
const PILLAR_H = 2.3,
  VOID_H = -16;
/** Radius of the lockdown barrier (Rin is kept 0.6 m inside it). */
export const BARRIER = 9;
const VERMILION = "#ff3a1c",
  CRIMSON = "#d0102a",
  GOLD = "#ffc64a";

const NOISE = `
float lhash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float lnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(lhash(i),lhash(i+vec2(1,0)),f.x),mix(lhash(i+vec2(0,1)),lhash(i+vec2(1,1)),f.x),f.y);}
`;
// Camera-facing quad: the plane's own size comes from the object's scale.
const BILLBOARD = `varying vec2 vUv;
void main(){vUv=uv;
 vec2 sc=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
 vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);
 mv.xy+=position.xy*sc;
 gl_Position=projectionMatrix*mv;}`;

export type ArenaEvent =
  | { type: "pillar"; k: number }
  | { type: "collapse"; k: number }
  | { type: "monolith"; at: T.Vector3 };

export function lawArena(scene: T.Scene, vfx: Vfx) {
  const root = new T.Group();
  root.name = "law_incarnate";
  root.visible = false;
  scene.add(root);
  const u = {
    time: { value: 0 },
    amount: { value: 0 },
    pulse: { value: 1 },
    glow: { value: 1 },
  };
  const tmp = new V(),
    a = new V(),
    b = new V(),
    m4 = new T.Matrix4(),
    quat = new T.Quaternion(),
    scl = new V();

  // ---------------------------------------------------------------- the void
  const dome = new T.Mesh(
    new T.SphereGeometry(180, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { time: u.time, amount: u.amount, glow: u.glow },
      vertexShader: `varying vec3 vD;
 void main(){vD=normalize((modelMatrix*vec4(position,0.)).xyz);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}`,
      fragmentShader: `varying vec3 vD;uniform float time,amount,glow;${NOISE}
 void main(){
  vec3 ray=normalize(vD);
  float y=ray.y,a=atan(ray.z,ray.x);
  vec3 c=mix(vec3(.57,.082,.085),vec3(.026,.009,.047),smoothstep(.0,.47,y));
  c=mix(c,vec3(.055,.006,.034),1.-smoothstep(-.38,.0,y));
  float bands=lnoise(vec2(a*6.,y*9.-time*.05))*.6+lnoise(vec2(a*17.+time*.02,y*25.))*.4;
  c*=.55+.82*bands*(1.-smoothstep(.0,.6,abs(y)));
  // Occulted sun with a broken brass orrery beyond the grid.
  vec3 axis=normalize(vec3(0.,.224,-1.));
  float r=length(ray-axis);
  float az=atan(ray.y-axis.y,ray.x);
  float corona=exp(-abs(r-.153)*18.);
  c+=vec3(1.1,.23,.089)*(exp(-r*3.)+corona*(.6+bands))*glow;
  c=mix(vec3(.04,.004,.023)+vec3(.38,.039,.027)*exp(-abs(r-.153)*42.),c,smoothstep(.151,.154,r));
  float arc=step(.16,fract(az*1.91+time*.012));
  float marks=step(.75,fract(az*30.558+time*.19));
  float brass=exp(-abs(r-.207)*690.)+arc*exp(-abs(r-.242)*381.)+marks*(1.-smoothstep(.004,.007,abs(r-.217)));
  c+=vec3(2.7,.87,.32)*(exp(-abs(r-.153)*440.)+.26*brass);
  gl_FragColor=vec4(c*amount,1.);}`,
    }),
  );
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  root.add(dome);

  // Two drifting mist layers below the grid (seen through the tile seams).
  const mistMat = (y: number, k: number) =>
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { time: u.time, amount: u.amount },
      vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `varying vec3 vW;uniform float time,amount;${NOISE}
 void main(){
  vec2 q=vW.xz*${(0.035 * k).toFixed(3)}+vec2(time*.03,-time*.05)*${k.toFixed(1)};
  float n=lnoise(q)*.55+lnoise(q*2.3+7.)*.3+lnoise(q*5.1-3.)*.15;
  float r=length(vW.xz);
  float m=smoothstep(.38,.88,n)*(1.-smoothstep(40.,175.,r))*.66;
  gl_FragColor=vec4(vec3(1.,.09,.07)*m*amount*${(0.5 + y * -0.02).toFixed(2)},1.);}`,
    });
  for (const [y, k] of [
    [-5, 1],
    [-13, 0.6],
  ]) {
    const plane = new T.Mesh(new T.PlaneGeometry(360, 360), mistMat(y, k));
    plane.rotation.x = -PI / 2;
    plane.position.y = y;
    plane.renderOrder = -5;
    plane.frustumCulled = false;
    root.add(plane);
  }

  sentinels(root,u.time);
  currents(root,u.time,"abyss");

  // Vertical light beams standing in the void.
  const beams = new T.InstancedMesh(
    new T.CylinderGeometry(1, 1, 1, 16, 1, true).translate(0, 0.5, 0),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { time: u.time, amount: u.amount },
      vertexShader: `varying vec3 vN;varying vec2 vUv;varying float vSeed;
 void main(){vUv=uv;vSeed=instanceMatrix[3].x*.13+instanceMatrix[3].z*.07;
  vN=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal);
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 vN;varying vec2 vUv;varying float vSeed;uniform float time,amount;
 void main(){
  float core=pow(abs(vN.z),3.);
  float v=smoothstep(0.,.1,vUv.y)*smoothstep(1.,.35,vUv.y);
  float flick=.75+.25*sin(time*1.7+vSeed*9.);
  vec3 c=mix(vec3(1.4,.12,.08),vec3(1.6,.9,.7),core*core);
  gl_FragColor=vec4(c*core*v*flick*amount*.55,1.);}`,
    }),
    14,
  );
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * PI * 2 + 0.3 + rnd() * 0.2,
      r = 48 + rnd() * 100,
      w = 0.8 + rnd() * 2.6;
    const beamAngle=cos(ang)<-.952?ang+.68:ang;
    m4.compose(
      tmp.set(sin(beamAngle) * r, -40, cos(beamAngle) * r),
      quat.identity(),
      scl.set(w, 260, w),
    );
    beams.setMatrixAt(i, m4);
  }
  beams.frustumCulled = false;
  root.add(beams);

  // ---------------------------------------------------------------- the grid
  const tileGeo = new RoundedBoxGeometry(
    TILE * 0.94,
    DEPTH,
    TILE * 0.94,
    2,
    0.07,
  );
  tileGeo.translate(0, -DEPTH / 2, 0);
  const fxAttr = new T.InstancedBufferAttribute(new Float32Array(COUNT * 3), 3);
  fxAttr.setUsage(T.DynamicDrawUsage);
  tileGeo.setAttribute("aFx", fxAttr);
  const tileMat = new T.MeshStandardMaterial({
    color: 0x333045,
    roughness: 0.48,
    metalness: 0.38,
  });
  tileMat.customProgramCacheKey = () => "law-tile";
  const strata=stoneField();
  tileMat.onBeforeCompile = (s) => {
    s.uniforms.strata={value:strata};
    s.uniforms.lawTime = u.time;
    s.uniforms.lawPulse = u.pulse;
    s.vertexShader =
      "attribute vec3 aFx;varying vec3 vFx;varying vec3 vLocal;varying vec3 vTw;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vFx=aFx;vLocal=position;vTw=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;",
      );
    s.fragmentShader =
      mineralGLSL + "uniform float lawTime,lawPulse;varying vec3 vFx;varying vec3 vLocal;varying vec3 vTw;\n" +
      s.fragmentShader
        .replace("#include <color_fragment>",`#include <color_fragment>
 vec4 rock=stone(vTw.xz+vLocal.y*vec2(.16,.48));
 float relief=.124;
 float top=smoothstep(-.055,-.002,vLocal.y);
 float warn=vFx.x,safe=vFx.y*(1.-warn),voided=vFx.z;
 vec2 q=abs(vLocal.xz)/${(TILE * .47).toFixed(4)};
 float m=max(q.x,q.y),lo=min(q.x,q.y);
 float inset=max(m,(m+lo-.14)*.68);
 float line=stroke(inset-.826,.009)+.42*stroke(inset-.876,.005);
 float breakLine=1.-smoothstep(.022,.042,abs(lo-.225));
 float circuit=stroke(lo-.192,.009)*smoothstep(.42,.57,m)*step(m,.82)+stroke(lo+m-.73,.009)*step(.19,lo)*step(lo,.3);
 float glyph=stroke(q.x+q.y-.275,.014)+stroke(m-.061,.014);
 float engraving=clamp(line*(1.-breakLine)+.64*circuit+.68*glyph,0.,1.);
 diffuseColor.rgb*=(.68+rock.b*.67)*mix(.34,1.,top)*(1.-.44*engraving);
 diffuseColor.rgb+=vec3(.045,.033,.021)*top*line;
 `)
        .replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
 roughnessFactor=clamp(.42+.21*rock.b-.16*engraving+.09*(1.-top),.28,.78);`)
        .replace("#include <normal_fragment_maps>",stoneNormal)
        .replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
 float wave=.5+.5*sin(length(vTw.xz)*1.15-lawTime*2.4);
 vec3 freq=vec3(.65,.25,.095)*engraving*(.14+.36*wave)*lawPulse;
 // A filled hot field with diagonal bars survives the dark part of the pulse.
 float bar=stroke(m+lo-.87,.033)+stroke(m+lo-1.09,.013);
 float blink=.78+.22*sin(lawTime*13.);
 freq+=vec3(2.3,.035,.019)*warn*(.27+line+.58*bar+.78*glyph)*blink;
 freq+=vec3(1.55,1.22,.48)*safe*(.16+1.3*line+glyph);
 float lip=stroke(vLocal.y+.149,.015)+.38*stroke(vLocal.y+.21,.009);
 float flutes=stroke(lo-.79,.025)*(.55+.45*cos(vLocal.y*4.));
 vec3 sideLight=vec3(1.2,.13,.065)*(.035+lip*.53+.13*flutes+exp(vLocal.y*5.)*(.19+warn))*lawPulse;
 totalEmissiveRadiance+=mix(sideLight,freq,top)*(1.-voided);`)
        .replace(
          "#include <fog_fragment>",
          `#include <fog_fragment>
 gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.06,.005,.026),1.-smoothstep(-10.,-1.,vTw.y));`,
        );
  };
  const tiles = new T.InstancedMesh(tileGeo, tileMat, COUNT);
  tiles.instanceMatrix.setUsage(T.DynamicDrawUsage);
  tiles.castShadow = true;
  tiles.receiveShadow = true;
  tiles.frustumCulled = false;
  root.add(tiles);

  const h = new Float32Array(COUNT),
    hv = new Float32Array(COUNT),
    st = new Uint8Array(COUNT),
    tm = new Float32Array(COUNT),
    nx = new Uint8Array(COUNT),
    hold = new Float32Array(COUNT),
    warn = new Float32Array(COUNT),
    safe = new Float32Array(COUNT),
    safeT = new Float32Array(COUNT);
  const centre = (i: number) => -HALF + (i + 0.5) * TILE;
  const events: ArenaEvent[] = [];
  // Event records are consumed synchronously at the end of each boss tick.
  // A large collapse can signal almost the entire grid in a single frame.
  const pillarEvents=Array.from({length:COUNT},(_,k)=>({type:"pillar" as const,k}));
  const collapseEvents=Array.from({length:COUNT},(_,k)=>({type:"collapse" as const,k}));
  /** Tile index under a world point (clamped to the grid). */
  function index(x: number, z: number) {
    const i = min(GRID - 1, max(0, floor((x + HALF) / TILE))),
      j = min(GRID - 1, max(0, floor((z + HALF) / TILE)));
    return j * GRID + i;
  }
  function tileAt(k: number, out: T.Vector3) {
    return out.set(centre(k % GRID), max(0, h[k]), centre(floor(k / GRID)));
  }
  function transition(k: number) {
    if (st[k] === WARNING) {
      st[k] = nx[k];
      tm[k] = hold[k];
      if (st[k] === PILLAR) {
        hv[k] = 9;
        events.push(pillarEvents[k]);
      } else if (st[k] === VOID) {
        hv[k] = -2;
        events.push(collapseEvents[k]);
      }
    } else {
      st[k] = NORMAL;
      tm[k] = 0;
    }
  }
  function warnTile(k: number, delay: number, next: number, seconds: number) {
    // A tile already gone stays gone; it is put back by its own timer.
    if (st[k] === VOID || st[k] === PILLAR) return;
    st[k] = WARNING;
    tm[k] = delay;
    nx[k] = next;
    hold[k] = seconds;
  }
  const grid = {
    index,
    tileAt,
    state: (k: number) => st[k],
    height: (k: number) => h[k],
    /** Flash a tile red for `delay` s, then raise it or drop it for `seconds`. */
    warn: warnTile,
    /** A whole row (axis 0, along x) or column (axis 1) erupts into pillars. */
    line(axis: 0 | 1, n: number, delay: number, seconds: number) {
      for (let m = 0; m < GRID; m++)
        warnTile(axis ? m * GRID + n : n * GRID + m, delay, PILLAR, seconds);
    },
    /** Everything outside the circle collapses; the circle glows as a safe zone. */
    collapse(cx: number, cz: number, r: number, delay: number, seconds: number) {
      for (let k = 0; k < COUNT; k++) {
        const d = Math.hypot(centre(k % GRID) - cx, centre(floor(k / GRID)) - cz);
        if (d > r) warnTile(k, delay + (d - r) * 0.012, VOID, seconds);
        else safeT[k] = delay + seconds;
      }
    },
    /** Downward impulse around a point (impacts, the shockwave passing). */
    kick(x: number, z: number, v: number, radius: number) {
      for (let k = 0; k < COUNT; k++) {
        const d = Math.hypot(centre(k % GRID) - x, centre(floor(k / GRID)) - z);
        if (d < radius && st[k] !== VOID) hv[k] -= v * (1 - d / radius);
      }
    },
    /** Tiles rise out of the void in a ripple from the centre. */
    assemble() {
      for (let k = 0; k < COUNT; k++) {
        const d = Math.hypot(centre(k % GRID), centre(floor(k / GRID)));
        h[k] = -9 - d * 0.85;
        hv[k] = 0;
        st[k] = NORMAL;
        tm[k] = warn[k] = safe[k] = safeT[k] = 0;
      }
    },
    clear() {
      for (let k = 0; k < COUNT; k++) {
        h[k] = hv[k] = tm[k] = warn[k] = safe[k] = safeT[k] = 0;
        st[k] = NORMAL;
      }
    },
    /** Any tile still telegraphing, raised or fallen. */
    busy() {
      for (let k = 0; k < COUNT; k++) if (st[k] !== NORMAL) return true;
      return false;
    },
  };
  let initialized=false;
  function updateTiles(dt: number) {
    const t = u.time.value;
    const warnMix=1-exp(-dt*16),safeMix=1-exp(-dt*6);
    let moved=false,lit=false;
    for (let k = 0; k < COUNT; k++) {
      if (tm[k] > 0 && (tm[k] -= dt) <= 0) transition(k);
      if (st[k] === VOID) {
        hv[k] -= 30 * dt;
        h[k] = max(VOID_H, h[k] + hv[k] * dt);
        if (h[k] <= VOID_H) hv[k] = 0;
      } else {
        const goal = st[k] === PILLAR ? PILLAR_H : 0,
          w = st[k] === PILLAR ? 15 : h[k] < -2 ? 4.2 : 10,
          z = st[k] === PILLAR ? 0.42 : 0.5;
        hv[k] += (-2 * z * w * hv[k] - w * w * (h[k] - goal)) * dt;
        h[k] += hv[k] * dt;
      }
      const wt = st[k] === WARNING ? 1 : st[k] === PILLAR ? 0.45 : 0;
      warn[k] += (wt - warn[k]) * warnMix;
      if (safeT[k] > 0) safeT[k] -= dt;
      safe[k] += ((safeT[k] > 0 ? 1 : 0) - safe[k]) * safeMix;
      const tremble = st[k] === WARNING ? sin(t * 61 + k * 1.7) * 0.025 : 0;
      // Retain the exact simulation. Only suppress sub-pixel GPU uploads.
      const y=h[k]+tremble;
      if (!initialized || abs(tiles.instanceMatrix.array[16*k+13]-y)>.00001) {
        m4.makeTranslation(centre(k%GRID),y,centre(floor(k/GRID)));
        tiles.setMatrixAt(k,m4);
        moved=true;
      }
      const dark=st[k]===VOID?max(0,min(1,-h[k]*.25)):0;
      if(abs(fxAttr.getX(k)-warn[k])>.0001||abs(fxAttr.getY(k)-safe[k])>.0001||fxAttr.getZ(k)!==dark){
        fxAttr.setXYZ(k,warn[k],safe[k],dark);
        lit=true;
      }
    }
    initialized=true;
    if(moved)tiles.instanceMatrix.needsUpdate=true;
    if(lit)fxAttr.needsUpdate=true;
  }

  // ---------------------------------------------------------------- monoliths
  const MONO = 14;
  const monoMat = new T.MeshStandardMaterial({
    color: 0x0c0a10,
    roughness: 0.55,
    metalness: 0.25,
  });
  monoMat.customProgramCacheKey = () => "law-monolith";
  monoMat.onBeforeCompile = (s) => {
    s.uniforms.lawTime = u.time;
    s.vertexShader =
      "varying vec3 vMono;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vMono=position;",
      );
    s.fragmentShader =
      "uniform float lawTime;varying vec3 vMono;\n" +
      s.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
 vec3 e=abs(vMono)/vec3(.575,1.25,.575);
 float edge=step(1.5,step(.92,e.x)+step(.96,e.y)+step(.92,e.z));
 float band=1.-smoothstep(.03,.06,abs(vMono.y-.35));
 totalEmissiveRadiance+=vec3(2.4,.2,.1)*(edge+band*.7)*(.75+.25*sin(lawTime*9.+vMono.y*3.));`,
      );
  };
  const monoliths = new T.InstancedMesh(
    new T.BoxGeometry(1.15, 2.5, 1.15),
    monoMat,
    MONO,
  );
  monoliths.instanceMatrix.setUsage(T.DynamicDrawUsage);
  monoliths.castShadow = true;
  monoliths.frustumCulled = false;
  root.add(monoliths);
  const flights = Array.from({ length: MONO }, () => ({
    on: 0, // 0 idle, 1 flying, 2 landed
    t: 0,
    dur: 1,
    from: new V(),
    to: new V(),
    axis: new V(),
    spin: 0,
    tilt: new T.Quaternion(),
    landed: { type: "monolith" as const, at: new V() },
  }));
  function throwMonolith(from: T.Vector3, to: T.Vector3, dur: number) {
    const f = flights.find((x) => !x.on) ?? flights[0];
    f.on = 1;
    f.t = 0;
    f.dur = dur;
    f.from.copy(from);
    f.to.copy(to);
    f.axis.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
    f.spin = 5 + rnd() * 5;
    f.tilt.setFromAxisAngle(
      a.set(rnd() - 0.5, 0, rnd() - 0.5).normalize(),
      0.25 + rnd() * 0.3,
    );
  }
  function updateMonoliths(dt: number) {
    for (let i = 0; i < MONO; i++) {
      const f = flights[i];
      if (!f.on) {
        m4.makeScale(0, 0, 0);
        monoliths.setMatrixAt(i, m4);
        continue;
      }
      f.t += dt;
      let s = 1;
      if (f.on === 1) {
        const p = min(1, f.t / f.dur);
        tmp.lerpVectors(f.from, f.to, p);
        tmp.y += 6 * p * (1 - p) + 1.25;
        quat.setFromAxisAngle(f.axis, f.spin * f.t);
        // Grow out of the vortex.
        s = min(1, f.t / 0.25);
        if (p >= 1) {
          f.on = 2;
          f.t = 0;
          f.landed.at.copy(f.to);
          events.push(f.landed);
          impactFx(f.to);
        }
      } else {
        // Embedded at a slant, then it sinks back into the floor.
        const sink = max(0, f.t - 1.1);
        tmp.copy(f.to);
        tmp.y = 0.6 - sink * 3.2;
        quat.copy(f.tilt);
        s = max(0, 1 - sink * 1.4);
        if (s <= 0) f.on = 0;
      }
      m4.compose(tmp, quat, scl.setScalar(s));
      monoliths.setMatrixAt(i, m4);
    }
    monoliths.instanceMatrix.needsUpdate = true;
  }
  function impactFx(at: T.Vector3) {
    a.copy(at).setY(0.4);
    vfx.emit(SPARK, 26, a, { dir: b.set(0, 1, 0), cone: 1.1, speed: [4, 12], color: VERMILION, alt: GOLD });
    vfx.emit(INK, 10, a, { speed: [2, 6], color: "#1a0408" });
    vfx.emit(EMBER, 14, a, { radius: 0.8, up: 2, color: CRIMSON, alt: VERMILION });
    vfx.flare(a, VERMILION, 30);
    vfx.shock(a, 0.55, 0.4);
    grid.kick(at.x, at.z, 7, 3.2);
  }

  // ---------------------------------------------------------------- vortex
  const vortexU = { time: u.time, amount: { value: 0 } };
  const vortex = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: vortexU,
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vUv;uniform float time,amount;${NOISE}
 void main(){
  vec2 p=(vUv-.5)*2.;float r=length(p);if(r>1.)discard;
  float a=atan(p.y,p.x);
  float sw=a*3.-log(r+.02)*5.+time*3.2;
  float arms=.5+.5*sin(sw*2.);
  float n=lnoise(vec2(a*4.+time*.5,r*6.-time*2.));
  float ring=smoothstep(.98,.7,r)*smoothstep(.15,.42,r);
  vec3 hot=mix(vec3(1.9,.22,.05),vec3(2.4,1.2,.45),smoothstep(.55,.2,r));
  float glow=ring*(pow(arms,3.)*.9+n*.45);
  float rim=exp(-pow((r-.3)/.045,2.))*1.6;
  float eye=smoothstep(.31,.12,r);
  vec3 c=hot*(glow+rim);
  c=mix(c,vec3(.03,0.,.012),eye*(1.-rim));
  float alpha=clamp(glow*.9+rim+eye,0.,1.)*smoothstep(1.,.86,r)*amount;
  gl_FragColor=vec4(c,alpha);}`,
    }),
  );
  vortex.frustumCulled = false;
  root.add(vortex);

  // ---------------------------------------------------------------- energy sun
  const sunU = { time: u.time, amount: { value: 0 } };
  const sun = new T.Group();
  const sunCore = new T.Mesh(
    new T.SphereGeometry(1, 48, 24),
    new T.ShaderMaterial({
      uniforms: sunU,
      vertexShader: `varying vec3 vN,vP,vV;
 void main(){vP=position;vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying vec3 vN,vP,vV;uniform float time,amount;${NOISE}
 void main(){
  float fr=1.-abs(dot(normalize(vN),normalize(vV)));
  float n=lnoise(vP.xy*3.+time*.6)*.5+lnoise(vP.yz*7.-time*1.3)*.3+lnoise(vP.zx*13.+time)*.2;
  vec3 c=mix(vec3(2.8,1.7,2.),vec3(2.3,.16,.55),smoothstep(.15,.85,fr+n*.35));
  c+=vec3(1.5,.25,1.1)*pow(fr,3.)*2.;
  gl_FragColor=vec4(c*amount,1.);}`,
    }),
  );
  const sunHalo = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: sunU,
      vertexShader: BILLBOARD,
      fragmentShader: `varying vec2 vUv;uniform float time,amount;${NOISE}
 void main(){
  vec2 p=(vUv-.5)*2.;float r=length(p),a=atan(p.y,p.x);
  float g=exp(-max(r-.28,0.)*5.)*smoothstep(1.,.6,r);
  float rays=pow(.5+.5*sin(a*22.+lnoise(vec2(a*5.,time*.7))*5.),5.)*smoothstep(1.,.3,r)*.6;
  vec3 c=mix(vec3(2.,.25,.9),vec3(2.4,.2,.12),smoothstep(.3,.9,r));
  gl_FragColor=vec4(c*(g+rays*g)*amount,1.);}`,
    }),
  );
  sunHalo.scale.setScalar(4.2);
  sunCore.frustumCulled = sunHalo.frustumCulled = false;
  sun.add(sunCore, sunHalo);
  sun.visible = false;
  root.add(sun);

  // ---------------------------------------------------------------- shockwave
  const ringU = {
    time: u.time,
    centre: { value: new T.Vector2() },
    radius: { value: 0 },
    amount: { value: 0 },
  };
  const ring = new T.Mesh(
    new T.PlaneGeometry(2, 2).rotateX(-PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: ringU,
      vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `varying vec3 vW;uniform vec2 centre;uniform float radius,amount,time;${NOISE}
 void main(){
  float d=length(vW.xz-centre),x=d-radius;
  float front=exp(-x*x*3.);
  float lead=x>0.?exp(-x*x*22.):0.;
  float trail=x<0.?exp(x*.7)*.35*(.6+.4*lnoise(vW.xz*1.3+time*2.)):0.;
  vec3 c=vec3(2.6,.12,.18)*(front*1.6+trail)+vec3(2.6,1.7,.5)*lead*1.4;
  gl_FragColor=vec4(c*amount,1.);}`,
    }),
  );
  ring.position.y = 0.08;
  ring.visible = false;
  ring.frustumCulled = false;
  root.add(ring);
  let ringR = 0,
    ringSpeed = 12,
    ringMax = 15;
  const ringAt = new T.Vector2();

  // ---------------------------------------------------------------- barrier
  const barrierU = { time: u.time, amount: { value: 0 }, flash: { value: 0 } };
  const barrier = new T.Mesh(
    new T.CylinderGeometry(BARRIER, BARRIER, 16, 96, 1, true).translate(0, 8, 0),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      uniforms: barrierU,
      vertexShader: `varying vec3 vW,vN;varying vec2 vUv;
 void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `varying vec3 vW,vN;varying vec2 vUv;uniform float time,amount,flash;
 void main(){
  float fr=1.-abs(dot(normalize(vN),normalize(cameraPosition-vW)));
  float y=vW.y;
  float cols=pow(abs(sin(vUv.x*3.14159*72.)),48.);
  float rings=pow(abs(sin((y*1.3-time*1.1)*3.14159)),36.);
  float scan=exp(-pow(fract(y*.08-time*.3)-.5,2.)*70.);
  float rise=smoothstep(16.*amount+.01,16.*amount-4.,y);
  float base=exp(-max(y,0.)*.22);
  vec3 c=vec3(1.8,.1,.12)*(.18*fr+.55*fr*fr*fr+cols*.3+rings*.22+scan*.55)*base;
  c+=vec3(2.6,.3,.2)*exp(-y*3.)*1.2;
  c*=rise*amount*(1.+flash*2.);
  gl_FragColor=vec4(c,1.);}`,
    }),
  );
  barrier.visible = false;
  barrier.frustumCulled = false;
  root.add(barrier);

  // ---------------------------------------------------------------- spirit
  const spiritU = { time: u.time, amount: { value: 0 } };
  const spirit = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: spiritU,
      vertexShader: BILLBOARD,
      fragmentShader: `varying vec2 vUv;uniform float time,amount;${NOISE}
 float ell(vec2 p,vec2 c,vec2 r,float aa){return smoothstep(1.+aa,1.-aa,length((p-c)/r));}
 float tail(vec2 p,float ang,float len,float wid,float curl,float aa){
  vec2 dir=vec2(sin(ang),cos(ang)),per=vec2(cos(ang),-sin(ang));
  float al=dot(p,dir),ac=dot(p,per);
  float t=clamp(al/len,0.,1.);
  float w=wid*pow(sin(3.14159*min(1.,t*1.1+.06)),.65)+.004;
  ac-=curl*t*t*len;
  return smoothstep(w+aa,w-aa,abs(ac))*smoothstep(-aa,aa,al)*smoothstep(len+aa,len-aa*3.,al);
 }
 float fox(vec2 p,float g){
  float aa=.012+g;
  float m=0.;
  vec2 tb=p-vec2(0.,-.46);
  for(int k=0;k<9;k++){
   float f=float(k)/8.*2.-1.;
   float ang=f*1.32+.07*sin(time*1.3+float(k)*1.7);
   m=max(m,tail(tb,ang,.92-.12*abs(f)+g*1.2,.12+g,-.22*f,aa));
  }
  m=max(m,ell(p,vec2(0.,-.42),vec2(.25+g,.36+g),aa*4.));
  m=max(m,ell(p,vec2(0.,-.1),vec2(.16+g,.22+g),aa*4.));
  m=max(m,ell(p,vec2(0.,.2),vec2(.16+g,.15+g),aa*4.));
  m=max(m,ell(p,vec2(0.,.08),vec2(.07+g,.09+g),aa*4.));
  vec2 el=p-vec2(-.12,.4),er=p-vec2(.12,.4);
  el=mat2(cos(.38),-sin(.38),sin(.38),cos(.38))*el;
  er=mat2(cos(-.38),-sin(-.38),sin(-.38),cos(-.38))*er;
  m=max(m,ell(el,vec2(0.),vec2(.05+g,.16+g),aa*5.));
  m=max(m,ell(er,vec2(0.),vec2(.05+g,.16+g),aa*5.));
  return m;
 }
 void main(){
  vec2 p=(vUv-.5)*2.;
  float m=fox(p,0.);
  float fat=fox(p,.1);
  float halo=max(fat-m,0.);
  float back=exp(-length(p-vec2(0.,-.06))*2.8);
  float a=atan(p.y+.06,p.x);
  float rays=pow(.5+.5*sin(a*28.+lnoise(vec2(a*6.,time*.4))*4.),6.)*smoothstep(1.2,.25,length(p))*(1.-m);
  vec3 glowC=mix(vec3(2.6,.32,.14),vec3(3.,2.2,1.2),back);
  vec3 col=glowC*(halo*halo*2.4+back*.55+rays*.25);
  float eyes=ell(p*vec2(1.,2.6),vec2(-.06,.58),vec2(.03,.05),.3)+ell(p*vec2(1.,2.6),vec2(.06,.58),vec2(.03,.05),.3);
  col=mix(col,vec3(.012,0.,.006)+vec3(3.,.4,.15)*eyes,m);
  float edge=smoothstep(1.,.82,max(abs(p.x),abs(p.y)));
  float alpha=clamp(m+halo*1.1+back*.35+rays*.2,0.,1.)*edge*amount;
  gl_FragColor=vec4(col,alpha);}`,
    }),
  );
  spirit.scale.set(17, 17, 1);
  spirit.visible = false;
  spirit.frustumCulled = false;
  root.add(spirit);

  // ---------------------------------------------------------------- per frame
  const risingAsh:import("./havoc").Emit={up:2.5,speed:[.5,2],life:[1.2,2.4],color:CRIMSON,alt:VERMILION};
  let emberAcc = 0;
  function update(dt: number) {
    u.time.value += dt;
    if (!root.visible) return;
    updateTiles(dt);
    updateMonoliths(dt);
    // Shockwave front.
    if (ring.visible) {
      ringR += ringSpeed * dt;
      const fade = 1 - smoothstep01(ringR / ringMax);
      ringU.radius.value = ringR;
      ringU.amount.value = fade;
      ring.scale.setScalar(ringR + 2.5);
      // Tiles dip as the wave passes under them.
      const r0 = ringR - ringSpeed * dt;
      for (let k = 0; k < COUNT; k++) {
        const d = Math.hypot(
          centre(k % GRID) - ringAt.x,
          centre(floor(k / GRID)) - ringAt.y,
        );
        if (d > r0 && d <= ringR && st[k] !== VOID) hv[k] -= 6 * fade;
      }
      if (ringR > ringMax) ring.visible = false;
    }
    vortex.visible = vortexU.amount.value > 0.002;
    barrier.visible = barrierU.amount.value > 0.002;
    barrierU.flash.value *= exp(-dt * 6);
    spirit.visible = spiritU.amount.value > 0.002;
    sun.visible = sunU.amount.value > 0.002;
    // Embers lifting off the edge of the grid into the void.
    emberAcc += dt * 14 * u.amount.value;
    for (; emberAcc >= 1; emberAcc--) {
      const ang = rnd() * PI * 2,
        r = HALF + 1 + rnd() * 10;
      a.set(sin(ang) * r, -1 - rnd() * 3, cos(ang) * r);
      vfx.emit(EMBER, 1, a, risingAsh);
    }
  }
  const smoothstep01 = (x: number) => {
    const c = min(1, max(0, x));
    return c * c * (3 - 2 * c);
  };

  /**
   * Floor collision for Rin: pillars push her out (and an eruption under her
   * hurts), a fallen tile drops her unless she is mid-dash. Returns what
   * happened this frame.
   */
  function collide(hero: T.Vector3, airborne: boolean): "fall" | "pillar" | null {
    if (!root.visible) return null;
    const k = index(hero.x, hero.z),
      i = k % GRID,
      j = floor(k / GRID);
    if ((st[k] === VOID || h[k] < -0.8) && !airborne) return "fall";
    if (h[k] > 0.55) {
      // Out along the shorter way to the tile's edge.
      const dx = hero.x - centre(i),
        dz = hero.z - centre(j),
        edge = TILE / 2 + 0.08;
      if (abs(dx) > abs(dz)) hero.x = centre(i) + (dx < 0 ? -edge : edge);
      else hero.z = centre(j) + (dz < 0 ? -edge : edge);
      return "pillar";
    }
    return null;
  }
  /** Nearest standing tile to a point (where she lands after a fall). */
  function safest(from: T.Vector3, out: T.Vector3) {
    let best = -1,
      bestD = 1e9;
    for (let k = 0; k < COUNT; k++) {
      if (st[k] !== NORMAL || abs(h[k]) > 0.3) continue;
      const d =
        Math.hypot(centre(k % GRID) - from.x, centre(floor(k / GRID)) - from.z) -
        safe[k] * 6;
      if (d < bestD) {
        bestD = d;
        best = k;
      }
    }
    if (best < 0) return out.set(0, 0, 0);
    return tileAt(best, out).setY(0);
  }

  function enter() {
    root.visible = true;
    u.amount.value = 1;
    grid.assemble();
    ring.visible = false;
    vortexU.amount.value = sunU.amount.value = 0;
    barrierU.amount.value = spiritU.amount.value = 0;
    for (const f of flights) f.on = 0;
  }
  function leave() {
    root.visible = false;
    u.amount.value = 0;
    grid.clear();
    ring.visible = false;
    vortexU.amount.value = sunU.amount.value = 0;
    barrierU.amount.value = spiritU.amount.value = 0;
    for (const f of flights) f.on = 0;
    events.length = 0;
  }
  /** Everything on, in view of the loading camera, so the programs compile. */
  function warm(on: boolean) {
    if (on) {
      root.visible = true;
      u.amount.value = 1;
      vortexU.amount.value = sunU.amount.value = 1;
      barrierU.amount.value = spiritU.amount.value = ringU.amount.value = 1;
      vortex.visible = sun.visible = barrier.visible = spirit.visible = ring.visible = true;
      vortex.position.set(0, 3, -8);
      vortex.scale.setScalar(4);
      sun.position.set(2, 2, -6);
      spirit.position.set(-2, 2, -6);
      ring.scale.setScalar(6);
      throwMonolith(a.set(0, 4, -6), b.set(1, 0, -4), 1);
      updateTiles(0.016);
      updateMonoliths(0.3);
    } else leave();
  }

  return {
    root,
    grid,
    events,
    enter,
    leave,
    warm,
    update,
    collide,
    safest,
    throwMonolith,
    impactFx,
    get active() {
      return root.visible;
    },
    /** 0..1: how much of the void is showing (lighting follows it). */
    get amount() {
      return root.visible ? u.amount.value : 0;
    },
    glow: u.glow,
    vortex,
    vortexAmount: vortexU.amount,
    sun,
    sunAmount: sunU.amount,
    barrier,
    barrierAmount: barrierU.amount,
    barrierFlash: barrierU.flash,
    spirit,
    spiritAmount: spiritU.amount,
    /** Start the floor shockwave at a point. */
    wave(x: number, z: number, speed = 12, reach = 15) {
      ringAt.set(x, z);
      ringU.centre.value.set(x, z);
      ringR = 0;
      ringSpeed = speed;
      ringMax = reach;
      ring.position.x = x;
      ring.position.z = z;
      ring.visible = true;
    },
    /** The wave's radius now, its speed, and whether it is still running. */
    get waveRadius() {
      return ring.visible ? ringR : -1;
    },
    get waveSpeed() {
      return ringSpeed;
    },
    tileWarn: (k: number) => warn[k],
  };
}
export type LawArena = ReturnType<typeof lawArena>;
