// Hoạt ảnh: a clip given to another character, or saved as a file (docs/planning/motion-library.md, "Motion from elsewhere").
// What nobody else may have is said here; how the clip is read off the character is in ./passing.ts, and how the other one tries
// it and keeps it in ../mount/motions.ts.
import type { Notes } from "../../../packages/animation/file";
import { fileBytes } from "../avatar/api";
import { t } from "../lang";
import type { Cast } from "../mount/cast";
import { heldBar, itemParts } from "../mount/lab";
import type { Timeline } from "../mount/parts";
import { sha256 } from "../project/hash";
import type { ShellHost } from "../project/host";
import { modelBytes, MODEL_ITEM } from "../project/session";
import { onlyLook } from "../project/shared";
import type { subjects } from "../subject";
import type { Clip } from "../timeline";
import { toast } from "../toast";
import { button, offWhy } from "../ui/button";
import { part } from "../ui/chunks";
import { fire, type Command } from "../ui/commands";
import { h } from "../ui/dom";
import { saveFile } from "../ui/download";
import { job, startTask } from "../ui/tasks";
import { motionsOf, ofFile, type Row } from "./given";
import { hold } from "./held";
import { files } from "./shelf";
import { takers } from "./takers";
import type { Before, From } from "./trying";

/** The reader of a character, with the solver behind it. */
const readerChunk = part(() => import("./passing"));

