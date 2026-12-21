// Frames at 60 Hz. Shape-preserving cubic, especially across short brakes.
export function sample(keys, f) {
  let i = 0
  while (i < keys.length - 2 && f > keys[i + 1][0]) i++
  const a = keys[i],
    b = keys[i + 1],
    h = b[0] - a[0],
    t = Math.max(0, Math.min(1, (f - a[0]) / h))
  return a
    .map((v, k) => {
      const slope = (x, y) => (y[k] - x[k]) / (y[0] - x[0])
      const d = slope(a, b),
        tangent = (s) => (s * d <= 0 ? 0 : (2 * d * s) / (d + s))
      const u = i ? tangent(slope(keys[i - 1], a)) : 0,
        w = i + 2 < keys.length ? tangent(slope(b, keys[i + 2])) : 0
      return v + (b[k] - v) * t * t * (3 - 2 * t) + h * t * (1 - t) * (u * (1 - t) - w * t)
    })
    .slice(1)
}
