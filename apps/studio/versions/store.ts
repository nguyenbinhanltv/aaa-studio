// The kept versions of clips, in this browser, per project: one record each, the newest KEEP of a clip.
import { projectDatabase } from "../project/storage";
import type { Packed } from "./pose";

export interface Version {
  id: string;
  item: string;
  clip: string;
  /** When it was kept, in ms. */
  at: number;
  /** The notes that were written on it, by their ids. */
  notes: string[];
  /** What swings by itself in it. */
  loose: string[];
  motion: Packed;
}
/** Of one clip, the newest first; the older ones go. */
export const KEEP = 10;
const STORE = "versions";

function open(): Promise<IDBDatabase> {
  return new Promise((ok, fail) => {
    const r = indexedDB.open(projectDatabase("versions"), 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "id" }).createIndex("clip", ["item", "clip"]);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}
async function within<R>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<R>): Promise<R> {
  const db = await open();
  try {
    return await new Promise<R>((ok, fail) => {
      const t = db.transaction(STORE, mode),
        r = act(t.objectStore(STORE));
      t.oncomplete = () => ok(r.result);
      t.onabort = t.onerror = () => fail(t.error);
    });
  } finally {
    db.close();
  }
}
export const versions = {
  async of(item: string, clip: string): Promise<Version[]> {
    const all = (await within("readonly", (s) => s.index("clip").getAll([item, clip]))) as Version[];
    return all.sort((a, b) => b.at - a.at);
  },
  /** Which notes have a version of their clip: note → version. */
  async noted(): Promise<Map<string, string>> {
    const all = (await within("readonly", (s) => s.getAll())) as Version[];
    return new Map(all.flatMap((v) => v.notes.map((n): [string, string] => [n, v.id])));
  },
  put: (v: Version) => within("readwrite", (s) => s.put(v)),
  drop: (id: string) => within("readwrite", (s) => s.delete(id)),
};
