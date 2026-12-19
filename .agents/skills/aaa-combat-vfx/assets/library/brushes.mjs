import * as T from "three";
import { random } from "../../../../../src/vfxlib/textures.mjs";

// The 1024 x 256 design space maps left to tail and right to tip.
const paths = {
  silk: [
    "M14 182 Q352 89 644 68 L604 78 Q860 24 1018 71 Q971 79 950 106 C895 154 548 176 375 168 L492 149 Q285 149 14 182Z",
    "M93 202 Q648 179 876 147 Q574 211 93 202Z",
    "M328 89 Q756 0 971 45 Q774 20 328 89Z",
  ],
  quill: [
    "M10 156 L394 118 L208 120 L617 73 L517 71 Q800 42 1015 50 L892 149 L926 120 L741 178 L780 156 L359 209 L477 180 L122 184 L286 153 Z",
    "M56 122 L283 82 L672 51 L423 76 Z",
    "M322 232 L840 166 L656 202 Z",
    "M668 37 L1006 14 L910 35 Z",
  ],
  flame: [
    "M14 173 Q165 207 300 127 Q271 167 403 119 C508 83 513 144 605 79 Q580 132 727 65 Q867 12 1013 84 Q939 82 897 139 Q818 192 706 163 Q780 156 784 131 Q637 191 457 166 Q500 155 538 146 Q326 190 14 173Z",
    "M112 137 C302 20 342 129 529 58 C444 140 281 73 112 137Z",
    "M306 203 Q412 176 534 197 Q642 219 734 180 Q653 239 533 222 Q387 193 306 203Z",
    "M671 57 Q774 0 916 45 Q771 20 671 57Z",
  ],
  shard: [
    "M26 140 L875 60 L1015 82 L899 122 L388 148 L528 127Z",
    "M197 177 L954 122 L734 175 L758 153 L496 189 L606 164 Z",
    "M144 109 L396 68 L875 38 L695 61Z",
    "M612 201 L910 149 L811 187Z",
    "M379 226 L658 188 L543 217Z",
  ],
};
export const brushes = Object.keys(paths);
function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
function fill(ctx, d) {
  ctx.fill(new Path2D(d));
}
export function paintBrush(name) {
  if (!brushes.includes(name)) throw Error("Unknown brush");
  const c = canvas(1024, 256),
    ctx = c.getContext("2d");
  ctx.fillStyle = "#ffffff";
  paths[name].forEach((d) => fill(ctx, d));
  ctx.globalCompositeOperation = "destination-out";
  for (const path of [
    "M28 158 Q490 122 800 82 L675 108 Q695 96 28 158Z",
    "M317 178 Q469 144 896 121 L613 144 Z",
    "M633 110 Q822 76 928 86 Q789 89 633 110Z",
  ])
    fill(ctx, path);
  const rng = random(395 + brushes.indexOf(name));
  for (let i = 0; i < 72; i++) {
    const x = rng() * 850,
      y = rng() * 200 + 26,
      len = rng() * 128;
    ctx.globalAlpha = 0.25 + rng() * 0.65;
    fill(
      ctx,
      "M" +
        x +
        " " +
        y +
        "l" +
        len +
        " " +
        -len * 0.12 +
        "l" +
        -len * 0.85 +
        " " +
        (len * 0.1 + 1 + rng() * 2) +
        "Z",
    );
  }
  return c;
}

