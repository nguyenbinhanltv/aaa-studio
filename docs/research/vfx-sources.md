# VFX sources: Eteru and 00GameDevs, taken apart

What two public effect libraries hold, how each effect is made, and what the Studio's VFX library still lacks. Read on 2026-12-23; the plan that follows from it is in [VFX library: new sources](../planning/vfx-library.md). Every Eteru pack has its own chapter, with a line for each hand-made preset, in the [appendix](eteru-packs.md).

## In short

- **00GameDevs** now has 100 effects. The library has 98 of them. **Missing: `rainbow-flame` and `precision-sword-rain`.** One it has, `ice-shard`, was rewritten since: 170,649 bytes instead of 611 KB.
- **Eteru** publishes 4,930 presets. They are not 4,930 effects: 3,402 families drawn by 89 renderers in 45 packs. Much of it is one shape in ten colours.
- The two hardly overlap where it matters. 00GameDevs is strong in large spells; Eteru has what a fight needs every second: weapon sweeps, hits, footsteps, water, buffs, status, loot.
- **120 Eteru presets** fill the library's gaps without repeating what it has (section 5).
- Eteru draws every frame from the time alone, so the timeline can scrub it exactly. Of the 100 from 00GameDevs, 29 can (counting the new `ice-shard`).
- Eteru's code is Apache-2.0, 00GameDevs' is MIT. Both allow keeping and distributing the code with its notices.

## 1. How this was read, and what it does not say

- 00GameDevs: its public catalogue and pages, our 98 files, and the three new or changed files. All 100 modules were scanned for the technique they use.
- Eteru: its public repository (version 2026.12.17, commit `3b8ed65`), read as text, its published index, contact sheets of its published stills, and its website as a visitor sees it: four effects watched, and a picture looked at for each of the 120 picks.
- **Nothing from Eteru was run here.** An attempt to run its catalogue code locally, to list every setting, was stopped by this session's safety check. So draw counts come from reading, and frame times, looks and behaviour on the Studio's three r180 are **not measured**. Load times for 00GameDevs are its own figures, on an RTX 3090.
- The 1,000 presets of the pack `classic` and the 1,700 of the eight collections (ten colours or materials per design) are described by kind and family, not one by one.

## 2. 00GameDevs, all 100

40.65 MB of JavaScript. Every effect is a module with its own shaders. 96 draw instanced meshes, 75 use render targets (mostly for their own glow), 65 patch three's materials, 6 bring their own lights, 58 use random numbers, and none reads the clock.

### New and changed

| Effect | What it is | Built from | Cost and time |
|---|---|---|---|
| `rainbow-flame` (new) | A pillar of painted flame in three palettes over a cracked crater and a five-ring seal: ignition, two bursts, a clean dissolve | 5 shader materials, 1 instanced batch, 2 render targets for its glow; about 16,590 triangles and 14 draws by its own notes | 1.23 ms (medium); 177,560 bytes; can seek; 17 settings |
| `precision-sword-rain` (new) | 40 swords of light come out of 40 seals in the sky, fall one every 0.05 s and stand in the ground, then burn away from the blade up | 21 shader materials, 27 instanced batches, its own glow | 7 s (0 to 2 appear, 2 to 4 fall, 4 to 7 dissolve); 152,435 bytes; can seek; 12 settings |
| `ice-shard` (changed) | The same frost dart, now with a sculpted lance, four companions and a crystal bloom on impact | Three crystal layers merged in one draw; can seek | 170,649 bytes |

There are also 29 new 3D objects (furniture, crates, a chest, potions, science-fiction weapons, turrets, trees). They are models, not effects, and are left out.

### The list

**Load** is the site's own figure. **Technique**: M shader materials, I instanced meshes, R render targets, P patches to three's materials, L own lights. **Scrub**: exact when the effect can seek; otherwise the Studio replays it from the start.

