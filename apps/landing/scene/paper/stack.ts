// The shader of the paper. Sheets stand one behind the other, one for each frame, and the ray of each pixel meets them in
// that order, so the whole stack is one draw. A sheet is a slab: where the ray lands on its front it shows its face, where
// it enters through the hole and meets paper before the back it shows its cut edge. How much of a pixel is paper comes
// from the distance to the cut and the size of the pixel there, so every edge is smooth.
// Inside, every sheet comes apart into PLIES thin ones, each its own moment; closed, they lie in each other and are one.
// The sheets' own axes: x to the right in the picture (the fighter's front), y up, z towards the eye.
import { HIT, LENGTH } from '../strike'
import { SIDE } from '../world'

/** Moments between two frames, and how many frames from the hit on have them. */
export const PLIES = 4
export const SPLIT = 6
/** How far the sheets have come apart: not at all, on the way, wholly (STATE in the shader). */
export const SHUT = 0
export const OPENING = 1
export const INSIDE = 2
/** Pixels across a tile of what is drawn before the open sheets: how far every ray in it is free. */
export const TILE = 8
/** Pixels the picture of the stack is drawn beyond what is seen of it, for LIFT to read. */
export const MARGIN = 3
/** Distances are kept up to this many metres from a cut. */
export const BAND = 0.34
/** 8 bits of distance: fine near the cut, coarse far from it. */
const KNEE = 0.1
export const ENCODE = /* glsl */ `float enc(float d) { d = clamp(d, -${BAND}, ${BAND}); return (d * ${((BAND + KNEE) / BAND).toFixed(6)} / (abs(d) + ${KNEE}) * 127. + 128.) / 255.; }`

export const VERTEX = /* glsl */ `in vec3 position; void main() { gl_Position = vec4(position, 1.); }`

/** The page itself stands in front of the inside, with a window; the words have a corner of it. How far a pixel, counted from
 *  the top left, is out of the window. */
const PAGE = /* glsl */ `
uniform vec4 uTab, uEdge; uniform vec3 uGround;
float beside(vec2 p) { return max(max(max(uEdge.x - p.y, uEdge.y - p.x), p.x - uEdge.z), min(uTab.x - p.x, p.y - uTab.y)); }
vec3 srgb(vec3 c) { return mix(12.92 * c, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); }`

