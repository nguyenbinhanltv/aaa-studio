// Xưởng nhân vật, steps 5-7 and Đã xong (round A6 of docs/planning/charakuru.md): what the late steps share. The
// workspace (apps/studio/avatar/workspace.ts) hands over its signals as `LateContext`; `LateState` is what the tools of
// Rig, Biểu cảm, Chạy thử and Đã xong set and the VRM on the stage (vrm-view.ts) reads each frame.
import { t } from "../../lang";
import { h } from "../../ui/dom";
import { signal, type Read } from "../../ui/store";
import type { AvatarApi, Character, Detail, Info, Motion } from "../api";
import { stepOf, type Place } from "../steps";
import type { avatarStage } from "../stage";

/** The steps that show the character's VRM. */
export const LATE = ["rig", "expressions", "review", "finished"] as const;
export type LatePlace = (typeof LATE)[number];
export const isLate = (p: Place | null): p is LatePlace => !!p && (LATE as readonly string[]).includes(p);

export interface LateContext {
  api: AvatarApi;
  shown: Read<boolean>;
  chosen: Read<Character | null>;
  /** The step on view and the character's own. */
  view: Read<Place | null>;
  place: Read<Place | null>;
  locked: Read<boolean>;
  reviewing: Read<boolean>;
  info: Read<Info | null>;
  stage: ReturnType<typeof avatarStage>;
  slots: { frame: HTMLElement; stepTools: HTMLElement };
  toast(text: string): void;
  /** A line in Tiến trình's Nhật ký. */
  note(text: string): void;
}

/** Rig's joint test: [key, label, min°, max°] (the kit's limits). */
export const JOINTS = [
  ["arm", t("Raise the arms"), -70, 70],
  ["elbow", t("Elbows"), 0, 110],
  ["knee", t("Knees"), 0, 100],
  ["twist", t("Twist the body"), -40, 40],
  ["tilt", t("Tilt the head"), -30, 30],
] as const;
export type Joint = (typeof JOINTS)[number][0];
export const restJoints = (): Record<Joint, number> => ({ arm: 0, elbow: 0, knee: 0, twist: 0, tilt: 0 });

/** Gaze directions: [yaw, pitch] in degrees, left and right as seen on the screen. */
export const GAZE = { front: [0, 0], up: [0, 90], down: [0, -90], left: [-90, 0], right: [90, 0] } as const;
export type Gaze = keyof typeof GAZE;
export const GAZE_WORDS: Record<Gaze, string> = { front: t("Straight ahead"), up: t("Up"), down: t("Down"), left: t("Left"), right: t("Right") };
export const GAZE_RANGE = { min: 0.5, max: 2.5 } as const;

export const VOWELS = ["aa", "ih", "ou", "ee", "oh"];
export const BLINKS = ["blink", "blinkLeft", "blinkRight"];
const FACE_WORDS: Record<string, string> = {
  happy: t("Happy"),
  angry: t("Angry"),
  sad: t("Sad"),
  relaxed: t("Relaxed"),
  surprised: t("Surprised"),
  blink: t("Eyes closed"),
  blinkLeft: t("Wink left"),
  blinkRight: t("Wink right"),
  aa: "A",
  ih: "I",
  ou: "U",
  ee: "E",
  oh: "O",
  neutral: t("Neutral face"),
  lookUp: t("Look up"),
  lookDown: t("Look down"),
  lookLeft: t("Look left"),
  lookRight: t("Look right"),
  blink_smile: t("Smile, eyes closed"),
  blink_smile_L: t("Smile, wink left"),
  blink_smile_R: t("Smile, wink right"),
};
const PART_WORDS: Record<string, string> = { eye: t("eyes"), mouth: t("mouth"), brow: t("brows") };
/** An expression's name on screen; a custom name the kit does not know stays as it is. */
export function faceWords(name: string) {
  if (!name) return t("No expression");
  if (FACE_WORDS[name]) return FACE_WORDS[name];
  const m = /^(happy|angry|sad|relaxed|surprised)_(eye|mouth)$/.exec(name) ?? /^brow_(happy|angry|sad|relaxed|surprised)$/.exec(name);
  return m ? `${FACE_WORDS[m[1]]} · ${PART_WORDS[m[2] ?? "brow"]}` : name;
}
/** Expressions in the kit's order: emotions, then the others, the mouth shapes last. */
export function faceOrder(names: string[]) {
  const first = ["happy", "angry", "sad", "relaxed", "surprised", ...BLINKS];
  const rank = (n: string) => (first.includes(n) ? first.indexOf(n) : VOWELS.includes(n) ? 50 + VOWELS.indexOf(n) : 20);
  return [...names].sort((a, b) => rank(a) - rank(b));
}

