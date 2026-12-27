// The shaders of the plastic. A picture is made in five steps: the lamp's shadow map; the light that reaches the floor, as a
// small map of its own; the parts and the floor, with depth and several samples a pixel, already in the page's colours;
// the shade in the corners between parts; and one triangle that puts it together on the canvas, on its side of the cut.
import { SIDE } from '../world'
import { TAILS } from './fighter'

const HEAD = /* glsl */ `precision highp float; precision highp int; precision highp sampler2D;
`
/** A fixed pattern of 16 steps: neighbours that are averaged later, or one step of the 8-bit colour. */
const DITHER = /* glsl */ `
float dither() { ivec2 p = ivec2(gl_FragCoord.xy) & 3; int k = ((p.x ^ p.y) & 1) * 8 + (p.y & 1) * 4 + (((p.x ^ p.y) >> 1) & 1) * 2 + ((p.y >> 1) & 1); return (float(k) + .5) / 16.; }`
const COLOUR = /* glsl */ `
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); }`
const LIGHT = /* glsl */ `
uniform vec3 uSun, uRight, uUp, uSunCol, uAmb[6], cameraPosition; uniform vec4 uTone[6], uGlaze[6];
vec3 room(vec3 n) { vec3 s = n * n; return s.x * (n.x > 0. ? uAmb[0] : uAmb[1]) + s.y * (n.y > 0. ? uAmb[2] : uAmb[3]) + s.z * (n.z > 0. ? uAmb[4] : uAmb[5]); }
/** A bright window that the plastic mirrors: w by h, seen along dir, its rim soft by s. */
float window(vec3 r, vec3 dir, vec3 right, float w, float h, float s) { float k = dot(r, dir); if (k <= .02) return 0.; vec2 p = abs(vec2(dot(r, right), dot(r, cross(dir, right))) / k); return smoothstep(w + s, w - s, p.x) * smoothstep(h + s, h - s, p.y); }`

export const partsVertex = (count: number, shadow: boolean) => /* glsl */ `${HEAD}
uniform mat4 uParts[${count}], viewMatrix, projectionMatrix; uniform vec2 uWind;
in vec3 position; in vec4 normal, aKind; in vec2 uv;
${shadow ? '' : 'out vec3 vN, vW; flat out int iT; out vec2 vUv;'}
void main() {
  vec3 p = position, n = normal.xyz;
  // the tails of the scarf hang in the wind: the same wave as the ink's (ink/figure.ts)
  if (aKind.y >= ${TAILS}. && uWind.y > 0.) {
    bool b = aKind.y > ${TAILS}.5; float s = clamp((-p.z - .05) / (b ? .7 : .92), 0., 1.), a = uWind.x * 4.2 - 5.75 * pow(s, .75) + (b ? 1.7 : 0.);
    p.y += .1 * uWind.y * s * sin(a); n.z += n.y * .1 * uWind.y * (sin(a) - 4.3 * s * cos(a)) / (b ? .7 : .92);
  }
  mat4 m = uParts[int(aKind.y + .5)]; vec4 w = m * vec4(p, 1.);
  ${shadow ? '' : 'vN = mat3(m) * n; vW = w.xyz; iT = int(aKind.x + .5); vUv = uv;'}
  gl_Position = projectionMatrix * viewMatrix * w;
}`
export const NOTHING = `${HEAD}out vec4 o; void main() { o = vec4(1.); }`

/** Colours are written as the page shows them; the fourth value is the share of a colour that came from the room, where
 *  corners grow dark, and 1 for the page's own ground. */