// Each drawing uses its own silhouette, crown and exit marks, with no frame interpolation.
const cuts = [
  "M-46 5 L-7 -4 L3 -53 L8 -5 L45 1 L6 8 L-2 42 L-9 8Z",
  "M-107 4 L-26 -13 L-57 -67 L-10 -23 L8 -110 L16 -18 L64 -50 L25 -10 L109 3 L14 13 L30 50 L1 27 L-8 94 L-18 13Z",
  "M-115 0 L-25 -5 L-78 -79 L-9 -14 L0 -116 L11 -17 L72 -85 L18 -8 L113 0 L11 8 L52 74 L3 18 L-8 109 L-11 10 L-82 41 L-29 9Z",
  "M-114 3 L-17 -5 L-34 -42 L-5 -13 L-4 -108 L6 -18 L77 -60 L18 -7 L115 1 L12 5 L30 33 L3 13 L1 96 L-9 16 L-61 56 L-18 4Z",
  "M-99 2 L-12 -3 L0 -74 L5 -7 L101 -1 L7 5 L-4 68 L-8 6Z M35 -35 L79 -82 L61 -55Z M-52 37 L-93 80 L-81 61Z",
  "M-99 2 L-28 -2 L-14 3Z M19 -1 L99 -5 L49 2Z M-2 -23 L2 -79 L4 -41Z M-2 31 L-5 65 L-8 50Z",
  "M-98 1 L-65 -2 L-59 1Z M42 0 L108 -7 L79 -1Z M-1 -62 L4 -94 L2 -66Z",
  "M-110 1 L-94 -1 L-91 1Z M87 -3 L113 -7 L100 -3Z",
];
const rings = [
  "M-4 -16 Q24 -13 13 9 Q-12 22 -16 -5 Q-8 13 7 4 Q11 -5 -4 -16Z",
  "M-44 -8 C-25 -53 28 -50 43 -10 Q10 -50 -44 -8Z M-39 5 Q-5 58 42 8 Q7 72 -39 5Z",
  "M-64 0 Q-48 -77 28 -54 Q-26 -59 -64 0Z M24 -57 Q88 -14 45 48 Q73 -15 24 -57Z M-58 29 Q-19 87 44 48 Q-15 70 -58 29Z",
  "M-83 9 Q-87 -36 -47 -64 Q-76 -30 -83 9Z M-48 -64 Q6 -106 66 -43 Q11 -90 -48 -64Z M74 -22 Q101 61 17 81 Q84 52 74 -22Z M-8 80 Q-52 90 -81 32 Q-53 74 -8 80Z",
  "M-93 -8 Q-84 -74 -24 -91 Q-68 -70 -93 -8Z M10 -95 Q60 -91 85 -42 Q51 -84 10 -95Z M92 4 Q92 72 34 85 Q73 71 92 4Z M-22 91 Q-65 86 -90 30 Q-51 86 -22 91Z",
  "M-101 0 Q-90 -53 -62 -79 Q-86 -46 -101 0Z M28 -101 Q77 -89 91 -46 Q66 -87 28 -101Z M84 61 Q61 100 10 103 Q59 94 84 61Z M-70 73 L-103 23 L-80 65Z",
  "M-103 -36 L-84 -75 L-94 -62Z M55 -95 L86 -68 L71 -85Z M26 105 L62 92 L48 101Z",
  "M-85 -75 L-71 -89 L-80 -82Z M60 96 L79 81 L75 87Z",
];
export function paintAtlas(name) {
  if (!["cuts", "rings"].includes(name)) throw Error("Unknown atlas");
  const c = canvas(1024, 512),
    ctx = c.getContext("2d");
  ctx.fillStyle = "white";
  const frames = name === "cuts" ? cuts : rings;
  frames.forEach((path, i) => {
    ctx.save();
    ctx.translate(128 + (i % 4) * 256, 128 + Math.floor(i / 4) * 256);
    ctx.rotate(name === "cuts" ? -0.24 : 0);
    fill(ctx, path);
    ctx.restore();
  });
  return c;
}
export function makeBrushSet() {
  const maps = {};
  for (const name of [...brushes, "cuts", "rings"]) {
    const atlas = ["cuts", "rings"].includes(name);
    const t = new T.CanvasTexture(atlas ? paintAtlas(name) : paintBrush(name));
    t.flipY = false;
    t.generateMipmaps = !atlas;
    t.minFilter = atlas ? T.LinearFilter : T.LinearMipmapLinearFilter;
    maps[name] = t;
  }
  return {
    maps,
    dispose() {
      Object.values(maps).forEach((t) => t.dispose());
    },
  };
}