/** The stack in a picture of its own, without the side of the cut and without the page's window: LIFT puts it into them. */
export const FRAGMENT = /* glsl */ `precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
const int K = ${PLIES}, HIT = ${HIT}, SPLIT = ${HIT + SPLIT}, CORE = 7, HITS = 3;
const float BAND = ${BAND}, KF = float(K);
uniform sampler2DArray uFrames, uPlies; uniform sampler2D uFar, uGrain, uDigits, uAhead;
uniform vec4 uBoxes[${LENGTH}]; uniform vec4 uPlyBoxes[${PLIES * SPLIT + 1}]; uniform vec2 uBox; uniform vec4 uFarBox;
uniform vec3 uEye, uRight, uUp, uFwd, uLens, uSun; uniform vec2 uRes, uMid, uHalf;
uniform vec3 uPaper, uInk, uRed, uHot, uBack;
uniform int uFirst, uFrom, uTo;
uniform float uSoft, uAt, uGone, uGoneOver, uGap, uGrow, uThick, uDark, uTime;
uniform float uSunK, uSkyK, uSunAt, uSkyAt, uAo, uPen, uCrease, uCreaseK, uInner, uFlat, uDeep, uDeepFrom, uBody, uGlow, uLampAt, uReach, uAper, uFocus, uAside, uFogFrom, uFogOver;
// the same shader three times: shut sheets, sheets on their way apart, and the inside. What is known does not have to be drawn
#if STATE == ${SHUT}
const float uOpen = 0., uSlit = 0., uMask = 0.; uniform float uShut, uHang, uRow;
#elif STATE == ${INSIDE}
const float uOpen = 1., uShut = 0., uHang = 0., uRow = 0.; uniform float uSlit, uMask;
#else
uniform float uOpen, uSlit, uMask, uShut, uHang, uRow;
#endif
${SIDE}
${PAGE}
out vec4 o;

float dec(float e) { float s = (e * 255. - 128.) / 127.; return ${KNEE} * s / (${((BAND + KNEE) / BAND).toFixed(6)} - abs(s)); }
int frame(int b) { return b - (b / ${LENGTH}) * ${LENGTH}; }
/** The moment a ply stands for; its place in the row follows from it. */
float moment(int b, int k) { return float(b) + (b < SPLIT ? float(k) / KF * uOpen : 0.); }
float place(float m) { return (uAt - m) * uGap; }
/** A sheet the story has passed is taken away. */
float gone(float m) { if (m >= uGone) return 0.; float g = clamp((uGone - m) / uGoneOver, 0., 1.); return g * g; }

float own(vec2 q, int f) {
  vec2 u = (q - uBoxes[f].xy) * uBox, c = clamp(u, .002, .998); if (abs(u.x - .5) > .6 || abs(u.y - .5) > .62) return BAND;
  return min(dec(textureLod(uFrames, vec3(c, float(f)), 0.).r) + length((u - c) / uBox), BAND);
}
/** Body and blade of a moment between two frames. */
vec2 between(vec2 q, int l) {
  vec2 s = uPlyBoxes[l].zw, u = (q - uPlyBoxes[l].xy) * s, c = clamp(u, .002, .998), e = textureLod(uPlies, vec3(c, float(l)), 0.).rg;
  return min(vec2(dec(e.x), dec(e.y)) + length((u - c) / s), vec2(BAND));
}
/** Before the hit the sheets open like rings round it and its sweep, wider the nearer they are to the eye. */
float wide(int i) { float n = float(HIT * K - i), a = min(n, 12.); return (a * .011 + a * a * .0016 + (n - a) * .052) * uGrow; }
float gHit = 0.; // the last distance to the hit that was read
vec2 ring(vec2 q, int i) {
  float g = wide(i); gHit = textureLod(uFar, (q - uFarBox.xy) * uFarBox.zw, 0.).r; if (g < .1 && gHit < .1) { vec2 e = between(q, 0); gHit = min(e.x, e.y); }
  return vec2(gHit - g, BAND);
}
vec2 hole(vec2 q, int b, int k) {
  vec2 h = vec2(BAND);
  if (uOpen < 1. || b >= SPLIT) h.x = own(q, frame(b));
  if (uOpen > 0. && b < SPLIT) {
    vec2 r = b < HIT ? ring(q, b * K + k) : between(q, (b - HIT) * K + k + 1);
    if (b == HIT && k == 0) r = max(r, -between(q, 0).y); // the red sheet keeps the sweep, also over the legs and the tip of the blade
    h = uOpen < 1. ? mix(vec2(h.x, BAND), vec2(min(r.x, r.y), r.y), uOpen) : r;
  }
  return b == CORE ? h + uShut * 1.5 : h;
}
float hang(int b) { float n = max(float(b) - uAt, 0.), a = clamp(uHang * 1.6 - n * .05, 0., 1.); a = 1. - a; return a * a * 4.6; }
vec2 aside(int b) { return vec2(uAside - uBoxes[frame(b)].x - .5 / uBox.x + sin(uTime * .7 + float(b) * 1.7) * .012, hang(b)); }
/** Distance to the edge of the paper, positive on it. kind 0: the sheet with its hole; 1: the figure that was cut out. */
float dist(vec2 p, int b, int k, int kind) {
  float g = gone(moment(b, k)); p.y -= g * 4.8 * (1. - uOpen);
  // One result for the three paths keeps the HLSL compiler from reporting an uninitialised return.
  vec2 a = uHalf - abs(p - uMid); float e = min(a.x, a.y);
  if (kind == 1) e = -own(p - aside(b), frame(b));
  else if (e < -.3) gHit = 99.;
  else { vec2 h = hole(p, b, k) - g * 3.6 * uOpen; e = min(e, min(h.x, h.y)); }
  return e;
}
/** The way from the cut into the paper; d is the distance at p. */
vec2 grad(vec2 p, float d, int b, int k, int kind) { vec2 g = vec2(dist(p + vec2(.005, 0.), b, k, kind), dist(p + vec2(0., .005), b, k, kind)) - d; return g / max(length(g), 1e-5); }

const int BACK[3] = int[3](1, 4, 999);
/** Light that reaches a point through the sheets in front: x the lamp, y the open sky, z the crease under the next edge. For
 *  paper that is only a trace in its pixel, the next sheet alone. */
vec3 light(vec2 p, int b, int k, int kind, bool trace) {
  float sun = 1., sky = 1., crease = 1., z = place(moment(b, k)); int i = b * K + k; vec2 slope = uSun.xy / uSun.z;
  for (int n = uOpen > 0. ? 0 : 1; n < (uOpen < .3 ? 3 : 2); n++) {
    if (i <= uFirst || trace && n > 0) break; int j = max(i - BACK[n], uFirst), jb = j / K, jk = j - jb * K; if (kind == 1) jk = 0;
    float many = n == 2 ? 1. - uOpen / .3 : jk == 0 ? 1. : jb < SPLIT ? uOpen : 0., h = max(place(moment(jb, jk)) - z, 0.), w = uPen * h + .0012;
    float a = dist(p + slope * h * uSunAt, jb, jk, kind), c = uSkyAt == uSunAt ? a : dist(p + slope * h * uSkyAt, jb, jk, kind);
    sun = min(sun, mix(1., smoothstep(w, -w, a), n == 2 ? many : 1.)); sky *= pow(max(1. - (.5 + .5 * c / sqrt(c * c + h * h * .55 + 1e-7)) / (1. + h * h * .8), 1e-3), uAo * many * (kind == 1 ? .2 : 1.));
    if (n == 0 || uOpen == 0. && n == 1) crease = smoothstep(.012, -uCrease, c);
    if (j == uFirst) break;
  }
  return vec3(sun, sky, crease);
}
float grain(vec2 p) { return textureLod(uGrain, p * 1.9, 0.).r * .6 + textureLod(uGrain, p.yx * 7.3 + .37, 0.).g * .4 - .5; }

/** Paper in full light is as white as the page, never whiter. */
vec3 soft(vec3 x) { return mix(x, .8 + .2 * tanh((x - .8) * 5.), step(.8, x)); }
/** Light from behind the stack through paper: from black over deep red to vermilion and hot. */
vec3 ember(float x) { return uRed * x * 1.15 + (uHot - uRed) * smoothstep(.55, 1., x); }
float lit(float m, float reach) { return exp(-max(uLampAt - m, 0.) / reach); }

vec3 stock(int b, int k) {
  int f = frame(b);
  if (f == HIT && k == 0) return uRed;
  if (f == 1 || b == HIT && k == 1) return uInk;
  return mix(mix(uPaper * uInner, uRed, b == CORE ? min(uShut * 4., 1.) : 0.), uInk, b >= HIT && b < SPLIT ? uBody : 0.);
}
/** The frame the story is on. */
float mark(int b) { return uRow * (1. - smoothstep(.32, .68, abs(float(b) - uAt))); }
/** How dark its figure is: ink on the frame itself, the next ones fainter and fainter, like onion skins. */
float skin(int b) { float n = float(b) - uAt; return uRow * mix(1., .45 * exp(-n / 2.6), smoothstep(.32, .68, n)); }

/** Colour of a sheet where a ray meets it: \`front\` and \`edge\` say how much of the pixel is its face and its cut edge, d and e
 *  how far the cut is at the front and at the back. Weighted by both. */
vec3 paper(vec2 p, vec2 q, int b, int k, int kind, float front, float edge, float d, float e, float w) {
  float m = moment(b, k), z = place(m), deep = exp(-max(uDeepFrom - z, 0.) * uDeep), through = clamp(-d / max(e - d, 1e-5), 0., 1.), on = mark(b); int f = frame(b); bool red = f == HIT && k == 0;
  vec2 at = front > edge ? p : mix(p, q, through), n = vec2(0.);
  if (edge > .002 || d < .005 + min(w, .002)) n = grad(at, front > edge ? d : 0., b, k, kind);
  vec3 l = light(at + n * .003, b, k, kind, front + edge < .2), own = stock(b, k), dim = mix(vec3(.05, .052, .062), vec3(1.), deep), c = vec3(0.);
  float glow = uSlit > 0. && b >= HIT && m < 17.6 && !red ? hole(at, b, k).y : 9., way = smoothstep(17.6, 14.5, m) * uSlit;
  float light_ = way * (.75 * exp(-max(glow, 0.) / .022) + .28 * exp(-max(glow, 0.) / .09));
  if (kind == 1 && !red) own = mix(own, uInk, skin(b));
  if (front > .002) {
    float nl = 1., first = clamp(1. - abs(m - uAt) * KF, 0., 1.) * uFlat, tone = 1. + grain(p + float(b * K + k) * vec2(.37, .71)) * .035 * (1. - uFlat);
    if (d < .005) nl = max(dot(normalize(vec3(-n * smoothstep(.0045, 0., d), 1.)), uSun), 0.) / uSun.z;
    vec3 s = red || f == 1 ? own : mix(own, uPaper, first);
    c = (uSunK * nl * l.x * vec3(1., .994, .985) + uSkyK * l.y * vec3(1., 1.01, 1.025)) * tone * mix(1. - .58 * uCreaseK, 1., l.z);
    c = s * mix(uDark > .5 && s.r < .1 ? c : soft(c), vec3(uSunK * nl * l.x + uSkyK * l.y), first);
    if (red) { if (uDark > .5) c = max(c, uRed * mix(.55, 1.05, l.x) * mix(.5, 1., l.z)); c = mix(c, uRed * mix(.5, 1.06, l.z * (.4 + .6 * l.y)), max(uOpen, uFlat)); }
    // Keep the pale sheets close to the page as they lift away. A deeper shadow flashes when the row opens.
    if (kind == 0) c *= 1. - (uDark > .5 ? .07 : .02) * uRow;
    if (kind == 0 && k == 0 && uRow > 0.) {
      vec2 u = (p - vec2(uMid.x + uHalf.x - .56, uMid.y + uHalf.y - .56 + gone(m) * 4.8 * (1. - uOpen))) / .42;
      if (u.x > 0. && u.y > 0. && u.x < 1. && u.y < 1.) {
        float a = textureLod(uDigits, (vec2(float(f - f / 6 * 6), 5. - float(f / 6)) + u) / 6., log2(max(w * 128. / .42, 1.))).r * uRow;
        c = mix(c, f == 1 ? uPaper : red ? mix(uPaper, uInk, uDark) : mix(uInk * .9, uRed, on), a);
      }
    }
    c *= 1. - .035 * first * exp(-d / .02);
    if (uDark > .5 && !red) c += ember(lit(m, uReach)) * uGlow * (1. - first) * (1. + grain(p * 1.7 + m) * .3) * mix(.5, 1., l.z);
    c = mix(c * dim, uHot * mix(.6, 1., l.z), min(1., light_) * .9) * front;
  }
  if (edge > .002) {
    float nl = max(-dot(n, uSun.xy), 0.) / uSun.z, rim = .74 + .26 * smoothstep(0., .25, through) * smoothstep(1., .7, through);
    if (kind == 0 && !red) own = mix(own, uRed * 1.1, on);
    vec3 s = own * (uSunK * nl * 1.1 * l.x + uSkyK * mix(.35, 1., l.y) * 1.5) * rim * dim;
    if (red) s = max(s, uRed * mix(.6, 1., deep));
    else {
      if (glow < 1.) s = mix(s, uHot * 1.15, min(1., glow < .002 ? way : light_ * .9));
      if (uDark > .5) s += (ember(lit(m, uReach * 1.6)) + .22 * uHot * lit(m, uReach)) * uGlow * mix(.75, 1.15, rim);
    }
    c += s * edge;
  }
  return c;
}

/** The dark at the end of the inside, a little lighter behind the fighter. */
vec3 back(vec2 p) { p -= vec2(.75, 1.05); return uBack * (.72 + .5 * exp(-dot(p, p) * 6.)); }

/** The ground: the page itself, with the shadows the paper throws on it. */
vec3 ground(vec3 rd) {
  float low = uMid.y - uHalf.y; if (uRow <= 0. || rd.y > -1e-4) return uGround;
  float t = (low - uEye.y) / rd.y; vec3 p = uEye + rd * t; float at = uAt - p.z / uGap, sun = 1., near = 1.; int j = int(floor(at)); vec2 slope = uSun.xy / uSun.z;
  int kind = p.x > uMid.x + uHalf.x + .15 ? 1 : 0;
  for (int n = 0; n < 4; n++) {
    int b = j - n; if (b * K < uFirst) break; float h = place(float(b)) - p.z, w = .05 * h + .012; vec2 q = p.xy + slope * h; if (q.y > 3.) break;
    float a = max(dist(q, b, 0, 0), dist(q, b, 0, 1)); sun *= 1. - smoothstep(-w, w, a) * .9;
  }
  for (int n = 0; n < 2; n++) { int b = j + n; if (b * K < uFirst) continue; float h = abs(p.z - place(float(b))), x = uHalf.x - abs(p.x - uMid.x); near *= 1. - .4 * smoothstep(-.25, .1, x) * exp(-h / .14) * (1. - gone(float(b))); }
  float shade = mix(.62, 1., sun) * mix(.8, 1., near), away = exp(-max(t - uFogFrom, 0.) / uFogOver);
  return uGround * mix(1., shade, uRow * away);
}

#ifdef AHEAD
/** For a tile of the picture: the first ply before the hit that any of its rays can meet. */
void main() {
  vec2 s = (gl_FragCoord.xy * ${TILE}. - .5 * uRes) * uLens.x + uLens.yz; vec3 rd = uRight * s.x + uUp * s.y + uFwd;
  float iz = 1. / rd.z, an = .5 * (length(uRight.xy - rd.xy * uRight.z * iz) + length(uUp.xy - rd.xy * uUp.z * iz)), thick = length(rd.xy) * uThick * -iz; int j = uFrom;
  for (; j < HIT * K; j++) {
    int b = j / K, k = j - b * K; float t = (place(moment(b, k)) - uEye.z) * iz; if (t < .01) continue;
    vec2 p = uEye.xy + rd.xy * t; float wide = uLens.x * t * an * ${(TILE * 1.15 + 1).toFixed(1)};
    if (p.x + wide > uMid.x + uHalf.x + .15 && uHang > 0. || dist(p, b, k, 0) > -thick - wide - uAper * abs(t / uFocus - 1.)) break;
  }
  o = vec4(float(j) / 255.);
}
#else
void main() {
  if (side() <= 0. || uMask > 0. && beside(vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y)) > ${MARGIN}.) discard;
  vec3 col = vec3(0.); float A = 0.;
  vec2 s = (gl_FragCoord.xy - .5 * uRes) * uLens.x + uLens.yz; vec3 rd = uRight * s.x + uUp * s.y + uFwd;
  float iz = 1. / rd.z, pix = uLens.x, an = .5 * (length(uRight.xy - rd.xy * uRight.z * iz) + length(uUp.xy - rd.xy * uUp.z * iz)), dt = uThick * -iz, right = uMid.x + uHalf.x + .15;
  // where the ray comes into the room the sheets fill, and where it leaves it
  vec2 a0 = (uMid - uHalf - .02 - uEye.xy) / rd.xy, a1 = (vec2(uHang > 0. ? uAside + 1.6 : right, uMid.y + uHalf.y + .02) - uEye.xy) / rd.xy, in2 = min(a0, a1), out2 = max(a0, a1);
  if (uHang > 0. && uHang < 1.) { if (rd.y > 0.) out2.y = 1e4; else in2.y = 0.; }
  float into = max(in2.x, in2.y), leave = min(out2.x, out2.y); int start = int(uAt - (uEye.z + rd.z * into) / uGap) * K;

  // first only find the paper the pixel shows, then give it its light: neighbours do each at the same time
  int hits = 0, met[HITS]; vec4 cover[HITS]; float airs[HITS], seen = 99.; vec2 at = vec2(0.); bool past = false;
  int j = uFrom; if (uOpen > 0.) j = max(j, int(texelFetch(uAhead, ivec2(gl_FragCoord.xy) / ${TILE}, 0).r * 255. + .5));
  for (; j < uTo; ) {
    int b = j / K, k = j - b * K; j = uOpen > 0. && b < SPLIT ? j + 1 : (b + 1) * K;
    float m = moment(b, k), z = place(m), t = (z - uEye.z) * iz; if (t < .01) continue;
    if (m > uAt) { if (t > leave || uOpen >= 1. && b >= SPLIT) break; if (t < into) { j = max(j, start); continue; } }
    float air = uOpen >= 1. ? 1. : exp(-max(t - uFogFrom, 0.) / uFogOver); if (air < .004 || (uDeepFrom - z) * uDeep > 3.9) break;
    vec2 p = uEye.xy + rd.xy * t; int kind = p.x > right ? 1 : 0; if (kind == 1 && (uHang <= 0. || k > 0)) continue;
    float w = pix * t * an * uSoft + uAper * abs(t / uFocus - 1.), reach = length(rd.xy) * dt + w;
    if (kind == 1 && uHang > .67) { // the thread it hangs from
      vec2 top = uBoxes[frame(b)].zw + aside(b); top.y += gone(m) * 4.8 * (1. - uOpen); float fine = pix * t, line = min(clamp((.0022 - abs(p.x - top.x)) / fine + .5, 0., .0044 / fine), 1.) * step(top.y, p.y) * .5 * air * clamp(uHang * 3. - 2., 0., 1.);
      col += (1. - A) * line * mix(uInk, uGround, .25); A += (1. - A) * line;
    }
    // still in the hole, by how far the last cut was: nothing to read, not even in the next ones. The hit's own cut is not that of its rings
    if (kind == 0 && uOpen > 0. && b < SPLIT && (b < HIT || past)) {
      float free = seen + distance(p, at) - (b < HIT ? wide(b * K + k) : -.05);
      if (mix(BAND, free, uOpen) < -reach) { if (uOpen >= 1. && b < HIT) j = clamp(b * K + k - int((free + reach) / ((length(rd.xy) + pix * an) * -iz * uGap / KF + .052)), j, HIT * K); continue; }
    }
    float d = dist(p, b, k, kind); at = p; past = b >= HIT; seen = past ? d : gHit; if (d < -reach) continue;
    float f = clamp(d / w + .5, 0., 1.), all = f, e = d; if (f < 1.) { e = dist(p + rd.xy * dt, b, k, kind); all = max(f, clamp(e / w + .5, 0., 1.)); }
    if (uSlit > 0. && b >= HIT && m < 17.6 && d < w && kind == 0) { // light stands in the blade's way
      vec2 g = hole(p, b, k); float a = clamp(-g.y / w + .5, 0., 1.) * smoothstep(-.012, .02, g.x) * uSlit * smoothstep(17.6, 14.5, m) * (1. - all) * (1. - A);
      col += a * uHot * (.82 + .4 * smoothstep(0., .02, -g.y)); A += a;
    }
    if (k > 0 && uOpen < .1) { f *= uOpen * 10.; all *= uOpen * 10.; } // plies that still lie in each other are one
    if (all <= .002) continue;
    if (uFlat > 0.) { vec2 a = uHalf - abs(p - uMid); air *= 1. - uFlat * (1. - smoothstep(.05, .22, min(a.x, a.y))); } // the first sheet is the page: it has no end
    met[hits] = b * K + k; cover[hits] = vec4((1. - A) * f, (1. - A) * (all - f), d, e); airs[hits] = air; hits++; A += (1. - A) * all;
    if (A > .985 || hits == HITS) break;
  }
  for (int n = 0; n < hits; n++) {
    int b = met[n] / K, k = met[n] - b * K; float t = (place(moment(b, k)) - uEye.z) * iz; vec2 p = uEye.xy + rd.xy * t; vec4 c = cover[n];
    bool late = uOpen > 0. && b >= SPLIT; // the sheets after the last that comes apart go into the dark
    col += mix((c.x + c.y) * (late ? mix(uGround, back(p), uOpen) : uGround), paper(p, p + rd.xy * dt, b, k, p.x > right ? 1 : 0, c.x, c.y, c.z, c.w, pix * t * an), airs[n] * (late ? 1. - uOpen : 1.));
  }
  if (A < .985 && hits < HITS) { // through the first sheet and through the last: the dark inside; past them: the page
    float z = place(uLampAt) - uEye.z; vec2 a = uHalf - abs(uEye.xy + rd.xy * max(place(uAt) - uEye.z, z) * iz - uMid), c = uHalf - abs(uEye.xy + rd.xy * z * iz - uMid);
    col += (1. - A) * mix(ground(rd), back(uEye.xy + rd.xy * z * iz), uOpen * smoothstep(0., .02, min(min(a.x, a.y), min(c.x, c.y))));
  } else col /= A;
  col = srgb(col);
  col += (texelFetch(uGrain, ivec2(gl_FragCoord.xy) & 255, 0).b - .5) * .96 / 255.;
  o = vec4(clamp(col, 0., 1.), 1.);
}
#endif`