export const PLASTIC = /* glsl */ `${HEAD}${DITHER}${COLOUR}${LIGHT}
in vec3 vN, vW; flat in int iT; in vec2 vUv; out vec4 o;
uniform sampler2D tShadow, tPrint; uniform mat4 uLamp; uniform vec3 uShadow; uniform float uRim; // size of the map, metres off the surface, slope
/** Share of the lamp that arrives: four by four texels, weighted so that the edge glides. */
float lit(vec3 n) {
  vec3 c = (uLamp * vec4(vW + n * uShadow.y, 1.)).xyz; if (any(lessThan(c, vec3(.01))) || any(greaterThan(c, vec3(.99)))) return 1.;
  vec2 slope = clamp(vec2(dot(n, uRight), dot(n, uUp)) / max(dot(n, uSun), .15), -5., 5.) * uShadow.z, p = c.xy * uShadow.x - .5, f = fract(p); ivec2 i = ivec2(floor(p)); float sum = 0.;
  for (int y = -1; y < 3; y++) for (int x = -1; x < 3; x++) {
    vec2 w = vec2(x == -1 ? 1. - f.x : x == 2 ? f.x : 1., y == -1 ? 1. - f.y : y == 2 ? f.y : 1.);
    sum += w.x * w.y * step(c.z + dot(slope, (vec2(x, y) - f) / uShadow.x) - .0004, texelFetch(tShadow, i + ivec2(x, y), 0).r);
  }
  return sum / 9.;
}
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW); vec4 tone = uTone[iT], glaze = uGlaze[iT];
  if (vUv.x > 0.) { vec2 k = texture(tPrint, vUv).rg; tone = mix(mix(tone, uTone[3], k.r), uTone[tone.g > .3 ? 5 : 0], k.g); }
  vec3 base = tone.rgb; float rough = tone.a, nv = clamp(dot(N, V), 0., 1.), nl = dot(N, uSun), sun = nl > 0. ? lit(N) : 0., F = .045 + .955 * pow(1. - nv, 5.) * (1. - rough * .75);
  // the lamp: a soft end of the light, a little of it carried round the edge inside the plastic, a satin highlight
  vec3 day = base * max(nl, 0.) * sun; day += base * glaze.y * smoothstep(-.55, .15, nl) * (1. - smoothstep(.05, .6, nl)) * vec3(1., .94, .9);
  vec3 H = normalize(uSun + V); float nh = max(dot(N, H), 0.), a = rough * rough, a2 = a * a, d = nh * nh * (a2 - 1.) + 1.;
  day += min(a2 / (3.14159 * d * d) * .25 / mix(max(nl, 0.) * nv, 1., a * .5 + .12) * (.045 + .955 * pow(1. - max(dot(H, V), 0.), 5.)), 6.) * max(nl, 0.) * sun * glaze.x;
  // the room, and the two windows as the satin sees them
  vec3 R = reflect(-V, N); float win = window(R, uSun, uRight, .75, .55, .42), side = window(R, normalize(uRight + uSun * .3), normalize(cross(vec3(0., 1., 0.), uRight + uSun * .3)), .22, 1.1, .24);
  vec3 dim = base * room(N) * (1. - F) + F * (glaze.x * room(R) * .9 + glaze.w * uSunCol * (win * 1.2 + side * .8));
  float flag = mix(1., 1. - glaze.z, pow(1. - nv, 2.4)); dim *= flag; day *= mix(1., flag, .7);
  dim += uRim * pow(1. - nv, 3.) * (.5 + .5 * N.y) * vec3(.9, .95, 1.1);
  vec3 c = dim + day * uSunCol; float share = dot(dim, vec3(.3, .6, .1)) / (dot(c, vec3(.3, .6, .1)) + 1e-4);
  c = mix(c, 1. - .2 * exp(-(c - .8) / .2), step(.8, c));
  o = vec4(srgb(c) + (dither() - .5) / 255., share * .96);
}`

/** One triangle over everything. */
export const FULL = `in vec3 position; void main() { gl_Position = vec4(position.xy, 0., 1.); }`

/** The light on the floor: the lamp's shadows, softer the farther away what throws them is, and the shade of what stands on it. */
export const POOL = /* glsl */ `${HEAD}${DITHER}
uniform sampler2D tShadow; uniform mat4 uLamp; uniform vec4 uSpot, uFoot[16]; uniform vec3 uSun; uniform vec2 uSoft; uniform float uMap; out vec4 o; // uSpot: middle, half its width; uSoft: metres of depth, softness
void main() {
  vec2 q = gl_FragCoord.xy / uMap * 2. - 1.; vec3 w = vec3(uSpot.x + q.x * uSpot.z, 0., uSpot.y + q.y * uSpot.z), c = (uLamp * vec4(w, 1.)).xyz;
  float a0 = 6.2832 * dither(), near = 0., hits = 0., light = 1.;
  // on the map one step sideways on the floor is also a step in depth
  vec3 dx = (uLamp * vec4(1., 0., 0., 0.)).xyz, dz = (uLamp * vec4(0., 0., 1., 0.)).xyz;
  for (int i = 0; i < 16; i++) { float r = sqrt((float(i) + .5) / 16.) * .22, a = float(i) * 2.4 + a0; vec3 s = c + (dx * cos(a) + dz * sin(a)) * r; float z = texture(tShadow, s.xy).r; if (z < s.z - .002) { near += s.z - z; hits++; } }
  if (hits > 0.) {
    float r1 = clamp(near / hits * uSoft.x * uSoft.y, .012, .3), sum = 0.;
    for (int i = 0; i < 28; i++) { float r = sqrt((float(i) + .5) / 28.) * r1, a = float(i) * 2.4 + a0; vec3 s = c + (dx * cos(a) + dz * sin(a)) * r; sum += step(s.z - .002, texture(tShadow, s.xy).r); }
    light = sum / 28.;
  }
  float open = 1.;
  for (int i = 0; i < 8; i++) { vec4 a = uFoot[i * 2], b = uFoot[i * 2 + 1]; vec2 d = w.xz - a.xy; d = abs(vec2(d.x * a.z - d.y * a.w, d.x * a.w + d.y * a.z)) - b.xy; open *= 1. - b.w * exp(-(length(max(d, 0.)) + min(max(d.x, d.y), 0.) * .3) / max(b.z, 1e-3)); }
  float far = smoothstep(1., .72, length(q)); o = vec4(mix(1., light, far), mix(1., open, far), 0., 1.);
}`

