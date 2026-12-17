// @ts-nocheck
// Ported unchanged from work/rin-kit04/vfxw/rinfx.js (approved milestones 4-6) for the game; only the import paths differ.
// Rin VFX · world-space library built on Codex's Rin VFX V2 (tools/rin-vfx, commit 3c57884; the original is left untouched).
// V2 draws every accent as analytic strips and brush quads in 1600 x 900 screen units. Here the same constructions
// (layered crescent, ray bundle, crystal blades, jagged storm, sun ring with ground streaks or a blade fan, spark rays,
// the band/line/fiber strip shader, the flare, and the seven brush shaders) are drawn inside a 2D frame placed in the
// world: facing the camera, lying in the swing plane, on the floor, or upright and turning about the vertical. So the
// shapes, ratios and clocks stay V2's while depth, occlusion and free cameras work. Pure Three.js + GLSL, no textures.
import * as T from "three";

const { sin, cos, pow, PI, min, max } = Math;
const sat = (x) => min(1, max(0, x));
export const PAL = {      // V2 effects.js palette (violet era before 63 s, gold era after), plus V2 brush colours
  violet: [0.52, 0.32, 1], rose: [1, 0.18, 0.34], gold: [1, 0.65, 0.21], ice: [0.18, 0.5, 1], pearl: [1, 0.91, 0.95],
  lilac: [0.69, 0.55, 1], amber: [1, 0.76, 0.35],
};
// V2 accent clock: rises over 0.58 of the life before the cue, decays (1-p)^1.65 after it (effects.js draw)
export const LIFE = { arc: 0.43, beam: 0.36, thorn: 0.73, storm: 0.72, sun: 0.93 };
export function v2clock(dt, life) { const p = dt / life, q = sat((p + 0.58) / 0.58); return { p, q, f: dt < -life * 0.58 || dt > life ? 0 : q * q * pow(1 - sat(p), 1.65) }; }

const PREMUL = { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor,
  blendDstAlpha: T.OneMinusSrcAlphaFactor, transparent: true, depthWrite: false, premultipliedAlpha: true };
const SCREEN = { blending: T.CustomBlending, blendSrc: T.OneMinusDstColorFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor,
  blendDstAlpha: T.OneFactor, transparent: true, depthWrite: false };
const OUT = `float WENV;vec3 v2out(vec3 c){c=clamp(c,0.,1.);float mn=min(c.r,min(c.g,c.b));c-=max(0.,mn-WENV);return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}`;
const NOISE = `float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}`;