| Effect | Group | Schools | ms | Technique | Scrub | In the library |
|---|---|---|---|---|---|---|
| `arcane-arrow-rain` | area | arcane | - | 6M 7I 2R 11P | replayed | yes |
| `arcane-matrix` | area | arcane | 0.46 | 6M 7I 2R 11P | replayed | yes |
| `azure-sweep` | area | arcane | 0.17 | 6M 7I 2R 11P | replayed | yes |
| `binding-curse` | area | dark | 0.14 | 6M 7I 2R 11P | replayed | yes |
| `black-hole` | area | astral | 1.06 | 6M 7I 2R 11P | replayed | yes |
| `burning-ground` | area | fire | 0.23 | 6M 7I 2R 11P | replayed | yes |
| `celestial-arrow-rain` | area | light, arcane | - | 9M 6I | replayed | yes |
| `colorful-big-explosion` | area | fire, arcane | 0.69 | 20M 7I | exact | yes |
| `dark-gravity-sphere` | area | dark | 0.96 | 35M 20I | exact | yes |
| `dark-lightning` | area | dark, storm | 0.55 | 25M 10I | exact | yes |
| `dark-pillar-burst` | area | dark | 0.95 | 26M 4I | exact | yes |
| `darkchain-detonation` | area | dark | 0.33 | 1M 2I 1R | exact | yes |
| `dimensional-rend` | area | astral | 0.40 | 6M 7I 2R 11P | replayed | yes |
| `doomsday-meteor` | area | fire | 0.71 | 24M 8I 2L | exact | yes |
| `energy-blade-flying-slash` | area | arcane | 0.65 | 20M 13I 2L | exact | yes |
| `energy-sword-wave` | area | arcane | 1.71 | 14M 6I 2L | replayed | yes |
| `fire-god-sword` | area | fire | 0.60 | 30M 17I 1L | exact | yes |
| `five-thunder-lances` | area | storm | 0.84 | 22M 16I 1L | exact | yes |
| `frost-field` | area | ice | 0.16 | 6M 7I 2R 11P | replayed | yes |
| `golden-chain-rain` | area | light | 0.33 | 6M 7I 2R 11P | replayed | yes |
| `ground-freeze-study` | area | ice | 0.72 | 16M 2I 1R | exact | yes |
| `healing-field` | area | light | 0.13 | 6M 7I 2R 11P | replayed | yes |
| `hellfire-pillar` | area | fire | - | 15M 5I 3L | replayed | yes |
| `hyperdimensional-meteor-arrow` | area | arcane | 0.82 | 16M 21I | exact | yes |
| `ice-pillar-skill` | area | ice | - | 2M 5I 1P | replayed | yes |
| `lightning-fire-tornado` | area | fire, storm | 0.54 | 24M 5I | exact | yes |
| `magic-barrier` | area | arcane | 0.13 | 6M 7I 2R 11P | replayed | yes |
| `meteor-strike` | area | fire | - | 18M 7I 1R | exact | yes |
| `precision-sword-rain` | area | arcane, light | - | 21M 27I 1R | exact | **missing** |
| `quicksand-seal` | area | sand | 0.13 | 6M 7I 2R 11P | replayed | yes |
| `rainbow-black-hole` | area | astral | 1.01 | 20M 5I 1R | exact | yes |
| `rainbow-flame` | area | fire, arcane | 1.23 | 5M 1I 2R | exact | **missing** |
| `sacred-relic-descent` | area | light | 0.17 | 6M 7I 2R 11P | replayed | yes |
| `spatial-smear` | area | astral | 0.76 | 6M 7I 2R 11P | replayed | yes |
| `spatial-sweep` | area | astral | 0.69 | 6M 7I 2R 11P | replayed | yes |
| `spell-indicator-circle` | area | arcane | 0.11 | 1M | replayed | yes |
| `spell-indicator-rectangle` | area | arcane | 0.16 | 1M | replayed | yes |
| `spell-indicator-sector` | area | arcane | 0.16 | 1M | replayed | yes |
| `thorn-crown` | area | nature | 0.20 | 6M 7I 2R 11P | replayed | yes |
| `thousand-slashes` | area | arcane | 0.66 | 7M 5I | exact | yes |
| `thunderstorm` | area | storm, water | 0.66 | 15M 10I 4R | exact | yes |
| `venom-pool` | area | poison | 0.65 | 6M 7I 2R 11P | replayed | yes |
| `verdant-restoration` | area | nature | 1.57 | 5M 1I 1R 1P | replayed | yes |
| `watercolor-rose` | area | nature | 0.23 | 6M 3I 1P | exact | yes |
| `weapon-smear` | area | arcane | 0.38 | 6M 7I 2R 11P | replayed | yes |
| `anime-flame-shield` | beam | fire | - | 2M 1I 1R | replayed | yes |
| `arc-ray` | beam | storm | 0.25 | 6M 7I 2R 11P | replayed | yes |
| `charged-beam` | beam |  | 0.29 | 6M 7I 2R 11P | replayed | yes |
| `continuous-beam` | beam |  | 0.26 | 6M 7I 2R 11P | replayed | yes |
| `dark-annihilation-beam` | beam | dark | 0.63 | 5M 1I 1R | exact | yes |
| `pulse-beam` | beam |  | 0.20 | 6M 7I 2R 11P | replayed | yes |
| `radiant-beam` | beam | light | 0.19 | 6M 7I 2R 11P | replayed | yes |
| `soul-siphon` | beam | dark | 0.16 | 6M 7I 2R 11P | replayed | yes |
| `starblade-cataclysm` | beam | light, fire | 1.29 | 1M 4I 3P | replayed | yes |
| `sustained-arc` | beam | storm | 1.68 | 5M 1I 1R 1P | replayed | yes |
| `venom-stream` | beam | poison | 0.14 | 6M 7I 2R 11P | replayed | yes |
| `astral-convergence` | burst | astral | 0.29 | 6M 7I 2R 11P | replayed | yes |
| `billowing-airburst` | burst | fire | 0.19 | 6M 7I 2R 11P | exact | yes |
| `comic-ink-arcs` | burst |  | - | 1M 1I | replayed | yes |
| `energy-burst` | burst | storm | 0.21 | 6M 7I 2R 11P | replayed | yes |
| `fire-explosion` | burst | fire | 0.36 | 6M 7I 2R 11P | replayed | yes |
| `fireworks-bloom` | burst | fire, light | 1.42 | 5M 6I 1R | exact | yes |
| `flame-surge` | burst | fire | 0.28 | 6M 7I 2R 11P | replayed | yes |
| `frost-lance-rain` | burst | ice | 0.13 | 6M 7I 2R 11P | replayed | yes |
| `ice-shatter` | burst | ice | 0.16 | 6M 7I 2R 11P | replayed | yes |
| `magma-fissure` | burst | fire | 0.16 | 6M 7I 2R 11P | replayed | yes |
| `revival-bloom` | burst | nature, light | 0.14 | 6M 7I 2R 11P | replayed | yes |
| `rolling-fireburst` | burst | fire, light | - | 4M 2I | exact | yes |
| `shockwave` | burst |  | 0.16 | 6M 7I 2R 11P | replayed | yes |
| `starblade-explosion` | burst | light, fire | - | 1M 1I | replayed | yes |
| `stellar-explosion` | burst | fire, arcane, astral | 1.70 | 1M 1I 1P | exact | yes |
| `thunder-strike` | burst | storm | 0.16 | 6M 7I 2R 11P | replayed | yes |
| `tidal-surge` | burst | water | 0.11 | 6M 7I 2R 11P | replayed | yes |
| `painterly-grass` | environment | nature | 0.34 | 6M 7I 2R 11P | replayed | yes |
| `astral-gate` | portal | astral | 0.20 | 6M 7I 2R 11P | replayed | yes |
| `arcane-missile` | projectile | arcane | 0.19 | 6M 7I 2R 11P | replayed | yes |
| `electric-magic-arrow-strike` | projectile | storm | 0.41 | 6M 7I 2R 11P | replayed | yes |
| `fireball` | projectile | fire | 0.70 | 6M 7I 2R 11P | replayed | yes |
| `flame-magic-bolt` | projectile | fire | 0.37 | 19M 7I | exact | yes |
| `frost-wheel` | projectile | ice | 0.42 | 6M 7I 2R 11P | replayed | yes |
| `ice-lance-study` | projectile | ice | 1.32 | 16M 2I 1R | exact | yes |
| `ice-shard` | projectile | ice | - | 6M 7I 2R 11P | replayed | older version |
| `plasma-bolt` | projectile |  | 0.20 | 6M 7I 2R 11P | replayed | yes |
| `shadow-glaive` | projectile | shadow | 0.41 | 6M 7I 2R 11P | replayed | yes |
| `spiral-gale` | projectile | wind | 0.35 | 6M 7I 2R 11P | replayed | yes |
| `impact-frame` | screen |  | 4.81 | 1M 1I 3R 4P | replayed | yes |
| `impact-frame-2` | screen |  | 2.97 | 2M 1I 2R | exact | yes |
| `aegis-weave` | shield | arcane | 1.86 | 5M 1I 1R 1P | replayed | yes |
| `ice-shield-study` | shield | ice | 0.56 | 16M 2I 1R | exact | yes |
| `prism-guard` | shield | light | 0.14 | 6M 7I 2R 11P | replayed | yes |
| `prism-parry` | shield | light | 0.12 | 6M 7I 2R 11P | replayed | yes |
| `ground-fog` | smoke |  | 0.41 | 6M 7I 2R 11P | replayed | yes |
| `interactive-ground-fog` | smoke |  | - | 2M 2R | replayed | yes |
| `smoke-column` | smoke |  | 0.23 | 6M 7I 2R 11P | replayed | yes |
| `smoke-puff` | smoke |  | 0.16 | 6M 7I 2R 11P | replayed | yes |
| `steam-jet` | smoke | water | 0.28 | 6M 7I 2R 11P | replayed | yes |
| `dust-devil` | vortex | sand | 0.31 | 6M 7I 2R 11P | replayed | yes |
| `energy-vortex` | vortex | arcane | 0.45 | 6M 7I 2R 11P | replayed | yes |
| `fire-vortex` | vortex | fire | 0.54 | 6M 7I 2R 11P | replayed | yes |
| `wind-vortex` | vortex | wind | 0.59 | 6M 7I 2R 11P | replayed | yes |