export const FLOOR_VERTEX = `${HEAD}uniform mat4 viewMatrix, projectionMatrix; uniform vec4 uSpot; in vec3 position; out vec2 q; void main() { q = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(uSpot.x + q.x * uSpot.z, 0., uSpot.y + q.y * uSpot.z, 1.); }`
export const FLOOR = /* glsl */ `${HEAD}${DITHER}
in vec2 q; out vec4 o; uniform sampler2D tPool; uniform vec3 uGround, uShade; uniform vec4 uEdge; uniform float uMap, uDark; // uEdge: the picture's size and where it begins
void main() {
  vec2 s = q * .5 + .5, e = vec2(1. / uMap); vec2 l = (texture(tPool, s + e).rg + texture(tPool, s + e * vec2(-1., 1.)).rg + texture(tPool, s - e).rg + texture(tPool, s + e * vec2(1., -1.)).rg) * .25;
  // at the rims of the picture the floor is the page
  vec2 b = min(gl_FragCoord.xy - uEdge.zw, uEdge.xy - gl_FragCoord.xy) / uEdge.y; float keep = smoothstep(.01, .16, min(b.x, b.y));
  vec3 k = sqrt(mix(uShade, vec3(1.), l.r) * mix(.45, 1., l.g)); k = mix(vec3(1.), k, uDark * keep);
  vec3 c = uGround * k;
  o = vec4(c + (any(greaterThan(abs(c - uGround), vec3(.002))) ? (dither() - .5) / 255. : 0.), 1.);
}`

/** Clear plastic, drawn twice: what it takes away, then what it mirrors and holds. */
export const CLEAR_VERTEX = `${HEAD}uniform mat4 viewMatrix, projectionMatrix; in vec3 position; in vec4 normal; out vec3 vN, vW; out float vT; void main() { vN = normal.xyz; vT = normal.w; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`
export const CLEAR = /* glsl */ `${HEAD}${DITHER}${COLOUR}${LIGHT}
in vec3 vN, vW; in float vT; out vec4 o; uniform vec4 uTake, uHold; uniform vec3 uGround; uniform bool uShine;
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW); float nv = clamp(dot(N, V), 0., 1.), path = vT / max(nv, .2), F = .05 + .95 * pow(1. - nv, 5.);
  vec3 through = exp(-uTake.rgb * path) * (1. - .6 * F); if (!uShine) { o = vec4(srgb(through), 1.); return; }
  vec3 R = reflect(-V, N), H = normalize(uSun + V); float fw = clamp(length(fwidth(N)), 0., .5);
  float win = window(R, uSun, uRight, .42, .3, .05 + fw * 1.3), side = window(R, normalize(uRight + uSun * .3), normalize(cross(vec3(0., 1., 0.), uRight + uSun * .3)), .1, 1.4, .05 + fw * 1.3);
  vec3 c = F * (room(R) * .8 + uSunCol * (win * 8. + side * 5.)) + uSunCol * pow(max(dot(N, H), 0.), 160.) * .5;
  c += uHold.rgb * (1. - exp(-uTake.g * path * .8)) * (.35 * room(N) + .4 * uSunCol * (dot(N, uSun) * .5 + .5));
  // light adds up before it is written as the page's colour: what shines through is taken for bare paper
  vec3 under = through * uGround * uGround; o = vec4(srgb(under + min(c, vec3(.9))) - srgb(under) + (dither() - .5) / 255., 0.);
}`

