// HU7: one way for every file the page gives the person: a preset, a report, a picture, a model.
import { h } from "./dom";

/** Save `data` as a file called `name`, in the browser's folder for downloads. */
export function saveFile(name: string, data: Blob) {
  const a = h("a", { href: URL.createObjectURL(data), download: name });
  a.click();
  // The browser may still be reading a large one.
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
/** The same for data written as JSON, `indent` spaces deep. */
export const saveJson = (name: string, data: unknown, indent?: number) => saveFile(name, new Blob([JSON.stringify(data, null, indent)], { type: "application/json" }));
