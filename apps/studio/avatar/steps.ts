// Xưởng nhân vật (round A3, docs/planning/charakuru.md section 2): the workflow the workspace shows, kept 1:1 with the
// Charakuru kit 2.0.0. Seven steps in a fixed order, then Đã xong; nine kinds of agent request, each made from one step
// and moving the character to another when the agent reports `complete`. The ids are the kit's (project.json
// `app.step`, the request kinds of charakuru/scripts/requests/kinds), so the data stays readable by the kit; the words
// are the Studio's. Only two things change the step: a request's `complete`, or "Làm lại từ bước N" (remake).
import { t } from "../lang";
import type { Ended } from "./api";
import { IMAGE_NAMES } from "./steps/marks";

/** The kit's step ids, in order. */
export const STEP_IDS = ["source", "images", "candidates", "proportion", "rig", "expressions", "review"] as const;
export type StepId = (typeof STEP_IDS)[number];
/** Where a character stands on the strip: one of the seven steps, or finished. */
export type Place = StepId | "finished";
export const PLACES: readonly Place[] = [...STEP_IDS, "finished"];

export interface Step {
  id: Place;
  /** 1..7; 0 for Đã xong. */
  n: number;
  label: string;
  /** What the user does on screen at this step. */
  does: string;
  /** What the step needs to be done (the kit's complete check, in words); "" where the user goes on when they like. */
  done: string;
  /** The request kinds made from this step, the one that moves on first. */
  kinds: readonly KindId[];
}

export const KIND_IDS = ["images", "image-fix", "models", "regenerate", "materials", "rig", "expressions", "expressions-redo", "free"] as const;
export type KindId = (typeof KIND_IDS)[number];
export interface Kind {
  id: KindId;
  /** The step it is made from and the one `complete` moves to (null: the step stays, the free request). */
  from: Place;
  to: StepId | null;
  /** The button's words and the request's title. */
  title: string;
  /** What the agent makes, one line. */
  makes: string;
}

export const STEPS: readonly Step[] = [
  { id: "source", n: 1, label: t("Source", "step"), does: t("Upload the original picture (PNG, JPEG or WebP, up to 20 MB) and write down the features to keep."), done: t("All 8 images are there."), kinds: ["images"] },
  { id: "images", n: 2, label: t("Images"), does: t("Mark what to change on the images (pen, ring, arrow, pin or the whole image), each with a note."), done: t("There is one head mesh and one body mesh."), kinds: ["models", "image-fix"] },
  { id: "candidates", n: 3, label: t("Meshes"), does: t("Turn the meshes round; choose to make the head or the body again."), done: t("The joined model is there."), kinds: ["materials", "regenerate"] },
  { id: "proportion", n: 4, label: t("Proportions"), does: t("Set the size and place of the head and body with the gizmo, and place the three-view images."), done: t("The weights are transferred, the springs and the preview VRM are there."), kinds: ["rig"] },
  { id: "rig", n: 5, label: "Rig", does: t("Try the joints, shake to see the springs."), done: t("The expressions are in and the preview VRM is there."), kinds: ["expressions"] },
  { id: "expressions", n: 6, label: t("Expressions"), does: t("Look at the expressions, set how far the eyes turn, write a note if one must be made again. Go on to Test run yourself when you are happy."), done: "", kinds: ["expressions-redo"] },
  { id: "review", n: 7, label: t("Test run"), does: t("Play the walk, the idle and your own VRMA motions; fill in the VRM details; press Finish."), done: t("The preview VRM is there."), kinds: [] },
  { id: "finished", n: 0, label: t("Finished"), does: t("Preview it, export a VRM or .charakit file; ask the agent to change the colours, shape, sway, face or something else."), done: t("The preview VRM is there."), kinds: ["free"] },
];

