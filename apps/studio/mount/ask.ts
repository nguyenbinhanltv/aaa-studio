// "Ask an agent" (docs/planning/agent-access.md, AX9): one window with one question, "What should it do?". The Studio adds
// where the person is, and one press copies the whole for Claude Code or Codex. What is asked about: what is on view, or
// what the button stands on (a note, an effect of the library, one placed on a character).
import { connectCommand, connectFold } from "../agent/connect";
import { askText, examples, writeWords, type AskPlace } from "../agent/words";
import { copyText, requestWindow, TEXT_BOX } from "../agent/window";
import { PROJECT_ITEM } from "../characters/project";
import { isModelItem } from "../characters/saved";
import type { Fault } from "../faults";
import { t } from "../lang";
import { isOwn } from "../motions/given";
import { files } from "../motions/shelf";
import { chosenCard } from "../motions/trying";
import { variantsOf } from "../motions/variants";
import { roomOf, type studioNotes } from "../notes";
import { projectLink } from "../project/links";
import { references } from "../project/references";
import { agentWork, connect, finishedCharacters, inAccount, MODEL_ITEM } from "../project/session";
import { shared } from "../project/shared";
import type { StudioState } from "../state";
import { toast } from "../toast";
import { button, offWhy, WRAP } from "../ui/button";
import { commands, type Command } from "../ui/commands";
import { h } from "../ui/dom";
import { field, textarea } from "../ui/field";
import { keyText } from "../ui/keymap";
import { placements } from "../vfx/placed";
import { FIGURE_ITEM } from "../workspaces";
import type { Cast } from "./cast";
import type { MotionBench } from "./motions";
import type { Moves } from "./moves";
import type { Player, Timeline } from "./parts";

/** A motion to be written: by the words of a search that found none, like one of the library, or after the reference picture of that id. */
type Write = { words?: string; like?: string; picture?: string };
/** What it is about, when not what is on view. */
type About = { note?: string; effect?: string; placed?: string; faults?: readonly Fault[]; write?: Write };
/** Where an agent reads how a motion is written. */
const POSES = "docs/studio/agents/poses.md";

