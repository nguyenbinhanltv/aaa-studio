// How each of the reference effects is framed (docs/studio/guide.md), from the skill library's collection.mjs
// (`shots`) and gallery.mjs (`views` and its defaults), which leave HEAD in this loop.
// A shot: label, focal height (m), viewing distance (m), preview time (s), yaw and elevation (rad).
import { t } from "../lang";
export type Shot = [label: string, height: number, distance: number, time: number, yaw?: number, pitch?: number];

const SHOTS: Record<string, Shot> = {
  "thousand-slashes": [t("Thousand Slashes"), 2.1, 20, 1.27],
  "energy-blade-flying-slash": [t("Azure Blade Barrage"), 2, 22, 1.1, 1.1],
  "five-thunder-lances": [t("Ultimate Thunder Lance Array"), 8, 48, 5.18],
  "watercolor-rose": [t("Watercolor Rose"), 2, 12, 4],
  "stellar-explosion": [t("Stellar Explosion Magic"), 2.1, 18, 7.67],
  "dark-gravity-sphere": [t("Dark Gravity Sphere"), 4, 33, 2.4],
  "fire-god-sword": [t("Fire God Sword Descent"), 15, 85, 6.54],
  "dark-lightning": [t("Dark Lightning"), 2, 13, 1.72],
  "dark-pillar-burst": [t("Dark Pillar Burst"), 5, 36, 7],
  "lightning-fire-tornado": [t("Lightning Fire Tornado"), 3, 17, 4],
  "dark-annihilation-beam": [t("Dark Annihilation Beam"), 6, 46, 3.7, 0.67],
  "meteor-strike": [t("Meteor Strike"), 7, 67, 1.63],
  "eteru-rock-splitter-iron": [t("Rock Splitter"), 2.1, 12, 0.7],
  "eteru-contact-spark": [t("Contact Spark"), 2.8, 5, 0.35],
  "eteru-splash-crown": [t("Splash Crown"), 1.8, 11, 1.3],
  "eteru-hiking-boots-clay": [t("Boot Prints in Clay"), 0, 5.5, 2.8, 0.5, 0.75],
  "eteru-haste-amber": [t("Haste"), 2.2, 11, 1],
  "rainbow-flame": [t("Rainbow Flame"), 3.6, 23, 2.7],
  "precision-sword-rain": [t("Precision Sword Rain"), 5.6, 40, 2.3],
  "hyperdimensional-meteor-arrow": [t("Hyperdimensional Meteor Arrow"), 5, 30, 4],
  "doomsday-meteor": [t("Colossal Doomsday Meteor Impact"), 64, 398, 10.6],
  "flame-magic-bolt": [t("Flame Magic Bolt"), 1, 9, 1.2, 1.22],
  "colorful-big-explosion": [t("Rainbow Meteor"), 1.5, 13, 0.6],
  "fireworks-bloom": [t("Fireworks Bloom"), 9, 43, 2.3],
};
// gallery.mjs `views`: [height, distance, time, yaw?] for effects that need another camera than the default.
const VIEWS: Record<string, [number, number, number, number?]> = {
  "comic-ink-arcs": [0, 4, 0.22],
  "impact-frame": [1.4, 7, 0.1],
  "ice-shard": [1.6, 16, 2.2],
  "impact-frame-2": [1.4, 7, 0.15],
  thunderstorm: [6, 38, 3],
  "rainbow-black-hole": [3, 26, 4],
  "arcane-arrow-rain": [4, 32, 3],
  "celestial-arrow-rain": [3, 26, 2],
  "starblade-cataclysm": [6, 46, 9],
  "energy-sword-wave": [1, 17, 0.5, 1.1],
  "interactive-ground-fog": [0, 27, 1.2],
  "sacred-relic-descent": [3, 19, 1.4],
  "anime-flame-shield": [2, 17, 1.3],
  "hellfire-pillar": [3, 26, 2],
};