/** The shade in corners: how much of the space over a point is taken by what lies near it. Only the parts ask for it. */
export const CORNERS = /* glsl */ `${HEAD}${DITHER}
uniform sampler2D tCol, tDepth; uniform vec4 uLens, uReach; uniform vec2 uSize, uClip; out vec4 o; // uLens: the projection; uReach: metres, strength, power, most pixels
float far(ivec2 p) { return uClip.x * uClip.y / (uClip.y - texelFetch(tDepth, p, 0).r * (uClip.y - uClip.x)); }
vec3 at(ivec2 p, float z) { return vec3(((vec2(p) + .5) / uSize * 2. - 1. + uLens.zw) * z / uLens.xy, -z); }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), lim = ivec2(uSize) - 1; o = vec4(1.); if (texelFetch(tCol, p, 0).a > .985) return;
  float z = far(p); vec3 P = at(p, z);
  // the way the surface looks, from the nearer neighbour on each axis
  ivec2 X = ivec2(1, 0), Y = ivec2(0, 1); float r = far(p + X), l = far(p - X), u = far(p + Y), d = far(p - Y); bool right = abs(r - z) < abs(l - z), up = abs(u - z) < abs(d - z);
  vec3 dx = right ? at(p + X, r) - P : P - at(p - X, l), dy = up ? at(p + Y, u) - P : P - at(p - Y, d), N = normalize(cross(dx, dy));
  float jump = max(min(abs(r - z), abs(l - z)), min(abs(u - z), abs(d - z))), j = dither(), px = min(uReach.x * uLens.y * uSize.y * .5 / z, uReach.w), R = px * z * 2. / (uLens.y * uSize.y), sum = 0.;
  for (int i = 0; i < TAPS; i++) {
    float s = (float(i) + j) / float(TAPS), t = float(i) * 2.4 + j * 6.2832; ivec2 q = clamp(p + ivec2(round(vec2(cos(t), sin(t)) * (1.4 + s * s * px))), ivec2(0), lim);
    vec3 v = at(q, far(q)) - P; float l2 = dot(v, v); sum += max(0., dot(v, N) - .0009 * z) / (sqrt(l2) + 1e-5) * max(0., 1. - l2 / (R * R));
  }
  o = vec4(mix(pow(clamp(1. - uReach.y * 2. * sum / float(TAPS), .1, 1.), uReach.z), 1., smoothstep(.2, .5, jump / uReach.x)));
}`

export const TOGETHER = /* glsl */ `${HEAD}${SIDE}
uniform sampler2D tCol, tCorners, tDepth; uniform vec4 uFit; uniform vec3 uGround; uniform vec2 uClip; uniform float uSoften, uAlong; out vec4 o; // uFit: the picture's part of the canvas, one over its size; where a smaller picture is drawn larger, uSoften: texels round a point, uAlong: texels along an edge
float far(ivec2 p) { return uClip.x * uClip.y / (uClip.y - texelFetch(tDepth, p, 0).r * (uClip.y - uClip.x)); }
// how colour changes to the right and upwards in the four squares round a point: the squares of it and the product
void add(inout vec3 way, vec3 x, vec3 y) { way += vec3(dot(x, x), dot(y, y), dot(x, y)); }
void lie(inout vec3 way, vec4 ur, vec4 ul, vec4 dr, vec4 dl, vec4 r, vec4 l, vec4 u, vec4 d, vec4 m) {
  add(way, (r - m + ur - u).rgb, (u - m + ur - r).rgb); add(way, (m - l + u - ul).rgb, (ul - l + u - m).rgb); add(way, (r - m + dr - d).rgb, (m - d + r - dr).rgb); add(way, (m - l + d - dl).rgb, (l - dl + m - d).rgb);
}
void main() {
  float cut = side(); if (cut <= 0.) discard;
  vec2 q = (gl_FragCoord.xy - uFit.xy) * uFit.zw; vec4 c = vec4(uGround, 1.); bool edge = false;
  if (q.y > 0.) c = texture(tCol, q);
  if (q.y > 0. && uSoften > 0.) {
    vec2 e = 1. / vec2(textureSize(tCol, 0)), d = e * uSoften, f = vec2(d.x, -d.y), x = vec2(d.x, 0.), y = vec2(0., d.y); vec4 a = texture(tCol, q + d), b = texture(tCol, q - d), g = texture(tCol, q + f), h = texture(tCol, q - f);
    vec3 most = max(max(a.rgb, b.rgb), max(g.rgb, h.rgb)) - min(min(a.rgb, b.rgb), min(g.rgb, h.rgb));
    if (uAlong <= 0.) c = (a + b + g + h) * .25;
    else if (max(most.r, max(most.g, most.b)) > .02) {
      // an edge is drawn along itself, not across: its steps go and it stays as sharp as it was
      edge = true; vec4 r = texture(tCol, q + x), l = texture(tCol, q - x), u = texture(tCol, q + y), w = texture(tCol, q - y); vec3 way = vec3(0.);
      lie(way, a, h, g, b, r, l, u, w, c); c = c * .25 + (r + l + u + w) * .125 + (a + b + g + h) * .0625;
      vec2 n = vec2(way.x - way.y, 2. * way.z); float two = length(n), turn = two > 0. ? .5 * atan(n.y, n.x) : 0., on = smoothstep(.04, .3, sqrt(way.x + way.y)) * smoothstep(.3, .7, two / (way.x + way.y + 1e-5));
      vec2 t = vec2(-sin(turn), cos(turn)) * e * uAlong; vec4 s = (texture(tCol, q + t * .33) + texture(tCol, q - t * .33)) * .27 + (texture(tCol, q + t) + texture(tCol, q - t)) * .23;
      // nothing that is not next to the point gets in
      vec4 low = min(min(min(a, b), min(g, h)), min(min(r, l), min(u, w))), top = max(max(max(a, b), max(g, h)), max(max(r, l), max(u, w))); c = mix(c, clamp(s, low, top), on);
    }
  }
  if (c.a < .985) {
    ivec2 size = textureSize(tCol, 0), p = ivec2(q * vec2(size)), lim = size - 1; float z = far(p), sum = 0., all = 0.;
    // at the outline the ground lies behind: the shade there is that of the part, or it would come and go from texel to texel
    if (edge) { float near = min(min(far(min(p + ivec2(1, 0), lim)), far(max(p - ivec2(1, 0), ivec2(0)))), min(far(min(p + ivec2(0, 1), lim)), far(max(p - ivec2(0, 1), ivec2(0))))); if (z - near > .35) z = near; }
    for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { ivec2 s = clamp(p + ivec2(x, y), ivec2(0), lim); float w = max(1e-3, 1. - abs(far(s) - z) / (.004 * z)); sum += w * texelFetch(tCorners, s, 0).r; all += w; }
    float k = sum / all; c.rgb *= sqrt(c.a * k + (1. - c.a) * mix(1., k, .35));
  }
  o = vec4(c.rgb, 1.) * cut;
}`

