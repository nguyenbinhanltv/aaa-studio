// The motion files of the open project (docs/architecture/local.md, the routes of ../avatar/api.ts): their names, asked for once
// and again when somebody opens the chooser, and the bytes of one.
import { avatarRoutes, errorWords, fileBytes, type Motion } from "../avatar/api";
import { SaidError, t } from "../lang";
import { activeProject } from "../project/storage";
import { signal } from "../ui/store";

/** Those on the shelf, in the order they came; null until it was read. */
export const files = signal<readonly Motion[] | null>(null);
let asking: Promise<readonly Motion[]> | null = null;
/** Read the shelf again. It throws words. */
export function readShelf(): Promise<readonly Motion[]> {
  return (asking ??= avatarRoutes(activeProject())
    .call<Motion[]>("GET", "/motions")
    .then(
      (all) => (files.set(all), all),
      (e) => {
        throw new SaidError(errorWords(e));
      },
    )
    .finally(() => (asking = null)));
}
const find = (id: string) => files.peek()?.find((m) => m.id === id);
/** What the shelf calls the file now. */
export const nameOf = (id: string) => find(id)?.name;
/** The bytes of a file. It throws words, also when the file is not on the shelf any more. */
export async function motionBytes(id: string): Promise<ArrayBuffer> {
  // One that came since the shelf was read last is there now.
  if (!find(id)) await readShelf();
  const file = find(id);
  if (!file) throw new SaidError(t("the file is not on the project's shelf any more"));
  return fileBytes(file.url).catch((e) => {
    throw new SaidError(errorWords(e));
  });
}
