// The shaders of the ink (ink.ts). A stroke is a strip of two triangles a piece that always faces the camera; the fragment
// shader casts the view ray into the stroke's elliptic section, so its edge, its thickness, the gaps between the bristles and
// the blur of the lens are computed exactly, without a pass over the whole picture.
import { SIDE } from '../world'

/** One tile of bristles, painted once: R height, G how long a hair keeps its ink, B slope across, A tone. */
export const TILE = /* glsl */ `precision highp float; in vec2 uv; out vec4 o;
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p, vec2 per){ vec2 i = floor(p), f = p - i; f = f*f*f*(f*(f*6.-15.)+10.);
  vec2 a = mod(i, per), b = mod(i + 1., per);
  return mix(mix(h2(a), h2(vec2(b.x, a.y)), f.x), mix(h2(vec2(a.x, b.y)), h2(b), f.x), f.y); }
      // rows of hairs: noise along each hair with a phase of its own, blended across, so no two breaks line up
      float row(float x, float r, float per){ x += h2(vec2(r, 7.7)) * per; float i = floor(x), f = x - i; f = f*f*(3.-2.*f); return mix(h2(vec2(mod(i, per), r + 3.1)), h2(vec2(mod(i + 1., per), r + 3.1)), f); }
      float hn(vec2 p, vec2 per, float s){ float j = floor(p.y), f = p.y - j; f = f*f*(3.-2.*f); return mix(row(p.x, mod(j, per.y) + s, per.x), row(p.x, mod(j + 1., per.y) + s, per.x), f); }
      vec2 warp(vec2 p){ p.y += (vn(p*vec2(2.,5.)+7., vec2(2.,5.)) - .5) * .085 + (vn(p*vec2(3.,14.)+3., vec2(3.,14.)) - .5) * .034; return p; }
      float bil(float n){ return abs(n*2.-1.); }
      #define H(a, b, s) hn(p*vec2(a, b), vec2(a, b), s)
      // height: tufts with sharp valleys between them, hairs on the tufts
      float height(vec2 p){ p = warp(p); return sqrt(bil(H(3.,13.,11.)))*.40 + sqrt(bil(H(4.,41.,111.)))*.30 + sqrt(bil(H(6.,150.,211.)))*.21 + H(12.,430.,411.)*.09; }
      // hold: how long a hair keeps its ink, even over 0..1
      float hold(vec2 p){ p = warp(p);
        float x = H(2.,15.,31.)*.22 + H(3.,47.,131.)*.36 + H(5.,150.,231.)*.22 + H(18.,420.,431.)*.05 + vn(p*vec2(3.,3.)+71., vec2(3.,3.))*.15; return 1./(1.+exp(-1.702*(x-.5)/.112)); }
      // relief: the same tufts as heights whose slopes are of one size, so a highlight runs along each of them
      float relief(vec2 p){ p = warp(p); return H(2.,7.,11.)/7.*1. + bil(H(3.,24.,111.))/24.*.66 + bil(H(5.,84.,211.))/84.*.40 + H(8.,260.,411.)/260.*.3; }
      void main(){ float e = 1./2048.; float H0 = height(uv);
        float dv = (relief(uv+vec2(0.,e)) - relief(uv-vec2(0.,e))) / (2.*e);
        vec2 p = warp(uv); float tone = H(2.,19.,81.)*.5 + H(4.,80.,181.)*.35 + H(8.,300.,281.)*.15;
        o = vec4(H0, hold(uv), dv, tone); }`

