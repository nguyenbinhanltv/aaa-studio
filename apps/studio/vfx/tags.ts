// What the VFX library filters by (docs/planning/vfx-library.md, V3): an effect's elements, and whether it goes on until it
// is stopped (a field, a beam, rain) or plays once. Eteru's presets say both. For 00GameDevs the elements are its own
// catalogue's schools (docs/research/vfx-sources.md); its effects without a school have no element here.
import { t } from "../lang";
import type { VendorEntry } from "./adapters/vendor";

export const ELEMENTS = {
  fire: t("Fire"),
  ice: t("Ice"),
  water: t("Water"),
  lightning: t("Lightning"),
  wind: t("Wind"),
  earth: t("Earth"),
  nature: t("Nature"),
  poison: t("Poison"),
  light: t("Light", "element"),
  dark: t("Darkness"),
  arcane: t("Arcane"),
  cosmos: t("Cosmos"),
  metal: t("Metal"),
};
export type Element = keyof typeof ELEMENTS;

const SCHOOLS: Partial<Record<Element, string>> = {
  fire: [
    "fireball burning-ground fire-explosion fire-vortex flame-surge magma-fissure billowing-airburst starblade-cataclysm",
    "starblade-explosion rolling-fireburst anime-flame-shield hellfire-pillar meteor-strike flame-magic-bolt lightning-fire-tornado",
    "doomsday-meteor fire-god-sword colorful-big-explosion fireworks-bloom stellar-explosion rainbow-flame",
  ].join(" "),
  ice: [
    "ice-shard frost-field ice-shatter frost-wheel frost-lance-rain ice-lance-study ice-shield-study ground-freeze-study",
    "ice-pillar-skill",
  ].join(" "),
  water: "steam-jet tidal-surge thunderstorm",
  lightning: [
    "arc-ray energy-burst thunder-strike electric-magic-arrow-strike sustained-arc lightning-fire-tornado dark-lightning thunderstorm",
    "five-thunder-lances",
  ].join(" "),
  wind: "wind-vortex spiral-gale",
  earth: "dust-devil quicksand-seal",
  nature: "thorn-crown revival-bloom painterly-grass verdant-restoration watercolor-rose",
  poison: "venom-pool venom-stream",
  light: [
    "healing-field radiant-beam prism-guard prism-parry revival-bloom golden-chain-rain sacred-relic-descent starblade-cataclysm",
    "starblade-explosion rolling-fireburst celestial-arrow-rain fireworks-bloom precision-sword-rain",
  ].join(" "),
  dark: [
    "binding-curse shadow-glaive soul-siphon darkchain-detonation dark-pillar-burst dark-lightning dark-gravity-sphere",
    "dark-annihilation-beam",
  ].join(" "),
  arcane: [
    "arcane-missile magic-barrier energy-vortex arcane-matrix azure-sweep weapon-smear spell-indicator-circle spell-indicator-sector",
    "spell-indicator-rectangle aegis-weave arcane-arrow-rain celestial-arrow-rain energy-sword-wave thousand-slashes",
    "energy-blade-flying-slash hyperdimensional-meteor-arrow colorful-big-explosion stellar-explosion rainbow-flame",
    "precision-sword-rain",
  ].join(" "),
  cosmos: "astral-convergence astral-gate dimensional-rend black-hole spatial-sweep spatial-smear rainbow-black-hole stellar-explosion",
};
/** The effects of 00GameDevs that go on until stop() is called, each shown for its author's four seconds. */
const GOES_ON = new Set(
  [
    "continuous-beam pulse-beam charged-beam arc-ray healing-field burning-ground frost-field magic-barrier wind-vortex dust-devil",
    "fire-vortex energy-vortex smoke-column ground-fog steam-jet arcane-matrix radiant-beam binding-curse thorn-crown quicksand-seal",
    "venom-pool prism-guard astral-gate soul-siphon venom-stream painterly-grass black-hole weapon-smear spatial-smear",
    "verdant-restoration aegis-weave sustained-arc interactive-ground-fog anime-flame-shield",
  ]
    .join(" ")
    .split(" "),
);
/** Eteru's names where they differ. */
const ETERU: Record<string, Element> = { Air: "wind", Blood: "dark", Shadow: "dark" };

const byId = new Map<string, Element[]>();
for (const [element, ids] of Object.entries(SCHOOLS) as [Element, string][]) for (const id of ids.split(" ")) byId.set(id, [...(byId.get(id) ?? []), element]);

export const elementsOf = (e: VendorEntry): Element[] => (e.element ? [ETERU[e.element] ?? (e.element.toLowerCase() as Element)] : (byId.get(e.id) ?? []));
export const goesOn = (e: VendorEntry) => e.loop ?? GOES_ON.has(e.id);
