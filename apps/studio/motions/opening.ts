// Hoạt ảnh: a motion from a file on this computer (docs/planning/motion-library.md, "Motion from elsewhere"): a VRM animation, or
// a glTF or an FBX with a person in it. Its clips are tried like those of the shelf (../mount/motions.ts) and lie only on this
// page until one is kept. A .vrma is kept as it came; what another file does is written as one of ours.
import type { Opened } from "../../../packages/animation/open";
import { SaidError, t } from "../lang";
import { sha256 } from "../project/hash";
import { part } from "../ui/chunks";
import { h } from "../ui/dom";
import { signal } from "../ui/store";
import { trial } from "./trying";
import type { Row } from "./given";
import { hold, letGo } from "./held";
import { refusal } from "./words";

/** The readers of three.js, with what makes a motion of a skeleton. */
const reader = part(() => Promise.all([import("../../../packages/animation/open"), import("../../../packages/animation/file")]).then(([open, file]) => ({ ...open, ...file })));

/** The clips of the files that were opened last and are not kept yet. */
export const opened = signal<readonly Row[]>([]);
/** One is kept now: it stands on the project's shelf. */
export const wasKept = (id: string) => opened.set(opened.peek().filter((r) => r.id !== id));

export const MOTION_FILES = ".vrma,.fbx,.glb,.gltf";
/** The box that asks this computer for files. */
export const picker = (take: (files: readonly File[]) => void) => {
  const box = h("input", { type: "file", accept: MOTION_FILES, multiple: true, hidden: true, "aria-label": t("Files with motions"), data: { hook: "motion-files" } });
  box.addEventListener("change", () => {
    const files = [...(box.files ?? [])];
    // The same file may be chosen once more.
    box.value = "";
    if (files.length) take(files);
  });
  return box;
};

/** Reads the files; those opened before are gone, but for one that is being tried. What was refused comes back in words. */
export async function openFiles(files: readonly File[]): Promise<{ file: string; why: string }[]> {
  const { openFile, fileOf } = await reader(),
    rows: Row[] = [],
    refused: { file: string; why: string }[] = [];
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer()),
      is = await openFile(bytes);
    if ("refused" in is) refused.push({ file: file.name, why: is.refused === "format" ? t("it is no .vrma, .fbx, .glb or .gltf file") : refusal(is) });
    else rows.push(...rowsOf(file.name.replace(/\.[^.]*$/, ""), bytes, await sha256(bytes), is, fileOf));
  }
  if (rows.length) {
    const tried = trial.peek()?.row.id;
    for (const { id } of opened.peek()) if (id !== tried) letGo(id);
    opened.set(rows);
  }
  return refused;
}
type Writer = typeof import("../../../packages/animation/file").fileOf;
function rowsOf(file: string, bytes: Uint8Array<ArrayBuffer>, hash: string, is: Opened, fileOf: Writer): Row[] {
  return is.clips.map(({ name, seconds }, i): Row => {
    // One clip is mostly called after the program that made it.
    const says = is.clips.length > 1 && name ? name : is.clips.length > 1 ? `${file} ${i + 1}` : file;
    let made: Uint8Array<ArrayBuffer> | undefined;
    const id = hold({
      bytes() {
        if (is.vrma) return bytes;
        if (made) return made;
        const motion = is.read(i);
        if ("refused" in motion) throw new SaidError(refusal(motion));
        return (made = fileOf(motion.recorded, { ...motion.notes, of: { clip: name || says, sha256: hash } }) as Uint8Array<ArrayBuffer>);
      },
      rights: { scope: "private", ...is.credit },
      own: is.own ?? {},
    });
    return { id, shelf: "file", name: says, order: i, long: seconds };
  });
}
