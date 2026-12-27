// U2.3: the models saved through Tài nguyên (the project document's `models`, apps/studio/project/session.ts) as items
// of the packaged Studio's tree: `model:<id>` under "Model của dự án", in Nhân vật and Hoạt ảnh. They come with the
// document (read at start, saved, reset, replaced) and so survive a reload. Each file is fetched the first time its item
// is chosen and read for what it is: a VRM opens on a VRM stand of its own through the Studio's one VRM module (./vrm.ts,
// apps/studio/vrm-stand.ts) with the base motions and the workshop's walk, like a character finished in Xưởng nhân vật;
// any other GLB opens on the local models' spot (./local.ts) with its own clips (U2.6). A model the project pins (a character of the
// project, found by its SHA-256) is that character's file, not an item of its own. Thay tệp gives the item the new file;
// Xóa takes it away.
import { t } from "../lang";
import { MODEL_ITEM, type Model } from "../project/session";
import { signal } from "../ui/store";
import { errorWords } from "../avatar/api";
import { isVrm } from "./is-vrm";
import { WALK, WALK_ROWS } from "./project";
import type { CharacterEntry } from "./registry";
import type { VrmCharacter, vrmStand } from "../vrm-stand";

type Stand = ReturnType<typeof vrmStand>;
/** Items of the saved models are `model:<model id>`. */
export const isModelItem = (id: string) => id.startsWith(MODEL_ITEM);

interface Saved {
  model: Model;
  /** What the file turned out to be, once fetched. */
  kind: "vrm" | "glb" | null;
  /** The revision the item shows (Thay tệp raises the model's). */
  shows: number;
  stand?: Stand;
  /** The bytes fetched to tell the kind, handed to the VRM stand's first load. */
  held?: Promise<ArrayBuffer>;
  preparing?: Promise<boolean>;
  error: string;
}

