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

/** Behind a picture that has nothing behind its figure: ink and chalk both show on it. */
const GREY = "#808080";
function lay(g: CanvasRenderingContext2D, what: HTMLVideoElement | HTMLImageElement, ...at: [x: number, y: number, w: number, h: number]) {
  g.fillStyle = GREY;
  g.fillRect(...at);
  g.drawImage(what, ...at);
}
interface Size {
  width: number;
  height: number;
}
export const sizeOf = (image: HTMLImageElement) => ({ width: image.naturalWidth, height: image.naturalHeight });

/** The stage on the left, and on the right the picture or the video that goes with it, as large as the stage; `beside` null
 *  where the video, whose size is `of`, has no frame of this moment. */
export function pair(stage: HTMLCanvasElement, beside: HTMLVideoElement | HTMLImageElement | null, of: Size) {
  const { width, height } = stage,
    k = Math.min(width / of.width, height / of.height),
    { c, g } = blank(width + GAP + of.width * k, height);
  g.drawImage(stage, 0, 0);
  if (beside) lay(g, beside, width + GAP, (height - of.height * k) / 2, of.width * k, of.height * k);
  return c;
}
/** A picture by itself, all of it, as large as goes into a cell of this size. */
export function whole(image: HTMLImageElement, cell: Size) {
  const { width, height } = sizeOf(image),
    k = Math.min(cell.width / width, cell.height / height),
    { c, g } = blank(cell.width, cell.height);
  lay(g, image, (cell.width - width * k) / 2, (cell.height - height * k) / 2, width * k, height * k);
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