/** Puts the picture of the stack into the buffer: on its side of the cut, behind the page's window. Where the picture is the
 *  smaller one it is brought up. Read between its pixels, an edge is wide and has small steps. So the way across the edge is
 *  found, the steps are evened out along it, and the change from the colour on one side to that on the other is made as steep
 *  as in an edge drawn at full size. Thin lines and soft shadows stay as they were read. */
export const LIFT = /* glsl */ `precision highp float; precision highp sampler2D;
uniform sampler2D uPicture; uniform vec3 uScale; uniform vec2 uRes; uniform float uMask;
${SIDE}
${PAGE}
out vec4 o;
vec3 read(vec2 p) { return textureLod(uPicture, p * uScale.yz, 0.).rgb; }
void main() {
  float mine = side(); if (mine <= 0.) discard;
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y); float page = 0.;
  if (uMask > 0.) { page = clamp(beside(px) + .5, 0., 1.); if (page >= 1.) { o = vec4(srgb(uGround), 1.) * mine; return; } }
  vec2 p = gl_FragCoord.xy * uScale.x;
  vec3 c = read(p); float raise = min((1. - uScale.x) * 6., 1.);
  if (raise > 0.) {
    vec3 sw = read(p - .7), ne = read(p + .7), se = read(p + vec2(.7, -.7)), nw = read(p + vec2(-.7, .7)), x = ne + se - nw - sw, y = ne + nw - se - sw, g = x * x + y * y;
    vec2 way = g.r > max(g.g, g.b) ? vec2(x.r, y.r) : g.g > g.b ? vec2(x.g, y.g) : vec2(x.b, y.b); float much = length(way);
    if (much > .006) {
      way /= much; vec2 along = .8 * vec2(-way.y, way.x); vec3 m = .4 * c + .3 * (read(p + along) + read(p - along));
      vec3 a = read(p - way), b = read(p + way), ab = b - a; float size = dot(ab, ab), at = clamp(dot(m - a, ab) / max(size, 1e-3), 0., 1.), steep = mix(1., 1.5 / uScale.x, smoothstep(.0002, .003, size));
      c = mix(c, clamp(m + ab * (clamp((at - .5) * steep + .5, 0., 1.) - at), min(min(a, b), m), max(max(a, b), m)), raise);
    }
  }
  if (uMask > 0.) { // the page throws its shadow through the window
    float shade = 1. - .5 * pow(uMask, 6.) * smoothstep(-46. * uEdge.w, 6. * uEdge.w, beside(px - vec2(-10., 16.) * uEdge.w));
    c = mix(max((c + .055) * pow(shade, 1. / 2.4) - .055, 0.), srgb(uGround), page);
  }
  o = vec4(c, 1.) * mine;
}`
