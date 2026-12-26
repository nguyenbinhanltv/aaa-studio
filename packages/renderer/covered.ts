// Whether the shared picture has to be drawn at all: two facts that render() (./render.ts) reads once a frame. Something
// lies over the whole picture, and so many need it all the same. Covered and needed by nobody, nothing is drawn: what
// stands there goes on moving, on its own clock, and the first frame after shows it as it is by then.
// Whoever waits for a drawn frame, or reads the canvas, says so for as long as it does: it would wait for ever.
let covered = false,
  needed = 0,
  sharp = 0;
/** `?cover=0`: drawn all the time, as before; for one release, and for the comparison of the two. */
const always = typeof location === "object" && new URLSearchParams(location.search).get("cover") === "0";

/** Something lies over all of the picture now, or no longer. */
export const coverPicture = (on: boolean) => void (covered = on);
/** The picture is needed until the function this returns is called. `full`: at full sharpness, whatever the renderer has
 *  come down to on a slow computer; for a picture that is kept. */
export function needPicture(full = false): () => void {
  let on = true;
  needed++;
  if (full) sharp++;
  return () => {
    if (!on) return;
    on = false;
    needed--;
    if (full) sharp--;
  };
}
/** The same for as long as `work` takes. */
export async function withPicture<R>(work: () => R | Promise<R>, full = false): Promise<R> {
  const done = needPicture(full);
  try {
    return await work();
  } finally {
    done();
  }
}
/** Nothing is drawn now. */
export const pictureRests = () => covered && !needed && !always;
/** A picture is being taken: it is drawn at full sharpness. */
export const pictureSharp = () => sharp > 0;
/** The share of its full size the picture is drawn at, when the renderer has come down to `scale`. */
export const pictureScale = (scale: number) => (sharp ? 1 : scale);
