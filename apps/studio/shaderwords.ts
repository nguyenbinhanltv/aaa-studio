// The settings of a material that are known, in one table (docs/planning/humanoit.md, HU13): the name a person reads, its
// group, how far its slider goes, its step and its unit. The Shader tab makes the rows of a VRM's material and of a plain
// one from it; what is not in it keeps its name in the code, under "Other settings". The ends are the same whatever the
// value is, and at none of them does three.js build another shader. The code's names are what presets, links and notes keep.
import * as T from "three";
import { t } from "./lang";
import { isShader } from "./shaderkeys";

export interface Words {
  label: string;
  group: string;
  /** Of a number: its slider's ends and its step, in `unit`. */
  min: number;
  max: number;
  step: number;
  unit?: string;
  /** So many of `unit` are one in the code: 1000 where that counts in metres and the row in millimetres. */
  times: number;
}

const number = (group: string, label: string, max: number, step: number, more: Partial<Words> = {}): Words => ({ group, label, min: 0, max, step, times: 1, ...more });
const colour = (group: string, label: string) => number(group, label, 1, 0.01);

const COLOUR = t("Colour", "material"),
  SHADE = t("Shade", "material"),
  GLOW = t("Glow", "material"),
  RIM = t("Rim light", "material"),
  OUTLINE = t("Outline", "material"),
  SURFACE = t("Surface", "material");
/** The groups, in the order they are shown. */
export const GROUPS = [COLOUR, SHADE, GLOW, RIM, OUTLINE, SURFACE] as const;

/** A VRM's material (MToon), in the order of its rows. */
const VRM: Record<string, Words> = {
  litFactor: colour(COLOUR, t("Main colour")),
  opacity: number(COLOUR, t("Opacity"), 1, 0.01),
  shadeColorFactor: colour(SHADE, t("Shade colour")),
  shadingShiftFactor: number(SHADE, t("Edge position"), 1, 0.01, { min: -1 }),
  shadingToonyFactor: number(SHADE, t("Edge sharpness"), 1, 0.01),
  emissive: colour(GLOW, t("Glow colour")),
  emissiveIntensity: number(GLOW, t("Glow strength"), 10, 0.05),
  parametricRimColorFactor: colour(RIM, t("Rim colour")),
  parametricRimFresnelPowerFactor: number(RIM, t("Narrowness"), 50, 0.1),
  parametricRimLiftFactor: number(RIM, t("Lift"), 1, 0.01),
  rimLightingMixFactor: number(RIM, t("Follows the light", "rim"), 1, 0.01),
  outlineWidthFactor: number(OUTLINE, t("Width"), 5, 0.05, { unit: "mm", times: 1000 }),
  outlineColorFactor: colour(OUTLINE, t("Outline colour")),
  outlineLightingMixFactor: number(OUTLINE, t("Follows the light", "outline"), 1, 0.01),
};
/** A plain material. */
const PLAIN: Record<string, Words> = {
  color: colour(COLOUR, t("Main colour")),
  opacity: VRM.opacity,
  emissive: VRM.emissive,
  emissiveIntensity: VRM.emissiveIntensity,
  roughness: number(SURFACE, t("Roughness"), 1, 0.01),
  metalness: number(SURFACE, t("Metal"), 1, 0.01),
  specular: colour(SURFACE, t("Shine colour")),
  shininess: number(SURFACE, t("Shine"), 200, 1),
  envMapIntensity: number(SURFACE, t("Reflections"), 5, 0.05),
};

/** An outline whose width is a share of the picture's height, not a length. */
const ON_SCREEN: Words = { ...VRM.outlineWidthFactor, max: 1, step: 0.01, unit: "%", times: 100 };

const isVrm = (m: T.Material) => !!(m as { isMToonMaterial?: boolean }).isMToonMaterial;

/** What is known of the setting `name` of `m`: its words and its place among the rows; null when nothing is. */
export function wordsOf(m: T.Material, name: string): { words: Words; at: number } | null {
  const table = isVrm(m) ? VRM : isShader(m) ? null : PLAIN,
    words = table && Object.hasOwn(table, name) ? table[name] : null;
  if (!words) return null;
  const onScreen = name === "outlineWidthFactor" && (m as { outlineWidthMode?: string }).outlineWidthMode === "screenCoordinates";
  return { words: onScreen ? ON_SCREEN : words, at: Object.keys(table!).indexOf(name) };
}
/** Whether a setting does nothing on `m` as the file made it: those of an outline, where none is drawn, and how much shows
 *  through one that is drawn solid. */
export const idle = (m: T.Material, name: string, outlines: number) => isVrm(m) && ((/^outline/i.test(name) && !outlines) || (name === "opacity" && !m.transparent));

// ---- Colours --------------------------------------------------------------------------------------------------------
/** The three parts of a colour, as the light is counted; over 1 where it is brighter than white. */
export type Parts = readonly [number, number, number];
/** How bright the brightest part is; a colour the well can show has no more than 1. */
export const strength = (c: Parts) => Math.max(...c);
/** The colour at another strength, its parts in the same proportion. */
export const atStrength = (c: Parts, to: number): Parts => {
  const now = strength(c);
  return now ? (c.map((x) => (x / now) * to) as unknown as Parts) : [to, to, to];
};

// ---- For the model's file -------------------------------------------------------------------------------------------
/** A value tried on a material, as its file would hold it: an agent that is to change the file reads it in a note. */
export interface Tried {
  material: string;
  /** The name in glTF, and in the MToon of a VRM 1; what these do not have keeps three.js's own. */
  setting: string;
  /** A colour as "#rrggbb". */
  value: number | string;
  /** The colour as the file counts it, by the light: red, green, blue from 0 to 1. */
  linear?: number[];
  /** False for a colour brighter than the file can hold; `value` is then the brightest of that colour. */
  reached: boolean;
}
const IN_FILE: Record<string, string> = {
  litFactor: "baseColorFactor", color: "baseColorFactor", opacity: "baseColorFactor[3]", emissive: "emissiveFactor", emissiveIntensity: "emissiveStrength",
  roughness: "roughnessFactor", metalness: "metallicFactor",
};
/** `drawn`: how much of the file's own colours the Studio shows of this material, 1 for all. Null for what is not known here. */
export function inFile(m: T.Material, name: string, held: number | string | readonly number[], drawn = 1): Tried | null {
  if (!wordsOf(m, name)) return null;
  const at = { material: m.name, setting: IN_FILE[name] ?? name };
  if (typeof held === "number") return { ...at, value: held, reached: true };
  // Only these two are drawn darker than the file has them (apps/studio/characters/vrm.ts studioLook).
  const share = name === "litFactor" || name === "shadeColorFactor" ? drawn : 1,
    live = typeof held === "string" ? new T.Color(held).toArray() : held,
    asked = live.map((x) => x / share) as unknown as Parts,
    // The file's white as the stage shows it: a code has it rounded, up as well as down.
    white = new T.Color(share, share, share),
    top = typeof held === "string" ? new T.Color("#" + white.getHexString()).r : share,
    reached = strength(live as unknown as Parts) <= Math.max(top, share) * 1.0001,
    [r, g, b] = strength(asked) > 1 ? atStrength(asked, 1) : asked;
  return { ...at, value: "#" + new T.Color(r, g, b).getHexString(), linear: [r, g, b].map((x) => +x.toFixed(4)), reached };
}