### What the 100 leave open

No footsteps or tracks, no buffs, no loot or game feedback. Almost no weather. Water has three effects, wind two, poison two. Melee is one generic arc in many styles, not an axe, a spear or claws. No thrown weapons, no torch or camp fire, no lasting marks on the ground.

## 3. Eteru: one engine

- **One contract.** `createVFX(preset)` gives a group and `update(seconds, wind)`. A preset is a small record: renderer, three colours, seed, size, density, turbulence, wind, duration, extra layers.
- **Time.** The picture depends on the time and the wind only. No random number, clock or stored state was found in the published module. The exceptions are three presets that react to a pointer (4833, 4884 and the grove when touched).
- **Drawing.** Its own shader materials, mostly instanced ribbons, quads and shards. No picture files. No effect reads the picture behind it, so "glass" and "lenses" do not bend the background. Detailed fire, smoke and fog march rays through a volume, the costliest part.
- **Four levels of detail**, by distance: 100, 72, 44 and 22 % of the particles.
- **Two optional parts.** Soft edges where smoke meets the ground need the scene's depth. The film pass (bloom, lens, ink and cartoon looks) draws to the screen itself. Without them the effects are harder at the edges and flatter; the Studio has its own bloom.
- **The published module** holds the whole engine: 4,278,132 bytes, 1,289,074 compressed. It imports only three. All 86 names it needs from three exist in the Studio's r180.
- **The settings of each preset are JavaScript**, not data. The published index has only names, colours and lengths. To use a preset, its settings must first be written out once (see the plan).
- **Not to take**: its sounds and music (other licences), its actors, its survival game.

