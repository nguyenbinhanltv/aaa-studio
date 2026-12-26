// UX7: the small pictures of Nhân vật's grid (apps/studio/tree.ts). Each is the stage itself, cut to a 3:4 card once the
// item has stood there unchanged for a second in the whole-body shot; it is kept in this browser (projectKey) and taken
// again the first time a page shows the item, so a rebuilt model gets its new look. An item never shown has its icon.
import { needPicture } from "../../../packages/renderer/covered";
import { h } from "../ui/dom";
import { every, type Read } from "../ui/store";
import { projectKey } from "../project/storage";

const KEY = projectKey("itemPictures");
const W = 168,
  H = 224;
/** At most this many are kept, the last taken first. */
const KEEP = 40;

export function itemPictures(o: {
  canvas: HTMLCanvasElement;
  /** The workspace with the grid is open. */
  on: Read<boolean>;
  /** What stands on stage, with a key that changes with its look; null while it must not be photographed. */
  now(): { id: string; key: string } | null;
  show(id: string, url: string): void;
}) {
  let kept: [string, string][] = [];
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (Array.isArray(saved)) kept = saved.filter((x) => Array.isArray(x) && typeof x[0] === "string" && /^data:image\/jpeg;/.test(x[1]));
  } catch {
    // Unreadable: the grid starts with icons.
  }
  const taken = new Set<string>();
  let last = "";

  function take(n: { id: string; key: string }) {
    // Inside a frame callback the game has drawn this frame and the browser has not cleared it (as apps/studio/notes.ts).
    const seen = needPicture();
    requestAnimationFrame(() => {
      seen();
      if (o.now()?.key !== n.key) return;
      const { width, height } = o.canvas,
        w = Math.min(width, (height * W) / H),
        t = (w * H) / W;
      if (!w || !t) return;
      const c = h("canvas", { width: W, height: H });
      c.getContext("2d")!.drawImage(o.canvas, (width - w) / 2, (height - t) / 2, w, t, 0, 0, W, H);
      const url = c.toDataURL("image/jpeg", 0.82);
      taken.add(n.key);
      kept = [[n.id, url] as [string, string], ...kept.filter(([id]) => id !== n.id)].slice(0, KEEP);
      o.show(n.id, url);
      try {
        // A model opened from this machine is gone with the page, and so is its picture.
        localStorage.setItem(KEY, JSON.stringify(kept.filter(([id]) => !id.startsWith("local:"))));
      } catch {
        // No room: the pictures last as long as the page.
      }
    });
  }
  every(o.on, () => {
    const n = o.now();
    if (n && n.key === last && !taken.has(n.key)) take(n);
    last = n?.key ?? "";
  });
  return { of: (id: string) => kept.find(([k]) => k === id)?.[1] };
}