// UX11: the other 81 effects' names in Vietnamese; the catalogue keeps the original, which the details show.
const NAMES: Record<string, string> = {
  fireball: t("Blazing Fireball"),
  "plasma-bolt": t("Plasma Dart"),
  "ice-shard": t("Frostcrystal Dart"),
  "arcane-missile": t("Runic Crystal Missiles"),
  "continuous-beam": t("Threadwoven Beam"),
  "pulse-beam": t("Ringpulse Ray"),
  "charged-beam": t("Charged Light Cannon"),
  "arc-ray": t("Forked Lightning Stream"),
  "healing-field": t("Healing Sigil"),
  "burning-ground": t("Flame-Etched Ground"),
  "frost-field": t("Sixfold Frost Sigil"),
  "magic-barrier": t("Runic Mesh Barrier"),
  "fire-explosion": t("White-Hot Fireburst"),
  "energy-burst": t("Lightning Arc Burst"),
  shockwave: t("Dust-Raising Shockwave"),
  "ice-shatter": t("Shattering Frostburst"),
  "wind-vortex": t("Leaf-Swept Vortex"),
  "dust-devil": t("Sand-Swept Vortex"),
  "fire-vortex": t("Flame-Swept Vortex"),
  "energy-vortex": t("Runic Ring Vortex"),
  "smoke-column": t("Billowing Smoke Column"),
  "ground-fog": t("Ground-Hugging Mist"),
  "steam-jet": t("Rising Steam Jet"),
  "smoke-puff": t("Dispersing Smoke Puff"),
  "flame-surge": t("Surging Flame Tide"),
  "frost-wheel": t("Crystal-Toothed Ice Wheel"),
  "arcane-matrix": t("Floating Rune Matrix"),
  "thunder-strike": t("Vortex Lightning Strike"),
  "radiant-beam": t("Solar Halo Beam"),
  "binding-curse": t("Hooked Binding Sigil"),
  "thorn-crown": t("Thornvine Blossom Crown"),
  "shadow-glaive": t("Afterimage Glaive"),
  "tidal-surge": t("Breaking Tidal Surge"),
  "quicksand-seal": t("Sand-Gathering Sigil"),
  "astral-convergence": t("Astral Ring Detonation"),
  "spiral-gale": t("Spiraling Wind Spear"),
  "venom-pool": t("Bubbling Venom Sigil"),
  "magma-fissure": t("Molten Vein Fissure"),
  "prism-guard": t("Prismatic Crystal Bulwark"),
  "prism-parry": t("Prismatic Crystal Block"),
  "astral-gate": t("Gate of Astral Tracery"),
  "soul-siphon": t("Dark Energy Siphon"),
  "revival-bloom": t("Vitality Blossom"),
  "frost-lance-rain": t("Falling Frost Spear Array"),
  "venom-stream": t("Corrosive Venom Jet"),
  "painterly-grass": t("Windswept Meadow"),
  "dimensional-rend": t("Rift-Shattering Slashes"),
  "black-hole": t("Luminous Vortex Black Hole"),
  "azure-sweep": t("Azure Blade Sweep"),
  "weapon-smear": t("Gleaming Blade Trail"),
  "spatial-sweep": t("Riftblade Sweep"),
  "spatial-smear": t("Riftblade Trail"),
  "darkchain-detonation": t("Darkchain Sigil Rupture"),
  "electric-magic-arrow-strike": t("Golden-Bladed Lightning Arrow"),
  "golden-chain-rain": t("Golden Chain Rain"),
  "billowing-airburst": t("Billowing Airburst"),
  "spell-indicator-circle": t("Red Circle Spell Indicator"),
  "spell-indicator-sector": t("Red Sector Spell Indicator"),
  "spell-indicator-rectangle": t("Red Rectangle Spell Indicator"),
  "sacred-relic-descent": t("Sacred Relic Descent"),
  "impact-frame": t("Impact Frame"),
  "verdant-restoration": t("Verdant Restoration"),
  "aegis-weave": t("Aegis Weave"),
  "sustained-arc": t("Sustained Arc"),
  "starblade-cataclysm": t("Starblade Cataclysm"),
  "starblade-explosion": t("Starfire Explosion"),
  "interactive-ground-fog": t("Interactive Ground Fog"),
  "rolling-fireburst": t("Rolling Flame Burst"),
  "comic-ink-arcs": t("Comic Ink Arcs"),
  "ice-lance-study": t("Ice Lance"),
  "ice-shield-study": t("Crystal Ice Shield"),
  "ground-freeze-study": t("Ground Ice Eruption"),
  "anime-flame-shield": t("Anime Flame Flow"),
  "ice-pillar-skill": t("Ice Pillar Skill"),
  "arcane-arrow-rain": t("Arcane Arrow Rain"),
  "celestial-arrow-rain": t("Celestial Arrow Rain"),
  "hellfire-pillar": t("Hellfire Pillar"),
  "energy-sword-wave": t("Energy Sword Wave"),
  thunderstorm: t("Thunderstorm"),
  "rainbow-black-hole": t("Rainbow Black Hole"),
  "impact-frame-2": t("Impact Frame 2"),
};

/** Words that mean one thing to someone who searches, in both languages without accents: a card whose words have the first
 *  is found by them all, so "fire slash" and "chem lua" find Fire God Sword Descent. */
const MEANINGS: [RegExp, string][] = [
  [/fire|flame|magma|molten/, "fire flame lua chay"],
  [/sword|blade|slash|glaive/, "sword blade slash trail kiem chem vet nhat"],
  [/\bice\b|frost|freeze/, "ice frost bang"],
  [/lightning|thunder|electric|\barc\b/, "lightning thunder electric set loi dien"],
  [/wind|gale|vortex|tornado/, "wind vortex tornado gio loc"],
  [/smoke|fog|mist|steam|dust/, "smoke fog dust khoi suong bui"],
  [/explo|burst|detonation|shatter/, "explosion burst no"],
  [/shield|barrier|aegis|guard|bulwark/, "shield barrier khien chan"],
];
export const meaningsOf = (words: string) => MEANINGS.flatMap(([has, all]) => (has.test(words) ? [all] : [])).join(" ");

/** The shot of one catalogue entry, as gallery.mjs fills it in. */
export function shotOf(e: { id: string; name: string; seconds: number; category: string }): Shot {
  const own = SHOTS[e.id];
  if (own) return own;
  const time = e.seconds >= 3 ? 1 : Math.min(0.5, e.seconds * 0.22);
  const view = VIEWS[e.id] ?? (e.id.startsWith("spell-indicator") ? [0, 16, 1.2, 0, 1.1] : [1, e.category === "beam" ? 13 : 11, time]);
  return [NAMES[e.id] ?? e.name, ...view] as Shot;
}
/** gallery.mjs `groups`: the categories in Vietnamese. */
export const GROUPS: Record<string, string> = {
  projectile: t("Projectile"),
  beam: t("Beam"),
  area: t("Area"),
  burst: t("Burst"),
  vortex: t("Vortex"),
  smoke: t("Smoke"),
  shield: t("Shield"),
  portal: t("Portal"),
  environment: t("Environment"),
  screen: t("Screen"),
  // Eteru's first five (docs/planning/vfx-library.md, V2); V3 sorts them by what they are for.
  trial: t("Eteru, on trial"),
};