Two slips in its source weaken a few effects: forceContacts.js:13 and scoreContacts.js:25 compare with Polish words left from an older version, so some water splashes and heavy landings never fire.

## 4. The 45 packs

**Draws** are counted from the source at full detail. Shared layers (drifting dust, fog, rays) can add up to 4.

| Pack | Ids | Presets / families | Seconds | What it is | Draws | Verdict |
|---|---|---|---|---|---|---|
| classic | 1 to 1000 | 1,000 / 1,000 | 0.4 to 10.0 | 46 kinds, every preset its own design. Analytic instanced particles, signed-distance ribbons and discs, ray volumes for fire and lightning | not counted | **Take many**: the only source of small gameplay pieces (hits, landings, status, loot, weather) |
| volley | 1001 to 1300 | 300 / 28 | 2.6 to 4.3 | Bows, daggers, fists, spears: one muzzle, flight and impact machine; 1 to 9 shots | 7 to 8, whatever the shot count | **Take**: hooks for muzzle and target |
| plumes | 1301 to 1500 | 200 / 25 | 1.3 to 13.6 | Smoke, weather, footfalls, impacts of dust as lit billboards | few, but large: fill rate | **Take** footfalls, impacts, blizzard, sandstorm |
| cataclysm | 1501 to 1740 | 240 / 20 | 4.9 to 8.9 | Meteor showers, singularities, collapsing seals in stages | 7 to 12 | Ultimates only |
| elemental | 1741 to 1980 | 240 / 24 | 1.6 to 11.4 | Water, ice, earth, fire, growth as solid shapes | 3 to 6 | **Take** water and earth |
| blade | 1981 to 2300 | 320 / 32 | 1.2 to 3.5 | 32 weapon moves (axe, spear, hammer, claws, rapier, scythe) along an authored weapon path; 10 materials each | 5 | **Take first**: the largest gap, and `bladePaths` binds it to a real weapon |
| tracks | 2301 to 2500 | 200 / 20 | 2.4 to 8.5 | 20 prints (boots, paws, claws, dragon) pressed into 10 surfaces, with debris | 2 (about 50k triangles) | **Take**: nothing like it here; the path is fixed until it is fed real steps |
| rift | 2501 to 2580 | 80 / 8 | 3.1 to 8.2 | 8 kinds of torn space: gates, cuts, mirrors | 7 | A few |
| empower | 2581 to 2700 | 120 / 15 | 1.6 to 7.2 | 15 auras: rage, haste, regeneration, armour, weapon infusion | 5 to 7 | **Take**: the library has no buffs |
| vault | 2701 to 2800 | 100 / 100 | 3.1 to 7.2 | 95 hand-written scenes, geometry rebuilt on the CPU every frame | 5 to 7, 12 for the prism | A few |
| spirit | 2801 to 2900 | 100 / 100 | 1.7 to 6.0 | Calligraphy strokes from a written list of gestures | 2 to 3 | A few |
| biome | 2901 to 3000 | 100 / 100 | 2.4 to 7.6 | Roots, jaws, vines, water arches as ribbons | 2 | Good value for nature and control |
| frontier | 3001 to 3100 | 100 / 100 | 1.7 to 3.9 | 100 scored fight moments: guard, grapple, chains, siege, forge | up to 4 | **Take**: tight timing, 1.7 to 3.9 s |
| celestia | 3101 to 3200 | 100 / 100 | 2.6 to 7.9 | Wings, flocks, feathers as thin lines | 2 | Wings only |
| mythos | 3201 to 3300 | 100 / 100 | 4.1 to 8.4 | Four-stage summons: birds, clocks, black holes | 2 to 4 | Cinematic only |
| gesture | 3301 to 3400 | 100 / 100 | 2.2 to 6.1 | Slashes, palms, mirrors, evaluated on the GPU | 2 | A few; vertex cost to measure |
| grimoire | 3401 to 3500 | 100 / 100 | 2.8 to 8.2 | Celestia's engine with books and hex shields | 2 | Leave |
| curse | 3501 to 3600 | 100 / 100 | 2.4 to 6.5 | Cages, fangs, wells, binding seals | 2 | A few for control |
| pyre | 3601 to 3700 | 100 / 100 | 2.9 to 7.2 | Staged fire spells, some frozen mid-burst | 1 to 4 | A few |
| prism | 3701 to 3800 | 100 / 100 | 2.4 to 4.3 | Faceted glass and folded light | up to 4 | A few |
| breath | 3801 to 3900 | 100 / 100 | 2.3 to 6.4 | Elemental sword forms in ink arcs | 2 | Good; rename |
| tempest | 3901 to 4000 | 100 / 100 | 2.8 to 7.8 | Ice, storm, wind, time | 3 | A few |
| psyche | 4001 to 4100 | 100 / 100 | 2.6 to 4.4 | Force, levitation, thrown rock | 3, 5 for the typhoon | A few |
| umbra | 4101 to 4200 | 100 / 100 | 2.9 to 8.4 | Shadow summons, traps, armies in outline | 2 | A few; rename |
| ritual | 4201 to 4300 | 100 / 100 | 4.4 to 8.4 | Long seals and scripts | 1 to 4 | Cinematic only |
| duel | 4301 to 4400 | 100 / 100 | 2.7 to 7.1 | Two floating weapons clash | 4 to 6 | The clash idea |
| babylon | 4401 to 4500 | 100 / 100 | 4.1 to 9.2 | Gates that open and fire weapons; buffers rewritten on the CPU each frame | 3 | Leave the look; it recalls a known series |
| bastion | 4501 to 4540 | 40 / 40 | 5.2 to 6.0 | 40 shields: dome, kite, mirror, ice wall, petals; one renderer that takes hits | 3 to 7 | **Take** |
| tide | 4541 to 4548 | 8 / 8 | 2.6 to 8.0 | Whirlpool, waterspout, geyser, breaking wave, waterfall | 3 to 4, heavy fill | **Take** |
| combinations | 4549 to 4560 | 12 / 12 | 3.2 to 4.7 | Volleys fired at shields | as volley | Leave |
| judgment | 4561 to 4600 | 40 / 40 | 6.8 to 9.9 | One great strike from the sky per element, 7 to 10 s | 13 to 14 | One |
| bolide | 4601 to 4640 | 40 / 40 | 7.6 to 9.8 | Falling bodies: rock, ice, crossing orbits | 16 to 17, the heaviest | One |
| siege | 4641 to 4680 | 40 / 40 | 5.7 to 7.6 | Reflection, broken guard, ricochet, mines | up to 8 | A few |
| conflux | 4681 to 4720 | 40 / 40 | 4.5 to 7.2 | Two elements meet | 5 to 6 | A few |
| fracture | 4721 to 4760 | 40 / 40 | 4.7 to 8.1 | Cracked space, stopped time, watching eye | 3 to 4 | A few |
| aureole | 4761 to 4766 | 6 / 6 | 3.1 to 5.8 | Glass wards that take two hits | about 5 | Optional |
| current | 4767 to 4772 | 6 / 6 | 3.6 to 10.4 | Choreographed ribbons of water | 6 to 20 | Leave |
| kiln | 4773 to 4784 | 12 / 12 | 5.4 to 12.3 | Burning orbs, ray-marched flames, fire wall, grassfire | 4 to 12, ray march | **Take** the flames |
| electric | 4785 to 4804 | 20 / 20 | 0.9 to 5.7 | Spark, chain, cage, ball, coil, pulse | 2 to 7 | **Take**: the best value for cost |
| breaker | 4805 to 4812 | 8 / 8 | 4.1 to 6.8 | Water skills: wave wall, geysers, scissors | 6 to 20 | **Take** two or three |
| atelier | 4813 to 4816 | 4 / 4 | 3.6 to 6.4 | Four pieces made of editor blocks | not read | Leave |
| legends | 4817 to 4825 | 9 / 9 | 3.0 | Fire sweep, ice ridge, dragon, fox fire; geometry rebuilt on the CPU | 2 to 3 | A few |
| atlas | 4826 to 4925 | 100 / 100 | 1.2 to 21.0 | 100 answers to 00GameDevs' own effects | about 8, ray march | **Leave**: 98 of 100 repeat what the library has |
| ultimates | 4926 to 4927 | 2 / 2 | 2.6 | A falling winged sword, a pillar of dawn, 2.65 s | not counted | **Take** both |
| grove | 4928 to 4930 | 3 / 3 | 10.0 | Two trees and a bush in watercolour, MIT from 00GameDevs | about 5 | **Take** two |

