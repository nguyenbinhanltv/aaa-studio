// Types for spec-core.mjs (the project Studio imports it from TypeScript).

export const ROUTES: readonly string[];
export const SPACES: readonly string[];
export const DEPTHS: readonly string[];
export const EVIDENCE: readonly string[];
export const OUTCOMES: readonly string[];
export const OWNERS: readonly string[];
export const CLOCKS: readonly string[];
export const END_RULES: readonly string[];

export interface SpecReport {
  layers: number;
  errors: string[];
}
/** Runs every check of references/effect-spec.md. Throws when `spec` is not a JSON object. */
export function check(spec: unknown): SpecReport;
/** A clip frame as a reference frame, through reference.map (piecewise linear). */
export function toReference(spec: { reference: { map: [number, number][] } }, f: number): number;