export function motionPassing(o: {
  host: Pick<ShellHost, "enemy" | "hero">;
  cast: Pick<Cast, "item" | "items" | "find" | "own" | "saved" | "local" | "localOn" | "avatarOn" | "showcase" | "weaponOf" | "isBoss" | "stand" | "floors">;
  playback: ReturnType<typeof subjects>;
  tl(): Timeline | null;
  hush(on: boolean): void;
  /** What the clip on the bar stands at. */
  now(): Before;
  /** The other character comes on the stage and tries the motion. */
  tryOn(to: string, row: Row, from: From): Promise<boolean>;
}) {
  const { cast, playback } = o;
  const group = t("Animation");
  const nameOf = (c: Clip) => c.label ?? c.name.replace(/_/g, " ");
  /** One of the item's own clips by its name, the one on the bar without it. */
  const clipOf = (name?: unknown): Clip | undefined => {
    if (typeof name !== "string" && playback.borrowed()) return;
    const is = typeof name === "string" ? name : o.tl()?.clip;
    return cast.weaponOf() ? undefined : playback.clips().find((c) => c.name === is);
  };
  /** One that is only tried can be saved too. */
  const toSave = (name?: unknown) => clipOf(name) ?? (cast.weaponOf() || playback.borrowed() ? undefined : playback.hidden(typeof name === "string" ? name : (o.tl()?.clip ?? "")));
  /** Its file on the project's shelf, or its text in the library, where it has one. */
  const rowOf = (c: Clip) => ((who) => (who && "takes" in who && who.takes ? motionsOf(cast.item.id).find((r) => r.id === c.name) : undefined))(cast.own());

  /** Why the clip is not to be taken off its character. */
  const stays = (c: Clip | undefined) =>
    onlyLook() ??
    (!c
      ? t("Choose one of the item's own clips first")
      : c.written?.dead
        ? t("it does not play here")
        : c.stays
          ? t("this motion belongs to its character alone")
          : c.open
            ? t("this clip grows as it is played")
            : undefined);
  const notGiven = (c: Clip | undefined) => stays(c) ?? (rowOf(c!)?.shelf === "base" ? t("every character has the base motions already") : undefined);

  // ---- The file -----------------------------------------------------------------------------------------------------
  /** The clip and the SHA-256 of the file that holds it, where it is one file. */
  async function origin(c: Clip): Promise<Notes["of"]> {
    const { id } = cast.item,
      who = cast.own();
    try {
      const from = cast.avatarOn() ? cast.showcase!.url : who && "source" in who ? await who.source() : cast.saved.glb(id) ? await modelBytes(id.slice(MODEL_ITEM.length)) : null,
        bytes = typeof from === "string" ? from && (await fileBytes(from)) : from,
        is = bytes && (await sha256(bytes));
      if (is) return { clip: c.name, sha256: is };
    } catch (e) {
      console.info("the file of the clip:", (e as Error).message);
    }
  }
  /** Nobody said yet what a clip of a character may be used for. */
  const rightsOf = (c: Clip): Notes["rights"] => ({ scope: "private", author: "", source: `${cast.item.name}: ${nameOf(c)}`, licence: "" });
  /** Read off the stage; null when the user stopped it, or when it is none to give, which is said. */
  async function read(c: Clip): Promise<Uint8Array | null> {
    const task = startTask(t("Read {name}", { name: nameOf(c) }), 1);
    try {
      const { passing } = await readerChunk(),
        root = itemParts(cast, o.host).find((x) => x.visible)!,
        who = cast.own(),
        /** The clip it opens in, for one that only stands upright while it plays. */
        opens = playback.clips().find((x) => /idle|stand/i.test(x.name)) ?? playback.clips()[0];
      return await passing(
        { item: () => cast.item.id, subject: () => playback, ...heldBar(playback, () => o.tl()!, o.hush) },
        { ground: root.parent!, root, vrm: who && "vrm" in who ? who.vrm : null, upright: () => (cast.avatarOn() ? (playback.play(opens.name), playback.seek(0)) : playback.settle()) },
        c,
        { rights: rightsOf(c), of: await origin(c) },
        () => task,
      );
    } catch (e) {
      toast(t("{name} cannot be read as a motion: {why}", { name: nameOf(c), why: (e as Error).message }), { error: true });
      return null;
    } finally {
      task.end();
    }
  }
  /** As it stands on the shelf or in the library, with what is said of it there; else read off the stage. */
  async function bytesOf(c: Clip): Promise<Uint8Array | null> {
    const who = cast.own(),
      said = files.peek()?.find((m) => m.id === c.name)?.rights;
    return (who && "fileOf" in who && (await who.fileOf(c.name, said))) || read(c);
  }

  // ---- The commands -------------------------------------------------------------------------------------------------
  /** Those who can take a motion; what a saved model is shows once it was opened. */
  const who = () => cast.items.filter((it) => it.id !== cast.item.id && (((s) => !!s && "takes" in s && s.takes)(cast.own(it)) || (cast.saved.has(it.id) && !cast.saved.ready(it.id))));
  const commands: Command[] = [
    job({
      id: "clip.give",
      title: t("Give the motion to another character"),
      group,
      also: t("transfer, retarget"),
      enabled: () => !notGiven(clipOf()),
      why: () => notGiven(clipOf()),
      async run(args) {
        const { clip, to } = (args ?? {}) as { clip?: string; to?: string },
          c = clipOf(clip);
        if (!c || notGiven(c)) return false;
        if (!to) return void takers({ motion: nameOf(c), who: who(), pick: (id) => void fire("clip.give", { clip: c.name, to: id }) });
        return give(c.name, to);
      },
    }),
    job({
      id: "clip.saveFile",
      title: t("Save the motion as a file"),
      group,
      also: t("VRMA, export, download"),
      enabled: () => !stays(toSave()),
      why: () => stays(toSave()),
      async run(clip) {
        const c = toSave(clip);
        if (!c || stays(c)) return false;
        const bytes = await bytesOf(c);
        if (!bytes) return false;
        const name = `${nameOf(c).replace(/[\\/:*?"<>|\s]+/g, " ").trim() || "motion"}.vrma`;
        saveFile(name, new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "model/gltf-binary" }));
        toast(t("{file} is saved, with its source inside.", { file: name }));
        return true;
      },
    }),
  ];
  async function give(name: string, to: string) {
    const c = clipOf(name);
    if (!c || !cast.find(to)) return false;
    const { clip, t: at, run } = o.now(),
      from: From = { item: cast.item.id, clip, t: at, run },
      row = rowOf(c);
    if (row) return o.tryOn(to, row, from);
    const bytes = await bytesOf(c);
    if (!bytes || cast.item.id !== from.item) return false;
    return o.tryOn(to, ofFile(hold({ bytes: () => bytes as Uint8Array<ArrayBuffer>, rights: rightsOf(c) }), nameOf(c)), from);
  }

  const give1 = button({ variant: "outline", size: "sm", cmd: "clip.give" }, t("Give to another character…")),
    save1 = button({ variant: "outline", size: "sm", cmd: "clip.saveFile" }, t("Save as a file")),
    sides = button({ variant: "outline", size: "sm", cmd: "clip.sides", attrs: { title: t("The character as it stands now, from the front, from three quarters and from the side, in one picture") } }, t("Picture from three sides"));
  return {
    commands,
    /** Under the clip's name in the Clip tab. */
    row: h("div", { class: "flex flex-wrap gap-2 [&>button]:w-auto" }, give1, save1, sides),
    /** The clip on the bar is another one, or says something new. False when there is none of the item's own. */
    draw() {
      const c = clipOf();
      offWhy(give1, notGiven(c));
      offWhy(save1, stays(c));
      return !!c;
    },
    clipOf,
    toSave,
    nameOf,
    notGiven,
    stays,
  };
}
