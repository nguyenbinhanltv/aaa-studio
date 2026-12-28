// The motion files of the open project (docs/architecture/local.md, the routes of ../avatar/api.ts): their names, asked for once
// and again when somebody opens the chooser, the bytes of one, and a new one.
import { avatarRoutes, errorWords, fileBytes, type Motion } from "../avatar/api";
import { SaidError, t } from "../lang";
import { activeProject } from "../project/storage";
import { signal } from "../ui/store";
import type { Credit } from "./asking";
import { ofFile, type Row } from "./given";
import { heldOf } from "./held";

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
  const held = heldOf(id);
  if (held) return held.bytes().slice().buffer;
  // One that came since the shelf was read last is there now.
  if (!find(id)) await readShelf();
  const file = find(id);
  if (!file) throw new SaidError(t("the file is not on the project's shelf any more"));
  return fileBytes(file.url).catch((e) => {
    throw new SaidError(errorWords(e));
  });
}
/** One that is only on this page (./held.ts) is a file of the shelf from now on. `said`: what the user says of it. It throws words. */
export async function shelve({ id, name }: Row, said?: Partial<Credit>): Promise<Row> {
  const it = heldOf(id)!;
  if (it.kept) return it.kept;
  // What was said stands in the window again when this fails.
  const { scope, author, source, licence } = (it.rights = { ...it.rights, ...said });
  const made = await avatarRoutes(activeProject())
    .call<Motion>("POST", `/motions?${new URLSearchParams({ name, scope, author, source, licence })}`, { body: new Blob([it.bytes()]), type: "application/octet-stream" })
    .catch((e) => {
      throw new SaidError(errorWords(e));
    });
  const all = files.peek();
  if (all) files.set([...all, made]);
  return (it.kept = ofFile(made.id, made.name));
}