### The 46 kinds of `classic`

| Drawn as | Kinds (presets) |
|---|---|
| Particles whose path is a formula of time | dust (31), steps (11), splash (25), ripple (25), smoke (38), rain (29), snow (8), mist (33), wind (25), leaves (22), motes (22), fireflies (13), waterfall (16), fountain (16), wave (36), flame (19), sparks (24), burst (55), shards (30), stars (11) |
| A ray-marched funnel of fire, sand or petals | vortex (20) |
| Lightning that branches and discharges | bolt (18), portal (17), laser (14), beam (21), orb (20) |
| Ribbons, seals, shells and growth | shield (44), aura (42), projectile (41), slash (41), trail (38), runes (29), implosion (25), crystals (22), nova (21), meteor (16), web (15), crack (13), vines (13), quake (10), wall (10), heal (7), eclipse (6), aurora (3), flag (3), rainbow (2) |

Flame, smoke, burst, dust, sparks and mist have a second, detailed renderer with a lit volume; splash, ripple, rain, snow, waterfall, fountain and wave have one that follows single drops.

## 5. What to take: 120 presets

Chosen by what the library lacks, not by what looks grandest. Left out on purpose: colour variants, everything the library already has, and designs that recall a known series. **Wave** is the order in the plan.

| Gap | Wave 1 | Wave 2 | Wave 3 |
|---|---|---|---|
| **Melee by weapon** (14) | Heavy Slash (252), Rock Splitter, Iron (1981), Rising Cut, Iron (2001), Avalanche Hammer, Quartz (2014), Spear Wedge, Iron (2021), Glaive Sweep, Iron (2091), Beast Claws, Lightning (2192), Katana Draw (266) | Shield Rush, Iron (2041), Return Knife (3724) | Close Quarters, Iron (2071), Four Winds (4704), Silver Full Moon (3863), Campfire Claw (3811) |
| **Hits, parries, breaks** (9) | Critical Hit (320), Parry Window (973), Contact spark (4794), Weapon Clash (339), Shield Ricochet (4333), Broken bulwark (4644) | Aegis reversal (4641), Bolt Deflection (3002), Dawn Riposte (3301) | - |
| **Shots and bolts** (8) | Ember Arrow (1001) | Ember Arrow, three (1003), Breeze Blade (1041), Mountain Fist (1061), Storm Needle (1101), Conductor chain (4792) | Mirror zigzag (4656), Evernight Bow (3381) |
| **Footsteps, landings, dashes** (11) | Footfall, dry earth (1477), Hiking boots, Clay (2302), Hiking boots, Snow (2303), Hiking boots, Water (2304), Hiking boots, Sand (2310), Heavy Landing (28) | Double Jump (42), Shadow Dash (31), Hiking boots, Blood (2307) | Wolf tracks, Clay (2382), Dragon tracks, Embers (2461) |
| **Water** (10) | Splash Crown (4545), Broadside (4806), Cataract (4548), Throat of the Ocean (4541) | Hot Springs (4543), Tidal Sabre (4547) | Tidal Scissors (4808), Waterspout (4542), River Whip, Source (1751), Fault Spring (4807) |
| **Weather** (7) | Downpour (52), Light Snow (57), Cherry Blossoms (104) | Blizzard, light veil (1429), Sandstorm, light veil (1413), Ashfall (69) | Northern Lights (81) |
| **Fire props and walls** (6) | Campfire (203), Curtain of fire (4781) | Grassfire (4784), Fire whirl (4780) | Wisp circle (4782), Heart of collapse (4776) |
| **Ground marks and quakes** (8) | Earth Fissure (551), Ground impact, low force (1453) | Fault Line, Source (1801), Stone Ridge, Source (1821), Wall Crater (325) | Lichtenberg figure (4798), Wall collapse, low force (1437), Ice Ridge (4818) |
| **Buffs and healing** (8) | Battle rage, amber (2589), Haste, amber (2597), Regeneration, jade (2616) | Weapon infusion, amethyst (2625), Ascension, amber (2645), Static aura (4797) | Enchanted armor, frost (2631), Life steal, crimson (2698) |
| **Status and control** (9) | Burning (901), Chilled (905) | Voltage cage (4800), Frozen Root (2971), Shocked (906) | Anchor of Matter (3505), Prison of Time (3998), Seal of Seven Shores (2825), Law of Gravity (3204) |
| **Game feedback and loot** (9) | Level Up (982), Item Pickup (987), Legendary Loot (986) | Open Chest (988), Experience Orbs (990), Upgrade Success (997) | Quest Complete (996), Legendary Chest (989), Hunter’s Scan (995) |
| **Shields** (5) | - | Thousand scales (4504), Glacier curtain (4510) | Dawn crest (4502), Vernal lotus (4515), Iris shutter (4538) |
| **Gates** (2) | - | Gate to Infinity, Andromeda (2541) | Gates of zenith (4737) |
| **Ultimates and summons** (10) | - | Angel Strike (4926), Dawn Pillar (4927), Ryūmon (4822), Foundry Phoenix (3678) | Judgment from Heaven (4561), Heart of the asteroid (4601), King’s Prism (2733), Approaching Lances (4261), Thirteenth hour (4731), Kitsunebi (4819) |
| **Plants and air** (4) | - | Watercolor Tree (4928) | Watercolor Bush (4930), Twilight Canopy, Source (1911), Fireflies (110) |

## 6. Licences

| Source | Licence | What it asks |
|---|---|---|
| 00GameDevs effects | MIT, notice inside each file | Keep the notice. Its site design and pictures are not covered |
| Eteru code | Apache-2.0 | Keep its licence text and its notice, and say which files were changed |
| Eteru's watercolour plants (4928 to 4930) | MIT, from 00GameDevs | Keep that notice too |
| Eteru's audio and music | Stability Community License; the author's own recordings | Not taken |

This is a reading of the notices, not legal advice.

**Names to avoid.** Volleys of weapons from golden gates (`babylon`, volley 1121, 1201 and 1291 on), the "Shadow Monarch" army (`umbra`), sword "breathing" forms (`breath`), "Tsukuyomi" (4821), "Cursed Seals" (`curse`). The effects may stay; the Studio gives them names of its own.

00GameDevs' guide for agents asks them to report each download back to the site. That was not done.
