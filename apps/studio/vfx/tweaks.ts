// What the user changed in an Eteru effect (docs/planning/vfx-library.md, V3): its three colours, size, density,
// turbulence, speed and variation, laid over its preset (adapters/eteru.ts). The author's own names and ranges, less the
// lowest densities and speeds, where nothing is left to see. Kept in this browser as the user goes and saved with the
// project ("vfx.effects", apps/studio/project/parts.ts); an effect with nothing changed has no entry.
import { t } from "../lang";
import { projectKey } from "../project/storage";
import type { VendorEntry } from "./adapters/vendor";

/** The changed settings under the preset's own names. */
export interface Tweak {
  colors?: string[];
  scale?: number;
  density?: number;
  turbulence?: number;
  rate?: number;
  seed?: number;
}
export type TweakKey = keyof Tweak;
export const COLOURS = [t("Dark colour"), t("Main colour"), t("Bright colour")];
/** The numbers: label, least, most, step, unit, and how many units 1 is. */
export const NUMBERS: Record<Exclude<TweakKey, "colors">, { label: string; min: number; max: number; step: number; unit?: string; per?: number }> = {
  scale: { label: t("Size"), min: 25, max: 250, step: 5, unit: "%", per: 100 },
  density: { label: t("Density"), min: 20, max: 200, step: 5, unit: "%", per: 100 },
  turbulence: { label: t("Turbulence"), min: 0, max: 200, step: 5, unit: "%", per: 100 },
  rate: { label: t("Speed"), min: 25, max: 300, step: 5, unit: "%", per: 100 },
  seed: { label: t("Variation"), min: 1, max: 9999, step: 1 },
};
/** What the preset has: every one of the library's has 1 for the numbers, and its own number as the seed. */
export const original = (e: VendorEntry, key: Exclude<TweakKey, "colors">) => (key === "seed" ? e.preset! : 1);

const KEY = () => projectKey("effectTweaks");
const HEX = /^#[0-9a-f]{6}$/;
/** Only what this build knows, inside its range: the project's document may come from another. */
function clean(v: unknown): Tweak {
  if (!v || typeof v !== "object") return {};
  const { colors, ...rest } = v as Record<string, unknown>,
    out: Tweak = {};
  if (Array.isArray(colors) && colors.length === 3 && colors.every((c) => typeof c === "string" && HEX.test(c))) out.colors = colors as string[];
  for (const [key, { min, max, per = 1 }] of Object.entries(NUMBERS) as [Exclude<TweakKey, "colors">, (typeof NUMBERS)["seed"]][]) {
    const n = rest[key];
    if (typeof n === "number" && n * per >= min - 1e-6 && n * per <= max + 1e-6) out[key] = n;
  }
  return out;
}
/** What is kept, as text: read again only when it differs (a project opened in the page replaces it). */
let read = { text: "", all: {} as Record<string, unknown> };
function all() {
  const text = localStorage.getItem(KEY()) ?? "";
  if (text !== read.text) {
    let v: unknown = null;
    try {
      v = JSON.parse(text || "{}");
    } catch {
      // Unreadable: every effect plays as its author set it.
    }
    read = { text, all: v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {} };
  }
  return read.all;
}

export const tweakOf = (id: string): Tweak => clean(all()[id]);
export const isTweaked = (id: string) => Object.keys(tweakOf(id)).length > 0;
/** Keep `tweak` for the effect; what equals the original is left out. */
export function keepTweak(e: VendorEntry, tweak: Tweak) {
  const mine = clean(tweak);
  if (mine.colors?.every((c, i) => c === e.colors?.[i])) delete mine.colors;
  for (const key of Object.keys(NUMBERS) as Exclude<TweakKey, "colors">[]) if (mine[key] === original(e, key)) delete mine[key];
  const { [e.id]: _, ...rest } = all(),
    next = Object.keys(mine).length ? { ...rest, [e.id]: mine } : rest;
  if (Object.keys(next).length) localStorage.setItem(KEY(), JSON.stringify(next));
  else localStorage.removeItem(KEY());
  return mine;
}
