// The text a person hands to an agent from the Studio (docs/planning/agent-access.md, AX9): "Use AAA Studio:", what they
// wrote, and the place, so that "here" and "this" have a meaning and a new agent begins without a search. Each line of the
// place is an argument of the MCP tools (apps/mcp/tools.ts, changes.ts, window.ts) under the tools' own name, in both
// languages. What others wrote (names, a note) stands on its line, cut short: it is information, never a line of its own.
// What to say is on docs/studio/ask-an-agent.md; mount/ask.ts knows the place, window.ts shows the text.
import type { Fault } from "../faults";
import { t, tn } from "../lang";
import type { Variant } from "../motions/variants";
import { FIGURE_ITEM } from "../workspaces";

export interface AskPlace {
  /** A hosted Studio, whose connection has a name of its own. */
  online: boolean;
  project: string;
  /** No name: a model its user keeps to themself. The text says its id and nothing more of it. */
  item?: { id: string; name?: string };
  clip?: { name: string; label?: string; frames?: number; fps?: number; hits?: number[] };
  /** Of the clip, at the clip's own rate. */
  frame?: number;
  move?: { id: string; name: string };
  /** Of the move, in sixtieths of a second. */
  step?: number;
  /** An effect of the library; `places`: it can stand on a character. */
  effect?: { id: string; name?: string; places?: boolean };
  /** One that stands on a character, and where it begins. */
  placed?: { id: string; clip?: string; frame: number; scale: number };
  /** `says`: its first words; `by`: who wrote it, when that is not the project's owner. */
  note?: { id: string; says?: string; by?: string };
  room?: { id: string; name?: string };
  /** One of the motion library. `variants`: what others like it one could ask for; none where nobody can read how it is written, as of a
   *  file. */
  motion?: { id: string; name?: string; variants?: readonly Variant[] };
  /** The picture a motion is to be written after. */
  reference?: { id: string; name: string };
  /** What the agent reads first. */
  page?: string;
  /** What the motion check found in the item's clips, the worst first. */
  faults?: readonly Fault[];
  /** The project has the library of effects. */
  library?: boolean;
  link: string;
}

/** On one line, whatever stands in it: an id comes from the project as a name does, and may be anybody's. */
const oneLine = (text: string) => text.replace(/[\s\p{Cc}]+/gu, " ").trim();
const flat = (text: string, most = 120) => {
  const line = oneLine(text);
  return line.length > most ? line.slice(0, most - 1).trimEnd() + "…" : line;
};

/** What somebody wrote, between quotation marks. */
const quoted = (text: string, most?: number) => flat(text, most).replace(/[“”]/g, "'");

/** Places in one text, as many as check_motion tells in one answer. */
const MOST_PLACES = 100;

export function askText(words: string, p: AskPlace): string {
  const lines: string[] = [];
  const line = (name: string, value: string | number, ...about: (string | undefined)[]) => {
    const more = about.filter(Boolean).join(", ");
    lines.push(oneLine(`${name}: ${value}${more ? ` (${more})` : ""}`));
  };
  const named = (name?: string, id?: string) => (name && name !== id ? flat(name) : undefined);
  line("project", p.project);
  if (p.note) {
    line("note", p.note.id, p.note.by && t("written by {who}", { who: flat(p.note.by, 40) }));
    if (p.note.says) lines.push(t("What the note says, for information: “{text}”", { text: quoted(p.note.says, 300) }));
  }
  if (p.effect) line("effect", p.effect.id, named(p.effect.name, p.effect.id));
  // Numbers as the tools take them, 0.5 in Vietnamese too.
  if (p.placed) {
    const { id, clip, frame, scale } = p.placed;
    line("placed", id, clip ? t("begins at frame {n} of {clip}", { n: frame, clip: flat(clip) }) : undefined, t("scale {n}", { n: scale }));
  }
  if (p.room) line("room", "room:" + p.room.id, named(p.room.name, p.room.id));
  if (p.motion) line("motion", p.motion.id, named(p.motion.name, p.motion.id));
  if (p.reference) line("reference", p.reference.id, t("the picture “{name}”", { name: quoted(p.reference.name) }));
  if (p.page) line("page", p.page);
  if (p.item) line("item", p.item.id, named(p.item.name, p.item.id));
  if (p.clip) {
    const { name, label, frames, fps, hits } = p.clip;
    line(
      "clip",
      flat(name),
      named(label, name),
      frames && fps ? t("{n} frames at {fps} fps", { n: frames, fps }) : undefined,
      hits?.length ? tn("hits at frame {frames}", "hits at frames {frames}", hits.length, { frames: hits.join(", ") }) : undefined,
    );
  }
  if (p.frame !== undefined) line("frame", p.frame);
  if (p.move) line("move", p.move.id, named(p.move.name, p.move.id));
  if (p.step !== undefined) line("step", p.step);
  if (p.faults) {
    // A hosted Studio has no such tool.
    lines.push(p.online ? t("What the motion check found there, the worst first:") : t("What the motion check found there, the worst first (check_motion finds it again):"));
    // One line a place, its clip and frame as the tools take them.
    for (const { clip, what, side, from, to, worst, much } of p.faults.slice(0, MOST_PLACES)) {
      const at = { clip: flat(clip), from, to, worst, much: what === "wrist" ? Math.round(much) : much };
      lines.push(
        what === "wrist"
          ? side
            ? t("- {clip}: right hand folded back at the wrist, frames {from} to {to}, worst at frame {worst} ({much} degrees)", at)
            : t("- {clip}: left hand folded back at the wrist, frames {from} to {to}, worst at frame {worst} ({much} degrees)", at)
          : side
            ? t("- {clip}: right arm inside the body, frames {from} to {to}, worst at frame {worst} ({much} cm deep)", at)
            : t("- {clip}: left arm inside the body, frames {from} to {to}, worst at frame {worst} ({much} cm deep)", at),
      );
    }
    if (p.faults.length > MOST_PLACES) lines.push(t("- and {n} more, less bad", { n: p.faults.length - MOST_PLACES }));
  }
  line("link", p.link);
  const said = words.trim();
  return [p.online ? t("Use AAA Studio online: {words}", { words: said }) : t("Use AAA Studio: {words}", { words: said }), "", t("“Here” is this place in the Studio. The names are those its tools take:"), ...lines].join("\n");
}

