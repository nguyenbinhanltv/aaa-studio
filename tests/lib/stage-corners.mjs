// Studio v3 N1 and N3: the shared stage's four corners in a picture, as tests/studio-stagekit.mjs measures them.
// Each corner is a quartile of a 24 x 24 patch 8 px in from a corner of a rectangle (the viewport cell, or a canvas of
// its own), away from the grid's lines, which cross a lower corner when the camera stands close: the lower one on a
// dark floor, whose lines are lighter, the upper one on a light floor, whose lines are darker (UX14). The GPU here does not draw twice alike, so pictures are compared with a tolerance, never by hash.
//   const decode = await decoder(browser); const f = { img: await decode(png), cell: [x, y, w, h] }
//   corners(f) -> [[r, g, b] top left, top right, bottom left, bottom right]; apart(a, b) -> the largest difference
//   corners(f, [sx, sy]) -> the patches scaled by sx and sy, for a rectangle of another size than the one compared
//   with: the same places in the frame (the main view's vignette is drawn in the frame's own proportions)

/** A page that decodes PNGs: decode(png Buffer) -> { w, h, data: [r, g, b, a, ...] }. */
export async function decoder(browser) {
  const page = await browser.newPage()
  return (png) =>
    page.evaluate(async (b64) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b64
      await img.decode()
      const c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d')
      g.drawImage(img, 0, 0)
      return { w: img.width, h: img.height, data: Array.from(g.getImageData(0, 0, img.width, img.height).data) }
    }, png.toString('base64'))
}

export const quantile = (v, q) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor((s.length - 1) * q)] }
export const median = (v) => quantile(v, 0.5)

function patch({ img }, x0, y0, nx, ny) {
  const ch = [[], [], []]
  for (let y = y0; y < y0 + ny; y++) for (let x = x0; x < x0 + nx; x++) { const i = (y * img.w + x) * 4; for (let c = 0; c < 3; c++) ch[c].push(img.data[i + c]) }
  const q = median(ch[1]) < 90 ? 0.25 : 0.75
  return ch.map((v) => quantile(v, q))
}

/** The four corners of f.cell in f.img: top left, top right, bottom left, bottom right. */
export function corners(f, [sx, sy] = [1, 1]) {
  const [x, y, w, h] = f.cell, n = [24 * sx, 24 * sy].map(Math.round), m = [8 * sx, 8 * sy].map(Math.round)
  const left = x + m[0], right = x + w - m[0] - n[0], top = y + m[1], bottom = y + h - m[1] - n[1]
  return [[left, top], [right, top], [left, bottom], [right, bottom]].map(([a, b]) => patch(f, a, b, n[0], n[1]))
}

/** The largest difference of one channel between two sets of corners. */
export const apart = (a, b) => Math.max(...a.flatMap((c, i) => c.map((v, j) => Math.abs(v - b[i][j]))))