export function createRinFX(parent, camera, opt = {}) {
  const BL = opt.blend === "screen" ? SCREEN : PREMUL;   // additive (premultiplied, alpha 0) over a lit arena; "screen" = V2 on black
  const V3 = T.Vector3, tmp = new V3(), tmp2 = new V3(), camR = new V3(), camU = new V3(), camF = new V3(), camP = new V3();
  // ---------------- strips: V2 effects.js stroke(), batched, world positions ----------------
  const cap = opt.cap ?? 120000, geom = new T.BufferGeometry();
  const attr = (k, n) => { const a = new T.BufferAttribute(new Float32Array(cap * n), n).setUsage(T.DynamicDrawUsage); geom.setAttribute(k, a); return a; };
  const pos = attr("position", 3), uv = attr("uv", 2), ink = attr("ink", 4), aux = attr("aux", 4), index = new Uint32Array(cap * 3);
  geom.setIndex(new T.BufferAttribute(index, 1).setUsage(T.DynamicDrawUsage));
  const stripMat = new T.ShaderMaterial({
    ...BL, uniforms: { gain: { value: 1 }, clock: { value: 0 } }, depthTest: true, side: T.DoubleSide,
    vertexShader: `attribute vec4 ink;attribute vec4 aux;varying vec4 tint;varying vec2 v,x;varying float hot,wenv;
      void main(){tint=ink;v=uv;x=aux.xy;hot=aux.z;wenv=aux.w;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    // V2 band + pearl line + fibre; negative alpha = the flare glow; aux.x = erosion threshold, aux.y = seed
    fragmentShader: `uniform float gain,clock;varying vec4 tint;varying vec2 v,x;varying float hot,wenv;${NOISE}${OUT}
      void main(){WENV=wenv;float d=abs(v.y);vec3 c;float w=0.;
        if(tint.a<0.){float glow=exp(-5.*(d*d+pow(abs(v.x*2.-1.),2.)));c=tint.rgb*glow*(-tint.a);w=glow*glow*(-tint.a);}
        else{float band=exp(-d*6.)+.23*exp(-d*d*4.8);float line=1.-smoothstep(.0,.06+fwidth(v.y)*.48,d);
          float fiber=pow(.5+.5*cos(v.y*54.+sin(v.x*19.)*1.5),12.)*.22*exp(-d*4.);
          c=(tint.rgb*(band+fiber)+vec3(.78,.72,.66)*line)*tint.a;w=(line+.5*exp(-d*10.))*tint.a;
          if(x.x>0.){float n=.6*noise(vec2(v.x*23.+x.y,v.y*3.))+.4*noise(vec2(v.x*61.-clock*2.,v.y*7.+x.y));c*=smoothstep(x.x-.12,x.x+.12,n+.25*(1.-d));}}
        vec3 b=v2out(c*gain);gl_FragColor=vec4(b+vec3(w*hot*gain),max(b.r,max(b.g,b.b)));}`,
  });
  stripMat.forceSinglePass = true;
  const strips = new T.Mesh(geom, stripMat); strips.frustumCulled = false; strips.renderOrder = 3; parent.add(strips);
  let n = 0, k = 0, seed = 1, erode = 0, eseed = 0, hot = 0, wenv = 1;
  const rand = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
  const toCam = (p, out) => out.copy(camP).sub(p).normalize();
  // P: Vector3 points; ws: width scale per point (V2 a[2]); face: null = turn to the camera, or a fixed normal
  function strokePts(P, ws, width, col, power, face) {
    if (power <= 0.001 || P.length < 2 || n + P.length * 2 > cap) return;
    const m = P.length - 1, side = new V3(), t = new V3(), fn = new V3();
    for (let i = 0; i <= m; i++) {
      const u = i / m; t.copy(P[min(m, i + 1)]).sub(P[max(0, i - 1)]);
      if (face) fn.copy(face); else toCam(P[i], fn);
      side.crossVectors(t, fn); const l = side.length() || 1;
      const w = width * (0.012 + pow(sat(sin(PI * u)), 0.66)) * (ws ? ws[i] : 1) / l;
      for (const s of [-1, 1]) {
        tmp.copy(P[i]).addScaledVector(side, s * w); pos.setXYZ(n, tmp.x, tmp.y, tmp.z); uv.setXY(n, u, s);
        ink.setXYZW(n, col[0], col[1], col[2], power * pow(sat(sin(PI * u)), 0.38)); aux.setXYZW(n, erode, eseed, hot, wenv); n++;
      }
      if (i) { index[k++] = n - 4; index[k++] = n - 3; index[k++] = n - 2; index[k++] = n - 2; index[k++] = n - 3; index[k++] = n - 1; }
    }
  }
  // a 2D design frame in the world: (x, y) in metres along X and Y, z along the frame normal; V2 screen y is down
  function frame(o, X, Y, flat = false) { const N = new V3().crossVectors(X, Y).normalize(); return { o: o.clone(), X: X.clone(), Y: Y.clone(), N, flat,
    at(x, y, z = 0, out = new V3()) { return out.copy(this.o).addScaledVector(this.X, x).addScaledVector(this.Y, y).addScaledVector(this.N, z); } }; }
  const facing = (p, s = 1) => frame(p, camR.clone().multiplyScalar(s), camU.clone().multiplyScalar(-s));
  const upright = (p, s = 1) => { const f = new V3().copy(camP).sub(p); f.y = 0; f.normalize(); const x = new V3(0, 1, 0).cross(f).normalize();   // turns about the vertical only
    return frame(p, x.multiplyScalar(-s), new V3(0, -s, 0)); };
  const plane = (p, X, Y) => frame(p, X, Y, true);
  const ground = (p, yaw = 0) => plane(new V3(p.x, p.y ?? 0, p.z), new V3(cos(yaw), 0, sin(yaw)), new V3(-sin(yaw), 0, cos(yaw)));
  // V2 stroke(fn, steps, width, col, power) inside a frame: fn(u) -> [x, y, widthScale, z]
  function stroke(F, fn, steps, width, col, power) {
    if (power <= 0.001) return; const P = [], ws = [];
    for (let i = 0; i <= steps; i++) { const a = fn(i / steps); P.push(F.at(a[0], a[1], a[3] || 0)); ws.push(a[2] ?? 1); }
    strokePts(P, ws, width, col, power, F.flat ? F.N : null);
  }
  function ray(F, x, y, angle, length, width, col, power) { const dx = cos(angle) * length, dy = sin(angle) * length; stroke(F, (u) => [x + dx * u, y + dy * u], 6, width, col, power); }
  // V2 flare(): two soft glow quads facing the camera and five rays in the frame
  function flare(F, x, y, r, c, p, a) {
    if (p <= 0.001 || n + 8 > cap) return; const C = F.at(x, y), R = camR, U = camU;
    for (const scale of [1, 0.4]) {
      const w = r * scale;
      for (const [u, v] of [[0, -1], [0, 1], [1, -1], [1, 1]]) { tmp.copy(C).addScaledVector(R, (u * 2 - 1) * w).addScaledVector(U, -v * w * 0.77); pos.setXYZ(n, tmp.x, tmp.y, tmp.z); uv.setXY(n, u, v); ink.setXYZW(n, ...c, -p * (scale === 1 ? 0.27 : 0.7)); aux.setXYZW(n, 0, 0, hot, wenv); n++; }
      for (const i of [4, 3, 2, 2, 3, 1]) index[k++] = n - i;
    }
    for (let j = 0; j < 4; j++) { const l = r * [1, 0.54, 0.27, 0.25][j], ang = a + [0, 1.57, 0.8, -0.65][j]; ray(F, x - l * cos(ang), y - l * sin(ang), ang, 2 * l, l * 0.12, c, p * (j > 1 ? 0.42 : 1)); }
    ray(F, x - r * 0.31, y, 0, r * 0.62, r * 0.67, c, p * 0.69);
  }

  // ---------------- brushes: V2 brushes.js instanced quads, placed with two world axes ----------------
  const BMAX = opt.brushes ?? 1024, bgeo = new T.InstancedBufferGeometry(), quad = new T.PlaneGeometry(2, 2);
  bgeo.setIndex(quad.index); bgeo.setAttribute("position", quad.attributes.position);
  const ib = (name, s) => { const a = new T.InstancedBufferAttribute(new Float32Array(BMAX * s), s).setUsage(T.DynamicDrawUsage); bgeo.setAttribute(name, a); return a; };
  const bC = ib("center", 3), bX = ib("ax", 3), bY = ib("ay", 3), bB = ib("brush", 4), bP = ib("pigment", 4), bE = ib("erode", 3);
  const brushMat = new T.ShaderMaterial({
    ...BL, uniforms: { clock: { value: 0 }, gain: { value: 1 } }, depthTest: true, side: T.DoubleSide,
    vertexShader: `attribute vec3 center,ax,ay;attribute vec4 brush,pigment;attribute vec3 erode;varying vec2 v,at;varying vec4 tint;varying vec3 params;varying float er,hot,wenv;
      void main(){vec2 p=position.xy;v=p;vec3 w=center+ax*p.x+ay*p.y;tint=pigment;params=brush.yzw;er=erode.x;hot=erode.y;wenv=erode.z;
        at=vec2(dot(w,normalize(ax)),dot(w,normalize(ay)))*80.;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `varying vec2 v,at;varying vec4 tint;varying vec3 params;varying float er,hot,wenv;uniform float clock,gain;${NOISE}${OUT}
      void main(){WENV=wenv;float kind=params.x;float x=v.x,y=v.y;float taper=max(0.,1.-x*x);vec3 col=tint.rgb;float r=dot(v,v);vec3 result;float w=0.;
       if(kind<.5){vec2 q=at*.049+vec2(-clock*1.2,clock*.59);float f=.6*noise(q)+.27*noise(2.8*q)+.13*noise(7.9*q);
         result=col*exp(-r*4.6)*(.63+.78*f)*(1.-smoothstep(.41,.93,r+.25*f));w=.5*exp(-r*9.)*f;}
       else if(kind<1.5){float d=abs(y+.11*sin(x*3.)*taper);float edge=exp(-5.5*d/max(.21,taper));float ink=pow(.5+.5*cos(49.*y+5.*x+clock*5.),8.);
         float core=1.-smoothstep(0.,.043+fwidth(y)*.67,d);result=(col*(edge+.23*exp(-d*d*5.)+.14*ink*edge)+vec3(.71,.65,.58)*core)*taper;w=(core+.3*edge)*taper;}
       else if(kind<2.5){float d=abs(y);result=(.6*col+.4)*taper*taper*(.15*exp(-d*d*5.)+exp(-d*10.));w=exp(-d*10.)*taper*taper;}
       else if(kind<3.5){vec2 d=abs(v);float rays=exp(-43.*min(d.x,d.y))*pow(max(0.,1.-max(d.x,d.y)),2.);result=(col+.38)*(rays+exp(-r*21.)*.86);w=exp(-r*21.)+.5*rays;}
       else if(kind<4.5){float fade=smoothstep(0.,.33,taper);float d=abs(y-params.y*taper-params.z*x);float width=max(.001,1.-abs(params.y)-abs(params.z));float k=d/width;
         float threads=pow(.5+.5*sin(k*40.+9.*x+3.*sin(4.*x+clock*3.)),10.);float edge=1.-smoothstep(.0,.029+fwidth(k)*.45,abs(k-.21));
         result=fade*(col*(.52*exp(-k*k*4.)+.19*threads*exp(-k*3.))+vec3(.98,.92,.94)*(.58*exp(-k*9.)+.37*edge));w=fade*exp(-k*9.);}
       else if(kind<5.5){float w=.05+.84*(1.-abs(x));float d=abs(y)/w;float bevel=exp(-abs(d-.83)*21.);float fill=1.-smoothstep(.84,.94,d);result=col*(bevel+.09*fill+.21*step(.0,y)*fill)*taper;w=.5*bevel*taper;}
       else{float border=exp(-abs(abs(y)-.48)*48.);float f=noise(vec2(y*32.,x*2.-clock*5.));float shaft=.38*exp(-abs(y)*3.)+.18*f*f*(1.-smoothstep(.32,.55,abs(y)));
         result=(col*shaft+vec3(.52,.47,.36)*border)*smoothstep(0.,.5,taper);w=.5*shaft*smoothstep(0.,.5,taper);}
       vec3 rgb=max(result*tint.w,vec3(0.))*(1.-smoothstep(.88,1.,abs(y)));
       float wh=max(w*tint.w,0.)*(1.-smoothstep(.88,1.,abs(y)))*hot;
       if(er>0.){float e=.55*noise(at*.09+3.1)+.45*noise(at*.27-clock);float k2=smoothstep(er-.1,er+.1,e);rgb*=k2;wh*=k2;}
       vec3 b=v2out(rgb*gain);gl_FragColor=vec4(b+vec3(wh*gain),max(b.r,max(b.g,b.b)));}`,
  });
  brushMat.forceSinglePass = true;
  const brushes = new T.Mesh(bgeo, brushMat); brushes.frustumCulled = false; brushes.renderOrder = 3; parent.add(brushes);
  let nb = 0;
  // kind 0 veil, 1 chisel streak, 2 edge, 3 star, 4 bent thread (b, s), 5 crystal bevel, 6 folded shaft
  function brush(kind, C, X, Y, col, p, b = 0, s = 0, er = 0) {
    if (p <= 0.001 || nb >= BMAX) return; bC.setXYZ(nb, C.x, C.y, C.z); bX.setXYZ(nb, X.x, X.y, X.z); bY.setXYZ(nb, Y.x, Y.y, Y.z);
    bB.setXYZW(nb, 0, kind, b, s); bP.setXYZW(nb, col[0], col[1], col[2], p); bE.setXYZ(nb, er, hot, wenv); nb++;
  }
  // a brush facing the camera at C: w, h half sizes in metres, a = angle in the screen plane (radians, clockwise)
  function stamp(kind, C, w, h, a, col, p, b = 0, s = 0, er = 0) {
    const X = new V3().copy(camR).multiplyScalar(cos(a)).addScaledVector(camU, -sin(a)), Y = new V3().copy(camR).multiplyScalar(-sin(a)).addScaledVector(camU, -cos(a));
    brush(kind, C, X.multiplyScalar(w), Y.multiplyScalar(h), col, p, b, s, er);
  }
  // a brush whose long axis is a world direction D (half length w) and whose width turns to the camera
  function along(kind, C, D, w, h, col, p, er = 0) { const d = D.clone().normalize(), side = new V3().crossVectors(d, toCam(C, tmp2)).normalize(); brush(kind, C, d.multiplyScalar(w), side.multiplyScalar(h), col, p, 0, 0, er); }

  // ---------------- crystal: real faceted spikes (instanced bipyramids), V2 bevel colouring by facet ----------------
  const CMAX = opt.crystals ?? 192, cgeo = (() => { const g = new T.ConeGeometry(1, 1, 5, 1, false); g.translate(0, 0.5, 0); return g.toNonIndexed(); })();
  const crysMat = new T.ShaderMaterial({ ...PREMUL, depthTest: true, side: T.DoubleSide, uniforms: { gain: { value: 1 } },
    vertexShader: `attribute vec4 cdata;varying vec3 wp,vn;varying float h;varying vec4 cd;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);wp=w.xyz;h=position.y;cd=cdata;gl_Position=projectionMatrix*viewMatrix*w;}`,
    // facet normal from derivatives, a lit pearl ridge on the silhouette, translucent coloured body: premultiplied so
    // the dark body can take light off a bright background (color-bloom reference), the edge glows
    fragmentShader: `varying vec3 wp;varying float h;varying vec4 cd;uniform float gain;${OUT}void main(){WENV=1.;vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));vec3 e=normalize(cameraPosition-wp);
      float fr=pow(1.-abs(dot(n,e)),2.5);float ridge=pow(1.-abs(dot(n,e)),9.);vec3 col=cd.rgb;float tip=smoothstep(.55,1.,h);
      vec3 rgb=(col*(.55+1.2*fr)+vec3(1.,.91,.95)*(.9*ridge+.6*tip*fr))*cd.a;float al=clamp(.3*cd.a*(1.-fr*.5),0.,1.);gl_FragColor=vec4(v2out(rgb*gain),al);}` });
  const crys = new T.InstancedMesh(cgeo, crysMat, CMAX); crys.frustumCulled = false; crys.renderOrder = 2; crys.count = 0; parent.add(crys);
  const cdata = new T.InstancedBufferAttribute(new Float32Array(CMAX * 4), 4).setUsage(T.DynamicDrawUsage); cgeo.setAttribute("cdata", cdata);
  let nc = 0; const M4 = new T.Matrix4(), Q = new T.Quaternion(), S = new V3(), UP = new V3(0, 1, 0);
  function crystal(base, dir, len, rad, col, p) {
    if (p <= 0.001 || nc >= CMAX || len <= 0.001) return; Q.setFromUnitVectors(UP, tmp.copy(dir).normalize()); S.set(rad, len, rad * 0.8);
    M4.compose(base, Q, S); crys.setMatrixAt(nc, M4); cdata.setXYZW(nc, col[0], col[1], col[2], p); nc++;
  }

  // ---------------- dynamic two-rail ribbon (strike-flow: travel s at birth, age per pair, torn veil, calm edge) ----------------
  const RMAX = opt.ribbon ?? 24000, rgeo = new T.BufferGeometry(), ra = (k_, s_) => { const a = new T.BufferAttribute(new Float32Array(RMAX * s_), s_).setUsage(T.DynamicDrawUsage); rgeo.setAttribute(k_, a); return a; };
  const rpos = ra("position", 3), rdat = ra("rd", 4), rcol = ra("rc", 4), ridx = new Uint32Array(RMAX * 3); rgeo.setIndex(new T.BufferAttribute(ridx, 1).setUsage(T.DynamicDrawUsage));
  const railMat = new T.ShaderMaterial({ ...BL, depthTest: true, side: T.DoubleSide, uniforms: { gain: { value: 1 } },
    vertexShader: `attribute vec4 rd,rc;varying vec4 d,c;void main(){d=rd;c=rc;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec4 d,c;uniform float gain;${NOISE}${OUT}void main(){WENV=1.;float a=d.x,age=clamp(d.z,0.,1.),u=d.y;
      float grain=.6*noise(vec2(u*1.7,a*2.5))+.4*noise(vec2(u*5.3,a*6.));float outer=1.-smoothstep(.94,1.,a);
      float inner=.12+.32*(1.-grain)+.34*age;float veil=smoothstep(inner,inner+.09,a)*(1.-smoothstep(.05,.58,age));
      float edge=smoothstep(.78,.86,a)*(1.-smoothstep(.16,.8,age));float line=exp(-abs(a-.9)*60.)*(1.-smoothstep(0.,.45,age));
      float fiber=pow(.5+.5*cos(a*54.+sin(u*19.)*1.5),12.)*.22*veil;
      vec3 rgb=(c.rgb*(edge+.36*veil*(.7+.6*grain)+fiber)+vec3(1.,.91,.95)*line*.9)*outer*c.a*d.w;vec3 b=v2out(rgb*gain);gl_FragColor=vec4(b,max(b.r,max(b.g,b.b)));}` });
  const rails = new T.Mesh(rgeo, railMat); rails.frustumCulled = false; rails.renderOrder = 3; parent.add(rails);
  let nr = 0, kr = 0;
  // sample(t) -> [base, tip] world points of the weapon at (fractional) frame t; pairs from t0..t1 within `life` frames
  function ribbon(f, t0, t1, life, sample, col, power, o = {}) {
    const a = max(t0, f - life), b = min(f, t1); if (b - a < 0.25 || power <= 0.001) return;
    const step = o.step ?? 0.25, wl = o.wavelength ?? 1.2; let s = 0, prev = null, first = true;
    for (let t = a; t <= b + 1e-6; t += step) {
      const [p0, p1] = sample(t), age = sat((f - t) / life); if (nr + 2 > RMAX) break;
      if (prev) s += 0.5 * (p0.distanceTo(prev[0]) + p1.distanceTo(prev[1]));
      const inner = p0.clone().lerp(p1, o.root ?? 0.15);
      for (const [p, ac] of [[inner, 0], [p1.clone().addScaledVector(tmp.copy(p1).sub(p0), o.ext ?? 0.06), 1]]) { rpos.setXYZ(nr, p.x, p.y, p.z); rdat.setXYZW(nr, ac, s / wl, age, power); rcol.setXYZW(nr, col[0], col[1], col[2], 1); nr++; }
      if (!first) { ridx[kr++] = nr - 4; ridx[kr++] = nr - 3; ridx[kr++] = nr - 2; ridx[kr++] = nr - 2; ridx[kr++] = nr - 3; ridx[kr++] = nr - 1; }
      first = false; prev = [p0, p1];
    }
  }

  // ---------------- V2 accents, each drawn in a world frame ----------------
  // crescent slash (V2 arc / sun). F: frame whose X runs to the start side and Y to the far side of the swing; r metres.
  // q, p, f from v2clock (or an authored reveal); sweep radians; dir +1/-1; ry = flattening (V2 .31 arc, .21 sun)
  function crescent(F, r, q, p, f, o = {}) {
    const sweep = o.sweep ?? 4.42, dir = o.dir ?? 1, c = o.col ?? PAL.violet, alt = o.alt ?? (c === PAL.gold ? PAL.ice : PAL.rose); seed = o.seed ?? 96;
    const end = o.head ?? 0.5 * PI + dir * (sweep * (q * 0.66 + 0.22 * sat(p)) - 0.21 * sweep), span = sweep * (0.23 + 0.77 * q) * (1 - 0.68 * sat(p));
    let head = null;
    for (let j = 0; j < (o.layers ?? 11); j++) {
      const off = j === 0 ? 0 : (rand() - 0.5) * 0.29, tilt = (rand() - 0.5) * 0.12, rx = r * (1 + off + p * 0.12), ry = rx * ((o.ry ?? 0.31) + tilt);
      const path = (u) => { const v = end - dir * (1 - u) * span * (1 - j * 0.043), h = sin(v) * ry + sin(v * 3 + j) * r * 0.016, w = cos(v) * rx;
        return [w * cos(tilt) - h * sin(tilt), w * sin(tilt) + h * cos(tilt), 0.26 + u * 1.25, (o.depth ?? 0) * sin(v) * rx]; };
      stroke(F, path, 68, r * (j === 0 ? 0.26 : j < 3 ? 0.085 : 0.012) * (o.width ?? 1), j === 3 ? alt : j === 1 ? PAL.pearl : c, f * (j === 0 ? 0.86 : 0.49));
      if (j === 0) { const [tx, ty] = path(0.96); head = F.at(tx, ty); if (o.flare !== false) flare(facing(head), 0, 0, r * 0.3 * (o.flareK ?? 1), c, f, -0.33); }
    }
    return head;
  }
  // ray bundle along a world direction (V2 beam): C centre, D direction, r = V2 size in metres
  function beam(C, D, r, q, f, o = {}) {
    const c = o.col ?? PAL.violet, alt = o.alt ?? (c === PAL.gold ? PAL.ice : PAL.rose); seed = o.seed ?? 211;
    const d = D.clone().normalize(), side = new V3().crossVectors(d, toCam(C, tmp2)).normalize(), F = frame(C, d, side);
    for (let j = 0; j < 12; j++) { const ang = (rand() - 0.5) * 0.076, off = (rand() - 0.5) * 0.15 * r, l = r * (j ? 1 + rand() : 2) * (0.4 + 0.6 * q);
      ray(F, -cos(ang) * l * 0.5 - sin(ang) * off, -sin(ang) * l * 0.5 + cos(ang) * off, ang, l, r * (j === 0 ? 0.18 : j < 3 ? 0.065 : 0.01) * (o.width ?? 1), j === 2 ? alt : c, f * (j === 0 ? 1 : 0.51)); }
    if (o.flare !== false) flare(facing(C), 0, 0, 0.47 * r, c, f, 0);
  }
  // crystal thorns erupting from a ground point (V2 thorn): real faceted spikes plus V2's glowing blade strokes on them
  function thorns(C, r, q, f, o = {}) {
    const c = o.col ?? PAL.violet, alt = o.alt ?? PAL.rose; seed = o.seed ?? 331; const F = upright(C), Fo = o.yaw ?? 0;
    for (let j = 0; j < (o.count ?? 15); j++) {
      const ang = -PI + 0.15 + rand() * (PI - 0.3), len = r * (0.38 + rand() * 0.8) * (0.22 + 0.78 * q), wide = r * (0.02 + rand() * 0.065);
      const px = (rand() - 0.5) * r * 0.39, py = rand() * r * 0.07, around = rand() * 2 * PI + Fo, tint = j % 3 ? c : alt;
      // the spike leans out along its V2 screen angle, turned round the vertical so the fan has depth
      const lean = new V3(cos(ang) * cos(around), -sin(ang), cos(ang) * sin(around)).normalize(), base = C.clone().add(new V3(px * cos(around), -py, px * sin(around)));
      crystal(base, lean, len, wide * 1.4, tint, f * (o.body ?? 0.9));
      const P = [], ws = []; for (let i = 0; i <= 10; i++) { const u = i / 10; P.push(base.clone().addScaledVector(lean, len * u)); ws.push(1.8 * (1 - u)); }
      strokePts(P, ws, wide * 2, tint, f * 0.65 * (o.glow ?? 1)); strokePts(P, ws.map((w) => w * 0.43), wide * 0.86, PAL.pearl, f * 0.38 * (o.glow ?? 1));
      if (j % 3 === 0) flare(facing(P[8]), 0, 0, r * 0.1, tint, f, ang);
    }
    flare(F, 0, 0, r * 0.83 * (o.flareK ?? 1), c, 1.3 * f * (o.flareP ?? 1), 0.04);
  }
  // branching lightning (V2 storm), 3D directions, reseeded 18 times a second
  function storm(C, r, f, t, o = {}) {
    const c = o.col ?? PAL.violet; seed = (o.seed ?? 401) + Math.floor(t * 18); const F = facing(C);
    for (let j = 0; j < (o.count ?? 8); j++) {
      const ang = (j * PI) / 4 + rand() * 0.55, el = (rand() - 0.5) * 1.2, l = r * (0.46 + rand() * 0.75), D = new V3().copy(camR).multiplyScalar(cos(ang) * cos(el)).addScaledVector(camU, -sin(ang) * 0.6 * cos(el)).addScaledVector(camF, -sin(el) * 0.8);
      const sd = new V3().crossVectors(D, camF).normalize(), P = [];
      for (let i = 0; i <= 32; i++) { const u = i / 32, h = (sin(u * 14 + j) * 0.06 + (rand() - 0.5) * 0.076) * sin(u * PI); P.push(C.clone().addScaledVector(D, l * u).addScaledVector(sd, l * h)); }
      strokePts(P, null, 4 * (o.px ?? 0.004), c, f * 0.85); strokePts(P, null, 31 * (o.px ?? 0.004), c, f * 0.43);
    }
    if (o.flare !== false) flare(F, 0, 0, r * 0.53, c, f, -0.32);
  }
  // spark rays and a few star flares round a point (V2 tail of draw), in a frame (default: facing the camera, so the
  // distribution flattens to V2's 0.57 ellipse); 3D: each ray also gets a random depth
  function sparks(C, r, p, f, o = {}) {
    const c = o.col ?? PAL.violet; seed = o.seed ?? 503; const F = o.frame ?? facing(C), px = o.px ?? r / 500;
    for (let j = 0; j < (o.count ?? 46); j++) {
      const ang = rand() * 6.283, d = r * (0.16 + rand() * 0.95) * (0.58 + p * 0.57), l = r * (0.008 + rand() ** 4 * 0.23), x = cos(ang) * d, y = sin(ang) * d * 0.57, z = (rand() - 0.5) * d * (o.depth ?? 0.8);
      if (j % 11 === 0) flare(F, x, y, l * 0.44 + 9 * px, PAL.pearl, f * 0.86, 0.18);
      else stroke(F, (u) => [x + cos(ang) * l * u, y + sin(ang) * l * u, 1, z], 6, (1 + rand() * 6) * px, j % 3 ? c : PAL.pearl, f * 0.84);
    }
  }
  // ground shock: V2 sun-on-ground streaks on the floor plane round C, plus a crescent ring lying flat
  function shock(C, r, q, p, f, o = {}) {
    const c = o.col ?? PAL.gold, G = ground(C, o.yaw ?? 0); seed = o.seed ?? 601;
    for (let j = 0; j < (o.streaks ?? 16); j++) { const h = (rand() - 0.5) * r * 0.26, shift = (rand() - 0.5) * r * 0.6, a0 = rand() * 2 * PI, G2 = ground(C, a0);
      stroke(G2, (u) => [shift + (u - 0.5) * r * 1.5, h + sin(u * 5 + j) * r * 0.046, 1, 0.01], 24, r * (j % 3 ? 0.009 : 0.047), j % 5 ? c : PAL.pearl, f * 0.63); }
    if (o.ring !== false) crescent(G, r * (o.ringK ?? 0.7), q, p, f, { sweep: 2 * PI, ry: 1, col: c, seed: (o.seed ?? 601) + 7, flare: false, width: o.ringW ?? 0.5 });
    flare(facing(C.clone().setY((C.y ?? 0) + 0.05)), 0, 0, r * 0.36, c, f, 0.13);
  }
  // blades rising or falling (V2 sun blade fan / sword rain): n blades in an upright fan or a ring of drops
  function blades(C, r, q, f, o = {}) {
    const c = o.col ?? PAL.gold, alt = o.alt ?? PAL.ice; seed = o.seed ?? 701; const F = upright(C);
    for (let j = 0; j < (o.count ?? 15); j++) {
      const len = r * (0.38 + rand() * 0.8) * (0.22 + 0.78 * q), wide = r * (0.02 + rand() * 0.065), px = (rand() - 0.5) * r * 0.39, py = rand() * r * 0.07;
      const dx = (j - 7) * r * 0.136, dy = -len * 1.52, tint = j % 3 ? c : alt;
      const blade = (u, s) => [px + dx * u + s * wide * (1 - u), py + dy * u + wide * s * 0.32 * sin(u * PI), 1.8 * (1 - u)];
      stroke(F, (u) => blade(u, 0), 10, wide * 2, tint, f * 0.65); stroke(F, (u) => blade(u, 0.38), 10, wide * 0.86, PAL.pearl, f * 0.38);
      for (const s of [-1, 1]) stroke(F, (u) => blade(u, s), 12, wide * 0.15, tint, f * 0.76);
      if (j % 3 === 0) flare(F, px + dx * 0.81, py + dy * 0.81, r * 0.1, tint, f, 0);
    }
  }
  // one falling sword of the rain: a blade streak from height h0 to the floor at P over [t0, t0+dur], a ground flare on landing
  function drop(P, t, t0, dur, len, col, power) {
    const u = (t - t0) / dur; if (u < 0 || u > 1.6) return; const y = max(0, (1 - u) * 6), tip = new V3(P.x, P.y + y, P.z);
    if (u <= 1) { const pts = [tip.clone().add(new V3(0, len, 0)), tip.clone().add(new V3(0, len * 0.5, 0)), tip]; strokePts(pts, [0.4, 1.0, 0.25], len * 0.06, col, power); strokePts(pts, [0.2, 0.6, 0.1], len * 0.02, PAL.pearl, power * 0.8); }
    else { const k_ = 1 - (u - 1) / 0.6; flare(facing(P.clone().setY(P.y + 0.05)), 0, 0, len * 0.35, col, power * k_, 0.1); const G = ground(P); crescent(G, len * 0.3 * (1 + (u - 1)), 1, (u - 1) / 0.6, k_ * power, { sweep: 2 * PI, ry: 1, col, flare: false, layers: 3, width: 0.4 }); }
  }
  // divine light pillar: V2 folded-shaft brush on an upright quad turning about the vertical, a veil at its foot
  function pillar(B, r, h, col, p, o = {}) {
    const C = B.clone().setY(B.y + h * 0.5), f = new V3().copy(camP).sub(C); f.y = 0; f.normalize(); const X = new V3(0, 1, 0).cross(f).normalize();
    brush(6, C, new V3(0, h * 0.5, 0), X.multiplyScalar(r), col, p, 0, 0, o.erode ?? 0);
    brush(0, B.clone().setY(B.y + 0.05), X.clone().normalize().multiplyScalar(r * 3), new V3(0, r * 1.2, 0), col, p * 0.4);
  }
  function veil(C, w, h, col, p, a = 0, er = 0) { stamp(0, C, w, h, a, col, p, 0, 0, er); }
  function star(C, w, h, col, p, a = 0.24) { stamp(3, C, w, h, a, col, p); }
  function streak(C, D, len, w, col, p, er = 0) { along(1, C, D, len, w, col, p, er); }

  function begin(t, cam = camera) {
    n = k = 0; nb = 0; nc = 0; nr = 0; kr = 0; erode = 0;
    cam.updateMatrixWorld(); camR.setFromMatrixColumn(cam.matrixWorld, 0); camU.setFromMatrixColumn(cam.matrixWorld, 1); camF.setFromMatrixColumn(cam.matrixWorld, 2).negate(); camP.setFromMatrixPosition(cam.matrixWorld);
    stripMat.uniforms.clock.value = t; brushMat.uniforms.clock.value = t;
  }
  function end() {
    geom.setDrawRange(0, k); for (const a of [pos, uv, ink, aux, geom.index]) { a.clearUpdateRanges(); a.addUpdateRange(0, a === geom.index ? k : n * a.itemSize); a.needsUpdate = true; }
    strips.visible = k > 0; bgeo.instanceCount = nb; brushes.visible = nb > 0; for (const a of [bC, bX, bY, bB, bP, bE]) a.needsUpdate = true;
    crys.count = nc; crys.visible = nc > 0; crys.instanceMatrix.needsUpdate = true; cdata.needsUpdate = true;
    rgeo.setDrawRange(0, kr); for (const a of [rpos, rdat, rcol, rgeo.index]) { a.needsUpdate = true; } rails.visible = kr > 0;
    return { verts: n, brushes: nb, crystals: nc, ribbon: nr };
  }
  return {
    camPos: () => camP, begin, end, frame, facing, upright, plane, ground, stroke, strokePts, ray, flare, brush, stamp, along, crystal, ribbon,
    crescent, beam, thorns, storm, sparks, shock, blades, drop, pillar, veil, star, streak,
    setErode(e, s = 0) { erode = e; eseed = s; }, setHot(h, e = 1) { hot = h; wenv = e; }, gain(g) { stripMat.uniforms.gain.value = g; brushMat.uniforms.gain.value = g; railMat.uniforms.gain.value = g; crysMat.uniforms.gain.value = g; },
    dispose() { for (const o of [strips, brushes, crys, rails]) { parent.remove(o); o.geometry.dispose(); o.material.dispose(); } quad.dispose(); },
  };
}