export const KINDS: readonly Kind[] = [
  { id: "images", from: "source", to: "images", title: t("Draw 8 images and 3 three-view images"), makes: t("The head and the body from four sides each, and the front, right and back views.") },
  { id: "image-fix", from: "images", to: "images", title: t("Draw the marked images again"), makes: t("Only the images with marks; the others stay.") },
  { id: "models", from: "images", to: "candidates", title: t("Build the head and body meshes"), makes: t("Grey meshes without textures, one for the head and one for the body.") },
  { id: "regenerate", from: "candidates", to: "candidates", title: t("Build the head or the body again"), makes: t("Only the chosen part; the other stays.") },
  { id: "materials", from: "candidates", to: "proportion", title: t("Split the parts, UVs, textures and join"), makes: t("4K textures, the head and body joined, MToon materials.") },
  { id: "rig", from: "proportion", to: "rig", title: t("VRM rig, weights and springs"), makes: t("A VRM rig, weights transferred from the template rig, hair bones and springs.") },
  { id: "expressions", from: "rig", to: "expressions", title: t("Make 26 expressions"), makes: t("Expressions made in Blender, put into the preview VRM.") },
  { id: "expressions-redo", from: "expressions", to: "expressions", title: t("Make expressions again"), makes: t("Changes the expressions your notes name; the others stay.") },
  { id: "free", from: "finished", to: null, title: t("Free request"), makes: t("Changes the colours, shape, sway, face or something else on the finished character.") },
];

export const stepOf = (id: Place) => STEPS.find((s) => s.id === id)!;
export const kindOf = (id: KindId) => KINDS.find((k) => k.id === id)!;
/** Position on the strip: 0..6 for the steps, 7 for Đã xong. */
export const placeIndex = (p: Place) => PLACES.indexOf(p);
/** "Bước 3 · Kiểm mesh", or "Đã xong". */
export const placeName = (p: Place) => {
  const s = stepOf(p);
  return s.n ? t("Step {n} · {label}", { n: s.n, label: s.label }) : s.label;
};

/** The request's stages (charakuru/scripts/requests/store.mjs): draft (`preview`, not kept), copied, locked, running,
 *  failed. */
export type Stage = "preview" | "copied" | "lock" | "run" | "failed";
export const STAGE_WORDS: Record<Stage, string> = { preview: t("Draft"), copied: t("Copied, waiting for the agent"), lock: t("The agent took it, locking"), run: t("The agent is running"), failed: t("Error") };
/** Stages in which the character is locked: every write is refused (409 locked). */
export const RUNNING: readonly Stage[] = ["lock", "run"];
/** How a request ended (HU8, apps/api/avatar/requests/store.mjs): stopped is while the agent worked, withdrawn before it began,
 *  failed once the user closed the error, expired when it was closed past its time limit. */
export type End = "finished" | "stopped" | "withdrawn" | "failed" | "expired";
/** The names of what a job left as it was (the kinds' `made` on the server). */
export const sameNames = (same: readonly string[]) => same.map((k) => (IMAGE_NAMES as Record<string, string>)[k] ?? ({ head: t("Head"), body: t("Body"), expressions: t("Expressions"), model: t("Model") } as Record<string, string>)[k] ?? k).join(", ");
/** The end of a job in words, the same in the log and in a message; without `e` nobody knows how (its character was
 *  deleted in another window). */
export function endWords(e: Pick<Ended, "end" | "same" | "discarded" | "to"> | undefined, kind: KindId, name: string) {
  const { title, from, to: usual } = kindOf(kind);
  const to = e?.to ?? usual;
  const v = { title, name };
  if (!e) return t("The job has ended: {title} ({name}).", v);
  if (e.end === "stopped") return t("Stopped: {title} ({name}). The character is as it was before the agent started; stop the agent in its chat session too.", v);
  if (e.end === "withdrawn") return t("The request is withdrawn: {title} ({name}). The agent had not begun; the character stays as it is.", v);
  if (e.discarded && e.end === "failed") return t("The Wizard job {title} ({name}) failed. The character is unchanged.", v);
  if (e.discarded && e.end === "expired") return t("The overdue Wizard job {title} ({name}) was closed. The character is unchanged.", v);
  if (e.end === "failed") return t("The job ended with an error: {title} ({name}). The character keeps what the agent has saved.", v);
  if (e.end === "expired") return t("Closed as overdue: {title} ({name}). The character keeps what the agent has saved.", v);
  const said = to && to !== from ? t("The agent is done: {title} ({name}). The character goes on to {place}.", { ...v, place: placeName(to) }) : t("The agent is done: {title} ({name}).", v);
  return e.same?.length ? t("{said} Came back as before: {names}.", { said, names: sameNames(e.same) }) : said;
}

