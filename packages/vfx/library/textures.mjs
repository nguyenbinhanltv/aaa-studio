import * as T from "three";
export function random(seed = 71) {
  let x = seed >>> 0;
  return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function texture(w, h, fn, repeat = false) {
  const bytes = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const rgba = fn((x + 0.5) / w, (y + 0.5) / h);
      for (let k = 0; k < 4; k++)
        bytes[4 * (y * w + x) + k] = Math.round(
          255 * T.MathUtils.clamp(rgba[k], 0, 1),
        );
    }
  const t = new T.DataTexture(bytes, w, h);
  t.magFilter = t.minFilter = T.LinearFilter;
  if (repeat) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.generateMipmaps = true;
    t.minFilter = T.LinearMipmapLinearFilter;
  }
  t.needsUpdate = true;
  return t;
}
export function textures(seed = 71) {
  const rng = random(seed),
    grid = Float32Array.from({ length: 256 * 256 }, rng);
  function noise(u, v, n) {
    const x = Math.floor(u * n),
      y = Math.floor(v * n),
      s = (t) => t * t * (3 - 2 * t),
      a = s(u * n - x),
      b = s(v * n - y);
    const g = (i, j) => grid[((x + i) % n) + 256 * ((y + j) % n)];
    return (
      (1 - b) * ((1 - a) * g(0, 0) + a * g(1, 0)) +
      b * ((1 - a) * g(0, 1) + a * g(1, 1))
    );
  }
  const field = texture(
    256,
    256,
    (u, v) => {
      const f = (x, y) =>
        0.53 * noise(x, y, 8) +
        0.27 * noise(x, y, 16) +
        0.14 * noise(x, y, 32) +
        0.06 * noise(x, y, 64);
      return [f(u, v), f(v, 1 - u), noise(u, v, 128), 1];
    },
    true,
  );
  const ramp = texture(256, 1, (u) => [u ** 0.65, u ** 2, u ** 5, 1]);
  // Eight analytic shock rings. Zero coverage near every tile boundary.
  const atlas = texture(512, 256, (u, v) => {
    const f = Math.floor(u * 4) + 4 * Math.floor(v * 2),
      r = Math.hypot(((u * 4) % 1) - 0.5, ((v * 2) % 1) - 0.5);
    const ring = Math.exp(
      -(((r - 0.06 - 0.048 * f) / (0.035 - 0.003 * f)) ** 2),
    );
    return [ring, Math.exp(-18 * r * r), 0, 1];
  });
  return {
    field,
    ramp,
    atlas,
    dispose() {
      for (const t of [field, ramp, atlas]) t.dispose();
    },
  };
}