export function savedModels(o: {
  /** The bytes of a saved model (session.modelBytes). */
  bytes(id: string): Promise<ArrayBuffer>;
  /** A VRM stand of its own on the shared VRM spot, ticked and shown with the others. */
  stand(c: VrmCharacter): Stand;
  /** Open a GLB on the local models' spot under the item; give it back. */
  open(file: File, item: string): Promise<unknown>;
  drop(item: string): void;
  /** A model came into the list, or its name or kind changed (the tree's row again). */
  added(item: { id: string; name: string; sub: string }): void;
  /** It went (Xóa in Tài nguyên). */
  removed(item: string): void;
  /** Its file changes while it may be on stage (Thay tệp); the item is ready for the new file in the next microtask. */
  changed(item: string): void;
  toast(text: string, o?: { error?: boolean }): void;
}) {
  const list = new Map<string, Saved>();
  /** Changes when the list or an item's kind changes (Sổ nhân vật redraws). */
  const rev = signal(0);
  const bump = () => rev.set(rev.peek() + 1);
  const subOf = (s: Saved) => (s.kind === "vrm" ? t("VRM · Assets") : s.kind === "glb" ? t("GLB · Assets") : t("Assets"));

  /** Give back what the item holds on stage (its stand stays, for the next file). */
  function release(item: string, s: Saved) {
    if (s.kind === "glb") o.drop(item);
    s.stand?.unload();
    s.held = undefined;
    s.preparing = undefined;
  }

  /** The document's models now (the pinned ones left out by the caller): items in, renamed, refreshed or out. */
  function sync(models: readonly Model[]) {
    let moved = false;
    const now = new Set<string>();
    for (const m of models) {
      const item = MODEL_ITEM + m.id;
      now.add(item);
      const s = list.get(item);
      if (!s) {
        const fresh: Saved = { model: { ...m }, kind: null, shows: m.rev, error: "" };
        list.set(item, fresh);
        o.added({ id: item, name: m.label, sub: subOf(fresh) });
        moved = true;
        continue;
      }
      const renamed = s.model.label !== m.label;
      s.model = { ...m };
      if (m.rev !== s.shows) {
        // Thay tệp: the next show fetches the new file and tells its kind again. The stage hears of it while it still
        // stands as the user left it.
        o.changed(item);
        release(item, s);
        s.kind = null;
        s.shows = m.rev;
        s.error = "";
        moved = true;
      }
      if (renamed) {
        o.added({ id: item, name: m.label, sub: subOf(s) });
        moved = true;
      }
    }
    for (const [item, s] of [...list])
      if (!now.has(item)) {
        o.removed(item);
        release(item, s);
        list.delete(item);
        moved = true;
      }
    if (moved) bump();
  }

  /** Fetch the item's file and open it where its kind goes; true once it can be shown. A failure is told and the
   *  next choice tries again. */
  function prepare(item: string): Promise<boolean> {
    const s = list.get(item);
    if (!s) return Promise.resolve(false);
    if (s.kind) return Promise.resolve(true);
    const rev = s.shows;
    return (s.preparing ??= (async () => {
      try {
        const bytes = await o.bytes(s.model.id);
        // Replaced or removed while it came.
        if (list.get(item) !== s || s.shows !== rev) return false;
        if (isVrm(bytes)) {
          s.held = Promise.resolve(bytes);
          const source = () => {
            const b = s.held ?? o.bytes(s.model.id);
            s.held = undefined;
            return b;
          };
          if (s.stand) s.stand.swap(source);
          else s.stand = o.stand({ id: item, name: s.model.label, source, rows: WALK_ROWS, motion: () => WALK, size: { tall: 1.6, wide: 1.2 } });
          s.kind = "vrm";
        } else {
          const name = /\.(glb|gltf)$/i.test(s.model.label) ? s.model.label : s.model.label + ".glb";
          await o.open(new File([bytes], name, { type: "model/gltf-binary" }), item);
          if (list.get(item) !== s || s.shows !== rev) {
            o.drop(item);
            return false;
          }
          s.kind = "glb";
        }
        o.added({ id: item, name: s.model.label, sub: subOf(s) });
        bump();
        return true;
      } catch (e) {
        s.error = errorWords(e);
        o.toast(t("{label} could not be opened: {error}", { label: s.model.label, error: s.error }), { error: true });
        return false;
      } finally {
        s.preparing = undefined;
      }
    })());
  }

  return {
    rev,
    sync,
    prepare,
    has: (item: string) => list.has(item),
    /** Its file is in and it can go on stage. */
    ready: (item: string) => !!list.get(item)?.kind,
    /** The VRM stand of a saved VRM (once its file was read). */
    stand: (item: string) => (list.get(item)?.kind === "vrm" ? list.get(item)!.stand : undefined),
    /** A saved GLB on the local models' spot. */
    glb: (item: string) => list.get(item)?.kind === "glb",
    /** The item of a document model. */
    itemOf: (model: Model) => (list.has(MODEL_ITEM + model.id) ? MODEL_ITEM + model.id : null),
    /** The book's entries (Sổ nhân vật's "Trong sổ"). */
    entries: (): CharacterEntry[] =>
      [...list.entries()].map(([item, s]) => ({
        id: item,
        name: s.model.label,
        kind: s.kind === "vrm" ? "character" : "local",
        item,
        files: [s.model.label],
        origin: "repo",
        notes: t("A model saved in the project's Assets: it stays after a reload. Replace its file or delete it in Assets."),
      })),
    /** What a saved item is now, for the tests (__studio.characters.saved.probe()). */
    probe(item: string) {
      const s = list.get(item);
      if (!s) return null;
      return { item, id: s.model.id, label: s.model.label, rev: s.shows, kind: s.kind, loaded: s.kind === "glb" || !!s.stand?.ready, error: s.error || s.stand?.error || "" };
    },
    list: () => [...list.keys()],
  };
}