export function askAgent(o: {
  project: string;
  /** The project has the library of effects. */
  library: boolean;
  rooms: readonly { id: string; title: string }[];
  cast: Pick<Cast, "find" | "playable" | "item">;
  tl: Pick<Timeline, "list">;
  moves: Pick<Moves, "find">;
  motions: Pick<MotionBench, "all" | "nameOf" | "takes">;
  vfx: Pick<Player, "api">;
  notes: Pick<ReturnType<typeof studioNotes>, "notes" | "online">;
  read(): StudioState;
}): Command[] {
  /** A model its user keeps to themself, or one that nobody says is not: agents hear its id and nothing more of it. */
  async function isPrivate(id: string) {
    if (o.cast.playable.get(id)?.entry.file || id.startsWith("local:")) return true;
    try {
      if (isModelItem(id)) return ((await connect()).modelRights?.[id.slice(MODEL_ITEM.length)]?.scope ?? "private") === "private";
      if (id.startsWith(PROJECT_ITEM)) return ((await finishedCharacters()).find((c) => PROJECT_ITEM + c.id === id)?.rights.scope ?? "private") === "private";
    } catch {
      return true;
    }
    return false;
  }

  /** The place as the text says it, what the person should know of it, and the first sentence, where the button says already what is asked. */
  async function placeOf(about: About): Promise<{ place: AskPlace; hints: string[]; first?: string }> {
    const place: AskPlace = { online: inAccount(), project: o.project, library: o.library, link: projectLink() },
      hints: string[] = [];
    /** The item, and whether more than its id may be said. */
    const stand = async (id: string) => {
      const kept = await isPrivate(id);
      place.item = { id, name: kept ? undefined : (o.cast.find(id)?.name ?? id) };
      place.link = projectLink({ item: id });
      if (id.startsWith("local:")) hints.push(t("This model is open on this page only: an agent finds it once you add it to the project in Assets."));
      else if (kept) hints.push(t("You keep this model to yourself, so the text has only its id, and an agent gets no picture of it. Write the clip and the frame yourself if it needs them."));
      return !kept;
    };
    const clipOf = (name: string, label?: string): AskPlace["clip"] => {
      const c = o.tl.list().find((c) => c.name === name);
      if (!c) return { name, label };
      const fps = c.fps ?? 30;
      return { name, label: c.label ?? label, frames: Math.round(c.dur * fps), fps, hits: c.hits?.map((s) => Math.round(s * fps)) };
    };

    /** For who takes the motion: the character on the stage, or the grey figure in the place of nobody and of who takes none. */
    const writing = async ({ words, like, picture }: Write) => {
      const s = o.read(),
        id = o.motions.takes() ? o.cast.item.id : FIGURE_ITEM,
        kept = await isPrivate(id),
        row = like === undefined ? undefined : o.motions.all().find((r) => r.id === like),
        seen = picture === undefined ? undefined : references.named(picture);
      place.item = { id, name: kept ? undefined : o.cast.find(id)?.name };
      place.link = projectLink({ ws: s.ws === "motions" ? s.ws : undefined, item: id });
      if (row) {
        // Of a private character's own motion the id alone, and of a file that is not for others.
        const secret = isOwn(row.id) ? await isPrivate(row.of ?? id) : files.peek()?.find((m) => m.id === row.id)?.rights.scope === "private";
        place.motion = { id: row.id, name: secret ? undefined : o.motions.nameOf(row), variants: row.entry && variantsOf(row.entry.is) };
      }
      if (seen?.agents) {
        place.reference = { id: references.idOf(seen), name: seen.name };
        if (id !== FIGURE_ITEM && !kept && s.clip && !s.fx) place.clip = clipOf(s.clip);
      }
      if (!row || row.entry) place.page = POSES;
      if (kept) hints.push(place.online ? t("You keep this character to yourself, so the text has only its id.") : t("You keep this character to yourself, so the text has only its id. The agent writes and checks the motion on the grey figure, then gives it to this character."));
      return { place, hints, first: writeWords(place, words) };
    };
    if (about.write) return writing(about.write);

    const inRoom = (id: string) => {
      place.room = { id, name: o.rooms.find((r) => r.id === id)?.title };
      place.link = projectLink({ ws: "library", room: id });
      return { place, hints };
    };

    const note = about.note === undefined ? undefined : o.notes.notes.find((n) => n.id === about.note);
    if (note) {
      place.note = { id: note.id, by: note.history?.[0]?.by };
      if (!o.notes.online) hints.push(t("Your notes are kept in this browser only, so no agent can read them."));
      // Written in an effect room or in the training room, a note is about that: its item is only who was chosen before.
      const room = roomOf(note);
      if (room || note.state?.ws === "arena") {
        place.note.says = note.text;
        return room ? inRoom(room) : { place, hints };
      }
      if (!(await stand(note.item))) return { place, hints };
      place.note.says = note.text;
      if (note.clip && !note.state?.fx) {
        // The clips at hand are those of who stands on the stage; another's may have the same names.
        place.clip = note.item === o.read().item ? clipOf(note.clip, note.clipName) : { name: note.clip, label: note.clipName };
        place.frame = note.frame;
      }
      place.link = projectLink({ item: note.item, clip: place.clip?.name, t: place.clip && note.t });
      return { place, hints };
    }

    const s = o.read();
    if (about.faults) {
      if (await stand(s.item)) place.faults = about.faults;
      return { place, hints };
    }
    const placed = about.placed === undefined ? undefined : placements().get(about.placed),
      library = o.vfx.api.library(),
      // In the library the chosen card is what the person looks at, as a character is elsewhere.
      chosen = about.effect === undefined && !placed && s.ws === "library" ? library?.asked() : null,
      onIt = placed ? about.placed : chosen?.placed,
      it = onIt === undefined ? undefined : placements().get(onIt),
      effect = about.effect ?? it?.effect ?? chosen?.id;
    if (effect !== undefined) place.effect = library?.asked(effect) ?? { id: effect };
    if (s.ws === "library" && s.room && s.room.id !== "vendor" && !effect) return inRoom(s.room.id);
    if (s.ws === "motions" && !effect && !it && o.motions.all().some((r) => r.id === chosenCard.peek())) return writing({ like: chosenCard.peek()! });
    // These show no item: what is said there is about the project.
    if (["motions", "sfx", "arena", "charakuru"].includes(s.ws)) return { place, hints };
    const open = await stand(it?.item ?? s.item);
    if (it) {
      place.placed = { id: onIt!, clip: open ? it.clip : undefined, frame: it.frame, scale: it.scale };
      if (!(await saved(onIt!))) hints.push(t("This effect is not saved yet: an agent finds it once you save the project."));
    }
    if (!open || (it && it.item !== s.item)) return { place, hints };
    const move = s.fx && o.moves.find(s.fx);
    if (move) {
      place.move = { id: move.id, name: move.name };
      place.step = s.step;
      place.link = projectLink({ item: s.item, fx: move.id, step: s.step });
    } else if (s.clip) {
      place.clip = clipOf(s.clip);
      if (s.run) hints.push(t("The clip is playing, so the text names no frame. Hold it at a frame first to name one."));
      else if (s.t !== undefined) place.frame = Math.min(Math.round(s.t * (place.clip!.fps ?? s.fps ?? 30)), (place.clip!.frames ?? Infinity) - 1);
      place.link = projectLink({ item: s.item, clip: s.clip, t: s.run ? undefined : s.t });
    }
    return { place, hints };
  }
  /** The project as it was last saved has the placed effect. */
  const saved = (id: string) =>
    connect().then(
      (doc) => (JSON.stringify(doc.state.extensions["vfx.placed"] ?? "") ?? "").includes(id),
      () => true,
    );

  /** What the person wrote and did not copy yet: the next window has it, whatever closed this one. */
  let draft = "";
  let open = false;
  async function ask(about: About) {
    if (open) return false;
    open = true;
    let found: Awaited<ReturnType<typeof placeOf>>;
    try {
      found = await placeOf(about);
    } catch (e) {
      open = false;
      throw e;
    }
    const { place, hints, first = "" } = found,
      offers = examples(place),
      // The first sentence stands after what waits from another time, which it neither replaces nor stays with.
      waited = draft,
      begun = [waited, first].filter(Boolean).join(" ");
    let copied = false;
    const words = textarea({ rows: 2, maxLength: 4000, value: begun, placeholder: keyText(t("As you would ask a person (Ctrl+Enter to copy)")), data: { field: "ask-words" } }),
      text = textarea({ readOnly: true, rows: 6, class: TEXT_BOX, spellcheck: "false", data: { field: "ask-text" } });
    const say = (hint: string) => h("p", { class: "m-0 text-xs text-dim" }, hint),
      notes = h("div", { class: "grid gap-1 empty:hidden", role: "status", data: { hook: "ask-hints" } }, ...hints.map(say));
    const write = () => {
      const said = words.value.trim();
      text.value = askText(said || "…", place);
      offWhy(w.copyButton, !said && t("write what it should do first"));
    };
    /** What the person wrote themself, without the sentences of this window. */
    const own = () => [first, ...offers.map((e) => e.text ?? e.name)].reduce((left, e) => left.replace(e, ""), words.value).trim();
    const take = (example: string) => {
      // In place of nothing or of another example; what the person wrote themself stays before it.
      words.value = [own(), example].filter(Boolean).join(" ");
      write();
      words.focus();
    };
    const copyAgain = async () => toast((await copyText(text.value)) ? t("The request is copied. Paste it to the agent to start.") : t("It could not be copied to the clipboard: copy the request by hand."));
    const w = requestWindow({
      title: t("Ask an agent"),
      description: t("Say what it should do. The Studio adds where you are, and you paste the whole into Claude Code or Codex."),
      name: "ask",
      body: [
        field({ label: t("What should it do?"), control: words }).root,
        h("div", { class: `flex flex-wrap gap-2 empty:hidden ${WRAP}`, role: "group", "aria-label": t("Examples"), data: { hook: "ask-examples" } }, ...offers.map((e, i) => button({ variant: "outline", size: "sm", attrs: { title: e.text, data: { example: String(i) } }, onClick: () => take(e.text ?? e.name) }, e.name))),
        field({ label: t("What is copied"), control: text }).root,
        notes,
      ],
      always: connectFold(),
      take: async () => (words.value.trim() ? text.value : undefined),
      copied: async () => ((draft = ""), void (copied = true)),
      after: { buttons: [button({ variant: "outline", attrs: { data: { act: "recopy" } }, onClick: () => void copyAgain() }, t("Copy again"))] },
      onClose() {
        open = false;
        if (copied) return;
        const mine = own();
        draft = words.value === begun || mine === waited ? waited : mine && words.value;
      },
    });
    words.addEventListener("input", write);
    write();
    w.open();
    // To write over; what waited stays before it.
    words.setSelectionRange(first ? words.value.length - first.length : 0, words.value.length);
    // Said at once, so that nobody learns it from the agent's refusal. An answer that does not come says nothing.
    void agentWork().then(
      ({ may, tools }) =>
        tools &&
        may === "look" &&
        // To the switch itself; what is written here waits for the next time this opens.
        notes.append(
          say(t("Agents only look at this project now. To let them change it, switch on May edit in Assets, under Agents.")),
          button({ variant: "outline", size: "sm", attrs: { class: "w-auto justify-self-start", data: { act: "may-edit" } }, onClick: () => (w.close(), void commands.run("project.edit", "agents")) }, t("Go to the switch")),
        ),
      () => {},
    );
    return true;
  }

  connectCommand();
  return [
    {
      id: "agent.ask",
      title: t("Ask an agent"),
      group: t("Agents"),
      // No letter of the fight (W A S D E Q F X R T): a hand that comes from the Training room would open this window.
      keys: ["J"],
      enabled: () => !shared(),
      why: () => t("only the owner of this project lets agents in"),
      run: (about: unknown = {}) => ask((about ?? {}) as About),
    },
  ];
}