/** Thin lines, dots and number tags, drawn over the picture in pixels. */
export const MARK_VERTEX = /* glsl */ `${HEAD}
uniform vec2 uCanvas; in vec3 position; in vec4 aFrom, aHow; out vec2 p; flat out vec4 vHow; flat out float vLong; // aFrom: from, to; aHow: half width, kind, strength, what
void main() {
  vec2 a = aFrom.xy, b = aFrom.zw, d = b - a; float l = length(d); bool tag = aHow.y > 1.5; d = l > 1e-3 && !tag ? d / l : vec2(1., 0.); vec2 h = tag ? b : vec2(aHow.x), n = vec2(-d.y, d.x), k = position.xy;
  vec2 q = tag ? a + k * (h + 1.) : a + d * (k.x > 0. ? l + h.x + 1. : -h.x - 1.) + n * k.y * (h.y + 1.);
  p = tag ? k * (h + 1.) : vec2(k.x > 0. ? l + h.x + 1. : -h.x - 1., k.y * (h.y + 1.)); vHow = aHow; vLong = l; if (tag) vLong = b.y; gl_Position = vec4(q / uCanvas * 2. - 1., 0., 1.);
}`
export const MARK = /* glsl */ `${HEAD}${SIDE}
in vec2 p; flat in vec4 vHow; flat in float vLong; uniform sampler2D tPrint; uniform vec3 uGround, uInk, uRed; uniform vec4 uDigits; uniform float uRatio; out vec4 o; // kinds: 0 ink, 1 red, 2 a tag
void main() {
  float s = side() * vHow.z; if (s <= 0.) discard;
  if (vHow.y < 1.5) { float d = length(vec2(p.x - clamp(p.x, 0., vLong), p.y)) - vHow.x; o = vec4(vHow.y < .5 ? uInk : uRed, 1.) * clamp(.5 - d, 0., 1.) * s; return; }
  vec2 h = vec2(vHow.x, vLong), e = abs(p) - h + 3. * uRatio; float d = length(max(e, 0.)) + min(max(e.x, e.y), 0.) - 3. * uRatio, on = clamp(.5 - d, 0., 1.), line = clamp(d + 1.3 * uRatio + .5, 0., 1.);
  float glyph = texture(tPrint, uDigits.xy + (vec2(mod(vHow.w, 8.), floor(vHow.w / 8.)) + .5 + p * vec2(1., -1.) / uDigits.w) * vec2(uDigits.z, uDigits.z * 2.)).b;
  o = vec4(mix(uGround, uInk, max(line, glyph)), 1.) * on * s;
}`
