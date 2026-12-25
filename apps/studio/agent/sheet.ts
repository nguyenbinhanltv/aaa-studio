// Several pictures in one for an agent: a tool answers with one picture, and its model sees a larger one only made smaller.

/** The longest side a model still sees whole. */
const LONGEST = 1560,
  LINE = 24,
  GAP = 8;
const blank = (width: number, height: number) => {
  const c = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) }),
    g = c.getContext("2d")!;
  g.fillStyle = "black";
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = "high";
  return { c, g };
};

/** The stage on the left, and on the right the video that goes with it, as large as the stage; `video` null where the video
 *  has no frame of this moment. */
export function pair(stage: HTMLCanvasElement, video: HTMLVideoElement | null, of: { w: number; h: number }) {
  const { width, height } = stage,
    k = Math.min(width / of.w, height / of.h),
    { c, g } = blank(width + GAP + of.w * k, height);
  g.drawImage(stage, 0, 0);
  if (video) g.drawImage(video, width + GAP, (height - of.h * k) / 2, of.w * k, of.h * k);
  return c;
}

/** All of the same size, each with its words over it, in as many columns as leave them largest. */
export function sheet(cells: readonly { picture: HTMLCanvasElement; words: string }[]) {
  const w = Math.max(...cells.map((c) => c.picture.width)),
    h = Math.max(...cells.map((c) => c.picture.height));
  let k = 0,
    across = 1;
  for (let n = 1; n <= cells.length; n++) {
    const down = Math.ceil(cells.length / n),
      fits = Math.min(1, (LONGEST - GAP * (n - 1)) / n / w, ((LONGEST - GAP * (down - 1)) / down - LINE) / h);
    if (fits > k) [k, across] = [fits, n];
  }
  const down = Math.ceil(cells.length / across),
    [cw, ch] = [w * k, h * k + LINE],
    { c, g } = blank(across * cw + (across - 1) * GAP, down * ch + (down - 1) * GAP);
  g.fillStyle = "white";
  g.font = "16px sans-serif";
  g.textBaseline = "middle";
  cells.forEach(({ picture, words }, i) => {
    const x = (i % across) * (cw + GAP),
      y = Math.floor(i / across) * (ch + GAP);
    g.fillText(words, x + 4, y + LINE / 2, cw - 8);
    g.drawImage(picture, x, y + LINE, picture.width * k, picture.height * k);
  });
  return c;
}
