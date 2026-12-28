// The character as it stands at this moment from the front, from three quarters and from the side, side by side in one picture
// without perspective: for a reference sheet, a portrait, or for an agent that writes a pose after it.
import { frames } from "../agent/frames";
import type { studioCamera } from "../camera";
import { t } from "../lang";
import type { Timeline } from "../mount/parts";
import { toast } from "../toast";
import { h } from "../ui/dom";
import { saveFile } from "../ui/download";

/** Degrees round from the character's own front, to its left. */
const SIDES = [0, 40, 90];
export type Eye = Pick<ReturnType<typeof studioCamera>, "lend" | "lent" | "around" | "flatten" | "bent" | "seen">;
interface From {
  eye: Eye;
  tl: Pick<Timeline, "hold">;
  /** The stage, whose floor has no lines meanwhile. */
  floor: { lines(on: boolean): void };
  /** A copy of the next frame drawn, without the panels over it. */
  picture(): Promise<HTMLCanvasElement>;
}
/** The camera has come to its new place. */
async function still(eye: Eye) {
  for (let n = 0, was = ""; n < 90; n++) {
    const now = eye.seen.eye.toArray().map((x) => x.toFixed(3)).join();
    if (now === was) return;
    was = now;
    await frames(3);
  }
}
/** The user's camera is lent for it; null when they took it back meanwhile. */
async function sidesOf({ eye, tl, floor, picture }: From) {
  const back = eye.lend(() => (tl.hold(false), floor.lines(true))),
    all: HTMLCanvasElement[] = [];
  tl.hold(true);
  floor.lines(false);
  try {
    if (!eye.bent()) eye.flatten(true);
    for (const side of SIDES) {
      eye.around((side * Math.PI) / 180);
      await still(eye);
      const stage = await picture();
      if (!eye.lent) return null;
      all.push(stage);
    }
  } finally {
    back();
  }
  // The middle of each: the character fills the height of the stage, and one that lies fills its width.
  const { width, height } = all[0],
    side = Math.min(width, height),
    out = h("canvas", { width: side * all.length, height: side }),
    g = out.getContext("2d")!;
  all.forEach((c, i) => g.drawImage(c, (width - side) / 2, (height - side) / 2, side, side, i * side, 0, side, side));
  return out;
}

/** `called`: the character and what it does. */
export async function savedSides(from: From, called: readonly (string | undefined)[]) {
  const all = await sidesOf(from),
    png = await new Promise<Blob | null>((done) => (all ? all.toBlob(done, "image/png") : done(null)));
  if (!png) {
    toast(t("The view was changed while the picture was taken. Take it again."), { error: true });
    return false;
  }
  const file = `${called.filter(Boolean).join(" ").replace(/[\\/:*?"<>|\s]+/g, " ").trim()}.png`;
  saveFile(file, png);
  toast(t("{file} is saved.", { file }));
  return true;
}