/** Where the head and body meshes come from (packages/avatar/steps/early-data.mjs MESH_SOURCES; ./steps/mesh-source.ts). */
export const MESH_SOURCES = ["tripo", "agent", "file"] as const;
export type MeshSource = (typeof MESH_SOURCES)[number];

/** Round A7: the work list each kind reports through, in the Studio's words, one line for each line of the kit's
 *  (apps/api/avatar/requests/kinds, `progress --step i/n` points into it). The server sends the list in its store's
 *  language (a project's store answers in English), so the screen shows these when the counts match. */
const WORK: Record<KindId, readonly string[]> = {
  images: [t("Read the original picture and the features to keep"), t("Draw the head from four sides"), t("Draw the body from four sides"), t("Draw the three views"), t("Save the images to the character")],
  "image-fix": [t("Read the marks and notes"), t("Draw the marked images again", "stage"), t("Save the images to the character")],
  models: [t("Send 8 images to Tripo"), t("Build the head mesh"), t("Build the body mesh"), t("Receive and save the meshes")],
  regenerate: [t("Send 4 images to Tripo"), t("Build the mesh again"), t("Receive and replace the mesh")],
  materials: [t("Split the head and body into parts"), t("Sort the parts"), t("Unwrap the UVs"), t("Draw the texture sample"), t("Paint each part's texture"), t("Join"), t("Set the rough proportions")],
  rig: [t("Place the bones"), t("Transfer the weights"), t("Make the swaying parts"), t("Check the motion")],
  expressions: [t("Make the expressions"), t("Adjust the eyes and mouth"), t("Check the blink and the gaze"), t("Put them on the body and write the VRM")],
  "expressions-redo": [t("Make the expressions"), t("Adjust the eyes and mouth"), t("Check the blink and the gaze"), t("Put them on the body and write the VRM")],
  free: [t("Read what to do and the picture sent with it"), t("Make the change in the working Blend file"), t("Make the preview VRM again"), t("Run the automatic checks")],
};
/** The same without Tripo: the kinds another mesh source changes (their `by` on the server). */
const PAINT = [t("Separate and name the parts"), t("Unwrap the UVs"), t("Paint the views"), t("Bake the paint into the textures"), t("Join"), t("Set the rough proportions")];
const WORK_BY: Partial<Record<MeshSource, Partial<Record<KindId, readonly string[]>>>> = {
  agent: {
    models: [t("Measure the images"), t("Build the head and hair"), t("Build the body and clothes"), t("Compare with the images and correct"), t("Save the meshes to the character")],
    regenerate: [t("Measure what is wrong"), t("Build the mesh again"), t("Compare with the images and replace the mesh")],
    materials: PAINT,
  },
  file: { materials: PAINT },
};
export const workOf = (kind: KindId, source?: MeshSource) => (source && WORK_BY[source]?.[kind]) || WORK[kind];
/** The work list to show: the Studio's words, or the server's when a kind's list is not the one known here. */
export const workList = (r: { kind: KindId; steps: readonly string[]; source?: MeshSource; input?: Record<string, unknown> }) => {
  const known = workOf(r.kind, r.source ?? (r.input?.source as MeshSource | undefined));
  return known?.length === r.steps.length ? known : r.steps;
};
/** A request past its time limit (the server's `stale`): copied, locked or running with no sign from the agent. */
export const STALE_WORDS = t("Overdue, no report from the agent");
/** What a free request is about (the kit's SKILLS: color, shape, sway, face, other). */
export const FREE_SKILLS = [
  ["color", t("Colours and patterns"), t("Hair colour, clothes colour, patterns")],
  ["shape", t("Small changes of shape"), t("Locks of hair, sleeve length")],
  ["sway", t("Swaying parts"), t("How they sway, how stiff they are")],
  ["face", t("Add or change an expression"), t("A new expression, the shape of the eyes")],
  ["other", t("Something else"), t("Write freely what to do")],
] as const;
export type FreeSkill = (typeof FREE_SKILLS)[number][0];