export const STROKE = /* glsl */ `precision highp float; precision highp int;
in vec3 aP; in vec4 aT, aW, aS, aI, aX; in vec3 aY, aZ;
uniform mat4 uView, uProj; uniform vec4 uLens;
#ifdef SHADOW
uniform vec4 uSun; uniform vec3 uFloor; // direction the light travels, softness; floor height, strength, reach
#endif
out vec2 vR; out float vS, vH, vC, vPx, vL, vCot, vHalo; out vec4 vSec, vAB, vI, vX, vY; out vec3 vT, vW, vP;
void main(){
  float a = max(aS.x, 1e-5), b = max(aS.y, 1e-5), side = aT.w;
  vec3 P, T, W, D;
#ifdef SHADOW
  P = aP; T = aT.xyz; W = aW.xyz; D = uSun.xyz;
#else
  P = (uView * vec4(aP, 1.)).xyz; T = mat3(uView) * aT.xyz; W = mat3(uView) * aW.xyz; D = normalize(P);
#endif
  vec3 N = cross(T, W), C = cross(T, D); float k = max(length(C), 1e-3); vec3 S = C / k; float dt = dot(D, T); vec3 d = (D - T * dt) / k;
  vec2 s = vec2(dot(S, W), dot(S, N)); float h = sqrt(a*a*s.x*s.x + b*b*s.y*s.y);
  vSec = vec4(s, dot(d, W), dot(d, N)); vCot = dt / k;
#ifdef SHADOW
  float way = max(0., (P.y - uFloor.x) / max(1e-3, -D.y)); vC = uSun.w * way + .004; vHalo = 0.;
  float ext = h + vC; vec3 Q = P + S * side * ext; Q += D * ((Q.y - uFloor.x) / max(1e-3, -D.y));
  vec4 V = uView * vec4(Q, 1.); vPx = -V.z / uLens.z; vP = Q; vS = side * ext; vH = h;
  vL = way;
  gl_Position = uProj * V;
#else
  float z = max(-P.z, .02); vPx = z / uLens.z;
  vC = min(uLens.x * abs(z - uLens.y) / uLens.y, uLens.w * vPx); vHalo = aZ.x;
  float ext = h + max(vC, vPx) * 1.02 + vHalo + vPx; vP = P + S * side * ext; vS = side * ext; vH = h; vL = aW.w;
  gl_Position = uProj * vec4(vP, 1.);
#endif
  vAB = vec4(a, b, aS.zw); vI = aI; vX = aX; vY = vec4(aY, 0.); vR = aZ.yz; vT = T; vW = W;
}`