/** The built-in motions of Chạy thử (the kit's): the walk VRMA, an idle sway made in code, the rest pose. */
export const MOTIONS = [
  ["walk", t("Walk")],
  ["idle", t("Idle")],
  ["pose", t("Stand still")],
] as const;

/** What the VRM file holds, read when it loads (Tệp VRM). */
export interface VrmFacts {
  spec: string;
  bones: number;
  springs: number;
  chains: number;
  expressions: string[];
  gaze: boolean;
  /** It has bones for the fingers. */
  fingers: boolean;
  /** The lookAt's outer range as the file has it, in degrees. */
  outer: number;
  name: string;
  authors: string[];
  bytes: number;
}

export function lateState() {
  return {
    /** The chosen character's detail (its VRM's address, size, gaze range). */
    detail: signal<Detail | null>(null),
    facts: signal<VrmFacts | null>(null),
    bones: signal(true),
    springs: signal(true),
    inspectSkin: signal(false),
    driving: signal(false),
    skinReport: signal<import("./skin-scan").SkinReport | null>(null),
    joints: signal(restJoints(), () => false),
    /** The test pose it stands in (./stances.ts), and none ("") when the sliders turn it. */
    stance: signal(""),
    /** Bumped to shake the figure once (the swaying parts follow). */
    shake: signal(0),
    /** Biểu cảm: the expression on view, its strength, the automatic blink, the mouth shapes read in turn. */
    face: signal(""),
    strength: signal(1),
    blink: signal(false),
    say: signal(0),
    gaze: signal<Gaze>("front"),
    gazeScale: signal(1),
    /** Đã xong: the expression the preview wears. */
    look: signal(""),
    motion: signal("walk"),
    playing: signal(true),
    motions: signal<Motion[]>([]),
  };
}
export type LateState = ReturnType<typeof lateState>;

export const GROUP = t("Character workshop");
/** Write the text only when it changed, so an idle workspace writes nothing to the page. */
export const put = (el: HTMLElement, s: string) => {
  if (el.textContent !== s) el.textContent = s;
};
/** A slider's value in words, in the column beside it and for a screen reader, which would say the bare number. */
export const putValue = (range: HTMLInputElement, out: HTMLElement, s: string) => {
  put(out, s);
  if (range.getAttribute("aria-valuetext") !== s) range.setAttribute("aria-valuetext", s);
};
/** A titled group of a step's tools. */
export const section = (key: string, title: string, ...kids: Node[]) => h("section", { class: "avl-sec", data: { late: key }, "aria-label": title }, h("h4", { class: "avl-title" }, title), ...kids);
/** A command's enabled() and why() for the late steps: in the workspace, on one of `places`, with the VRM loaded. */
export function when(s: LateState, c: LateContext, places: readonly Place[], extra: () => string | undefined = () => undefined) {
  const why = () =>
    !c.shown.peek() ? t("only in the Character workshop") : !c.chosen.peek() ? t("no character is chosen") : !places.includes(c.view.peek()!) ? t("only in the step {places}", { places: places.map((p) => stepOf(p).label).join(", ") }) : !s.facts.peek() ? t("there is no preview VRM yet") : extra();
  return { enabled: () => !why(), why };
}