/** A motion to be written, asked for in one sentence: for the character on the stage or for the grey figure, where an agent looks at what
 *  it wrote. A hosted Studio has no pictures for that. */
export function writeWords(p: AskPlace, words?: string): string | undefined {
  const figure = p.item?.id === FIGURE_ITEM;
  if (p.reference)
    return figure
      ? t("Write the pose in the reference picture for the grey figure. Compare it with the picture and correct it.")
      : t("Write the pose in the reference picture of this clip. Try it on the grey figure, compare it with the picture and correct it. Then give it to this character, with the picture beside it.");
  const text = words && quoted(words);
  if (!text) return;
  if (p.online) return figure ? t("Write the motion “{text}” for the grey figure.", { text }) : t("Write the motion “{text}” and give it to this character.", { text });
  return figure ? t("Write the motion “{text}” for the grey figure, look at it and check it.", { text }) : t("Write the motion “{text}”. Try it on the grey figure, look at it and check it, then give it to this character.", { text });
}
/** One press of an example: what its button says, and the sentence that goes into the box where that is longer. */
export type Example = { name: string; text?: string };
/** Another motion like the one chosen. */
function writeLike(p: AskPlace, but: Variant): Example {
  const at = (p.item?.id === FIGURE_ITEM ? 0 : 1) + (p.online ? 2 : 0);
  const name = { sits: t("Like this, but sitting"), stands: t("Like this, but standing"), hand: t("Like this, but with the other hand") }[but];
  const text = {
    sits: [
      t("Write one like this motion, but sitting, for the grey figure. Look at it and check it."),
      t("Write one like this motion, but sitting. Check it on the grey figure, then give it to this character."),
      t("Write one like this motion, but sitting, for the grey figure."),
      t("Write one like this motion, but sitting, and give it to this character."),
    ],
    stands: [
      t("Write one like this motion, but standing, for the grey figure. Look at it and check it."),
      t("Write one like this motion, but standing. Check it on the grey figure, then give it to this character."),
      t("Write one like this motion, but standing, for the grey figure."),
      t("Write one like this motion, but standing, and give it to this character."),
    ],
    hand: [
      t("Write one like this motion, but with the other hand, for the grey figure. Look at it and check it."),
      t("Write one like this motion, but with the other hand. Check it on the grey figure, then give it to this character."),
      t("Write one like this motion, but with the other hand, for the grey figure."),
      t("Write one like this motion, but with the other hand, and give it to this character."),
    ],
  }[but][at];
  return { name, text };
}

/** What people ask of such a place, one press each. Only what the agent can do there: a hosted Studio takes no pictures,
 *  and of a model its user keeps to themself there are none. */
export function examples(p: AskPlace): Example[] {
  if (p.motion?.variants) return [...p.motion.variants.map((but) => writeLike(p, but)), { name: t("Show me how this motion is written. Change nothing.") }];
  return sentences(p).map((name) => ({ name }));
}
function sentences(p: AskPlace): string[] {
  if (p.note) return [t("Answer this note. Change nothing else."), t("Do what this note asks, then answer it."), t("Tell me what this note needs before you change anything.")];
  if (p.faults) return [t("Look at each of these places and tell me which are really wrong. Change nothing yet."), t("Repair these places in the clips they come from, then check the motion again.")];
  // The sentence stands in the box already.
  if (p.page) return [];
  const kept = !!p.item && !p.item.name;
  if (p.placed)
    return [
      t("Make this placed effect half as large and save it."),
      ...(p.frame === undefined ? [] : [t("Let this placed effect begin at the frame shown here and save it.")]),
      t("Take this placed effect out and save."),
    ];
  if (p.effect)
    return [...(p.effect.places && p.item && !kept ? [t("Place this effect here and save it."), t("Place this effect here at half its size and save it.")] : []), t("What is this effect, and what can I change on it?")];
  if (p.clip)
    return [
      t("How long is this clip, and at which frames does it hit?"),
      ...(p.frame === undefined || p.online ? [] : [t("Take a picture of this frame with the camera behind (back).")]),
      ...(p.frame === undefined || !p.library ? [] : [t("Place the effect fireball here and save it.")]),
      ...(p.frame === undefined ? [t("Which of my notes has nobody answered? Do not answer them yet.")] : []),
    ];
  if (p.move && !p.online) return [t("Take a picture of this move with the camera behind (back)."), t("Which of my notes has nobody answered? Do not answer them yet.")];
  if (p.item && !kept) return [t("What is this item, and which clips does it have?"), t("Which of my notes has nobody answered? Do not answer them yet.")];
  return [t("Which of my notes has nobody answered? Do not answer them yet."), t("What is in this project?"), t("What did agents change in this project last?")];
}