export const INK = /* glsl */ `precision highp float; precision highp int; precision highp sampler2D;
in vec2 vR; in float vS, vH, vC, vPx, vL, vCot, vHalo; in vec4 vSec, vAB, vI, vX, vY; in vec3 vT, vW, vP; out vec4 o;
uniform sampler2D uBristle; uniform vec4 uFog, uLens; uniform vec3 uInk, uInkThin, uRed, uRedDeep, uRedLight; uniform mat3 uKeyM, uRimM, uSideM; uniform vec4 uGlow; uniform vec3 uSky; // the white room behind; the tall window on the left, for sharp and for blurred parts
uniform vec3 uPaper; uniform float uDark;
${SIDE}
float edge(float x){ x = clamp(x, -1., 1.); return .5 + x * (.75 - .25 * x * x); }
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); } vec3 srgb(vec3 c){ return pow(clamp(c, 0., 1.), vec3(1./2.2)); }
float soft(float x, float w){ return smoothstep(-w, w, x); }
// the room the ink mirrors: one tall window up on the left, a narrow one behind on the right, a tall one far left, the white floor and the white behind
float win(mat3 m, vec3 R, vec2 h, vec2 s){ vec3 r = R * m; if (r.z < .02) return 0.; vec2 k = smoothstep(-s, s, h - abs(r.xy) / max(r.z, .05)); return k.x * k.y; }
float room(vec3 R, float rough, float blur){
  float s = .045 + rough * .9; vec3 r = R * uKeyM;
  float key = win(uKeyM, R, vec2(.30, .85), vec2(s, s + .2)) * (.35 + .65 * smoothstep(-.9, .8, (r.y + r.x * .8) / max(r.z, .05))) / (1. + rough * 1.6) + pow(max(r.z, 0.), 6.) * .035;
  float rim = win(uRimM, R, vec2(.11, 1.6), vec2(s * .7, s)) / (1. + rough * 2.) + win(uSideM, R, vec2(.2, 1.3), vec2(s * 1.2, s + .25)) / (1. + rough * 2.) * mix(uSky.y, uSky.z, blur);
  float low = smoothstep(.05, -.9, R.y), sky = smoothstep(.25, .85, R.y) * smoothstep(.25, -.55, R.z);
  return key * uGlow.x + rim * uGlow.y + low * uGlow.z + sky * uSky.x + uGlow.w; }
vec2 at(float l, float v){ return vec2(l * vX.y / max(vY.x, .16) * .16 + vX.x, (v * vR.x + vR.y) * .5 * vX.z + vX.x * 7.31); }
float hold(vec4 t, float l, float v){
  float left = vY.y - l, split = vX.w;
  float dry = vI.x + (split > 0. ? 1.25 * pow(clamp(1. - left / split, 0., 1.), 1.5) : 0.);
  dry += dry * .5 * smoothstep(.55, 1., abs(v));
  float fine = max(vPx, vC * .8) / vH * vX.z * vR.x, w = clamp(5. * fine, .02, .5), cut = dry * (1.06 + w) - .06 - w * .5;
  float m = dry < .004 ? 1. : smoothstep(cut - w, cut + w, t.g); float out_ = smoothstep(.7, 1.05, abs(vS) / vH) * smoothstep(.03, .16, vC / vH); // beyond the edge a blurred hair is only a mean
  return mix(m, 1. - clamp(dry, 0., 1.), max(out_, smoothstep(.12, .5, vC / vH)) * step(.004, dry)); }
vec3 shade(vec2 e, float l, vec4 t, float blur, float inner){
  float v = e.x, relief = vI.y; vec2 iab = 1. / vAB.xy;
  float puff = max(iab.x / iab.y, vI.w > 1. ? vI.w - 1. : 0.); iab.y = iab.x / puff;
  vec3 n = vec3(v * iab.x, e.y * iab.y, -(v*v*vAB.z*iab.x + e.y*e.y*vAB.w*iab.y)); n = normalize(n);
  float up = abs(n.y), slope = t.b * relief * .62;                       // height of the bristles against the width
  float wet = 1. - smoothstep(.0, .6, relief), av = abs(v), rx = (av - .86) / .085; slope += sign(v) * -2. * rx * exp(-rx*rx) * .34 * (.35 + .65 * wet) * (1. - smoothstep(.05, .3, blur));
  n.x -= slope * up; n = normalize(n);
  vec3 N = cross(vT, vW), nv = normalize(vW * n.x + N * n.y + vT * n.z), E = normalize(vP); float ndv = clamp(-dot(nv, E), 0., 1.);
  if (dot(nv, E) > 0.) nv = normalize(nv - E * dot(nv, E) * 1.02);
  float hair = vPx / vH * vX.z * vR.x, rough = .02 + relief * (.13 + .16 * smoothstep(.004, .03, hair)) + blur * .3, F = .045 + .955 * pow(1. - ndv, 5.) * (1. - rough * .6);
  float pool = smoothstep(.62, .97, av) * (.4 + .6 * wet), thin = clamp((t.a - .34) * 1.9, 0., 1.) * (1. - pool) * min(vI.w, 1.) * mix(1., .25, smoothstep(1., 1.4, vI.w));
  float occ = mix(1., .18 + .82 * smoothstep(.22, .72, t.r), clamp(relief * 1.3, 0., 1.) * (1. - blur * .85)) * (1. - inner * .6); occ = mix(occ, 1., vI.z * .45);
  float lit = .5 + .5 * dot(nv, uKeyM[2]); lit = mix(lit, 1., .1);
  vec3 ink = mix(lin(uInk), lin(uInkThin), thin * thin), red = mix(lin(uRed), lin(uRedDeep), clamp(pool * .6 + (1. - smoothstep(.12, .5, t.r)) * relief * .75 * (1. - blur), 0., 1.)); red = mix(red, lin(uRedLight), thin * .45);
  vec3 base = mix(ink * (uDark > .5 ? .20 + .84 * lit * occ : 1.), red * (.5 + .7 * lit * occ), vI.z);
  float g = room(reflect(E, nv), rough, blur) * F * (1. - inner) * mix(1., occ, .7);
  g *= mix(.22, 1.3, smoothstep(.03, .5, g));
  return base + g * mix(vec3(1.), vec3(.5, .4, .35), vI.z); }
void main(){
  float mine = side(); if (mine <= 0.) discard;
  float px = vPx, cw = max(vC, px * .72), cov = edge((vH - vS) / cw) + edge((vH + vS) / cw) - 1.;
  float halo = vHalo > 0. ? edge((vH + vHalo - abs(vS)) / max(cw, px)) : 0.;
  if (max(cov, halo) < .003) discard;
  float lim = mix(.9995, .74, smoothstep(.02, .22, vC / vH)); // a blurred edge takes the colour from further in, not the glint of the rim
  vec2 ab = vAB.xy, c = clamp(vS / vH, -lim, lim) * vH * vSec.xy / ab, d = vSec.zw / ab;
  float A = dot(d, d), B = dot(c, d), q = sqrt(max(B*B - A * (dot(c, c) - 1.), 0.)), t1 = (-B - q) / A, t2 = (-B + q) / A;
  vec2 e1 = c + t1 * d, e2 = c + t2 * d; float l1 = vL + t1 * vCot, l2 = vL + t2 * vCot, blur = clamp(vC / vH, 0., 1.);
  float bias = log2(1. + max(vC / px - 1., 0.) * .8) - .15;
  // the footprint comes from the strip, not from the looked up place: that one stands still past the edge and would pick a level too fine
  vec2 kf = vec2(vX.y / max(vY.x, .16) * .16, .5 * vX.z * vR.x / vH) * exp2(bias), gx = vec2(dFdx(vL), dFdx(vS)) * kf, gy = vec2(dFdy(vL), dFdy(vS)) * kf;
  vec4 x1 = textureGrad(uBristle, at(l1, e1.x), gx, gy); float m1 = min(1., hold(x1, l1, e1.x) / .985), m = m1; vec3 col = shade(e1, l1, x1, blur, 0.) * m1;
  if (m1 < 1.) { vec4 x2 = textureGrad(uBristle, at(l2, e2.x), gx, gy); float m2 = hold(x2, l2, e2.x) * (1. - m1); m += m2; if (m2 > .003) col += shade(e2, l2, x2, blur, 1.) * m2; }
  col = srgb(col / max(m, 1e-3));
  float z = -vP.z, fog = clamp((z - uFog.x) / (uFog.y - uFog.x), 0., 1.); fog = 1. - pow(1. - fog, 1.35); fog = clamp(fog * uFog.z * mix(1., .45, vI.z) + vY.z, 0., 1.);
  col = mix(col, uPaper, fog);
  float al = cov * m; halo *= (1. - cov) * smoothstep(.15, .6, m);
  float dth = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
  o = vec4(col * al + uPaper * halo + dth * step(.004, al), al + halo) * mine; }`

export const SHADOW = /* glsl */ `precision highp float; precision highp int;
in vec2 vR; in float vS, vH, vC, vPx, vL, vCot, vHalo; in vec4 vSec, vAB, vI, vX, vY; in vec3 vT, vW, vP; out vec4 o;
uniform vec3 uFloor; uniform vec3 uShade; uniform vec4 uSpot;
${SIDE}
float edge(float x){ x = clamp(x, -1., 1.); return .5 + x * (.75 - .25 * x * x); }
void main(){ float mine = side(); if (mine <= 0.) discard; float cw = max(vC, vPx * .8), cov = max(0., edge((vH - vS) / cw) + edge((vH + vS) / cw) - 1.);
  cov *= 1. - clamp(vI.x * .75, 0., .8); cov *= uFloor.y * (.6 * exp(-vL / uFloor.z) + .9 * exp(-vL / .09)) * (1. - vY.z) * smoothstep(uSpot.w, uSpot.w * .35, length(vP.xz - uSpot.xy));
  float dth = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
  if (cov < .001) discard; o = vec4(uShade * cov + dth, cov) * mine; }`
