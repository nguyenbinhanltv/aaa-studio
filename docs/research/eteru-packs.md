# Eteru, pack by pack

Appendix to [VFX sources](vfx-sources.md): how each pack of Eteru-ThreeJS-VFX (version 2026.12.17, Apache-2.0) draws, what it costs and what each hand-made preset does. Four agents read the source as text on 2026-12-23; a sample of their claims was checked against it, not all. **Nothing was run**, so looks, frame times and behaviour on the Studio's three r180 are inferred. Short descriptions in the tables are in the readers' words, and many come from the names of the shapes a preset uses. "We" and "ours" mean the Studio's VFX library. File names are Eteru's, under its source folder. The pack `classic` (1 to 1000) is in the main page.

## Collections (1001 to 2700)

Method: static reading only (nothing was executed, nothing viewed). Visual descriptions are inferred from shader and path code plus preset metadata, so they are not visually verified. Paths are under src/. col/ = effects/collections/, bal/ = effects/ballistics/.

### 0. Things common to all eight packs

- **Shape of the data.** Not all packs are "forms x elements". `family` groups ten or eight or twelve variants, and what varies differs per pack (stated in each section). Do not bulk-import colour sets.
- **Drawing.** Custom `ShaderMaterial` through `fxMaterial` (core/material.js), mostly instanced quads or grids whose whole motion is in the vertex shader. No lights inside these packs: the point light belongs to the stage backdrop, driven by the kind's look.light (engine/backdrop.js:103-106). `frustumCulled=false` almost everywhere.
- **HDR.** Colour values go well above 1. Their film pipeline is a half-float target with a depth texture plus bloom (engine/film.js:31-36). Without bloom and HDR the effects will look flatter. A colour-space chunk is appended to every fragment shader (core/material.js:12-16).
- **Soft particles (the only scene read).** `installSoftParticles` (engine/engine.js:89, engine/particleDepth.js) patches non-depth-writing billboards (vertex count <= 8, i.e. most instanced quads) to fade against a mid-frame copy of scene depth (`copyTextureToTexture`, line 76). It is an engine feature, optional: it stays off unless rendering into their film target.
- **Time.** No Math.random, `Date` or performance.now found in effects/. Seeded generators are consumed at build time only. All eight `update(t, wx, wz)` are functions of `t`, wind and recipe. Caveats that sit above the pack: engine/engine.js:97-110,155 retimes `t` by energy and rate, hit-stop holds and pose quantisation (engine/clock.js:6,17; toon look snaps to 15 fps); seed different from preset id adds a random-but-seeded variation profile.
- **LOD.** `setLOD(n)` builds a second emitter with density x [1, .72, .44, .22] and eco quality from level 2, keeping two cached (engine/engine.js:136-152). So a LOD switch allocates geometry, materials and any textures again.
- **Cost traps for a game.** Each preset bakes constants into its GLSL (family, surface, LOD, look), so first spawn compiles new programs: prewarm and pool. Several packs create a noise `DataTexture` per emitter. No culling.
- **Stage scale.** Effects are authored in a studio-stage space: caster near x = -3.2, target near x = +3, heights of 4 to 6 units. They need scaling and re-anchoring for a character about 1.8 units tall.
- **r180 vs r187** (theirs is 0.187.0, package.json). Read-only judgement, not tested against a changelog. The pack shaders are ordinary WebGL2 GLSL with nothing evidently version specific. Check these engine-side points if ported: `USE_REVERSED_DEPTH_BUFFER` define and `initRenderTarget` / `copyTextureToTexture` in particleDepth.js; `updateRanges` pushed by hand (shared/sculpt.js); `instancedFromOwned` copying geometry internals (core/geometry/instanced.js); `onBeforeCompile` with `customProgramCacheKey`. Behaviour differences: not determined.

---

### 1. volley (300 presets, ids 1001-1300)

**Forms.** 30 projectile designs x 10 formations. Variants change **projectile count (1-10), pattern and launch interval**, not colour. Formation order per design: single, double helix, three-way fan, line burst, rain, ring of launchers, homing swarm, spiral volley, wide fan, skyfall cascade (col/catalog.js, `volleyCatalog`).

Each shot: charge glow at the source, flight along a curved path with a camera-facing ribbon trail and motes, contact flash, ring, shock arcs and ballistic sparks.

| ids | design | element | body |
|---|---|---|---|
| 1001-1010 | Ember Arrow | Fire | arrow |
| 1011-1020 | Volcanic Heart | Fire | molten rock |
| 1021-1030 | Tidal Lance | Water | spear jet |
| 1031-1040 | Pearl of the Deep | Water | drop |
| 1041-1050 | Breeze Blade | Air | spinning crescent |
| 1051-1060 | Call of the Gale | Air | lance |
| 1061-1070 | Mountain Fist | Earth | boulder |
| 1071-1080 | Basalt Spike | Earth | spike |
| 1081-1090 | Winter's Point | Ice | shard |
| 1091-1100 | Frostglass | Ice | spinning disc |
| 1101-1110 | Storm Needle | Lightning | needle with jagged trail |
| 1111-1120 | Lightning Core | Lightning | orb |
| 1121-1130 | Gates of Dawn | Light | swords out of floating portals |
| 1131-1140 | Zenith Star | Light | spinning star |
| 1141-1150 | Nightmare Dagger | Shadow | dagger, dark trail |
| 1151-1160 | Eye of Night | Shadow | dark core |
| 1161-1170 | Runic Disc | Arcane | spinning ring |
| 1171-1180 | Aether Bolt | Arcane | arrow or bolt |
| 1181-1190 | Forest Thorn | Nature | thorn |
| 1191-1200 | Gale Leaf | Nature | spinning winged blade |
| 1201-1210 | Golden Arsenal | Metal | swords out of portals |
| 1211-1220 | Forge Sickle | Metal | crescent |
| 1221-1230 | Comet Core | Cosmos | stone |
| 1231-1240 | Stardust | Cosmos | star |
| 1241-1250 | Swarm Sting | Poison | thorn |
| 1251-1260 | Venomous Dew | Poison | drop |
| 1261-1270 | Blood Fang | Blood | dagger |
| 1271-1280 | Scarlet Pulse | Blood | orb |
| 1281-1290 | Solar Tail | Fire | star with long ribbons |
| 1291-1300 | Zenith Gates | Arcane | lances out of portals |

**How drawn.** Real 3D missile mesh built on the CPU (col/volleyBody.js), lit in its own fragment shader (fresnel, fake studio reflections, value noise), depth-writing. Everything else is instanced quads or segmented ribbons with analytic paths (col/volleyShaders.js, col/volleyTrails.js, bal/compression.js): trajectories are Bezier or closed-form, a trail vertex samples the path at a past time. Radial halos and rings are SDF-like. Additive for glows except toon. No textures, no render target.

**Cost at LOD 0.** 7 meshes / 7 materials (missile, trail, halo, contact ring, particles, shock arcs, plus cast and puff at LOD < 2); 8 for the three sword-gate designs. A shielded salvo adds 3. **Draw count does not grow with shot count** (col/volley.js:54). Per shot: 3-4 ribbons of 86 segments (volleyTrails.js:56), up to 126 motes in cinematic (`:200`), about a dozen shock arcs. LOD >= 2: 28-segment trails, no secondary pressure draws (5-6 draws).

**Time.** One-shot, 2.6 to 4.3 s. Contact at about 70 % of each shot's local span (preset metadata 1.8 to 2.2 s for one shot), staggered by interval. `update` is pure (col/volley.js:41-55). Only external state: group.userData.setVolleyOrigins/Targets (col/volleyBatch.js:18-52), which re-anchors each shot to real muzzle and target points and recompiles the materials once on first use.

**Sliders.** count 1-24, interval 0-0.25 s, spread, lob, aimX/Y, flightSpeed, woundRadius, damagePerHit, healing; enums pattern (12), arrow head (9), payload (6), aim, cadence, shield type (bal/controls.js, bal/catalog.js, col/packs.js:90). Without a target the authored patterns use fixed stage positions (volleyShaders.js:44-101).

**Overlap.** Duplicates: Blazing Fireball, Plasma Dart, Frostcrystal Dart, Ice Lance, Runic Crystal Missiles, Spiraling Wind Spear, Afterimage Glaive, Crystal-Toothed Ice Wheel. New to us: a data-driven **salvo system** (N shots, patterns, homing, muzzle/target sockets), physical arrows and daggers, thrown boulder, poison and blood projectiles. This is the most game-ready pack of the eight.

**Picks.** See the table at the end.

---

### 2. plumes (200 presets, ids 1301-1500)

**Forms.** 25 emitters x 8 **behaviour profiles**. Profiles change motion mode, size, speed, duration and density, plus a small colour shift (footfall profiles also change soil colour) (col/plumeCatalog.js, col/plumes.js:17-22). So variants are real shape and timing variants.

Profiles: smoke = thin, spiral, pulsing, twin, dense, draft, updraft, squall. Jets and weather have parallel sets; bursts = low force, spin, second shock, twin, residue, crosswind, vertical, full force.

| ids | emitter | loop | what is seen |
|---|---|---|---|
| 1301-1308 | Foundry stack | yes | smoke out of an iron flue with soot flakes |
| 1309-1316 | Fireplace | yes | wood smoke over embers |
| 1317-1324 | Forge | yes | beating brown smoke and sparks |
| 1325-1332 | Steam locomotive | yes | puffs in piston rhythm, drifting back |
| 1333-1340 | Incense | yes | one thin curling thread |
| 1341-1348 | Smoldering ruins | yes | several dark pockets with embers |
| 1349-1356 | Forest fire | yes | wide fire front, bark and smoke |
| 1357-1364 | Volcano | yes | ash column with a swelling head |
| 1365-1372 | Lava fountain | yes | lava jets, slag, sparks |
| 1373-1380 | Magma field | yes | cracked glowing ground, droplets |
| 1381-1388 | Ashfall | yes | settling flakes in haze |
| 1389-1396 | Fumarole | yes | low sulphur gas from a fissure |
| 1397-1404 | Valley fog | yes | flat layered fog |
| 1405-1412 | Urban smog | yes | broad hanging haze |
| 1413-1420 | Sandstorm | yes | horizontal sand tongues and grit |
| 1421-1428 | Dust devil | yes | narrow helical funnel |
| 1429-1436 | Blizzard | yes | streaked powder and ice grains |
| 1437-1444 | Wall collapse | no | dust wall and falling rubble |
| 1445-1452 | Volcanic eruption | no | burst with head, bombs, gas |
| 1453-1460 | Ground impact | no | radial dust ring and rock chips |
| 1461-1468 | Avalanche | no | rolling snow front |
| 1469-1476 | Boiler rupture | no | steam burst and filings |
| 1477-1484 | Footfall | no | small kicked-up dust and grains |
| 1485-1492 | Steam jet | no | geyser column |
| 1493-1500 | Landslide | no | sliding slope of dust and stones |

**How drawn.** Instanced camera billboards. The smoke fragment shader fakes a volume: 5-octave value noise from a 256 x 256 RG `DataTexture` used as 3D noise, curl distortion, fake normal, three-slab self-shadow, dFdx/dFdy lighting (col/plumeVolume.js). Grains are velocity-stretched quads, jets are camera-facing tapered sheets, the vent is a solid procedural tube, the ground patch is a noise decal. Smoke is normal-blended without depth write; sparks additive. Instances are not depth sorted (not determined whether popping is visible).

**Cost at LOD 0.** 1-5 draws: vent (stacks only), ground, smoke, jets (hot ones), grains. 14-47 smoke quads scaled by sqrt(density) (plumePaths.js); grains 1124 atmospheric / 423 hot / 203 footfall / 287 other x density (plumeSources.js:138). One noise texture per emitter (plumes.js:29). **The real cost is fill rate**: large overlapping quads with about a dozen or more texture reads per pixel. LOD lowers counts and segments, and drops the self-shadow below detail .75.

**Time.** Loops have no contact; one-shots 1.3 to 7.6 s with a fade envelope. `update` is pure (plumes.js:45-54).

**Sliders.** density, turbulence, size, rate, wind direction/strength/gusts, duration, variant profile, three colours. No pack-specific params.

**Overlap.** Duplicates: Billowing Smoke Column, Ground-Hugging Mist, Rising Steam Jet, Dispersing Smoke Puff, Sand-Swept Vortex, Dust-Raising Shockwave, Molten Vein Fissure (partly), Thunderstorm (no). New: **footfalls**, sandstorm/blizzard/ashfall weather, forest fire, lava fountain, collapse, avalanche, landslide. Fills our environment and movement gap.

---

### 3. cataclysm (240 presets, ids 1501-1740)

**Forms.** 20 scripted set pieces x 12 elements (Fire, Ice, Lightning, Cosmos, Light, Shadow, Water, Earth, Arcane, Metal, Nature, Blood). Elements change colours **and** duration factor (0.87-1.19) **and** a secondary "reaction" layer with different geometry per element (col/cataclysm.js:98-132), so not colour only.

| ids | form | seen |
|---|---|---|
| 1501-1512 | Collision | two cracked moons crash mid-air |
| 1513-1524 | Throne | stacked sigil tiers feed a light shaft down |
| 1525-1536 | Rain | meteor chain, then one big one |
| 1537-1548 | Arsenal | 15 swords in a ring drop, then a giant one |
| 1549-1560 | Hunger | singularity with disc drawing shards, implosion |
| 1561-1572 | Eclipse | sphere covers sphere, corona rays, horizon cut |
| 1573-1584 | Gates | arc of seven portals firing into the ground |
| 1585-1596 | Spiral | double helix lifting a core |
| 1597-1608 | Crown | ring of stone spikes closing, central pyramid |
| 1609-1620 | Bastion | pillar cage bending inward |
| 1621-1632 | Cascade | seals lighting left to right with pillars |
| 1633-1644 | Hourglass | two inverting sigil discs, crystals, falling core |
| 1645-1656 | Barrage | orbiting emitter sweeping a zigzag beam |
| 1657-1668 | Braid | three spirit serpents coiling in |
| 1669-1680 | Awakening | rocks levitate then shoot upward |
| 1681-1692 | Judgment | one colossal falling sword, two strikes |
| 1693-1704 | Constellation | linked star points collapsing into a beam |
| 1705-1716 | Caldera | fissures advancing with erupting jets |
| 1717-1728 | Heart | pulsing star that goes nova |
| 1729-1740 | Apotheosis | sphere, arc of gates, spears, twin side strike |

**How drawn.** A shared kit of instanced quads: seals (procedural polar sigils), cores (fake-lit spheres), light flares, quadratic "rays" drawn as camera-facing strips (bolt, crystal, sword, flame styles), a CPU-seeded "shard rain", plus a **true ray-marched contact volume** (5-13 steps, col/spatial.js:33) and ejecta streaks. Forms 0 and 2 add instanced rough icosahedra (col/impactBodies.js). Mostly additive, no depth write. Noise texture per emitter (cataclysm.js:41).

**Cost at LOD 0.** About 7 draws, up to about 12 with rock bodies. Capacities 92 seals, 42 cores, 144 flares, 172 rays; shard rain 1670 x density in cinematic (cataclysmRays.js:130). **CPU work every frame**: the score rewrites dynamic instance buffers (cataclysmBatch.js:46). Ray march over a large screen area is the peak. LOD cuts segments, march steps and counts.

**Time.** One-shot 4.9 to 8.9 s. Main peak at .54-.70 of duration per form (col/catalog.js:64), plus extra hits (col/contacts.js, `cataclysmHits`). Pure: buffers are rebuilt from `t` (cataclysm.js:140-179); the `lastTime` check is only a same-frame skip.

**Sliders.** density, turbulence, size, rate, duration, colours, look. Nothing pack-specific.

**Overlap.** Duplicates: Meteor Strike, Colossal Doomsday Meteor, Fire God Sword Descent, Dark Gravity Sphere, Luminous Vortex Black Hole, Astral Ring Detonation, Stellar Explosion, Sacred Relic Descent. It partly covers our MISSING **Precision Sword Rain** (Arsenal: ring of 15, not 40, no seals per sword). New: rock cage, rising levitation, rock crown, caldera line, moving orbital sweep, serpent coil. Ultimates only; low priority.

---

### 4. elemental (240 presets, ids 1741-1980)

**Forms.** 24 moves x 10 **shape variants** (not elements; each move has one element). Variants: Source, Reverse, Sweep, Counter, Rise, Low Arc, Cascade, Weave, Blade, Crescendo. They change width, reach, height, handedness, path count (+1/+2/+3), duration (x0.68-1.41) and hue shift (col/elemental.js:16-24, col/catalog.js `elementalCatalog`).

| ids | move | element | loop | seen |
|---|---|---|---|---|
| 1741-1750 | Tidal Braid | Water | yes | two water tubes braiding upward |
| 1751-1760 | River Whip | Water | no | looped stream snapping forward |
| 1761-1770 | Tidal Wall | Water | no | wave surface rises, curls, breaks |
| 1771-1780 | Moonlit Pool | Water | yes | orbits round a floating drop |
| 1781-1790 | Glacier Fangs | Ice | no | water spiral and fan of ice blades |
| 1791-1800 | Breath of the Springs | Air | yes | crossing steam arcs |
| 1801-1810 | Fault Line | Earth | no | stone blocks popping up in sequence |
| 1811-1820 | Boulder Dance | Earth | yes | orbiting boulders |
| 1821-1830 | Stone Ridge | Earth | no | rows of slabs rolling forward |
| 1831-1840 | Needle Forge | Metal | yes | orbiting blade plates |
| 1841-1850 | Gale Wall | Air | yes | wall of curved wind ribbons |
| 1851-1860 | Gust Slash | Air | no | crossing air sweeps near ground |
| 1861-1870 | Pressure Pulse | Air | no | expanding compressed-air sphere |
| 1871-1880 | Throat of Fire | Fire | yes | twisting flame tunnel |
| 1881-1890 | Ember Bloom | Fire | no | flame petals opening |
| 1891-1900 | Flame Twist | Fire | yes | opposed flames tumbling through each other |
| 1901-1910 | Storm Breach | Lightning | no | branching arcs from the ground |
| 1911-1920 | Twilight Canopy | Nature | no | vines, leaves, blossoms growing |
| 1921-1930 | Night Spores | Nature | yes | drifting seeds, leaves, stems |
| 1931-1940 | Fan of Dawn | Light | no | two opening fans of light |
| 1941-1950 | Reverse Vortex | Shadow | yes | ribbons sucked into a tilted lens |
| 1951-1960 | Star Belt | Cosmos | yes | stardust orbits round a core |
| 1961-1970 | Sky Seal | Arcane | no | knots woven into a rosette |
| 1971-1980 | Airborne Frost | Ice | yes | orbiting crystals in a water ring |

**How drawn.** Swept tubes built in the vertex shader from an analytic centre line per move (col/elementalPaths.js, elementalStream.js), with 1-4 shells; water has fake refraction, absorption, fresnel and caustic noise (elementalSurfaces.js); fire a fake thick shell; rock and ice are instanced deformed prisms lit from derivative normals (elementalSolids.js); the wall is one 132 x 96 grid; some moves have a ray-marched core (4-10 steps, col/cores.js:6). All transparent, no depth write, `toneMapped:false`. 256 x 256 noise texture per emitter. No scene read.

**Cost at LOD 0.** 3-6 draws. Instances: droplets 1600-3800 x density (elementalStream.js:161), wave foam 5600 x density (elementalSolids.js:180), tubes of up to about 112 x 17 vertices per path per layer with 3-12 paths. Water and fire pixel shaders are heavy and overdraw themselves (tube shells, no depth write). Density is multiplied down in non-cinematic looks. LOD cuts rows, shells and steps.

**Time.** 1.6-11.4 s. Contacts only for moves 1, 2, 4, 6, 8, 11, 12, 16, at the fractions in col/contacts.js. Pure (elemental.js:66-72); loops restart `t` each cycle (`loopRestart`), so a visible seam at the wrap is possible (not determined).

**Sliders.** density, turbulence, size, rate, duration, wind, colours, variant.

**Overlap.** Duplicates: Breaking Tidal Surge, Leaf-Swept and Flame-Swept Vortex, Thornvine Crown (partly), Lightning Arc Burst, Ground Ice Eruption, Ice Pillar Skill, Surging Flame Tide. New: **water as a shaped, moving body** (whip, wall, braid), sequential stone eruption, orbiting debris. The water moves are the most distinctive content.

---

### 5. blade (320 presets, ids 1981-2300)

**Forms.** 32 motion scores x 10 accents (col/bladeScore.js, col/bladeCatalog.js). Accents change colour **and** geometry/timing: mirroring (accents 1,4,7,9), aspect, depth, ribbon profile, gravity, duration factor (.87-1.2), extras (tendrils, second trail, bigger rubble on accent 3, taller shards on 4, delayed second hit on 9) (col/bladeImpacts.js, bladeStrokes.js). Accent order: +0 first palette ... +9. Forms 0-15 use Iron, Gust, Ember, Quartz, Frost, Scar, Thunder, Thorn, Tide, Dusk; forms 16-31 use Crown, Lightning, Blaze, Void, Blizzard, Venom, Ritual, Grove, Torrent, Eclipse.

| ids | score | seen |
|---|---|---|
| 1981-1990 | Rock Splitter | overhead slash into ground |
| 1991-2000 | Backhand Axe | wide swing, then low return |
| 2001-2010 | Rising Cut | short parry, upward cut |
| 2011-2020 | Avalanche Hammer | two ground slams with cracks |
| 2021-2030 | Spear Wedge | three thrusts, last is big |
| 2031-2040 | Double Counter | two crossing diagonals |
| 2041-2050 | Shield Rush | curved wake then stop burst |
| 2051-2060 | Sickle Hook | hook behind, pull back |
| 2061-2070 | Vaulting Thrust | leap arc, downward stab |
| 2071-2080 | Close Quarters | four fast knife cuts and a jab |
| 2081-2090 | Guard Breaker | clash then overhead |
| 2091-2100 | Glaive Sweep | two full turns, low finisher |
| 2101-2110 | Heel Strike | ground slide into upward crescent |
| 2111-2120 | Ridge Breaker | ground scrape, rising cut |
| 2121-2130 | Arrow Volley | three falling shots |
| 2131-2140 | Chain Whip | travelling wave and snap |
| 2141-2150 | Comet Cross | three cuts, delayed blast |
| 2151-2160 | Dragon Spiral | twin helices then plunge |
| 2161-2170 | Edge of Time | draw flash then a flurry |
| 2171-2180 | Constellation Bow | bow outline, three rays |
| 2181-2190 | Zenith Strike | launcher, crossing arcs, air burst |
| 2191-2200 | Beast Claws | 3 + 3 parallel claw marks |
| 2201-2210 | Thousand Cuts Bloom | seven petal cuts collapsing |
| 2211-2220 | Horizon Piercer | coiled horizontal thrust |
| 2221-2230 | Meteor Cascade | six falling blades plus finisher |
| 2231-2240 | Soul Pressure | converging streams, hold, burst, ring |
| 2241-2250 | Moon of Souls | two crescents then a large one |
| 2251-2260 | Void Dash | zigzag of three dashes plus cut |
| 2261-2270 | Orbital Cut | two tilted rings, vertical split |
| 2271-2280 | Reaper's Mark | scythe crescent and three cuts |
| 2281-2290 | Phantom Sickle | returning crescent |
| 2291-2300 | Final Supernova | eight accelerating cuts, core explosion |

**How drawn.** Geometry is **baked on the CPU at construction**: camera-facing ribbons along authored 3D curves (expanded in the vertex shader), solid chips with analytic bounce, sprite particles (sparks, dust, flash, rings). Ribbon shading: noise wear, bright leading edge, specular filaments, four looks. Plus the ray-marched contact volume and ejecta of col/spatial.js. No depth write. Noise texture per emitter.

**Cost at LOD 0.** 5 draws / 5 materials (3 batched meshes + volume + ejecta) (blade.js:12-34). Not instanced: hundreds to low thousands of quads in a few buffers (for example about 98 x density sparks per hit, bladeImpacts.js:50). **Build cost on the CPU per spawn**, so pool per variant. LOD scales segment counts by [1,.82,.59,.405] and march steps 13 to 5.

**Time.** One-shot 1.3-3.2 s; hit times are authored normalised fractions (for example .336 of Rock Splitter) and exported by `bladeContacts`. Pure: `update` only sets a clock and wind (blade.js:63-69).

**Sliders.** density, turbulence, size, rate, duration, colours. **Important hook:** r.bladePaths (timed sampled weapon paths) rebinds cuts and hit points to a real weapon (bladeStrokes.js, `cut`, and bladeSpace.nearest).

**Overlap.** Duplicates: Gleaming Blade Trail, Azure Blade Sweep/Barrage, Thousand Slashes, Energy Sword Wave, Comic Ink Arcs. New: **weapon-specific hit packages** (axe, hammer, spear, dagger, glaive, chain, claws, heel) with cuts, sparks, rubble, cracks and timed contacts. The most valuable pack for a melee action game.

---

### 6. tracks (200 presets, ids 2301-2500)

**Forms.** 20 feet x 10 surfaces. Foot changes print shape, stride and lane; surface changes **shader behaviour and loop mode**, not just colour (col/trackShaders.js, col/tracks.js:12-34). Surface order +0..+9: Embers, Clay, Snow, Water, Runes, Venom, Blood, Shadow, Moss, Sand. Loops: +0,+2,+4,+5,+7,+8; one-shot: +1,+3,+6,+9.

Feet by id block of ten from 2301: hiking boots, bare feet, knight's boots, skeleton, horseshoe, horse hoof, deer, boar, wolf, lynx, bear, hare, crow, eagle, duck, demon hoof, dragon, troll, basilisk, salamander. All are a walking line of 8 prints that appear in turn, settle, shed particles and erode.

**How drawn.** Each print is a CPU signed-distance stencil (192 x 192 RGBA `DataTexture`: distance, pressure, gradient) built from ovals, bars and cuts (col/trackMask.js, trackForms.js). An instanced subdivided plane displaces for a shallow indentation; the fragment shader does edge lighting, erosion and the surface effect. Debris are instanced billboards spawned from mask points. Transparent, no depth write, floats at y about .03-.05 (flat ground only). No scene read.

**Cost at LOD 0.** 2 draws; 8 prints of 56 x 56 segments (about 50k triangles, tracks.js:100); about 127 x density x 8 = 1,000 debris (`:42`); one texture per emitter (`:78`), mask cached per foot on the CPU. LOD: 40, 22, then 1 segment.

**Time.** 3-7.4 s. No contact events. Pure (tracks.js:106-109, trackShaders.js:39).

**Sliders.** density, turbulence, wind, duration, colours, surface.

**Import note.** The trail is a **fixed authored path**, not driven by a character. For gameplay, keep the mask generator and shader, and feed position, heading, size and spawn time per footstep through the instance attributes.

**Overlap.** Nothing in our 100. Entirely new (footsteps, creature tracks).

---

### 7. rift (80 presets, ids 2501-2580)

**Forms.** 8 tears x 10 palettes (Andromeda, Eclipse, Orion, Solar, Frozen, Illusion, Emerald, Golden, Anomaly, Rust). Palettes change **colours only** in effect, plus +0.12 s duration each (a `detail` uniform changes star drift slightly).

| ids | form | tilt / width | loop |
|---|---|---|---|
| 2501-2510 | Spatial Rift: tear opening from below | slight tilt | no |
| 2511-2520 | Dimensional Slash: narrow diagonal cut | diagonal | no |
| 2521-2530 | Eye of the Void: horizontal eyelid | horizontal | no |
| 2531-2540 | Pulsing Scar: shuddering vertical breach | vertical | no |
| 2541-2550 | Gate to Infinity: broad standing gate | upright | yes |
| 2551-2560 | Time Fracture: twisted collapsing crack | tilted | no |
| 2561-2570 | Shadow Seam: thin seam with discharges | near vertical | yes |
| 2571-2580 | Celestial Abyss: wide chasm, rising fragments | tilted | no |

**How drawn.** One curved aperture plane with an analytic jagged boundary; inside is either a parallax star field or a procedural "other world" (shared/realm.js; the default `realm` value is 1, so presets use the other-world branch). A swept throat tube and flanges give depth, ribbon curtains fold in front, floor spill decal, two shard clouds (col/rift.js, riftSurfaces.js, threshold.js). Noise texture per emitter. **No render target or background read by default.** Optional `view` argument samples a rendered second scene in screen space (rift.js:25,113); used only by the game mode (survival/passageRift.js:48). It is a portal window, not a refraction of the scene behind.

**Cost at LOD 0.** 7 draws; shards 1250 + 74 x density (rift.js:58); 16 curtain strips of about 6 x 112 (riftSurfaces.js:127); throat 152 x 30; aperture pixel shader does multi-octave noise plus the realm (heavy on a large screen area). LOD lowers everything (12/8/6 curtains, fewer octaves).

**Time.** 3.1-8 s; two forms loop. Contacts only forms 1, 3, 5, 7. Pure (rift.js:107-124); in `view` mode opening comes from the caller.

**Sliders.** realm (void / ringed planet / sunken city / event horizon), depth, aperture (core/controls.js:24-25), turbulence, density, colours.

**Overlap.** Heavy: Gate of Astral Tracery, Rift-Shattering Slashes, Riftblade Sweep and Trail (ours actually bend the background; these do not), black holes. New: procedural world behind the tear, and the live-view portal. Marginal import.

---

### 8. empower (120 presets, ids 2581-2700)

**Forms.** 15 buffs x 8 materials (Light, Fire, Ice, Nature, Arcane, Blood, Lightning, Cosmos). Materials change colours, clock speed (.63-1.58), duration and a small shape tweak for three of them (col/empowerRibbons.js, col/empower.js).

| ids | buff | loop | seen |
|---|---|---|---|
| 2581-2588 | Blessing | yes | three halos, falling sparks |
| 2589-2596 | Battle rage | no | rising energy claws |
| 2597-2604 | Haste | yes | speed bands round the legs |
| 2605-2612 | Sacred seal | no | upright rune seal and wave |
| 2613-2620 | Regeneration | yes | translucent petals and health signs |
| 2621-2628 | Weapon infusion | no | solid floating sword with coils |
| 2629-2636 | Enchanted armor | yes | hex-plate sphere and rings |
| 2637-2644 | Power orb | yes | turbulent orb and orbit rings |
| 2645-2652 | Ascension | no | feathered wings unfurling |
| 2653-2660 | Giant strength | no | crown of crystals from the floor |
| 2661-2668 | Resistance | yes | ring of floating shields |
| 2669-2676 | Shadow step | yes | double helix bands |
| 2677-2684 | Hawk sight | no | large magic eye with iris |
| 2685-2692 | Focus | yes | concentric diamond mandala |
| 2693-2700 | Life steal | no | veins of essence flowing inward |

**How drawn.** Floor seal (polar SDF decal), "sculpted" instanced parametric surfaces with fresnel and anisotropic highlights (col/reliquary.js), camera-facing ribbons along per-form curves, optional shader sphere, the sword mesh (col/relic.js), soft light sheets and streak particles. Procedural hash noise only: **no textures, no render target**. Ribbons and particles additive (except toon and wings); shells write depth.

**Cost at LOD 0.** 5-7 draws; 386 or 638 particles x density x look factor (empowerLight.js:45); 3-58 ribbons x about 124 segments (empowerRibbons.js:176); 2-28 sculpted copies. **Lightest and simplest heavy-collection pack.** LOD scales segments by [1,.84,.59,.41] (reliquary.js:192 uses [1,.77,.55,.39]) and particle density.

**Time.** 2.1-6.7 s. No contacts; one-shot buffs peak around progress .33 (empower.js:45). Pure (empower.js:38-49); looped buffs have gain 1 and periodic pulses, so they can be held for any duration.

**Sliders.** density, turbulence, size, duration, loop, colours.

**Overlap.** Duplicates: Healing Sigil, Verdant Restoration, Vitality Blossom, Aegis Weave, Runic Mesh Barrier, Dark Energy Siphon (partly). New: **character-attached buff auras** (rage, haste, ascension wings, giant, focus, hawk eye, weapon infusion, debuff shields). We have essentially none of these.

---

### 9. Names or designs that may evoke known franchises

My judgement of resemblance from names and code, not proof of copying. Rename and restyle if in doubt.

| item | resemblance |
|---|---|
| volley Gates of Dawn, Golden Arsenal, Zenith Gates (1121-, 1201-, 1291-); cataclysm Gates, Arsenal | swords launched from golden portals is strongly associated with the Fate series |
| blade "Spirit Arts" (2231-2300), notably Soul Pressure, Moon of Souls, Phantom Sickle, the black-and-crimson Eclipse accent | spirit-pressure and black-red crescent language reads like Bleach |
| blade Thousand Cuts Bloom (2201) | petal-blade idea also associated with Bleach |
| blade Edge of Time (2161) | sheathe-then-delayed-flurry is associated with Devil May Cry's judgment cut |
| pack label "Elemental Control" and the water whip / wall moves | bending style as in Avatar: The Last Airbender |
| Dimensional Slash, Void Dash, Dragon Spiral | generic |

No franchise character or trademarked name was seen in the preset names of these eight packs.

---

### 10. Picks

| id | preset | pack | gap it fills |
|---|---|---|---|
| 1001 | Ember Arrow x1 | volley | basic physical arrow with trail and hit |
| 1003 | Ember Arrow x3 | volley | multishot fan using the salvo system |
| 1061 | Mountain Fist x1 | volley | thrown boulder, heavy projectile |
| 1041 | Breeze Blade x1 | volley | thrown spinning wind blade |
| 1101 | Storm Needle x1 | volley | fast lightning projectile |
| 1141 | Nightmare Dagger x1 | volley | thrown dagger, shadow school |
| 1477 | Footfall, dry earth | plumes | footstep dust |
| 1481 | Footfall, gravel | plumes | second ground type |
| 1453 | Ground impact, low force | plumes | landing and body-slam dust |
| 1437 | Wall collapse, low force | plumes | destruction |
| 1421 | Dust devil, thin wisp | plumes | ambient wind (skip if ours suffices) |
| 1429 | Blizzard, light veil | plumes | weather |
| 1413 | Sandstorm, light veil | plumes | weather |
| 1537 | Arsenal of Ashes | cataclysm | partial answer to Precision Sword Rain |
| 1597 | Crown of Ashes | cataclysm | closing stone-spike ultimate |
| 1669 | Awakening of Ashes | cataclysm | levitating debris burst |
| 1705 | Caldera of Ashes | cataclysm | advancing eruption line |
| 1609 | Bastion of Ashes | cataclysm | cage / trap ultimate |
| 1645 | Barrage of Ashes | cataclysm | sweeping orbital beam |
| 1751 | River Whip, Source | elemental | water melee |
| 1761 | Tidal Wall, Source | elemental | water defence |
| 1801 | Fault Line, Source | elemental | sequential ground attack |
| 1821 | Stone Ridge, Source | elemental | forward earth wave |
| 1861 | Pressure Pulse, Source | elemental | air knockback |
| 1881 | Ember Bloom, Source | elemental | fire bloom; nearest thing to Rainbow Flame, not a match |
| 1901 | Storm Breach, Source | elemental | ground lightning |
| 1981 | Rock Splitter, Iron | blade | heavy overhead hit |
| 1991 | Backhand Axe, Iron | blade | horizontal two-hit swing |
| 2001 | Rising Cut, Iron | blade | launcher |
| 2014 | Avalanche Hammer, Quartz | blade | hammer slam with rubble |
| 2021 | Spear Wedge, Iron | blade | thrust combo |
| 2041 | Shield Rush, Iron | blade | shield charge |
| 2071 | Close Quarters, Iron | blade | dagger flurry |
| 2091 | Glaive Sweep, Iron | blade | polearm spin |
| 2192 | Beast Claws, Lightning | blade | claw attacks for monsters |
| 2302 | Hiking boots, Clay | tracks | mud footprint |
| 2303 | Hiking boots, Snow | tracks | snow footprint |
| 2304 | Hiking boots, Water | tracks | wet steps |
| 2307 | Hiking boots, Blood | tracks | bloody steps |
| 2310 | Hiking boots, Sand | tracks | sand steps |
| 2382 | Wolf tracks, Clay | tracks | beast tracks |
| 2461 | Dragon tracks, Embers | tracks | boss tracks, burning |
| 2541 | Gate to Infinity, Andromeda | rift | standing portal with a world inside |
| 2571 | Celestial Abyss, Andromeda | rift | boss arrival chasm |
| 2551 | Time Fracture, Andromeda | rift | time-skill accent |
| 2561 | Shadow Seam, Andromeda | rift | small looping spawn crack |
| 2531 | Pulsing Scar, Andromeda | rift | unstable weak point |
| 2512 | Dimensional Slash, Eclipse | rift | cut-the-air finisher |
| 2589 | Battle rage, amber | empower | attack buff |
| 2597 | Haste, amber | empower | speed buff |
| 2616 | Regeneration, jade | empower | heal over time on a body |
| 2625 | Weapon infusion, amethyst | empower | weapon enchant |
| 2631 | Enchanted armor, frost | empower | defence buff |
| 2637 | Power orb, amber | empower | charge-up |
| 2645 | Ascension, amber | empower | level-up / awakening |
| 2676 | Shadow step, eclipse | empower | evasion buff |
| 2698 | Life steal, crimson | empower | lifesteal feedback |

**Suggested order:** blade, then tracks, volley (system), footfall and impact plumes, empower, elemental water and earth, then cataclysm; rift last (and only 2-3 of them). All picks are recolourable through three colour uniforms.

### Not determined

Visual quality, real frame times, loop seams, sorting artefacts, r180/r187 runtime behaviour: none could be checked without running the code.

## Packs 2701 to 3500

Root: eteru-src/repo/src (all paths below are relative to it). Nothing was executed, so every visual statement comes from reading code. Frame cost, look and r180 behaviour are unverified. Three.js in the repo is 0.187.0 (../package.json:26). "s" in the tables is duration in seconds, `*` marks a loop. "gist" is a short label derived by script from beat or builder names, not the authors' description.

### Common to all eight packs

Evidence (file:line): engine/engine.js:89,97-104 (soft particles, clock); engine/particleDepth.js:73-76 (depth copy target); core/material.js:8-16 (cache, colorspace).

- Contract: `(group, recipe) => update(t, wx, wz)`. Recipe fields read: `id, seed, colors[3], duration, loop, lod 0-3, style (cinematic|natural|stylized|toon), quality, density, turbulence` (vault also `variant, reliquaryMode, contacts`; others their own cue string). Pass `seed`: several packs use r.seed with no fallback (shared/sculpt.js:23, shared/forceScore consumer shared/frontier.js lcg(r.seed)).
- Materials are `ShaderMaterial` from core/material.js `fxMaterial` (cache of 1536 programs, `colorspace_fragment` injected). No scene lights: all lighting is faked in the shaders. No textures, canvases, render targets or scene/depth reads inside these eight packs (grep for RenderTarget, DataTexture, CanvasTexture over them found none).
- Engine-level, not pack-level: engine/engine.js (createEmitter) calls `installSoftParticles`, which patches transparent billboard materials to fade against a copy of scene depth (engine/particleDepth.js: `copyTextureToTexture`, `initRenderTarget`, a `DepthTexture` target). Optional; drop it on import unless wanted. Shared layers registered by other packs are also applied there.
- Engine sliders that apply to all: `size, girth, stretch, height, rate, energy` are group transform or clock (engine/engine.js setTransform/update); `density, turbulence` reach the renderer; `colors` (3 stops) recolour everything; `seed` other than `id` rescales density/turbulence (engine/variation.js).
- Time purity: a grep for Math.random, Date.now, performance.now over the eight packs and their shared helpers found nothing. Randomness is seeded at build time (core/rng.js) or hashed from index. All eight `update` functions are pure functions of `t` (and wind, which `windAt` also derives from `t`). No delta stepping or accumulated simulation state.
- Loop caveat: several loop presets feed raw seconds into noise or drift terms (biome `seconds`, celestia/grimoire `clock`), so they are pure but not guaranteed seamless at the period. Only vault declares `loopRestart` (packs/vault/runtime.js:6).
- r180 vs r187: APIs seen are `ShaderMaterial`, `InstancedBufferGeometry`, `InstancedMesh`, addUpdateRange/updateRanges/clearUpdateRanges, `forceSinglePass`, onBeforeCompile/customProgramCacheKey, fwidth/dFdx, `#include <colorspace_fragment>`. All exist in r180 to my knowledge; none looks r181+ only. Not verified by compiling. shared/sculpt.js (batch.add) pushes its own object into instanceMatrix.updateRanges and mutates it, which is the one thing I would test. Everything assumes `WebGLRenderer`.

### 1. vault (Relic Vault, 2701-2800)

#### What it is
Mostly 100 separately authored designs: one scene function per variant (95 functions in relics/mechanisms/arsenal/omens/monuments.js, merged by packs/vault/variants.js), plus 4 sculpted "reliquaries" (variants 10, 31, 60, 77; reliquary.js) and 1 hero, "King's Prism" (variant 32; royalPrism.js with its own geometry and shaders). Each scene composes shared primitives by direct function calls (not a string recipe). Per-preset pivot time and 4 beat titles are in score.js.

| builder | what is seen and how it moves |
|---|---|
| stroke, line, arc, flare, gem | camera-facing glowing filaments, circle arcs, star flares, jewel with rays; rebuilt each frame |
| tube, solid, spike, tri | faceted tapered prisms and raw triangles for hard bodies |
| rail, hoop, ribbon | swept tube along a path, ring, twisting edged ribbon that travels with the leading object |
| leaf, feather, bloom | bevelled blade/leaf, barbed feather, opening multi-petal flower |
| plate, crystal, column, pin, star, ring, pedestal | chamfered slab, bipyramid gem, fluted pillar, jewel pin, five-leaf star, rune ring, base |
| sword, anchor, tablet | detailed longsword with fuller and guard, anchor, split stone tablet |
| seal, gear, chain, bolt, eye, crown, hammer, timepiece, curtain | magic circle, toothed wheel, sagging link chain, jagged lightning, blinking eye, crown, forging hammer, clock, wavy drape |
| pulse (recoil) | at the pivot: flash, two cross strokes, 15-31 ballistic splinters shaped by impact type, 5 ripple arcs (response.js:61-95) |
| globe, corona | noise-shaded sphere (pearl, moon, star) with halo |
| reliquary goblet / balance | lathe-built chalice or scales with coins, liquid streams, instanced droplets |

#### How it is drawn
- CPU-built geometry: two preallocated dynamic buffers rewritten every frame (surfaces.js, `upload`): line strips (screen-space widened) and flat triangles. Extra passes: procedural ground disc `wake` (12x12 plane, response.js), planar projected shadow reusing the relief buffer (surfaces.js, lod<2), GPU sparks as instanced quads, optional globe and halo.
- Shaders (surfaceShaders.js): derivative normals, fake sky reflection and rim, engraving bands, toon quantising. Lines are additive; relief is normal blending and is the only surface pass that writes depth (`depthWrite: order===5`, so also the globe).
- King's Prism: analytic ray tracing inside a 10-sided bicone with up to 3 bounces and three-wavelength sampling in the fragment shader (prismShaders.js `tracing`), plus blades, light sheets, beam, aperture haze, floor ring, dust.
- A canvas-2D fallback exists (projection.js, royalPrismFlat.js); not needed.

#### Cost at LOD 0
- Draws: 5 typical (wake, filigree, relief, shadow, sparks); 6 with globe (34, 70, 71, 75, 78, 97), 7 for the moon (72); about 12 for King's Prism; for the four reliquaries, tens of separate meshes and instanced batches (reliquary.js); the exact number is not determined.
- Capacity: 8,704 line points (2 verts each) and 45,312 triangle vertices (65,536 for Gale Whip) (surfaces.js, `capacity`, `triCap`). Sparks: 418 cinematic, 243 stylized, 117 toon.
- The main cost is CPU: JS rebuilds all geometry, allocating small arrays per point, and re-uploads it every `update`. This is the heaviest pack per instance for an action game. Fine for one hero effect, poor for many at once.
- LOD: smaller buffers, `steps` 52/38/26/18, lod>=2 drops shadow and thins leaf/rail samples; prism dust 1250/919/566/324 and one refraction bounce.

#### Time
- Pure. 89 one-shot, 11 loop; 3.1-7.2 s. h = time/duration clamped or wrapped (index.js, update).
- Contact = `pivot` fraction from score.js; 51 variants list an impact type (`vaultHits`, contacts.js); loops give none. King's Prism: impact 1.26 s and blast 3.9 s on a 5.2 s base (catalog.js, contacts).
- Seeds other than `id` rotate the group and bias approach/release speed but keep the contact time.

#### Sliders
density (sparks), turbulence (shader noise), seed (yaw and timing bias), 3 colours, duration (scales cleanly).

#### Overlap and novelty
Overlaps our prism-guard/prism-parry, sacred-relic-descent, fire-god-sword, golden-chain-rain, spell indicators (ground seals). Ours lack: mechanical objects (clock, gears, bell, scales, hourglass, key and lock, forge hammer), weapon props (whip, bow, axe, buckler, daggers, scythe), relic-style buff/seal moments.

#### Picks
| id | name | why | gap |
|---|---|---|---|
| 2733 | King's Prism | only true hero shader: beam, prism, six blades, blast; two timed contacts | refraction ultimate |
| 2741 | Phantom Forge | hammer strike raises a sword, clear contact | weapon enhance/forge |
| 2749 | Gale Whip | whip with travelling bend and discharge | whip attack |
| 2704 | Lightning Catcher | anchor draws a strike down a chain | anchor/chain conduit |
| 2701 | Crown of the Oath | crown rises from a chain over a seal | oath/buff coronation |

Verdict: cherry-pick only; budget for the CPU rebuild.

#### Franchise resemblance
None evident. Names are generic fantasy.

Evidence (file:line): packs/vault/index.js:52-69 (time, writer begin/finish); packs/vault/surfaces.js:22-23 (depthWrite, blending), `:31-34` (capacities), `:50-57` (sparks, globe, halo); packs/vault/contacts.js:8 (loops give none); packs/vault/runtime.js:6 (loopRestart).

#### All 100

| id | name | element | s | builders / cue chain | gist |
|---|---|---|---|---|---|
| 2701 | Crown of the Oath | Light | 4.7 | pulse crystal seal chain crown | crown rise, then points fold |
| 2702 | Crossed Fetters | Metal | 3.9 | pulse hoop crystal seal chain | tension, then seal lock |
| 2703 | Truce Knot | Blood | 4.4 | flare pulse crystal ribbon seal | knot, then thread break |
| 2704 | Lightning Catcher | Lightning | 3.6 | ring anchor pulse chain bolt | charge, then lightning |
| 2705 | Price of Freedom | Shadow | 5.3 | pulse plate hoop crystal ribbon chain | first lock, then second lock |
| 2706 | Tide Hunter | Water | 4.6 | pulse leaf ribbon chain | cast, then hook set |
| 2707 | Verdant Yoke | Nature | 5.4 | ring pulse rail leaf bloom chain | vine climb, then bloom |
| 2708 | Exile Crossing | Shadow | 6.2* | stroke flare pin plate crystal ribbon column chain | crossing, then far bank |
| 2709 | Thread of Fate | Arcane | 4.9 | stroke pulse hoop leaf ribbon | stitching, then cut |
| 2710 | Venom Link | Poison | 4.3 | stroke pin pulse rail leaf | venom run, then jaw snap |
| 2711 | Dawn Chalice | Light | 5.6 | reliquary goblet | filling, then overflow |
| 2712 | Atlas of Night | Cosmos | 5.9 | line tablet pin pulse plate hoop ribbon seal | pages open, then constellation |
| 2713 | Reliquary Heart | Arcane | 5.1 | stroke flare pulse rail plate leaf crystal | first beat, then second beat |
| 2714 | Wind Lantern | Air | 5.8* | line arc flare gem rail hoop crystal ribbon chain | right swing, then crossing |
| 2715 | Mirror of Silence | Ice | 4.8 | line tri sword pulse hoop crystal | blade advance, then shatter |
| 2716 | Oracle Breath | Arcane | 6.1 | tube pedestal pulse hoop ribbon eye | smoke, then lids open |
| 2717 | Victor’s Torch | Fire | 3.7 | arc tube pulse ribbon | ignition, then fire circle |
| 2718 | Bell of Reprisal | Metal | 5.2 | arc gem tube pulse hoop leaf | backswing, then strike |
| 2719 | Usurper’s Stamp | Blood | 4.3 | tube pedestal pulse plate hoop seal gear | descent, then stamp |
| 2720 | Rebirth Seed | Nature | 5.7 | pulse rail leaf crystal bloom | root split, then branches |
| 2721 | Imperial Clock | Light | 6.1* | arc leaf seal gear timepiece | quarter turn, then noon |
| 2722 | Inverted Hourglass | Earth | 5.4 | tube pin pulse plate | inversion, then turnover |
| 2723 | Stolen Seconds | Arcane | 4.2 | gem pulse plate hoop leaf crystal ribbon | hand sweep, then escape |
| 2724 | Frozen Hour | Ice | 5.2 | line arc pulse crystal timepiece | suspension, then release |
| 2725 | Fragile Equilibrium | Cosmos | 6.6* | line flare tube plate hoop crystal ribbon | fanning, then crossing |
| 2726 | Echo of a Cut | Shadow | 4.1 | flare sword pulse ribbon | cut, then reversal |
| 2727 | Recoil Spark | Lightning | 3.5 | pin pulse leaf ribbon bolt timepiece | charge, then arc transfer |
| 2728 | Eternal Ratchet | Metal | 5.9* | line flare pin plate leaf gear chain | index, then pawl strike |
| 2729 | Memory Replay | Arcane | 4.6 | arc hoop crystal ribbon seal chain | past poses, then crossing |
| 2730 | Meridian | Air | 4.8 | line flare gem pedestal pulse leaf ribbon seal | scan, then zenith |
| 2731 | Vault Lock | Light | 5.6 | line pulse plate hoop leaf gear | insertion, then turn |
| 2732 | Tribute | Light | 4.2 | reliquary balance (tribute) | coin flight, then balance tips |
| 2733 | King’s Prism | Arcane | 5.2 | royalPrism (own geometry + 7 shaders) | contact, then prism |
| 2734 | Treasure from Ash | Blood | 4.1 | pulse plate crystal ribbon gear | latch, then lid release |
| 2735 | Pearl of the Deep | Water | 6.8* | flare globe hoop leaf ribbon | rising jet, then pearl crest |
| 2736 | Conductor’s Arch | Lightning | 3.7 | pulse rail crystal column bolt | conduction, then discharge |
| 2737 | Stone Curtain | Shadow | 5.8 | line pulse plate crystal ribbon | separation, then breach |
| 2738 | Mint Surge | Fire | 4.6 | arc tube pulse crystal hammer | compression, then strike |
| 2739 | Horn of Plenty | Nature | 4.9 | flare gem pulse rail hoop leaf ribbon | pour, then seed fall |
| 2740 | Frost Casket | Ice | 5.1 | pin plate leaf crystal ribbon | hinges, then ice steps |
| 2741 | Phantom Forge | Metal | 3.5 | sword pedestal pulse plate leaf ribbon hammer | downstroke, then contact |
| 2742 | Comet Edge | Fire | 3.1 | gem tube pulse rail leaf ribbon | descent, then ground strike |
| 2743 | Bow of Seven Winds | Air | 3.8 | line gem tube pulse rail leaf crystal ribbon | draw, then arrow strike |
| 2744 | Oath Lance | Blood | 3.4 | tube ring pulse rail leaf | lunge, then piercing |
| 2745 | Eclipse Buckler | Cosmos | 4.3 | line arc pulse ribbon seal gear | incident ray, then deflection |
| 2746 | Trial of Steel | Light | 4.6 | sword pulse hoop crystal ribbon | turn, then cleave |
| 2747 | Scythe of Oblivion | Shadow | 3.9 | tube pulse rail leaf ribbon curtain | sickle sweep, then cut |
| 2748 | Abyssal Trident | Water | 4.1 | tube pulse hoop leaf ribbon | trident rise, then surface break |
| 2749 | Gale Whip | Lightning | 3.2 | pulse rail hoop bolt | travelling bend, then crack |
| 2750 | Parting Daggers | Arcane | 4.4 | sword pulse ribbon | approach, then hilt lock |
| 2751 | Bastion Maze | Earth | 5.6 | flare pulse plate crystal ribbon column | sliding walls, then path opens |
| 2752 | Triangular Snare | Arcane | 4.9 | pulse hoop crystal ribbon chain | draw in, then snare lock |
| 2753 | Gate Beneath the Wave | Water | 5.3 | ring pin pulse crystal ribbon | pillars rise, then crests meet |
| 2754 | Gallery of Mirrors | Ice | 5.2 | line flare gem tri pin hoop column | first pass, then reflection |
| 2755 | Induction Cage | Lightning | 4.7 | pulse hoop crystal column bolt | compression, then arc capture |
| 2756 | Temple Roots | Nature | 6.2* | rail leaf bloom column | ascent, then canopy |
| 2757 | Shadow Causeway | Shadow | 5.2 | flare pin plate ribbon column | slabs rise, then crossing |
| 2758 | Iron Portcullis | Fire | 4.7 | tube pulse plate leaf crystal column | free fall, then impact |
| 2759 | Stairway of Wind | Air | 5.8 | plate crystal ribbon | lift, then spiral |
| 2760 | Tower of Spheres | Cosmos | 6.1* | gem hoop ribbon column | rise, then crest |
| 2761 | Scales of Judgment | Light | 5.7 | reliquary balance (scales) | dark stone, then light prevails |
| 2762 | Mark of Rebellion | Blood | 3.8 | line arc star pulse hoop crystal ribbon | stroke, then cancellation |
| 2763 | Quill of Truth | Air | 4.3 | stroke gem tube pulse plate leaf | first stroke, then signature |
| 2764 | Warden’s Laurel | Nature | 5.4 | gem star pulse rail leaf crystal | leaf growth, then laurels meet |
| 2765 | Seven Seals | Metal | 4.5 | arc flare star pulse hoop crystal seal | disc flight, then final lock |
| 2766 | Broken Covenant | Shadow | 4.4 | line tablet pulse crystal bolt | crack, then split |
| 2767 | Ray of Mercy | Light | 5.1 | line pulse crystal ribbon seal | focus, then single ray |
| 2768 | Runic Accord | Arcane | 5.6 | line gem pulse plate ribbon seal | inward flow, then accord |
| 2769 | Crystal Arbiter | Arcane | 5.7* | gem hoop leaf crystal eye | look right, then blink |
| 2770 | Law of Weight | Earth | 4.2 | line ring pulse plate crystal seal gear | falling stones, then lever |
| 2771 | Armillary Sphere | Cosmos | 6.5* | flare tube globe star hoop crystal ribbon | orbit, then alignment |
| 2772 | Rising Sun | Light | 5.6 | gem globe pulse hoop leaf ribbon | sunrise, then horizon |
| 2773 | Moon of Dusk | Blood | 5.3 | corona stroke arc flare globe ribbon | occultation, then crescent |
| 2774 | Starfall Thunder | Lightning | 4.1 | line flare star pulse bolt | arrowhead, then thunder |
| 2775 | Cold Conjunction | Ice | 4.8 | line pulse crystal ribbon | orbit, then collision |
| 2776 | Tidal Dance | Water | 6.4* | globe anchor ribbon | flood, then high tide |
| 2777 | Sky Sail | Air | 5.2 | stroke rail column quad | gust, then full sail |
| 2778 | Chalice Star | Arcane | 4.5 | reliquary goblet+star | cup fills, then five points |
| 2779 | Meteor Heart | Fire | 4.3 | flare globe pulse crystal ribbon | shell loss, then impact |
| 2780 | Heaven’s Rim | Light | 6.2 | line gem pulse hoop crystal gear | slide, then axis lock |
| 2781 | Earthen Fangs | Poison | 4.5 | spike pulse leaf crystal ribbon | fangs rise, then bite |
| 2782 | Northern Rampart | Ice | 4.3 | tube pulse leaf crystal ribbon | crystals, then wall joins |
| 2783 | Scarlet Web | Blood | 4.2 | stroke line flare pulse rail crystal | falling drop, then capture |
| 2784 | Smith’s Clamp | Metal | 3.6 | tube pedestal pulse plate leaf gear | closing jaws, then clamp |
| 2785 | Lens Trap | Arcane | 5.6 | line flare tri pulse hoop crystal | track, then focus |
| 2786 | Ember Fault | Fire | 4.1 | stroke line pulse crystal ribbon | fracture, then venting |
| 2787 | Thorn Buds | Nature | 4.8 | spike pulse leaf bloom | thorn cage, then open petals |
| 2788 | Prison Shadow | Shadow | 5.1 | tube pulse crystal ribbon seal | contraction, then seal |
| 2789 | Gust Rings | Air | 5.7 | arc pin pulse ribbon | vents, then turn |
| 2790 | Abyssal Sink | Water | 5.4 | stroke gem ring anchor pulse ribbon | descent, then submersion |
| 2791 | Throne of Radiance | Light | 6.9 | pedestal pulse plate leaf column crown | pillars, then throne |
| 2792 | Storm Muster | Lightning | 5.8 | pulse column bolt curtain | wind, then lightning |
| 2793 | Nebular Edge | Cosmos | 6.8 | line sword pulse crystal ribbon | draw in, then blade charge |
| 2794 | Night Diadem | Shadow | 5.7 | pulse hoop leaf crystal eye | crystal crown, then awakening |
| 2795 | Contract Rose | Arcane | 6.2 | pulse leaf bloom seal | petals, then rose opens |
| 2796 | Pillar of Ages | Earth | 6.8 | line arc gem tube pulse hoop | tiers rise, then monument |
| 2797 | Wings of Return | Air | 5.3 | feather stroke pin pulse rail hoop leaf crystal ribbon | rings split, then wings spread |
| 2798 | Eternal Crucible | Fire | 5.6 | globe pedestal pulse ribbon crown hammer | hammer swing, then forge |
| 2799 | Cathedral of Light | Arcane | 6.4 | stroke line pulse rail crystal ribbon column seal | arches, then keystone |
| 2800 | Final Investiture | Light | 7.2 | line sword pulse ribbon column seal crown curtain | sword turn, then investiture |

### 2. spirit (Spirit Arts, 2801-2900)

#### What it is
A string recipe: each row is a timed list of gestures (`38reed-25` = onset, gesture, roll) interpreted by shared/spirit/gestures.js; 5 presets (ids 2802, 2825, 2841, 2873, 2892) add a bespoke motif (packs/spirit/motifs.js). About 85 gesture words.

| gesture family (function) | words | seen / motion |
|---|---|---|
| sweeps | arc scoop hook bell | wide brush crescent with 3 thin companions |
| slashes | line slice dart fall reed | straight cut, horizontal or vertical, with stray hairs |
| crosscuts | twin cross fork | two mirrored strokes meeting |
| seals | tri square polygon seal | nested polygons, seal with ticks |
| shoal / box | shoal box | six parallel wavy strokes / wire cube |
| ground | floor pool waves press lift roar invert | stacked ground or tilted rings, falling, rising or contracting |
| gates | dome ribs gate bars veil arcane | dome meridians, rib pairs, torii-like frame, bars, hanging curtain |
| orbs | clock halo eye mirror orb hole palm | ring discs, wire sphere, dark hole, palm blast |
| spirals | hour helix knot lasso drain spiral braid | parametric coils |
| pages | chain lock script pages quill brush | links, padlock, glyph marks, sheets, feather, ink swash |
| flowers | lotus flake wreath wings thorn crown spires | petals, snowflake, wings, spikes |
| rays | fan needles sun flare glint spray shards swarm sky | radial lines, bursts, particle swarms, star field |
| lightning | web bolt quake scar zig | random-walk polylines, web |
| weather | mist plume flame jet foam rain wisp wave gust | puffs, columns, rain lines, waves |
| projectiles | comet droplet arrow | falling head with trail, drawn bow and arrow |

#### How it is drawn
Gestures are tessellated once into two merged static buffers: ribbons (camera-facing, grown tip to tail in the vertex shader) and spark quads shaped in the fragment shader (streak, ember, triangle leaf, smoke puff, tear, dark core, flare) (shared/spirit/shaders.js, brush.js). Procedural ink noise, fibres, toon path. Normal alpha blending, no depth write. Motif "seven shores" adds a heptagonal water prism with swirling liquid and foam (motifs.js:8-112).

#### Cost
2 draws (3 for seven shores) (shared/spirit.js, `draw`). No instancing; vertex counts depend on the gesture list (strokes up to 91 segments; emission scales with density): not determined exactly, order of thousands to low tens of thousands. LOD: segment budget 1/.82/.59/.39; lod>=2 uses the plain ink shader. CPU cost per frame is three uniforms. Cheap.

#### Time
Pure (shared/spirit.js update: age = time/duration). All 100 one-shot, 1.7-6.05 s. Contacts are derived from the same gesture windows with per-gesture delays (shared/spiritContacts.js); gestures not in its table (seals, rings, weather) give none.

#### Sliders
density (particles), turbulence (stroke wobble), seed, colours, duration.

#### Overlap and novelty
Overlaps comic-ink-arcs, weapon-smear, azure-sweep, thousand-slashes, spiral-gale. Ours lack: calligraphic ink language, multi-stage sword choreography, water prison, cage/lock/chain disable effects, palm strikes.

#### Picks
| id | name | why | gap |
|---|---|---|---|
| 2802 | Breath Edge | motif: wind-drawn flat slash with two gusts | ink wind slash (rename) |
| 2825 | Seal of Seven Shores | motif with its own water shader | water prison |
| 2873 | Mist Blade | motif: broad mist sweeps and falling blade | mist sword art |
| 2806 | Comet Scar | comet, quake, plume, reverse scoop | charged slam combo |
| 2810 | Edge Skip | short zigzag and dart, 1.9 s | fast dash-slash |

#### Franchise resemblance
The catalog declares `inspiration:'Spirit Blades'` (packs/spirit/catalog.js:126, also in packs/spirit/pack.js:5), and motif ids read like anime sword forms (catalog.js:118): `breath-edge`, `mist-blade`, `blooming-blades`, `burial-of-the-sun`. These evoke Demon Slayer breathing styles (breath, mist, sun) and, for blooming blades and the water prison, Bleach/Naruto moves. That is my judgement; no franchise is named in the files. Rename and check the look side by side before shipping.

Evidence (file:line): shared/spirit.js:45 (material state), `:60-62` (uniforms, LOD budget), `:70-75` (2 draws, age); packs/spirit/motifs.js:81 (extra mesh); shared/spiritContacts.js:9,21.

#### All 100

| id | name | element | s | builders / cue chain | gist |
|---|---|---|---|---|---|
| 2801 | Lacquered Dusk | Shadow | 2.85 | brush scoop arc scar spray | brush opens, spray closes |
| 2802 | Breath Edge | Air | 2.12 | drain slice wave wisp + motif:breath-edge | drain opens, wisp closes |
| 2803 | Return Angle | Metal | 2.48 | zig tri dart shards | zig opens, shards closes |
| 2804 | Broken Pendulum | Light | 2.9 | bell fall reed flare | bell opens, flare closes |
| 2805 | Single Stroke Seal | Light | 1.97 | square glint slice fork | square opens, fork closes |
| 2806 | Comet Scar | Fire | 3.6 | comet quake plume scoop spray | comet opens, spray closes |
| 2807 | Mirror Split | Ice | 2.72 | mirror twin web shards | mirror opens, shards closes |
| 2808 | Whispering Sickle | Arcane | 2.35 | wisp hook arc glint | wisp opens, glint closes |
| 2809 | Halved Horizon | Blood | 2.95 | line fall fork quake gust | line opens, gust closes |
| 2810 | Edge Skip | Lightning | 1.88 | zig twin dart drain | zig opens, drain closes |
| 2811 | Weight of Silence | Earth | 3.55 | crown press floor spires plume | crown opens, plume closes |
| 2812 | Empty Bell | Light | 4.12 | dome bell waves roar mist | dome opens, mist closes |
| 2813 | Breaking Point | Arcane | 2.82 | drain orb glint needles floor | drain opens, floor closes |
| 2814 | Storm Threshold | Lightning | 3.17 | floor bolt quake plume chain | floor opens, chain closes |
| 2815 | Vacuum Crown | Shadow | 3.35 | crown drain invert hole | crown opens, hole closes |
| 2816 | Giant Exhalation | Air | 3.87 | ribs mist gust wave | ribs opens, wave closes |
| 2817 | Still Heart | Blood | 3.04 | eye waves orb palm floor | eye opens, floor closes |
| 2818 | Pressure Drop | Water | 2.95 | droplet floor jet foam | droplet opens, foam closes |
| 2819 | Inverted Weight | Cosmos | 4.3 | shards lift helix press quake | shards opens, quake closes |
| 2820 | Temple Piston | Earth | 3.71 | gate press dome palm spray | gate opens, spray closes |
| 2821 | Oath Chain | Metal | 3.39 | chain lasso orb lock glint | chain opens, glint closes |
| 2822 | Whisper Cage | Arcane | 4.12 | floor bars dome braid seal | floor opens, seal closes |
| 2823 | Hunter Loop | Nature | 2.9 | hook lasso thorn invert | hook opens, invert closes |
| 2824 | Mirror Knot | Ice | 3.28 | pages knot mirror twin | pages opens, twin closes |
| 2825 | Seal of Seven Shores | Water | 3.62 | wave polygon shoal foam invert + motif:seven-shores | wave opens, invert closes |
| 2826 | Warden Touch | Light | 2.45 | palm veil arrow fork glint | palm opens, glint closes |
| 2827 | Stillness Edict | Blood | 3.23 | line web box lock | line opens, lock closes |
| 2828 | Judgment Gates | Light | 4.05 | gate mirror glint bars seal | gate opens, seal closes |
| 2829 | Scorched Decree | Fire | 2.57 | script flame cross plume | script opens, plume closes |
| 2830 | Web of Time | Cosmos | 3.74 | rain web hour lift | rain opens, lift closes |
| 2831 | Ink Tide | Shadow | 3.8 | pool wave brush foam | pool opens, foam closes |
| 2832 | Split Reed Script | Shadow | 2.81 | reed fork script spray | reed opens, spray closes |
| 2833 | Shadow Beneath Paper | Shadow | 3.09 | pages pool scar wisp | pages opens, wisp closes |
| 2834 | Gale Calligraphy | Air | 2.79 | brush spiral script gust | brush opens, gust closes |
| 2835 | Spilled Firmament | Cosmos | 4.27 | halo slice hole sky swarm | halo opens, swarm closes |
| 2836 | Vermilion Signature | Blood | 2.03 | script seal dart glint | script opens, glint closes |
| 2837 | Washed Seal | Water | 3.19 | seal jet rain pool | seal opens, pool closes |
| 2838 | White Negative | Light | 2.88 | mirror hole invert slice | mirror opens, slice closes |
| 2839 | Endless Scroll | Arcane | 3.89 | pages braid script lasso drain | pages opens, drain closes |
| 2840 | Smoke Letters | Shadow | 4.21 | seal plume wisp knot mist | seal opens, mist closes |
| 2841 | Blooming Blades | Nature | 3.74 | orb lotus fan swarm + motif:blooming-blades | orb opens, swarm closes |
| 2842 | Thorn Choir | Nature | 3.83 | thorn lotus swarm lock | thorn opens, lock closes |
| 2843 | Wings After Rain | Arcane | 4.12 | rain droplet wings needles wisp | rain opens, wisp closes |
| 2844 | Bursting Bud | Light | 3.53 | helix orb spray lotus sun | helix opens, sun closes |
| 2845 | Ash Rose | Fire | 3.37 | flame plume lotus gust | flame opens, gust closes |
| 2846 | Luminous Spores | Poison | 4.64 | dome mist swarm sky | dome opens, sky closes |
| 2847 | Needle Garden | Nature | 3.05 | quake thorn spires fork needles | quake opens, needles closes |
| 2848 | Falling Crown | Nature | 3.83 | crown swarm press shards floor | crown opens, floor closes |
| 2849 | Moon Moth | Cosmos | 4.32 | wings halo hole swarm mist | wings opens, mist closes |
| 2850 | Glass Orchid | Ice | 3.55 | spires flake lotus shards wave | spires opens, wave closes |
| 2851 | Dawn Step | Light | 1.7 | line zig sun gust | line opens, gust closes |
| 2852 | Reverse Wake | Arcane | 2.45 | dart mirror zig invert | dart opens, invert closes |
| 2853 | Past the Seventh Threshold | Light | 2.09 | polygon arrow dart sun | polygon opens, sun closes |
| 2854 | Shortcut | Shadow | 1.92 | slice hole veil fork | slice opens, fork closes |
| 2855 | Lightning Parry | Lightning | 2.29 | bolt hook zig chain | bolt opens, chain closes |
| 2856 | Beyond Sound | Air | 2.37 | arc dart roar mist | arc opens, mist closes |
| 2857 | Surface Sprint | Water | 2.95 | pool zig waves floor foam | pool opens, foam closes |
| 2858 | Serpent Trail | Earth | 3.05 | floor braid lift twin spray | floor opens, spray closes |
| 2859 | Last Breath Dash | Fire | 2.13 | drain dart line flame wisp | drain opens, wisp closes |
| 2860 | Hollow Reflection | Metal | 2.76 | zig zig glint cross seal | zig opens, seal closes |
| 2861 | Lightning in Ice | Ice | 3.82 | flake bolt orb shards | flake opens, shards closes |
| 2862 | Broken Cascade | Water | 3.77 | rain slice fork wave foam | rain opens, foam closes |
| 2863 | Volcanic Flower | Fire | 4.22 | spires quake jet flame plume | spires opens, plume closes |
| 2864 | Northern Fang | Ice | 2.96 | spiral arrow fork crown glint | spiral opens, glint closes |
| 2865 | Caged Wind | Air | 3.61 | box helix lift shards gust | box opens, gust closes |
| 2866 | Split Current | Water | 3.1 | wave twin braid palm foam | wave opens, foam closes |
| 2867 | Spear of Sparks | Lightning | 2.86 | chain reed fall bolt floor | chain opens, floor closes |
| 2868 | Vacuum Under Snow | Ice | 4.23 | rain flake hole drain halo | rain opens, halo closes |
| 2869 | Basalt Scar | Earth | 3.47 | scar zig quake spires mist | scar opens, mist closes |
| 2870 | Cinder Scythe | Fire | 3.14 | plume hook arc veil mist | plume opens, mist closes |
| 2871 | Eclipse Ward | Shadow | 3.9 | sun hole halo roar spray | sun opens, spray closes |
| 2872 | Scales of Weight | Light | 3.68 | mirror bell reed press floor | mirror opens, floor closes |
| 2873 | Mist Blade | Air | 3.34 | mist veil eye fall glint + motif:mist-blade | mist opens, glint closes |
| 2874 | Clockmaker | Metal | 4.25 | halo clock hour invert | halo opens, invert closes |
| 2875 | Last Witness | Arcane | 3.53 | eye swarm drain droplet floor | eye opens, floor closes |
| 2876 | Judgment Quill | Light | 3.94 | quill cross script seal glint | quill opens, glint closes |
| 2877 | Sky Strings | Cosmos | 4.1 | sky bars braid fan sun | sky opens, sun closes |
| 2878 | Bleeding Band | Blood | 3.25 | halo scar rain shards lasso | halo opens, lasso closes |
| 2879 | Palm Intercept | Arcane | 2.3 | slice palm hook scoop | slice opens, scoop closes |
| 2880 | Venom Boundary | Poison | 4.18 | pool mist thorn invert plume | pool opens, plume closes |
| 2881 | Hollow Masks | Shadow | 4.23 | eye mirror knot hole | eye opens, hole closes |
| 2882 | Blue Breach | Lightning | 3.46 | scar press bolt fork jet | scar opens, jet closes |
| 2883 | Star Well | Cosmos | 4.81 | sky helix pool mirror glint | sky opens, glint closes |
| 2884 | Twin Worlds | Arcane | 4.15 | orb halo knot spiral spray | orb opens, spray closes |
| 2885 | Last Window | Shadow | 3.34 | square veil hole fan sun | square opens, sun closes |
| 2886 | Shadow Gorge | Earth | 4.21 | quake spires gate scar hole | quake opens, hole closes |
| 2887 | Thousand Thread Pattern | Arcane | 4.07 | sky web box fork spray | sky opens, spray closes |
| 2888 | Scorched Second | Fire | 3.27 | clock arc scar flame mist | clock opens, mist closes |
| 2889 | Midnight Fold | Cosmos | 4.4 | pages sky helix fork veil | pages opens, veil closes |
| 2890 | Anchor Break | Metal | 3.14 | gate chain lock scar shards | gate opens, shards closes |
| 2891 | Feather Sanctuary | Light | 5.42 | gate wings dome lotus rain glint | gate opens, glint closes |
| 2892 | Burial of the Sun | Light | 5.24 | sun crown press quake shards mist + motif:burial-of-the-sun | sun opens, mist closes |
| 2893 | Shard Tempest | Ice | 4.91 | box web spiral shards lift sky | box opens, sky closes |
| 2894 | Abyss Awakening | Shadow | 5.85 | quake lift eye wings hole invert | quake opens, invert closes |
| 2895 | Tower of Spirits | Arcane | 5.45 | floor jet lift bars crown sun shards | floor opens, shards closes |
| 2896 | Storm Concerto | Lightning | 4.67 | tri bars bolt slice cross chain roar | tri opens, roar closes |
| 2897 | Litany of Petals | Nature | 5.71 | pages script lotus wreath swarm gust | pages opens, gust closes |
| 2898 | Book of Tides | Water | 5.36 | pool pages wave dome helix foam waves | pool opens, waves closes |
| 2899 | Ancient Deadbolt | Metal | 5.28 | reed chain lasso box lock seal glint | reed opens, glint closes |
| 2900 | Day Without Sky | Cosmos | 6.05 | mirror drain hole scar sun sky roar | mirror opens, roar closes |

### 3. biome (Living Biomes, 2901-3000)

#### What it is
A string recipe over about 80 path shapes: `shape:onset:release[:scale[:rotation]]` (packs/biome/catalog.js; shapes in shared/biomeShapes.js, each = strand count, sweep mode, width, centreline function).

| group | shapes and look |
|---|---|
| plants | creep (ground veins), trunk, branch, braid, grove, lotus, stamen, fern, frond, petals, leaves, mushroom, hanging, cocoon |
| structures | arch, basket, web, hood (dome), lattice, rib, shelf, plates, islands, stairs, glass (hourglass), prism, crown, field |
| water and air | tide, surf, cataract, fountain, spring, pool, rain, spray, wakes, veil, twister, helix, spiral, coil, knot, auger, pressure-like inward |
| attacks | lance, dart, shards, needles, spine, jaws, claw, sickle, twin, cut, split, fork, whip, snare, tether, crash, crush, burst, spit, bolt, comet, bow, trident, fan, shoal, swarm, break, fall |
| ground | fissure, dunes, tremor, plume, wing, bell |
Each strand grows, sweeps, travels or converges according to one of 8 modes in the shared vertex code (shared/biomeShaders.js, `move`).

#### How it is drawn
Two static meshes built once (shared/biomeGeometry.js): screen-facing ribbons and pollen quads sampled on the same curves. Vertex shader animates from one `phase`/`seconds`; fragment shader does flowing noise, fluting, veins, four styles. Ribbons normal blending, pollen additive; no depth write. No solid geometry: rocks and plates are thick ribbons, so they read as light, not mass.

#### Cost
2 draws (shared/biome.js, `draw`). At LOD 0 cinematic, density 1: about 8k-27k vertices, mean 14k (computed from the shape table and cue lists); about 1,180 pollen quads. LOD detail 1/.77/.53/.33 cuts segments and strands. CPU per frame: uniforms only. Cheap and predictable.

#### Time
Pure. 83 one-shot, 17 loop (negative duration in the source), 2.4-7.6 s. Up to 3 contacts from cue arrival fractions (shared/cueContacts.js); 23 ids are declared quiet (packs/biome/pack.js:5), loops give none.

#### Sliders
density (pollen), turbulence (bend), seed, colours, duration.

#### Overlap and novelty
Overlaps thorn-crown, wind-vortex, tidal-surge, frost-field, verdant-restoration, revival-bloom. Ours lack: plant control (roots, jaws, snares), water architecture (waterfall, bridge, shell), jellyfish/manta creature shapes, looping environmental set pieces.

#### Picks
| id | name | why | gap |
|---|---|---|---|
| 2971 | Frozen Root | creeping frost, braids, crystals | root/freeze control |
| 2903 | Carnivore Chalice | fern, snapping jaws, venom spit | plant trap |
| 2917 | Fern Rake | claw and sickle sweep made of fronds | nature melee |
| 2956 | Updraft Well | loop: stairs, leaves, wind veil | jump pad / wind lift |
| 2951 | Feathers of the Gale | wing then detaching quills | wing-feather attack |

Verdict: good value for cost; soft-edged, suits nature and water kits.

#### Franchise resemblance
None evident.

Evidence (file:line): shared/biome.js:12-13,19-23,30-32 (uniforms, materials, phase); shared/cueContacts.js:23,44; packs/biome/pack.js:5.

#### All 100

| id | name | element | s | builders / cue chain | gist |
|---|---|---|---|---|---|
| 2901 | Heart of the Lightbloom | Nature | 5.2 | creep lotus stamen swarm | creep into swarm |
| 2902 | Night Canopy | Nature | 7* | trunk arch hanging | trunk into hanging |
| 2903 | Carnivore Chalice | Poison | 3.65 | fern jaws spit | fern into spit |
| 2904 | Seed Memory | Nature | 5.8 | fall creep grove | fall into grove |
| 2905 | Underground Accord | Nature | 5.7* | grove mushroom web | grove into web |
| 2906 | Pollinator Mantle | Nature | 4.9* | hood swarm lance | hood into lance |
| 2907 | Orchid Falls | Nature | 5 | hanging spray petals | hanging into petals |
| 2908 | Briar Passage | Nature | 4.4 | braid arch tide | braid into tide |
| 2909 | Leaf Constellation | Cosmos | 6.7* | branch lattice fern | branch into fern |
| 2910 | Final Fruit | Nature | 5.8 | tether cocoon burst crown | tether into crown |
| 2911 | Bamboo Fist | Nature | 2.45 | grove bow dart shards | grove into shards |
| 2912 | Thorn Reprisal | Poison | 2.95 | spine sickle twin | spine into twin |
| 2913 | Vine Cast | Nature | 3.1 | coil whip snare | coil into snare |
| 2914 | Root Cradle | Nature | 3.9 | basket dart inward | basket into inward |
| 2915 | Bark Wound | Light | 4.15 | trunk cut split | trunk into split |
| 2916 | Spider Ambush | Shadow | 3.74 | web spiral needles | web into needles |
| 2917 | Fern Rake | Nature | 3.35 | fern claw sickle | fern into sickle |
| 2918 | Scarlet Trap | Nature | 3.75 | petals crash basket | petals into basket |
| 2919 | Kernel Split | Nature | 3.25 | inward cocoon fork shards | inward into shards |
| 2920 | Green Surge | Nature | 4.45 | creep tide frond petals | creep into petals |
| 2921 | Manta Sail | Water | 4.88 | surf wing wakes | surf into wakes |
| 2922 | Abyssal Bell | Water | 6.2* | bell hanging swarm | bell into swarm |
| 2923 | Instant Reef | Nature | 5.3 | trident branch spring | trident into spring |
| 2924 | Abyssal Shelf | Water | 4.2 | shelf cataract crash spray | shelf into spray |
| 2925 | Nautilus Scroll | Water | 3.86 | spiral rib whip | spiral into whip |
| 2926 | Current Core | Nature | 6.3* | wakes helix veil | wakes into veil |
| 2927 | Breathing Atoll | Water | 5.9 | crown inward fountain | crown into fountain |
| 2928 | Tail Slap | Water | 2.9 | tide fan wakes spray | tide into spray |
| 2929 | Plankton Spark | Nature | 3.5 | shoal split burst | shoal into burst |
| 2930 | Lagoon Glass | Ice | 4.26 | pool shards needles | pool into needles |
| 2931 | Water Knot | Water | 3.3 | twin knot inward | twin into inward |
| 2932 | Tidal Ram | Water | 2.84 | tide auger fan | tide into fan |
| 2933 | Flood Barrier | Water | 4.7 | spring veil cataract | spring into cataract |
| 2934 | Monsoon Mirror | Water | 4.1 | needles hood crash | needles into crash |
| 2935 | Deepwater Lance | Water | 3.28 | wakes braid lance spit | wakes into spit |
| 2936 | Storm Reversal | Water | 2.7 | sickle break cut | sickle into cut |
| 2937 | Rain Eater | Water | 4.3 | rain pool twister | rain into twister |
| 2938 | Subsurface Tremor | Water | 3.7 | pool fissure geysers | pool into geysers |
| 2939 | Surf Bow | Water | 3.2 | surf bow needles | surf into needles |
| 2940 | Downpour Bridge | Water | 5.1 | geysers arch cataract | geysers into cataract |
| 2941 | Fault Plates | Earth | 3.65 | fissure plates shards | fissure into shards |
| 2942 | Basalt Flight | Earth | 6.5* | spine islands fall | spine into fall |
| 2943 | Iron Filings | Metal | 4.18 | field braid trident | field into trident |
| 2944 | Gorge Jaws | Earth | 3.6 | plates jaws crush | plates into crush |
| 2945 | Sandglass | Earth | 5.7* | glass fall dunes | glass into dunes |
| 2946 | Echo Cavern | Metal | 4.77 | rib arch tremor | rib into tremor |
| 2947 | Comet Boulder | Fire | 3.6 | cocoon comet crush | cocoon into crush |
| 2948 | Rampart Breaker | Earth | 3.72 | grove lance split rain | grove into rain |
| 2949 | Dune Serpent | Earth | 4.25 | dunes spine spray | dunes into spray |
| 2950 | Stone Funnel | Earth | 4.21 | islands auger fissure | islands into fissure |
| 2951 | Feathers of the Gale | Air | 4.4 | wing frond sickle needles | wing into needles |
| 2952 | Basin Gust | Water | 4.06 | hood coil crash surf | hood into surf |
| 2953 | Vacuum Cage | Air | 3.48 | twister basket rib inward | twister into inward |
| 2954 | Dive Wake | Air | 2.4 | comet helix wakes | comet into wakes |
| 2955 | Wind Switch | Water | 3.13 | lance split fork | lance into fork |
| 2956 | Updraft Well | Nature | 5.92* | stairs leaves veil | stairs into veil |
| 2957 | Ravine Whistle | Air | 3.53 | veil auger bow | veil into bow |
| 2958 | Thermal Passage | Light | 6.72* | geysers knot helix | geysers into helix |
| 2959 | Desert Wind | Earth | 4.82 | dunes sickle veil | dunes into veil |
| 2960 | Isobar Slice | Air | 2.6 | shelf field cut | shelf into cut |
| 2961 | Flame Temple | Fire | 5.14 | creep stairs arch plume | creep into plume |
| 2962 | Lightning Division | Lightning | 2.87 | bolt creep fork burst | bolt into burst |
| 2963 | Furnace Throat | Fire | 4.55 | plates split plume spit | plates into spit |
| 2964 | Ember Talon | Fire | 3.12 | claw snare braid | claw into braid |
| 2965 | Double Corona | Lightning | 4.36 | crown crown bolt burst | crown into burst |
| 2966 | Forest Fever | Fire | 4.8 | branch frond leaves | branch into leaves |
| 2967 | Storm Hunt | Lightning | 3.41 | shoal bolt snare | shoal into snare |
| 2968 | Fire Sowing | Fire | 4.1 | spit fissure geysers | spit into geysers |
| 2969 | Thunder Spine | Lightning | 3.63 | bolt spine shards | bolt into shards |
| 2970 | Rebirth Mantle | Light | 5.6 | cocoon wing plume burst | cocoon into burst |
| 2971 | Frozen Root | Ice | 4.41 | creep braid prism | creep into prism |
| 2972 | Hail Hammer | Ice | 3.62 | rain hood burst | rain into burst |
| 2973 | Icicle Organ | Ice | 5.54* | spine spine tremor | spine into tremor |
| 2974 | Glass Trail | Ice | 4.51 | leaves stairs break | leaves into break |
| 2975 | Healing Needle | Nature | 3.92 | lance lattice fern | lance into fern |
| 2976 | Restoration Dew | Nature | 5.21 | cocoon rain lotus hood | cocoon into hood |
| 2977 | Milk Mist | Water | 4.04 | veil needles inward | veil into inward |
| 2978 | Bay Pulse | Water | 5.84* | pool tremor fountain | pool into fountain |
| 2979 | Moon Relay | Cosmos | 5.2 | sickle tether spring | sickle into spring |
| 2980 | Pollen Ward | Nature | 5.49* | swarm basket frond | swarm into frond |
| 2981 | Forest Lungs | Nature | 5.7 | inward trunk hood geysers | inward into geysers |
| 2982 | Star Spores | Cosmos | 6.65* | mushroom spiral swarm | mushroom into swarm |
| 2983 | Island Migration | Nature | 7.6* | islands hanging grove | islands into grove |
| 2984 | Conductor Tree | Lightning | 4.1 | trunk branch bolt field | trunk into field |
| 2985 | Vine Spindle | Nature | 4.78 | tether helix web | tether into web |
| 2986 | Inverted Garden | Nature | 6.2* | arch lotus stamen | arch into stamen |
| 2987 | Night Vigil | Shadow | 3.72 | grove swarm lance fork | grove into fork |
| 2988 | Falling Crown | Earth | 3.82 | branch fall crush | branch into crush |
| 2989 | Sundew Web | Poison | 4.52 | web spring snare | web into snare |
| 2990 | Cloud Roots | Air | 6.73* | twister hanging branch | twister into branch |
| 2991 | Double Confluence | Arcane | 5.04 | twin knot glass pool | twin into pool |
| 2992 | Star Fracture | Cosmos | 5.66 | prism field break burst | prism into burst |
| 2993 | Lunar Garden | Nature | 6.32 | comet lotus surf leaves | comet into leaves |
| 2994 | Frost Inferno | Ice | 4.85 | prism plume split fountain | prism into fountain |
| 2995 | River Breach | Water | 4.68 | plates tide crush wakes | plates into wakes |
| 2996 | Sky Net | Lightning | 5.26 | trident hood lattice rain | trident into rain |
| 2997 | Magma Bloom | Fire | 4.89 | fissure crown lotus petals | fissure into petals |
| 2998 | Equinox Crossing | Shadow | 5.1 | arch twin cut spiral | arch into spiral |
| 2999 | Storm Junction | Lightning | 4.72 | knot bolt field fork | knot into fork |
| 3000 | Biosphere Awakening | Nature | 7.4 | creep trunk branch lotus burst swarm | creep into swarm |

### 4. frontier (Vanguard Combat, 3001-3100)

#### What it is
100 hand-scored cases in shared/forceScore.js (`switch(i)`, one per preset), written with about 20 verbs; 24 presets also get rigid forged props (shared/frontier/craft.js).

| verb (frontier/tools.js) | seen / motion |
|---|---|
| arc, line, circle, spiral, path, lasso, eddy | travelling ribbons; chain-link pattern for tethers |
| zap, fissure | lightning with forks; glowing ground crack with dust |
| hit, burst | flash, 60-70 sparks, chips, dust; burst adds 7 radial fissures |
| wall, panel | polygon shield of lines and arcs (plus riveted shield disc prop); upright slab |
| rock, solid, slide, dust, puff, roar | flying monoliths, skid trail, dust clouds, compressed-air jet |
| props | ricochet bolt, two gauntlets, crossbow with breaking planks, stone heap, armillary, tether heads, wheels/barrel, shields, cracked stone beds |
| automatic wakes | filaments, filings, spray added along heavy strokes by element (frontier/wakes.js) |

Themes by index: shields/guard 3001-3010, grapples and throws 3011-3030, chains 3031-3040, cavalry and siege 3041-3050, desert terrain 3051-3060, forge and fire 3061-3070, weather 3071-3080, traps and tracking 3081-3090, fields and finishers 3091-3100 (grouping follows score comments; boundaries approximate).

#### How it is drawn
Compiled once into three static batches (chips with depth write, ribbons, sparks/dust billboards) animated by one `phase` uniform (shared/frontier.js), plus one forged-parts mesh whose rigid bones are a `mat4 frames[24]` uniform updated from JS (craft.js, `mountCraft`). Derivative normals, stone grain and veins, metal key/rim light, chain shader, water foam shader. Alpha blending; chips and props write depth. It is the most physical-looking of the eight in code.

#### Cost
Up to 4 draws. Vertex counts depend on the case: not determined; hits add 60-70 quads each. `lod<2` and quality not eco selects the detailed shaders and finer props; path samples 1.64/1.22/.78/.47; chip and spark budgets follow density and style. CPU per frame: up to about two dozen matrices. Cheap.

#### Time
Pure (frontier.js update: phase = 100*clamp(time/duration); prop bones are absolute functions of phase). All one-shot, 1.7-3.9 s, the tightest timing of the eight, well suited to combat. Contacts come from replaying the score with no-op drawing (shared/forceContacts.js), thinned by a .185 spacing; contact points carry direction. Note: the Water-as-splash test there compares `element==='Woda'` (Polish), so with English data it never fires; fix on import.

#### Sliders
density, turbulence, seed, colours, duration, wind.

#### Overlap and novelty
Overlaps shockwave, magma-fissure, meteor-strike, prism-parry, golden-chain-rain (chains). Ours lack nearly all of it: guard and deflect reactions, grapple and throw trails, chain/hook/noose, siege weapons, forge and molten metal, sand and earth combat.

#### Picks
| id | name | why | gap |
|---|---|---|---|
| 3001 | Groaning Gate | shield wall takes a blow, recoil lifts cobbles | heavy block |
| 3002 | Bolt Deflection | forged bolt ricochets off plates | parry/deflect |
| 3012 | Uphill Suplex | skid, lasso arc, crater | grapple slam |
| 3025 | Muffled Clinch | gauntlet props clash then delayed wave | fist clash / clinch |
| 3035 | Hunter's Noose | spiral snare with tether prop | snare/pull |
| 3045 | Ballista Tension | crossbow prop fires through two slabs | siege shot |
| 3050 | The Last Gate | three blows buckle a ward | breach/guard break |
| 3078 | Dam Break | wave splits on stone wedge (extra wedge wake) | water wall |

Verdict: import first; best fit for an action game.

#### Franchise resemblance
None evident.

Evidence (file:line): shared/frontier.js:17-18,26-30,42-54 (batches, fine flag, seed, phase); shared/frontier/craft.js:249-304 (forged mesh, frames); shared/forceContacts.js:13,26 (the `Woda` test, spacing).

#### All 100

| id | name | element | s | builders / cue chain | gist |
|---|---|---|---|---|---|
| 3001 | Groaning Gate | Metal | 2.8 | wall arc hit roar burst | wall with arc |
| 3002 | Bolt Deflection | Metal | 2 | wall line hit arc + ricochet bolt | wall with line |
| 3003 | Skipping Slab | Earth | 2.5 | rock arc hit | rock with arc |
| 3004 | Veteran’s Shell | Metal | 2.7 | wall line hit circle | wall with line |
| 3005 | Watch Hooks | Metal | 2.3 | wall lasso arc hit | wall with lasso |
| 3006 | Bull Front | Light | 2.8 | arc roar burst | arc with roar |
| 3007 | Shield Heel | Earth | 2.1 | wall line burst arc hit | wall with line |
| 3008 | Offered Steel | Metal | 2.2 | arc line wall circle roar | arc with line |
| 3009 | Drawing Bastion | Air | 2.9 | wall spiral roar | wall with spiral |
| 3010 | Breach the Stockade | Metal | 3.1 | rock slide roar burst | rock with slide |
| 3011 | Hip Throw | Metal | 2.1 | arc hit | arc |
| 3012 | Uphill Suplex | Blood | 2.4 | slide lasso arc burst | slide with lasso |
| 3013 | Elbow Lock | Metal | 2.4 | lasso circle hit arc | lasso with circle |
| 3014 | Grapple Mill | Earth | 2.7 | spiral line arc burst | spiral with line |
| 3015 | Tendon Sweep | Blood | 1.9 | arc line hit roar | arc with line |
| 3016 | Bridge Pincers | Metal | 2.3 | arc roar line | arc with roar |
| 3017 | Saddle Drag | Metal | 2.8 | lasso line slide hit | lasso with line |
| 3018 | Lever Roll | Earth | 2.4 | circle line rock fissure | circle with line |
| 3019 | Blind Angle | Shadow | 2.2 | arc dust hit | arc |
| 3020 | Double Hoist | Light | 3.2 | hit arc circle | arc with circle |
| 3021 | Falcon Vault | Air | 1.7 | hit arc | arc |
| 3022 | Breath of the Fist | Metal | 1.9 | wall arc roar | wall with arc |
| 3023 | Rib Triangle | Blood | 2.2 | line hit arc roar | line with arc |
| 3024 | Heel Windmill | Air | 2.7 | path dust hit | path |
| 3025 | Muffled Clinch | Metal | 2.1 | line dust wall roar + gauntlets | line with wall |
| 3026 | Knuckle Press | Earth | 2.2 | slide arc rock hit | slide with arc |
| 3027 | Switch Guard | Metal | 1.9 | arc line hit | arc with line |
| 3028 | Inverted Compass | Air | 2.4 | hit path burst | path with burst |
| 3029 | Ram Shoulders | Blood | 2.1 | wall line hit spiral | wall with line |
| 3030 | Quarry Fist | Earth | 3 | rock line roar arc | rock with line |
| 3031 | Warden’s Pendulum | Metal | 2.4 | arc hit + tether props | arc |
| 3032 | Windlass | Metal | 2.9 | spiral arc burst + tether props | spiral with arc |
| 3033 | Sand Anchor | Earth | 2.5 | line hit rock lasso dust + tether props | line with rock |
| 3034 | Parted Chain | Metal | 2.6 | line hit arc + tether props | line with arc |
| 3035 | Hunter’s Noose | Shadow | 2.8 | spiral lasso hit + tether props | spiral with lasso |
| 3036 | Cliff Rebound | Metal | 2.3 | panel line hit lasso + tether props | panel with line |
| 3037 | Two Sharp Ends | Blood | 2.9 | arc hit + tether props | arc |
| 3038 | Hanging Hook | Metal | 2.1 | line arc slide hit + tether props | line with arc |
| 3039 | Chain Cage | Metal | 3.1 | rock line hit spiral + tether props | rock with line |
| 3040 | Conduit Links | Lightning | 3 | line lasso zap burst + tether props | line with lasso |
| 3041 | Dune Gallop | Earth | 3.2 | hit rock dust | rock |
| 3042 | Crossfield Lance | Metal | 2.7 | slide line hit arc + tether props | slide with line |
| 3043 | Axle Bounce | Earth | 3 | slide rock arc hit | slide with rock |
| 3044 | Incendiary Canister | Fire | 3.2 | arc hit + tether props | arc |
| 3045 | Ballista Tension | Metal | 3 | arc line panel hit + crossbow | arc with line |
| 3046 | Trampled Bank | Earth | 2.9 | rock line hit burst | rock with line |
| 3047 | Counterweight Sling | Earth | 3.4 | wall arc burst + tether props | wall with arc |
| 3048 | Pitch Cask | Fire | 3.5 | circle arc line dust + wheel | circle with arc |
| 3049 | Scythed Wheels | Metal | 3.2 | circle slide arc hit + wheels | circle with slide |
| 3050 | The Last Gate | Light | 3.7 | wall line hit zap burst | wall with line |
| 3051 | Mantle of Sand | Earth | 3.1 | dust arc roar | arc with roar |
| 3052 | Dune Runner | Earth | 2.5 | path dust burst | path with burst |
| 3053 | Sandstone Bridge | Earth | 3.4 | rock hit | rock |
| 3054 | Dune Edge | Earth | 2.4 | slide dust rock line | slide with rock |
| 3055 | Caravan Sinkhole | Earth | 3.1 | spiral fissure line dust | spiral with fissure |
| 3056 | Walking Columns | Earth | 3 | dust spiral eddy | spiral with eddy |
| 3057 | Fault Step | Earth | 2.8 | panel slide fissure hit burst | panel with slide |
| 3058 | Dry Rain | Earth | 2.3 | eddy line hit | eddy with line |
| 3059 | Buried Edges | Earth | 3.2 | dust rock arc hit | rock with arc |
| 3060 | Canyon Ribs | Earth | 3.6 | fissure rock arc | fissure with rock |
| 3061 | Heart of the Forge | Fire | 2.8 | dust line hit arc | line with arc |
| 3062 | Split Crucible | Fire | 2.5 | wall arc hit | wall with arc |
| 3063 | Firebrand Horseshoe | Fire | 3.1 | path spiral hit | path with spiral |
| 3064 | Quench | Fire | 2.5 | circle arc hit dust | circle with arc |
| 3065 | Burnt Span | Fire | 3.3 | arc hit | arc |
| 3066 | Ember Vent | Fire | 2.3 | fissure roar line arc dust | fissure with roar |
| 3067 | Rolling Mill | Fire | 2.9 | path line roar | path with line |
| 3068 | Underground Fuse | Fire | 3 | line hit fissure spiral | line with fissure |
| 3069 | Field Furnace | Fire | 2.7 | dust arc hit line | arc with line |
| 3070 | Flaming Crown | Fire | 3.5 | rock arc hit line | rock with arc |
| 3071 | Icefall Break | Ice | 3.1 | rock zap line burst | rock with zap |
| 3072 | Wet Armor Arc | Lightning | 2.3 | wall arc zap hit | wall with arc |
| 3073 | Tidal Flail | Water | 2.9 | arc path hit | arc with path |
| 3074 | Rime on the String | Ice | 2.7 | line hit | line |
| 3075 | Walking Thunder | Lightning | 3.4 | rock zap hit | rock with zap |
| 3076 | Icicle Shear | Ice | 2.4 | solid line hit zap | solid with line |
| 3077 | Mountain Pass Gust | Air | 3 | arc roar | arc with roar |
| 3078 | Dam Break | Water | 3.2 | rock line spiral + stone heap | rock with line |
| 3079 | Forked Charge | Lightning | 2.8 | zap hit | zap |
| 3080 | Ridge Prison | Ice | 3.6 | circle rock line hit | circle with rock |
| 3081 | Thorn Barb | Nature | 2.5 | rock spiral dust | rock with spiral |
| 3082 | Venom Blister | Poison | 3.1 | circle dust line hit | circle with line |
| 3083 | Harpoon Retrieval | Nature | 2.4 | line hit lasso arc + tether props | line with lasso |
| 3084 | Ash Walker | Shadow | 2.8 | dust puff line hit | puff with line |
| 3085 | Toxic Spatter | Poison | 2.3 | arc hit dust | arc |
| 3086 | Root Nest | Nature | 3.2 | rock spiral burst | rock with spiral |
| 3087 | Shadow Stepover | Shadow | 2.6 | line dust hit | line |
| 3088 | Censer Swarm | Poison | 2.9 | spiral dust arc | spiral with arc |
| 3089 | Bent Bough | Nature | 2.6 | arc line hit | arc with line |
| 3090 | Rook Wings | Shadow | 3.1 | arc burst | arc with burst |
| 3091 | Dawn Standard | Light | 3.5 | line path circle | line with path |
| 3092 | Astrolabe Turn | Arcane | 3.4 | circle line burst + armillary | circle with line |
| 3093 | Riven Mail | Metal | 2.9 | circle roar | circle with roar |
| 3094 | The Absorber | Arcane | 3.2 | wall line puff roar | wall with line |
| 3095 | Crimson Trail | Blood | 3 | panel arc roar zap | panel with arc |
| 3096 | Inverted Hurricane | Air | 3.3 | spiral burst | spiral with burst |
| 3097 | Solar Bracer | Light | 3.4 | circle line roar fissure | circle with line |
| 3098 | Lightning Rod | Lightning | 3.3 | rock zap burst | rock with zap |
| 3099 | The Broken Hourglass | Arcane | 3.6 | spiral line hit | spiral with line |
| 3100 | Siege End | Fire | 3.9 | panel arc hit line burst eddy | panel with arc |

### 5. celestia (Celestial Wings, 3101-3200)

#### What it is
Four-word recipe per preset (source, gesture, crest, release) over 41 cue words in shared/celestia/cues.js, staged at 0 / .088 / .29 / .505.

| cue (aliases) | seen |
|---|---|
| wings/void; flock/feathers | paired feather or membrane wings; quill flight |
| altar, basin/spiral, tide, lilies | ground seal, swirling well, stacked wave rings, petals |
| hands/wolf, fault, tree, shrine, steps, arch, nest/hour | claws or jaws, cracks, tree, pillar ring, stairs, gate, cage or hourglass |
| crown, spear, bow, blades/star, sun/eclipse, rose, moon/sickle, sphere, shield | weapon and celestial emblems |
| harp, books, chains, smite, storm, rip, comet, cross, arrow/embers/veil | strings, pages, links, light column, lightning, tear, comet, X cut, volleys |

#### How it is drawn
One static ribbon batch (six material ids: filament, quill, glass, vapour, glint, etched metal) and one instanced residue particle batch that samples the same curves (shared/celestia.js, `batch`; celestia/shaders.js). Vertex `warp` applies per-cue motion (orbit, fall, flap, dart, radiate, inhale). Ribbons normal blending, residue additive except toon; no depth write.

#### Cost
2 draws. Residue 1,024 quads cinematic at density 1 (612 other, 346 toon) x LOD quality 1/.77/.53/.32 (celestia.js). Ribbon vertex count depends on cues: not determined. Cheap.

#### Time
Pure (u = time/duration, `u%1` for loops). 77 one-shot, 23 loop, 2.6-7.9 s. Up to 3 contacts from 16 damaging cue types (shared/scoreContacts.js); quiet ids and loops give none. Sustain mode poses the cues with a slow sine.

#### Sliders
density (residue and load), turbulence, seed, colours, duration.

#### Overlap and novelty
Overlaps lightning, arrow-rain, shield, portal, healing and relic effects we have (celestial-arrow-rain, astral-gate, aegis-weave, revival-bloom). New: wings, flocks, emblem ensembles. Every element is a thin ribbon drawing, so presets look related to each other.

#### Picks (only where `wings` or a sustained ward is the point)
| id | name | why | gap |
|---|---|---|---|
| 3101 | Zenith Wings | wings from a chalice, sun disc, feathers | angel wings |
| 3171 | High Talon | wings, claws, comet, fault | winged dive strike |
| 3121 | Daybreak Citadel | loop: seal, shield, pillar ring, crown | sustained sanctuary |
| 3102 | Storm Fan | feathers then strike | feather-storm cast |

Verdict: do not import as a pack; take the wing and feather cue code and a few presets.

#### Franchise resemblance
None evident.

Evidence (file:line): shared/celestia.js:33-38 (draw setup), `:47` (LOD quality), `:56-63` (2 draws, residue budget, phase); shared/scoreContacts.js:6,23-35 (quiet, filter, `wielki` leftover at `:25`, so mass is always .91).

#### All 100

| id | name | element | s | builders / cue chain | gist |
|---|---|---|---|---|---|
| 3101 | Zenith Wings | Light | 4.8 | lilies wings sun flock | wings then sun |
| 3102 | Storm Fan | Lightning | 3.4 | spiral feathers storm smite | feathers then storm |
| 3103 | Midnight Plume | Shadow | 4.3 | basin void eclipse rip | void then eclipse |
| 3104 | Underwing Current | Air | 5.9* | tide wings spiral basin | wings then spiral |
| 3105 | Crypt Escape | Earth | 3.6 | hands wings comet fault | wings then comet |
| 3106 | Pilgrim Flight | Light | 5.1 | steps arch feathers flock | arch then feathers |
| 3107 | Searing Pinions | Fire | 3.2 | fault feathers arrow embers | feathers then arrow |
| 3108 | Flight Against Time | Cosmos | 6.4 | altar hour wings sphere | hour then wings |
| 3109 | Fallen Crown | Blood | 5.8* | embers void crown chains | void then crown |
| 3110 | Vow of the Flock | Light | 4.9 | shrine flock star arch | flock then star |
| 3111 | First Light Lance | Light | 3.1 | altar spear sun fault | spear then sun |
| 3112 | Hurricane Bow | Air | 3.8 | spiral bow cross arrow | bow then cross |
| 3113 | Frozen Quiver | Ice | 4.4 | shrine blades bow nest | blades then bow |
| 3114 | Starfall Reap | Cosmos | 3.3 | embers sickle star comet | sickle then star |
| 3115 | Bell of Blades | Metal | 4.5 | basin harp blades shield | harp then blades |
| 3116 | Void Harpoon | Shadow | 3.7 | arch spear chains veil | spear then chains |
| 3117 | Hunter’s Mark | Nature | 3.9 | tree bow rose comet | bow then rose |
| 3118 | Ebb Blade | Water | 4.2 | tide sickle veil basin | sickle then veil |
| 3119 | Crossing Point | Lightning | 2.8 | fault cross spear storm | cross then spear |
| 3120 | Procession of Swords | Metal | 5.4 | steps crown blades arch | crown then blades |
| 3121 | Daybreak Citadel | Light | 6.2* | altar shield shrine crown | shield then shrine |
| 3122 | Flood Mantle | Water | 5.4* | basin veil shield tide | veil then shield |
| 3123 | Living Vault | Nature | 6.8* | tree nest lilies sphere | nest then lilies |
| 3124 | Intercept | Metal | 2.6 | comet shield star flock | shield then star |
| 3125 | Frost Palisade | Ice | 4.7 | fault shrine spear nest | shrine then spear |
| 3126 | Renewal Rhythm | Nature | 5.2* | lilies harp rose tide | harp then rose |
| 3127 | Ashen Stair | Fire | 5.3 | embers steps wings sun | steps then wings |
| 3128 | Two Hearts Pact | Arcane | 4.5* | rose chains sphere lilies | chains then sphere |
| 3129 | Mirror Ward | Light | 3.5 | arrow shield feathers cross | shield then feathers |
| 3130 | Sky Skin | Cosmos | 6.7* | flock sphere nest arch | sphere then nest |
| 3131 | Bottomless Hunger | Shadow | 4.6 | fault hands eclipse wolf | hands then eclipse |
| 3132 | Red Night Fangs | Blood | 3.4 | moon wolf rip embers | wolf then rip |
| 3133 | Bonds of Exile | Shadow | 4.4 | altar chains flock veil | chains then flock |
| 3134 | Hollow Hour | Shadow | 5.6 | eclipse hour spiral rip | hour then spiral |
| 3135 | Garden of Thorns | Poison | 4.8 | tree hands rose crown | hands then rose |
| 3136 | Exiles’ Tears | Shadow | 6.3* | moon void veil basin | void then veil |
| 3137 | Void Pincers | Blood | 3.1 | arch cross wolf eclipse | cross then wolf |
| 3138 | Nether Pulse | Lightning | 4.2 | fault sphere storm hands | sphere then storm |
| 3139 | Tribunal Throne | Shadow | 4.9 | steps nest crown smite | nest then crown |
| 3140 | Labyrinth of Souls | Shadow | 7.3* | basin wolf books chains | wolf then books |
| 3141 | Pilgrim Gate | Light | 5.2 | rose steps arch veil | steps then arch |
| 3142 | Orbit Skip | Cosmos | 2.9 | sphere comet star steps | comet then star |
| 3143 | Storm Fissure | Lightning | 3.6 | storm rip arch flock | rip then arch |
| 3144 | Water Threshold | Water | 5.6* | tide arch spiral veil | arch then spiral |
| 3145 | Comet Run | Fire | 2.7 | steps comet cross fault | comet then cross |
| 3146 | Passage of Pages | Arcane | 4.8 | books star arch shield | star then arch |
| 3147 | Shadow Descent | Shadow | 4.1 | altar arch eclipse fault | arch then eclipse |
| 3148 | Harbor of Gales | Air | 6.1* | spiral flock steps wings | flock then steps |
| 3149 | Splinter of Time | Ice | 3.8 | rip hour blades feathers | hour then blades |
| 3150 | Aurora Path | Cosmos | 7.2* | veil tide steps moon | tide then steps |
| 3151 | Sun in Ice | Ice | 4.9 | crown sun nest rip | sun then nest |
| 3152 | Lightning Rod | Lightning | 4.2 | shrine spear storm altar | spear then storm |
| 3153 | Basalt Torrent | Fire | 5.2 | fault spiral veil tide | spiral then veil |
| 3154 | Moonwell | Water | 6.4* | basin moon lilies spiral | moon then lilies |
| 3155 | Briar Rain | Nature | 3.9 | rose arrow fault tree | arrow then fault |
| 3156 | Avalanche Eye | Ice | 3.5 | sphere comet shrine cross | comet then shrine |
| 3157 | Storm Mane | Air | 3.5 | feathers storm sickle flock | storm then sickle |
| 3158 | Stardust Vein | Earth | 5.1 | rip fault sphere star | fault then sphere |
| 3159 | Snow Hush | Ice | 6.7* | harp crown flock veil | crown then flock |
| 3160 | Venom Chalice | Poison | 4.4 | basin wolf lilies hands | wolf then lilies |
| 3161 | Hymn of Three Gates | Light | 5.6 | harp arch nest sun | arch then nest |
| 3162 | Letter to the Sky | Light | 4.6 | altar books feathers wings | books then feathers |
| 3163 | Quiet Cathedral | Arcane | 7.9* | shrine harp rose shield | harp then rose |
| 3164 | Keeper’s Seal | Metal | 4.1 | hands chains shield star | chains then shield |
| 3165 | Night Chorale | Cosmos | 6.6* | books harp moon embers | harp then moon |
| 3166 | Rune Awakening | Light | 3.7 | smite books altar crown | books then altar |
| 3167 | Crystal Lullaby | Water | 5.7* | veil harp feathers nest | harp then feathers |
| 3168 | Ground Consecration | Nature | 5.3 | fault smite altar lilies | smite then altar |
| 3169 | Oath Scales | Light | 5.8 | blades hour cross sun | hour then cross |
| 3170 | Watch Wreath | Air | 7.2* | feathers crown spiral altar | crown then spiral |
| 3171 | High Talon | Earth | 3.1 | wings hands comet fault | hands then comet |
| 3172 | Sunseeker Arrow | Fire | 3.7 | bow spear sun embers | spear then sun |
| 3173 | Falling Curtain | Metal | 3.3 | blades veil arrow tide | veil then arrow |
| 3174 | Broken Firmament | Lightning | 3.8 | star rip smite storm | rip then smite |
| 3175 | Terminal Dive | Shadow | 3.2 | void comet eclipse basin | comet then eclipse |
| 3176 | Summit Ambush | Metal | 3.6 | shrine bow nest rip | bow then nest |
| 3177 | Hunting Circle | Shadow | 4.2 | flock spiral wolf chains | spiral then wolf |
| 3178 | Moon Reflection | Light | 3.3 | moon sickle shield spear | sickle then shield |
| 3179 | Cloudbreak Assault | Lightning | 4.1 | storm arch arrow comet | arch then arrow |
| 3180 | Crownward Flight | Fire | 3.8 | embers wings blades crown | wings then blades |
| 3181 | Split Second | Cosmos | 4.7 | hour sphere spear cross | sphere then spear |
| 3182 | Twin Solstice | Arcane | 7.9* | moon sun eclipse sphere | sun then eclipse |
| 3183 | Astronomers’ Net | Cosmos | 6.2* | books sphere chains star | sphere then chains |
| 3184 | Gravity Wave | Shadow | 4.8 | eclipse nest tide flock | nest then tide |
| 3185 | Abyss Clock | Metal | 5.8* | shield blades hour star | blades then hour |
| 3186 | Crossworlds | Arcane | 4.5 | arch cross rip spiral | cross then rip |
| 3187 | Nebular Pulse | Cosmos | 7.6* | sphere rose veil embers | rose then veil |
| 3188 | Shattered Compass | Earth | 4.2 | altar star cross arch | star then cross |
| 3189 | Inverted Rain | Water | 5.5 | basin spiral hour arrow | spiral then hour |
| 3190 | Light Prison | Light | 4.6 | nest sun chains smite | sun then chains |
| 3191 | Falling Sanctuary | Fire | 5.9 | shrine sphere comet basin | sphere then comet |
| 3192 | Ironfeather Tempest | Metal | 5.1 | feathers blades storm arrow | blades then storm |
| 3193 | Night of Endless Flight | Arcane | 6.3 | void wings sun eclipse | wings then sun |
| 3194 | Decree of the Deep | Water | 5.3 | veil wolf crown tide | wolf then crown |
| 3195 | Star Burial | Shadow | 5.7 | hands star rip eclipse | star then rip |
| 3196 | Sky’s Edge Forest | Nature | 6.3 | steps tree wings rose | tree then wings |
| 3197 | Seal Unbound | Lightning | 5.2 | chains altar blades storm | altar then blades |
| 3198 | Final Page | Fire | 5.8 | books hour rip smite | hour then rip |
| 3199 | Judgment of Twin Skies | Light | 5.1 | crown moon spear shield | moon then spear |
| 3200 | Birth of Daybreak | Light | 6.5 | smite wings star sun | wings then star |

### 6. mythos (Arcane Summons, 3201-3300)

#### What it is
Four cues per spell (a > b+c > ..., `+` layers) from a spellbook string (shared/spellbook.js) compiled by shared/mythosScore.js. Staging 0/.155/.338/.579 (engine/events/flames.js).

| cue type | words and look |
|---|---|
| ribbon strokes (table `strokes`) | bird, ark, lotus, shell, cross, stream, roots, helix, sweep, arch, launch, shower, grid, rays, lace, cage, snake, shock, flame, spokes, horizon, arms, bolt, cannon, sword, feather, snow, scale, portal, harp, orbit, scythe, fan, coil, jet, whip, ink, inferno, vortex, pump, wavefront, burst, prongs, blaze, firewall, meteor, pyramid, crown, lacework, starseal, orrery, thorn, sigils, rings, spire |
| procedural discs (mythosMasks.js) | sun, void, clock, pearl, veil, seal, gate, eye, heal, star, lune, glyph, script, detonate (plus automatic flame plumes and ground contact plates) |
| instanced shards | core, field, teeth, hail, gear, rupture, halo, bladeRain |
| particle fields | rain, pyre, soul, dust, wave, blast, fog, embers |

#### How it is drawn
One indexed ribbon mesh, instanced billboard/ground discs with per-shape fragment branches (shader variants built only for the families used), instanced bevelled shards with real normals, instanced sparks (shared/mythos.js, mythosShaders.js). Curled-noise fire and explosion shells, fake tunnel depth for gates, black-hole lensing swirl (no scene sampling). Ribbons and sparks additive (normal in toon); discs and shards normal; no depth write.

#### Cost
2-4 draws. Particles per field cue 440-760 x density, void disc adds 268, stroke motes about 12-67 per strand (mythosScore.js, `pen`, `cue`). Ribbon segments per strand 86 (116 ultra)/65/41/26; lod>=2 uses octahedron shards. Disc overdraw can be large (radius up to about 5 units, detonate). Static buffers, uniforms only per frame. Moderate.

#### Time
Pure (absolute time, phase clamped). All one-shot, 4.1-8.4 s, long for combat. Contacts from 15 accent cues (shared/spellContacts.js); first beat mostly ignored; healing and 13 listed quiet spells give none.

#### Sliders
density, turbulence, seed, colours, duration; `inscription` vector (seal symmetry and spin) is read if supplied (mythos.js uniforms).

#### Overlap and novelty
Overlaps meteor-strike, stellar-explosion, black-hole, astral-gate, hellfire-pillar, arcane-matrix, sigils. Ours lack: summoned creature forms (bird, snake), clock/gear magic, harp/scale/lotus spell dressing, layered four-stage ultimates.

#### Picks
| id | name | why | gap |
|---|---|---|---|
| 3215 | Magma Wyrm | fire coils, snake, stone teeth, blast | serpent summon |
| 3204 | Law of Gravity | halo, launch, cage plus void, teeth | gravity crush |
| 3225 | Winter Prison | roots, cage, ice flower, shatter | imprison ultimate |
| 3261 | Birth of the Wildwood | rain, roots, lotus, feathers | nature summon |
| 3286 | Call to Renewal | soul stream, heal sign, bird | revive/heal ultimate |

Verdict: worth it for cinematic ultimates only.

#### Franchise resemblance
None firm. "Call of the Ruby Bird" and "Magma Wyrm" are generic phoenix/wyrm tropes.

Evidence (file:line): shared/mythos.js:30-42 (density, lod, segments, materials), `:72-73` (uniforms); shared/mythosScore.js:84,110,155 (mote counts, impact ages, particle counts); shared/spellContacts.js:26-40.

#### All 100

| id | name | element | s | builders / cue chain | gist |
|---|---|---|---|---|---|
| 3201 | Twinheart Comet | Cosmos | 5.6 | pearl+orbit > helix > shower+star > shock+dust | helix then shower/star |
| 3202 | Atlas of Dead Suns | Shadow | 6.4 | grid+veil > spokes > void+arms > rupture | spokes then void/arms |
| 3203 | Mirror of the Moon | Ice | 5.9 | lune+rain > arch > pearl+field > sweep+wave | arch then pearl/field |
| 3204 | Law of Gravity | Cosmos | 6.1 | halo > launch+orbit > cage+void > teeth+blast | launch/orbit then cage/void |
| 3205 | Satellite Solstice | Light | 4.7 | orbit+pyre > halo+sun > cross > rays+shower | halo/sun then cross |
| 3206 | Cathedral of Silence | Shadow | 7.2 | glyph+roots > ark+harp > gate+cage > veil+soul | ark/harp then gate/cage |
| 3207 | Passage through the Swarm | Cosmos | 4.2 | dust+portal > stream+hail > cannon > orbit+star | stream/hail then cannon |
| 3208 | Planetary Conjunction | Arcane | 6.6 | gear+pearl > scale+halo > helix+orbit > sun+blast | scale/halo then helix/orbit |
| 3209 | The Star Well | Cosmos | 5.4 | coil+seal > void+rain > launch+arms > rupture+veil | void/rain then launch/arms |
| 3210 | Birth of a Horizon | Light | 7.4 | void > grid+star > horizon+sun > sweep+bird | grid/star then horizon/sun |
| 3211 | Call of the Ruby Bird | Fire | 6.2 | pyre+seal > launch+flame > bird+sun > feather+blast | launch/flame then bird/sun |
| 3212 | The Cinder Coffer | Fire | 4.6 | teeth+grid > cage+core > bolt+flame > rupture+pyre | cage/core then bolt/flame |
| 3213 | Crater of Kings | Fire | 5.7 | roots+shock > teeth+glyph > sword+pyre > cannon+blast | teeth/glyph then sword/pyre |
| 3214 | Golden Lungs | Metal | 5.4 | fan+pyre > pearl+helix > sun+horizon > cross+fog | pearl/helix then sun/horizon |
| 3215 | Magma Wyrm | Fire | 6.1 | coil+flame > snake > teeth+sun > blast+dust | snake then teeth/sun |
| 3216 | The Burnt Crown | Fire | 4.3 | halo+rays > scythe+sun > gear+flame > hail+shock | scythe/sun then gear/flame |
| 3217 | Ashkeeper’s Mark | Fire | 5.3 | dust+glyph > launch+seal > helix+pyre > sword+rupture | launch/seal then helix/pyre |
| 3218 | Furnace Threshold | Fire | 6.8 | arch+fog > gate+flame > cannon+rays > roots+pyre | gate/flame then cannon/rays |
| 3219 | The First Hearth | Metal | 4.5 | core+roots > pyre+flame > lotus+pearl > fog+feather | pyre/flame then lotus/pearl |
| 3220 | Dawn after the Fire | Light | 6.9 | shower+fog > shock+teeth > bird+star > sun+rain | shock/teeth then bird/star |
| 3221 | Polar Spire | Ice | 5.5 | snow+seal > core+field > launch+cross > hail+dust | core/field then launch/cross |
| 3222 | Brittle Cosmos | Ice | 6.7 | veil+halo > pearl+snow > arms+field > rupture+rain | pearl/snow then arms/field |
| 3223 | The Crystal Codex | Arcane | 5.3 | harp+glyph > fan+core > arch+grid > feather+veil | fan/core then arch/grid |
| 3224 | Glacier Nail | Ice | 4.1 | hail+cross > sword > snow+teeth > shock+fog | sword then snow/teeth |
| 3225 | Winter Prison | Ice | 6.2 | roots+rain > cage+seal > ark+snow > field+rupture | cage/seal then ark/snow |
| 3226 | Looking-Glass Blizzard | Ice | 5.6 | fog+grid > sweep+hail > helix+snow > wave+star | sweep/hail then helix/snow |
| 3227 | Shard Magnetic Pole | Metal | 5.1 | halo+shock > coil+gear > core+bolt > rays+rupture | coil/gear then core/bolt |
| 3228 | Cradle of Rime | Ice | 5.8 | lune+fan > pearl+shell > core+rain > lotus+snow | pearl/shell then core/rain |
| 3229 | Breath of Permafrost | Ice | 4.9 | teeth+fog > snake+hail > horizon+field > sweep+dust | snake/hail then horizon/field |
| 3230 | Winter’s Last Fracture | Ice | 6.5 | snow+arch > field+gear > cage+cross > sun+wave | field/gear then cage/cross |
| 3231 | The Drowned Throne | Water | 6.2 | wave+roots > teeth+pearl > shell+ark > coil+rain | teeth/pearl then shell/ark |
| 3232 | Moonless Tides | Water | 5.4 | lune+stream > void+wave > arms+rain > horizon+fog | void/wave then arms/rain |
| 3233 | Wave of the West | Water | 5.2 | fan+wave > stream+coil > shell+sweep > blast+rain | stream/coil then shell/sweep |
| 3234 | Shoal of Light | Water | 4.6 | rain+orbit > halo+stream > snake+pearl > feather+wave | halo/stream then snake/pearl |
| 3235 | Treasury of the Bay | Water | 5.9 | shell+dust > core+harp > portal+rain > cannon+wave | core/harp then portal/rain |
| 3236 | Inverted Falls | Air | 4.8 | rain+horizon > shock+stream > launch+wave > ark+fog | shock/stream then launch/wave |
| 3237 | Crown of the Storm Sea | Water | 6.6 | coil+halo > cage+wave > bolt+shell > rays+rain | cage/wave then bolt/shell |
| 3238 | The Sleeping Deep | Water | 7.1 | fog+seal > eye+wave > snake+arms > gate+void | eye/wave then snake/arms |
| 3239 | Parting of the Seas | Water | 5.4 | stream+cross > sword+wave > ark+field > arch+rain | sword/wave then ark/field |
| 3240 | Reef of Radiance | Water | 5.7 | roots+pearl > field+shell > harp+lotus > soul+wave | field/shell then harp/lotus |
| 3241 | The Stormbearer’s Edge | Lightning | 4.2 | glyph+bolt > launch+sword > cross+blast > shock+pyre | launch/sword then cross/blast |
| 3242 | Hurricane Wings | Air | 5.1 | fog+feather > bird+helix > fan+bolt > shower+wave | bird/helix then fan/bolt |
| 3243 | Orb Lightning | Lightning | 4.8 | orbit+star > pearl+bolt > halo+cannon > blast+fog | pearl/bolt then halo/cannon |
| 3244 | Polarity Shift | Metal | 4.9 | scale+grid > teeth+gear > bolt+core > sweep+rupture | teeth/gear then bolt/core |
| 3245 | Forking Thunder | Lightning | 4.1 | launch+pyre > cross+bolt > fan+shower > rays+dust | cross/bolt then fan/shower |
| 3246 | Cyclone Heart | Air | 5.7 | coil+dust > eye+helix > orbit+feather > snake+shock | eye/helix then orbit/feather |
| 3247 | Induction Cage | Lightning | 5.2 | spokes+seal > cage+bolt > gear+pearl > rupture+star | cage/bolt then gear/pearl |
| 3248 | Skybreaker | Lightning | 6.1 | horizon+fog > launch+core > cannon+bolt > ark+pyre | launch/core then cannon/bolt |
| 3249 | The Cloud Forge | Metal | 6.4 | halo+veil > gear+flame > sword+bolt > hail+pyre | gear/flame then sword/bolt |
| 3250 | Aurora Discharge | Arcane | 5.8 | veil+harp > lace+bolt > horizon+fan > shower+star | lace/bolt then horizon/fan |
| 3251 | The Siege Clock | Metal | 5.6 | gear+clock > grid+launch > cannon+shock > hail+flame | grid/launch then cannon/shock |
| 3252 | Heliostat Battery | Metal | 5.7 | sun+gear > scale+rays > fan+cannon > sweep+pyre | scale/rays then fan/cannon |
| 3253 | Orbital Lance | Metal | 4.7 | orbit+glyph > cross+shower > sword+core > teeth+pyre | cross/shower then sword/core |
| 3254 | Weightless Forge | Metal | 6.3 | pyre+teeth > launch+halo > gear+core > sword+rain | launch/halo then gear/core |
| 3255 | Charge Tower | Lightning | 5.6 | seal+grid > field+helix > cage+bolt > cannon+star | field/helix then cage/bolt |
| 3256 | Three Lines of Defense | Metal | 5.9 | teeth+seal > arch+gear > horizon+grid > cage+star | arch/gear then horizon/grid |
| 3257 | The Brass Horn | Metal | 5.4 | shell+gear > helix+fan > rays+shock > blast+feather | helix/fan then rays/shock |
| 3258 | Planetary Mill | Metal | 6.2 | orbit+spokes > halo+gear > scythe+shock > dust+field | halo/gear then scythe/shock |
| 3259 | Engine Room Heart | Metal | 5.2 | core+pyre > gear+grid > helix+cannon > rupture+fog | gear/grid then helix/cannon |
| 3260 | Starward Bridge | Arcane | 6.9 | roots+harp > arch+portal > stream+launch > gate+veil | arch/portal then stream/launch |
| 3261 | Birth of the Wildwood | Nature | 6.7 | pearl+rain > roots+teeth > lotus+ark > soul+feather | roots/teeth then lotus/ark |
| 3262 | The Mountain Stirs | Earth | 5.2 | dust+coil > shock+teeth > field+roots > core+rupture | shock/teeth then field/roots |
| 3263 | Pollen Sanctuary | Nature | 5.4 | dust+lotus > harp+roots > veil+bird > soul+rain | harp/roots then veil/bird |
| 3264 | Cairn at the Crossroads | Earth | 5.5 | cross+dust > gear+teeth > core+halo > spokes+shock | gear/teeth then core/halo |
| 3265 | Venom in Bloom | Poison | 4.9 | fog+pearl > lotus+snake > cage+roots > blast+veil | lotus/snake then cage/roots |
| 3266 | The Thorn Spider | Poison | 5.3 | lace+roots > eye+grid > fan+teeth > scythe+fog | eye/grid then fan/teeth |
| 3267 | Petrified Storm | Earth | 6.2 | bolt+shower > halo+shock > ark+teeth > rupture+dust | halo/shock then ark/teeth |
| 3268 | Pact of the Great Tree | Nature | 7.4 | glyph+rain > launch+roots > cage+lotus > heal+bird | launch/roots then cage/lotus |
| 3269 | Adrift in Stone | Earth | 5.8 | field+veil > sweep+teeth > hail+stream > shock+blast | sweep/teeth then hail/stream |
| 3270 | Chasm Blossom | Nature | 6.1 | shock+roots > core+lotus > bird+feather > soul+star | core/lotus then bird/feather |
| 3271 | Shadow’s Debt | Shadow | 6.2 | scale+eye > void+scythe > lace+cage > soul+dust | void/scythe then lace/cage |
| 3272 | Midnight Sceptre | Shadow | 5.4 | lune+core > glyph+sword > rays+eye > portal+veil | glyph/sword then rays/eye |
| 3273 | Rite of the Last Drop | Blood | 5.6 | rain+seal > coil+pearl > scythe+helix > blast+soul | coil/pearl then scythe/helix |
| 3274 | The Sable Tide | Shadow | 5.9 | veil+stream > eye+shell > void+horizon > wave+rupture | eye/shell then void/horizon |
| 3275 | Ruby Malediction | Blood | 5.3 | lace+glyph > cage+bolt > cross+scythe > shower+pyre | cage/bolt then cross/scythe |
| 3276 | Weight of Dreams | Shadow | 6.8 | feather+veil > harp+lune > shell+void > hail+fog | harp/lune then shell/void |
| 3277 | Blood Garden | Blood | 5.8 | teeth+rain > roots+lace > lotus+eye > rupture+pyre | roots/lace then lotus/eye |
| 3278 | Blade Beyond the Veil | Shadow | 4.8 | arch+veil > portal+sword > sweep+scythe > void+star | portal/sword then sweep/scythe |
| 3279 | Treachery of Light | Blood | 5.5 | heal+star > sun+cross > eye+void > shock+rupture | sun/cross then eye/void |
| 3280 | Death of a Constellation | Cosmos | 7.6 | grid+halo > arms+lune > bolt+void > shower+dust | arms/lune then bolt/void |
| 3281 | Wellspring of Hope | Light | 5.6 | coil+rain > lotus+heal > launch+soul > bird+pearl | lotus/heal then launch/soul |
| 3282 | Wings of Life | Nature | 5.2 | roots+feather > bird+heal > pearl+lace > veil+rain | bird/heal then pearl/lace |
| 3283 | The Everlasting Bastion | Light | 6.3 | seal+field > ark+gear > cage+glyph > rays+soul | ark/gear then cage/glyph |
| 3284 | Grace of Crystals | Ice | 5.9 | core+harp > heal+snow > field+lotus > launch+feather | heal/snow then field/lotus |
| 3285 | Gratitude of the Stars | Cosmos | 5.8 | lune+star > spokes+veil > heal+arms > rain+soul | spokes/veil then heal/arms |
| 3286 | Call to Renewal | Light | 6.8 | soul+roots > launch+heal > sun+bird > feather+shock | launch/heal then sun/bird |
| 3287 | Garden Oath | Nature | 5.3 | harp+rain > lotus+seal > arch+heal > veil+fan | lotus/seal then arch/heal |
| 3288 | Litany of Courage | Light | 5.8 | glyph+scale > sword+heal > bird+halo > rays+rain | sword/heal then bird/halo |
| 3289 | Path of Light | Light | 5.2 | horizon+seal > stream+spokes > cross+launch > gate+soul | stream/spokes then cross/launch |
| 3290 | Moonlit Refuge | Ice | 6.4 | lune+veil > arch+snow > ark+heal > pearl+feather | arch/snow then ark/heal |
| 3291 | The Zeroth Hour | Arcane | 6.6 | clock+gear > spokes+void > grid+bolt > star+rupture | spokes/void then grid/bolt |
| 3292 | Leap Through Ages | Cosmos | 5.2 | portal+clock > snake+launch > gate+cross > orbit+star | snake/launch then gate/cross |
| 3293 | Loop of Prophecy | Arcane | 6.1 | lace+clock > eye+orbit > helix+gear > soul+glyph | eye/orbit then helix/gear |
| 3294 | Fate Rewoven | Arcane | 6.9 | harp+grid > scale+lace > scythe+clock > lotus+rain | scale/lace then scythe/clock |
| 3295 | Still the Sun | Light | 6.3 | sun+clock > cage+spokes > void+gear > cross+shower | cage/spokes then void/gear |
| 3296 | Genesis of a Realm | Cosmos | 7.8 | pearl+void > star+arms > grid+portal > horizon+field | star/arms then grid/portal |
| 3297 | The Infinite Spectrum | Arcane | 7.3 | core+seal > fan+orbit > gate+harp > rays+bird | fan/orbit then gate/harp |
| 3298 | Kingdom Under Stars | Cosmos | 7.6 | shower+rain > teeth+arch > ark+lune > sun+halo | teeth/arch then ark/lune |
| 3299 | Judgment of Yesterday | Light | 7.2 | scale+clock > glyph+sun > sword+cannon > shock+feather | glyph/sun then sword/cannon |
| 3300 | A World Beyond the End | Cosmos | 8.4 | void+roots > rupture+arms > sun+bird > lotus+heal | rupture/arms then sun/bird |

### 7. gesture (Kinetic Gestures, 3301-3400)

#### What it is
Four shape words per preset drawn from 53 path types (packs/gesture/buffers.js `paths`; positions in pathShader.js `trace`), at onsets 0/.14/.31/.57 (catalog.js gestureBeatWindows).

| family | words |
|---|---|
| cuts and strikes | spark, slash, claws, dash, zigzag, sword, crossing, twin, fist, crash, lance, arc, arrows |
| nature and matter | wings, feathers, leaves, stalk, field, bloom, lake, drops, rain, mist, fish, ash, ink |
| structures | mirrors, cage, chains, glyphs, circle, clock, wall, column, stalagmites, shards, threads, eye |
| energy | orbit, flare, spiral, storm, ribbon, braid, fan, wave, blast, reverberate, wound, cracks, stars, sparks, forks |

#### How it is drawn
Entirely GPU: two instanced draws. A strip instanced per stroke evaluates its curve in the vertex shader, and a quad cloud samples the same function for splinters, mist, glitter and contact rings (renderer.js, buffers.js, dustShader.js). Painted fragment shader with core, glow, echo and highlight copies; special looks for feathers, prisms, mirrors, chains, runes, blades. Alpha blending, no depth write.

#### Cost
2 draws. At LOD 0, density 1: 103-344 stroke instances of 190 vertices each and about 1,820-1,860 particle quads (computed from buffers.js tables). Curve maths runs per vertex (and several times for tangents), so vertex cost is the thing to profile; stroke overdraw from 3.4x-wide halo copies. Segments 94/68/46/29, halo and echo copies dropped at lod>=2 or toon. CPU: three uniforms. No geometry rebuild.

#### Time
Pure. All one-shot, 2.2-6.1 s. Contacts from beat windows and per-shape fractions (contacts.js), with up to .044 of duration scatter between strokes.

#### Sliders
density, turbulence (amp), seed (phase offset), colours, duration.

#### Overlap and novelty
Overlaps the sweep/smear/slash set (azure-sweep, weapon-smear, thousand-slashes) and spirit. New: fist/palm impact cone, mirror and glass shard walls, fish/lake motifs. The best pure-GPU slash engine of the eight.

#### Picks
| id | name | why | gap |
|---|---|---|---|
| 3301 | Dawn Riposte | 2.4 s spark, slash, wings | counter-attack |
| 3306 | Crimson Reversal | wound, ribbon, claws, cracks | claw/beast melee |
| 3311 | Ember Palm Rhythm | spark, fist, wave, blast | unarmed fire strike |
| 3345 | Glass Cage | cage, mirrors, threads, shards | crystal trap |
| 3381 | Evernight Bow | eye, arc, arrows, stars | archer skill |

#### Franchise resemblance
None firm. Generic fantasy names.

Evidence (file:line): packs/gesture/renderer.js:14-25 (2 draws, pure update); packs/gesture/buffers.js:8,25-35,99 (counts, particle and copy rules, grid); packs/gesture/contacts.js:9,16; packs/gesture/catalog.js:127.

#### All 100

| id | name | element | s | builders / cue chain | gist |
|---|---|---|---|---|---|
| 3301 | Dawn Riposte | Light | 2.4 | spark slash wings spark | slash answered by wings |
| 3302 | Bamboo Whisper | Nature | 3.8 | field stalk fan leaves | stalk answered by fan |
| 3303 | Falcon Dive | Air | 2.6 | feathers wings spiral crash | wings answered by spiral |
| 3304 | Moon Mirror | Water | 3.9 | lake arc mirrors drops | arc answered by mirrors |
| 3305 | Weightless Pulse | Arcane | 4.7 | cage orbit bloom flare | orbit answered by bloom |
| 3306 | Crimson Reversal | Blood | 2.9 | wound ribbon claws cracks | ribbon answered by claws |
| 3307 | Flickering Flash | Lightning | 2.2 | spark dash zigzag stars | dash answered by zigzag |
| 3308 | Inner Eye Seal | Shadow | 4.3 | eye glyphs chains ash | glyphs answered by chains |
| 3309 | Northern Edge | Ice | 3.1 | lake slash stalagmites shards | slash answered by stalagmites |
| 3310 | Crane's Final Flight | Light | 4.2 | feathers fan wings leaves | fan answered by wings |
| 3311 | Ember Palm Rhythm | Fire | 2.9 | spark fist wave blast | fist answered by wave |
| 3312 | Lightning Braid | Lightning | 3.7 | storm braid column forks | braid answered by column |
| 3313 | Frozen Curtain | Ice | 4.4 | field wall mirrors shards | wall answered by mirrors |
| 3314 | Seven Seals | Arcane | 4.9 | circle glyphs spiral stars | glyphs answered by spiral |
| 3315 | Scarlet Web | Blood | 3.1 | wound threads cage drops | threads answered by cage |
| 3316 | Silent Boil | Water | 3.8 | lake column braid mist | column answered by braid |
| 3317 | Star Hunter | Cosmos | 4.5 | eye lance arrows stars | lance answered by arrows |
| 3318 | Paper Kite Shadow | Shadow | 3.5 | ink fan dash ash | fan answered by dash |
| 3319 | Iron Dust Edge | Metal | 3.8 | field sword spiral sparks | sword answered by spiral |
| 3320 | Fire Carousel | Fire | 4.1 | circle orbit claws blast | orbit answered by claws |
| 3321 | Lotus Prison | Nature | 5.2 | lake bloom cage leaves | bloom answered by cage |
| 3322 | Velocity Tunnel | Air | 2.3 | storm dash orbit mist | dash answered by orbit |
| 3323 | Bell Strike | Light | 3.4 | circle fist reverberate flare | fist answered by reverberate |
| 3324 | Double Helix | Arcane | 3.6 | twin braid crossing stars | braid answered by crossing |
| 3325 | Needle Wheel | Metal | 3.5 | circle arrows orbit shards | arrows answered by orbit |
| 3326 | Lantern Fish Dance | Water | 4.5 | lake fish ribbon drops | fish answered by ribbon |
| 3327 | Pixel Scatter | Cosmos | 3.1 | eye mirrors wall shards | mirrors answered by wall |
| 3328 | Brush Frenzy | Blood | 2.7 | ink zigzag slash drops | zigzag answered by slash |
| 3329 | Pale Rose | Ice | 4.4 | wound bloom stalk shards | bloom answered by stalk |
| 3330 | Sky Breach | Lightning | 3.4 | storm column lance crash | column answered by lance |
| 3331 | Inverted Cascade | Water | 3.9 | field wave column drops | wave answered by column |
| 3332 | Memory Splinter | Cosmos | 4.6 | twin mirrors eye stars | mirrors answered by eye |
| 3333 | Viper's Coil | Nature | 4.1 | field spiral chains leaves | spiral answered by chains |
| 3334 | Tunnel Ignition | Fire | 2.6 | storm lance dash sparks | lance answered by dash |
| 3335 | Ash Fan | Shadow | 3.1 | ink fan reverberate ash | fan answered by reverberate |
| 3336 | Sky Fang | Ice | 2.9 | spark lance stalagmites cracks | lance answered by stalagmites |
| 3337 | Constellation Fall | Cosmos | 4.7 | circle stars rain crash | stars answered by rain |
| 3338 | Demon Sickle | Blood | 3.2 | wound arc threads ash | arc answered by threads |
| 3339 | Clock Fracture | Arcane | 4.1 | eye clock crossing shards | clock answered by crossing |
| 3340 | Second Impact Echo | Light | 2.8 | twin fist dash sparks | fist answered by dash |
| 3341 | Underground Thunder | Lightning | 3.6 | field zigzag stalagmites forks | zigzag answered by stalagmites |
| 3342 | Scroll Unfurling | Metal | 4.2 | ink wall glyphs sparks | wall answered by glyphs |
| 3343 | Shadow Hop | Shadow | 2.6 | twin dash mirrors mist | dash answered by mirrors |
| 3344 | Spring Eddy | Nature | 4.2 | feathers spiral bloom leaves | spiral answered by bloom |
| 3345 | Glass Cage | Ice | 4.3 | cage mirrors threads shards | mirrors answered by threads |
| 3346 | Blazing Mill | Fire | 3.3 | circle crossing fan ash | crossing answered by fan |
| 3347 | Zenith Split | Light | 3.8 | spark sword column flare | sword answered by column |
| 3348 | Deep Sea Flare | Water | 4.5 | eye fish spiral mist | fish answered by spiral |
| 3349 | Blood Weave | Blood | 3.2 | ink braid ribbon cracks | braid answered by ribbon |
| 3350 | Raging Gale | Air | 3.3 | storm claws wings mist | claws answered by wings |
| 3351 | Thread Constellation | Cosmos | 4.6 | field threads stars flare | threads answered by stars |
| 3352 | Shrine Collapse | Metal | 3.7 | cage wall fist crash | wall answered by fist |
| 3353 | Purple Knot | Arcane | 4.8 | circle braid glyphs blast | braid answered by glyphs |
| 3354 | Azure Serpent | Water | 5.3 | storm ribbon fish drops | ribbon answered by fish |
| 3355 | Folding Wind | Air | 3.6 | feathers fan wave mist | fan answered by wave |
| 3356 | Plasma Knuckle | Lightning | 2.7 | spark fist zigzag forks | fist answered by zigzag |
| 3357 | Swallowed Sun | Shadow | 4.6 | circle eye orbit ash | eye answered by orbit |
| 3358 | Petal Vault | Nature | 3.5 | field stalk wings bloom | stalk answered by wings |
| 3359 | Red Hot Wire | Fire | 4.3 | wound threads wall sparks | threads answered by wall |
| 3360 | Icy Tears | Ice | 4.1 | eye rain bloom shards | rain answered by bloom |
| 3361 | Chained Lightning | Lightning | 3.9 | cage chains lance sparks | chains answered by lance |
| 3362 | Scarlet Plumage | Blood | 4.3 | feathers wings rain drops | wings answered by rain |
| 3363 | Edge Halo | Metal | 3.1 | spark orbit sword shards | orbit answered by sword |
| 3364 | Thousandth Instant | Arcane | 5.2 | twin clock cage stars | clock answered by cage |
| 3365 | Flight Through Light | Light | 3.1 | eye wings dash flare | wings answered by dash |
| 3366 | Empty Arena | Air | 4.3 | circle reverberate storm mist | reverberate answered by storm |
| 3367 | Drifting Archipelago | Cosmos | 5.6 | field stalagmites orbit stars | stalagmites answered by orbit |
| 3368 | Thorn Awakening | Nature | 4.4 | wound stalk claws leaves | stalk answered by claws |
| 3369 | Fire on the Waves | Fire | 3.9 | lake wave arrows ash | wave answered by arrows |
| 3370 | Ink Rain | Shadow | 4.1 | ink rain chains drops | rain answered by chains |
| 3371 | Submerged Squall | Water | 3.4 | lake spiral crossing blast | spiral answered by crossing |
| 3372 | Dancing Discs | Light | 4.6 | twin orbit mirrors sparks | orbit answered by mirrors |
| 3373 | Hail Sphere | Ice | 4.2 | storm orbit rain cracks | orbit answered by rain |
| 3374 | Black Tornado | Shadow | 4.4 | ink spiral column ash | spiral answered by column |
| 3375 | Magnetic Spires | Metal | 3.9 | twin stalagmites arrows shards | stalagmites answered by arrows |
| 3376 | Ember Ribbon Flight | Fire | 3.6 | spark ribbon wings flare | ribbon answered by wings |
| 3377 | Enchanted Mechanism | Arcane | 4.9 | cage clock threads sparks | clock answered by threads |
| 3378 | Silver Leap | Air | 2.8 | field dash arc leaves | dash answered by arc |
| 3379 | Water Guillotine | Water | 3.2 | storm wall slash drops | wall answered by slash |
| 3380 | Subdermal Light | Blood | 3.9 | wound glyphs column blast | glyphs answered by column |
| 3381 | Evernight Bow | Cosmos | 4.8 | eye arc arrows stars | arc answered by arrows |
| 3382 | Dragon Charge | Fire | 3.5 | ink ribbon lance crash | ribbon answered by lance |
| 3383 | Grove Awakening | Nature | 5.4 | field bloom wings flare | bloom answered by wings |
| 3384 | Broken Time Echo | Ice | 4.7 | twin clock stalagmites mist | clock answered by stalagmites |
| 3385 | Circuit Heart | Lightning | 3.5 | circle threads zigzag sparks | threads answered by zigzag |
| 3386 | Shield Breaker | Metal | 3.3 | cage reverberate slash cracks | reverberate answered by slash |
| 3387 | Solar Carp | Light | 3.9 | lake fish wings stars | fish answered by wings |
| 3388 | Pit of Sorrow | Shadow | 4.8 | wound eye stalagmites ash | eye answered by stalagmites |
| 3389 | Comet Cut | Cosmos | 3.2 | storm dash slash flare | dash answered by slash |
| 3390 | Winged Seeds | Air | 4.1 | feathers wings stalk leaves | wings answered by stalk |
| 3391 | Blood Clock | Blood | 4.2 | twin clock claws drops | clock answered by claws |
| 3392 | Spirit Impact | Arcane | 3.5 | ink glyphs fist blast | glyphs answered by fist |
| 3393 | Gravity Shear | Cosmos | 5.1 | storm orbit wall crash | orbit answered by wall |
| 3394 | Crack of Heaven | Lightning | 3.7 | eye crossing rain forks | crossing answered by rain |
| 3395 | Kindled Mask | Fire | 4.3 | cage eye claws sparks | eye answered by claws |
| 3396 | Verdant Maze | Nature | 5.2 | circle wall stalk leaves | wall answered by stalk |
| 3397 | Fountain Edge | Water | 3.8 | lake sword braid drops | sword answered by braid |
| 3398 | Reflection Ray | Light | 4.2 | twin mirrors lance flare | mirrors answered by lance |
| 3399 | Steel Meteor | Metal | 3.3 | field rain fist cracks | rain answered by fist |
| 3400 | Horizon Awakening | Arcane | 6.1 | circle wings clock blast | wings answered by clock |

### 8. grimoire (Ancient Grimoire, 3401-3500)

#### What it is
Celestia's engine (packs/grimoire/index.js calls `celestia(group,r,draw,{school:1})`) plus 18 own cues: hive (hex shield), lens (double lens with rays), wand, gild (gold shavings), crystal, quilt (woven runes), knot, erode (falling facets), well, ray (diagonal beam), mirror, dart, tower, blossom, moths, blocks, flareline, chimes. The rest of its words are celestia cues.

#### How it is drawn, cost, time
Identical to celestia: 2 draws, 1,024 residue quads cinematic, LOD the same, pure. `school:1` adds a small glint tweak (celestia/shaders.js, `theme==1`). 78 one-shot, 22 loop, 2.8-8.2 s. Contacts from shared/scoreContacts.js: only celestia cue names are in its hit table, so grimoire-only cues (ray, dart, blocks...) produce no contact.

#### Sliders
As celestia.

#### Overlap and novelty
Overlaps magic-barrier, arcane-matrix, continuous-beam, black-hole. New: hexagon-cell barrier, lens/mirror optics, moths, books and wand school-magic dressing.

#### Picks
| id | name | why | gap |
|---|---|---|---|
| 3401 | Amber Bastion | wand raises a hex ward, lens, gold dust | hex-cell shield |
| 3402 | Shelter in the Snow | loop: well, crystals, hex dome, curtain | sustained ice shelter |
| 3410 | Cushioned Blow | comet caught by wave and hex ward | absorb reaction (add a contact by hand) |

Verdict: not worth importing as a pack; port the `hive` and `lens` cues alongside celestia if wings are wanted.

#### Franchise resemblance
"Ancient Grimoire" with wand and books is a generic school-of-magic look; no franchise marks found. Keep house art away from a wizard-school styling.

Evidence (file:line): packs/grimoire/index.js:186-187 (wraps celestia); shared/celestia/shaders.js:164 (theme 1); shared/celestia.js:56-63; shared/scoreContacts.js:23-35.

#### All 100

| id | name | element | s | builders / cue chain | gist |
|---|---|---|---|---|---|
| 3401 | Amber Bastion | Light | 5.3 | wand hive lens gild | hive then lens |
| 3402 | Shelter in the Snow | Ice | 6.4* | basin crystal hive veil | crystal then hive |
| 3403 | Closing the Rift | Arcane | 3.8 | rip quilt hive knot | quilt then hive |
| 3404 | Scribe’s Nullification | Shadow | 4.7 | books hive erode well | hive then erode |
| 3405 | Beam Refraction | Cosmos | 3.6 | ray hive mirror dart | hive then mirror |
| 3406 | Lantern Spire | Water | 5.8* | tower lens hive sun | lens then hive |
| 3407 | Pollen Ward | Nature | 6.1* | tree hive blossom moths | hive then blossom |
| 3408 | Gateless Keep | Earth | 5.7 | fault blocks hive nest | blocks then hive |
| 3409 | A Thousand Splinters | Lightning | 4.1 | hive storm cross crystal | storm then cross |
| 3410 | Cushioned Blow | Air | 3.5 | comet tide hive feathers | tide then hive |
| 3411 | Silver Comma | Arcane | 2.8 | wand dart moon flareline | dart then moon |
| 3412 | Record of the Blaze | Fire | 3.7 | books ray dart embers | ray then dart |
| 3413 | Sky Stitch | Ice | 4.4 | quilt steps dart arrow | steps then dart |
| 3414 | Sunlit Dispatch | Light | 3.4 | sun lens ray gild | lens then ray |
| 3415 | Reversed Flight | Cosmos | 3.9 | arrow mirror dart sphere | mirror then dart |
| 3416 | Piercing the Plate | Earth | 3.5 | blocks ray fault erode | ray then fault |
| 3417 | Course Correction | Lightning | 3.3 | wand lens dart storm | lens then dart |
| 3418 | Upstream Thread | Water | 3.7 | veil dart tide knot | dart then tide |
| 3419 | Shadow Inquiry | Shadow | 3.9 | moon ray well rip | ray then well |
| 3420 | Wind from the South | Air | 4.6 | flock flareline dart spiral | flareline then dart |
| 3421 | Alchemy of Ruins | Light | 5.1 | blocks erode gild sun | erode then gild |
| 3422 | Summer Effigy | Light | 5.7 | tower tree gild moths | tree then gild |
| 3423 | Coin of Fate | Light | 4.4 | lens altar mirror gild | altar then mirror |
| 3424 | Golden Shroud | Light | 6.1* | veil quilt gild embers | quilt then gild |
| 3425 | Copper Root | Earth | 4.2 | wand fault tree gild | fault then tree |
| 3426 | Feast of Sparks | Fire | 3.5 | crown gild moths comet | gild then moths |
| 3427 | Light Beneath the Crust | Light | 4.8 | sphere crystal erode gild | crystal then erode |
| 3428 | Noon Shard | Light | 3.1 | gild dart cross flareline | dart then cross |
| 3429 | Thawing Memory | Ice | 4.6 | books crystal gild tide | crystal then gild |
| 3430 | Brass Stair | Light | 5.3 | steps chimes gild blades | chimes then gild |
| 3431 | Bottomless Well | Shadow | 6.8* | knot well sphere flareline | well then sphere |
| 3432 | Missing Chapter | Cosmos | 5.3 | books tower well erode | tower then well |
| 3433 | Silence After the Storm | Lightning | 4.9 | storm well knot basin | well then knot |
| 3434 | Stone Heavier Than Night | Earth | 4.3 | fault blocks well comet | blocks then well |
| 3435 | Division of Space | Shadow | 4.9 | mirror rip well cross | rip then well |
| 3436 | Equinox | Cosmos | 6.5* | sun mirror moon well | mirror then moon |
| 3437 | Calling the Void | Shadow | 5.7 | wand knot well hands | knot then well |
| 3438 | Sourceless Falls | Water | 6.1* | well veil chimes basin | veil then chimes |
| 3439 | Chimney Wind | Air | 4.4 | tower well spiral feathers | well then spiral |
| 3440 | Last Ink | Shadow | 4.7 | quilt well ray erode | well then ray |
| 3441 | Spring in Midwinter | Nature | 5.6 | crystal blossom tree moths | blossom then tree |
| 3442 | Lights on the Path | Arcane | 6.4* | steps moths chimes flareline | moths then chimes |
| 3443 | Whisper in Leaves | Nature | 6.8* | tree knot moths flock | knot then moths |
| 3444 | Fabric of Rain | Water | 5.1 | chimes quilt veil tide | quilt then veil |
| 3445 | Compass Rose | Arcane | 5.9* | wand blossom star spiral | blossom then star |
| 3446 | Twilight Glade | Cosmos | 7.4* | moon tree chimes moths | tree then chimes |
| 3447 | House of Mist | Air | 5.9 | arch quilt tower veil | quilt then tower |
| 3448 | Garden on the Cliff | Nature | 5.3 | blocks fault blossom lilies | fault then blossom |
| 3449 | Unravelling Thorns | Arcane | 4.6 | knot rose erode moths | rose then erode |
| 3450 | Meadow Breeze | Air | 4.1 | blossom tide flock flareline | tide then flock |
| 3451 | Palace of the North | Ice | 6.3* | basin tower crystal crown | tower then crystal |
| 3452 | Splitting the Geode | Earth | 4.6 | sphere fault crystal dart | fault then crystal |
| 3453 | Cloud Anvil | Lightning | 4.4 | storm blocks smite flareline | blocks then smite |
| 3454 | Glass Thaw | Water | 5.2 | mirror crystal erode basin | crystal then erode |
| 3455 | Obsidian Arch | Shadow | 4.9 | arch crystal bow arrow | crystal then bow |
| 3456 | Continental Shift | Earth | 5.7 | fault steps blocks tide | steps then blocks |
| 3457 | Ice Lute | Ice | 5.6* | harp chimes crystal star | chimes then crystal |
| 3458 | Inverted Mountain | Earth | 5.1 | tower blocks hour comet | blocks then hour |
| 3459 | Firing Clay | Fire | 4.8 | blocks smite erode embers | smite then erode |
| 3460 | Glacier Wreath | Ice | 5.3 | lilies knot crystal moon | knot then crystal |
| 3461 | Mirror Gallery | Arcane | 6.8* | arch mirror lens steps | mirror then lens |
| 3462 | Storm Lens | Lightning | 4.8 | sphere lens storm smite | lens then storm |
| 3463 | Beyond the Water Wall | Water | 5.7* | veil mirror basin moths | mirror then basin |
| 3464 | Crooked Looking Glass | Shadow | 4.4 | mirror knot rip sickle | knot then rip |
| 3465 | Light Interception | Light | 4.1 | dart lens chains star | lens then chains |
| 3466 | Bending the Horizon | Cosmos | 5.2 | tide lens mirror sphere | lens then mirror |
| 3467 | Last Ray of Winter | Ice | 4.3 | crystal lens ray moon | lens then ray |
| 3468 | Reflected Bloom | Arcane | 6.7* | basin blossom mirror rose | blossom then mirror |
| 3469 | Spark Magnification | Fire | 3.8 | embers lens sun comet | lens then sun |
| 3470 | Line of Sight | Air | 3.9 | wand mirror bow flareline | mirror then bow |
| 3471 | Windborne Library | Air | 6.9* | books tower flock quilt | tower then flock |
| 3472 | Sealing Wax | Arcane | 4.4 | wand quilt altar gild | quilt then altar |
| 3473 | Endless Page | Cosmos | 7.2* | books knot hour spiral | knot then hour |
| 3474 | Spell Written in Rain | Water | 4.9 | veil books wand ray | books then wand |
| 3475 | Burnt Parchment | Fire | 4.1 | books quilt erode embers | quilt then erode |
| 3476 | Stellar Manuscript | Cosmos | 6.1 | wand books lens star | books then lens |
| 3477 | Ice Lace | Ice | 5.1 | knot quilt crystal cross | quilt then crystal |
| 3478 | Forest Tale | Nature | 5.8 | books tree blossom chimes | tree then blossom |
| 3479 | Black Margin | Shadow | 4.6 | books mirror erode rip | mirror then erode |
| 3480 | Ciphered Map | Arcane | 4.8 | quilt sphere steps dart | sphere then steps |
| 3481 | Midday Bell | Light | 5.5 | hour chimes sun flareline | chimes then sun |
| 3482 | A Minute to Dawn | Arcane | 6.4* | moon hour lens blossom | hour then lens |
| 3483 | Last Drop Echo | Water | 5.3 | basin chimes sphere tide | chimes then sphere |
| 3484 | Loop of Seasons | Arcane | 7.8* | hour tree crystal blossom | tree then crystal |
| 3485 | Night Clock | Cosmos | 7.6* | sphere hour knot chimes | hour then knot |
| 3486 | Sand of Memories | Earth | 4.6 | hour erode steps gild | erode then steps |
| 3487 | Storm Between Pages | Lightning | 4.5 | books chimes storm dart | chimes then storm |
| 3488 | Enchanted Monsoon | Water | 5.8 | knot spiral veil ray | spiral then veil |
| 3489 | Solstice Fire | Fire | 5.6 | star tower sun embers | tower then sun |
| 3490 | Orchard Reborn | Nature | 6.5 | erode tree moths blossom | tree then moths |
| 3491 | Citadel of a Thousand Mirrors | Arcane | 6.8 | tower mirror hive ray | mirror then hive |
| 3492 | Death of a Constellation | Shadow | 6.4 | star well erode gild | well then erode |
| 3493 | Porcelain Sky | Ice | 6.5 | quilt arch crystal fault | arch then crystal |
| 3494 | Grand Revision | Cosmos | 7.1 | books knot lens flareline | knot then lens |
| 3495 | March of Giants | Earth | 5.8 | steps blocks tower storm | blocks then tower |
| 3496 | Timeless Garden | Nature | 8.2* | hour blossom tree quilt | blossom then tree |
| 3497 | Final Bulwark | Lightning | 6.3 | chains hive storm erode | hive then storm |
| 3498 | Solar Library | Light | 7.3 | books sun tower gild | sun then tower |
| 3499 | Falling Ocean | Water | 6.7 | well sphere veil crystal | sphere then veil |
| 3500 | Dawn After a Thousand Winters | Arcane | 7.8 | crystal chimes blossom sun | chimes then blossom |

### Recommended order
1. frontier (cheap, short, physical, fills the biggest gap). 2. gesture (GPU slashes). 3. biome and spirit (cheap, distinct styles; rename spirit forms). 4. mythos (ultimates). 5. a handful from vault (CPU heavy). 6. celestia and grimoire: cue code only.

Porting note: packs depend on core/material.js (and core/glsl), core/rng.js, core/geometry/*, shared/scoreGeometry.js, core/dispose.js; contacts depend on engine/events/*. Apache-2.0: keep LICENSE and NOTICE with ported files.

### Not determined
Real frame times, screen coverage, visual quality, r180 compile success, exact vertex counts for spirit, frontier, celestia, grimoire and mythos.

## Packs 3501 to 4500

Source read as text only (eteru-src/repo/src); nothing was executed. Visual quality was not judged: every "looks like" below is inferred from the code and every pick needs an eyes-on check. Paths are relative to src/. The 100-row tables were generated by script from the catalog text and eteru.json; "phrase" is a summary of the first and last step of the preset's recipe.

### 0. What is common to all ten

- **Nature.** No pack is 100 separate designs. Each is a small vocabulary of path/shape builders, and a preset is a short recipe string over it. Every recipe in every pack is unique (no two rows share the same token list).
- **Renderer contract.** Own pack geometry is built once on the CPU with a seeded generator (core/rng.js), then animated on the GPU from a time/phase uniform. Exception: `babylon` rewrites vertex buffers on the CPU every new frame.
- **Materials.** `ShaderMaterial` through `fxMaterial` (core/material.js), shared program cache limit 1536 (core/material.js:8), `colorspace_fragment` injected (core/material.js:13-16).
- **No lights in any pack. No scene-colour read, no canvas.** The only depth read is the optional host soft-particle pass (engine/particleDepth.js:38-76: depth render target plus `copyTextureToTexture`), active only when the host renders through it.
- **Shared layers added on top of every one of these ten kinds** (registered at effects/classic/runtime.js:96-97, built at engine/engine.js:69-74; the public API always loads the classic runtime, api/index.js:141). Count them in every cost figure:

| layer | when | adds | evidence |
|---|---|---|---|
| transport ("secondary drift") | LOD 0-1, not `eco` | 1 additive instanced-quad draw, max(16, round(498*density*(.76 if natural))) instances | effects/cinema/transport.js:101,106,118 |
| contact volume | LOD 0 and the preset has a blast/quake/splash contact with power > .3 | 1 instanced raymarched ellipsoid proxy, 13 taps per pixel (5 for eco/toon/stylized); 256x256 RG `DataTexture` | transport.js:102-105; effects/collections/spatial.js:33,101-110; effects/volumeNoise.js:22 |
| atmosphere | main layer only | instanced raymarched fog ellipsoids `[11,8,6,4][lod]`, plus "glancing rays" at LOD 0-1; 128x128 RG `DataTexture` | effects/cinema/atmosphere.js:22,237,248-249 |

  So the draw ranges below are **pack-own draws**; with layers add up to 4 more at LOD 0 (drift, volume, fog, rays). The layers are separable: a port can leave them out or make them opt-in, which I recommend.
- **Time.** `update(t)` of the ten pack renderers and the three layers is a pure function of `t` (and wind): grep over packs/, shared/, core/, engine/ found no Math.random, Date.now, performance.now or delta stepping in these paths. Wind itself is `windAt(config, t)` (engine/engine.js:26). The emitter wraps or clamps time (engine/engine.js:99), and `shieldMode:'still'` freezes it at .42 of the cycle (engine/engine.js:104).
- **LOD.** `setLOD` rebuilds geometry (not a cheap toggle); density budget [1,.72,.44,.22], LOD >= 2 forces `eco` quality.
- **Generic sliders honoured** by all: `colors[3]`, `seed`, `density`, `turbulence`, `quality`, `style` (cinematic/natural/stylized/toon), size/scale/height/girth/stretch, `rate`, `energy`, `duration`, `loop`, `wind`. None of these ten kinds declares a `params` schema.
- **r180 vs r187.** Only core features are used: `ShaderMaterial`, instanced buffer geometry, BufferAttribute.addUpdateRange (exists in r180), `DataTexture` RG, `forceSinglePass`, `copyTextureToTexture` (signature changed in the r16x-r18x range; test the soft pass on r180). No WebGPU/TSL. I found nothing that requires r187, but this was not verified by running.
- **Two upstream bugs.** shared/forceContacts.js:13 compares `element==='Woda'` (Polish left over), so prism/psyche water splashes never fire. shared/scoreContacts.js:25 compares `scaleTag==='wielki'`, so umbra's large-scale impact mass is never used.

### 0b. Biome shapes used by tempest and duel (shared/biomeShapes.js, labels from shared/cueScores.js)

| shape | seen as | strands | motion |
|---|---|---|---|
| dew | dew condensation | 39 | wipes on, tail follows, slight spin |
| funnel | mist intake | 23 | wipes on, tail follows, slight spin |
| cap | storm front | 26 | sways/flows |
| hail | hail | 43 | streaks downstream, wind-pushed |
| orbit | satellite orbit | 11 | spins about vertical |
| slug | projectile strike | 16 | head travels along path |
| ash | ash gust | 33 | sways/flows |
| pressure | pressure wave | 25 | head travels along path |
| river | river current | 18 | sways/flows |
| flare | plasma flare | 25 | head travels along path |
| cross | weapon clash | 14 | fast slash sweep |
| edge | blade arc | 9 | fast slash sweep |
| ward | spell shield | 16 | grows outward/up |
| drill | rush | 14 | fast slash sweep |
| parry | parry | 14 | fast slash sweep |
| axe | axe | 14 | fast slash sweep |
| wedge | ice wedge | 19 | grows outward/up |
| sabre | running cut | 6 | fast slash sweep |
| counter | riposte | 10 | fast slash sweep |
| steel | steel storm | 29 | head travels along path |
| creep | ground veins | 17 | grows outward/up |
| lotus | energy bloom | 17 | grows outward/up |
| stamen | luminous filaments | 29 | grows outward/up |
| swarm | spark swarm | 45 | spins about vertical |
| trunk | twisted columns | 13 | grows outward/up |
| arch | ward arch | 10 | grows outward/up |
| hanging | hanging strands | 31 | sways/flows |
| fern | feather fan | 28 | grows outward/up |
| jaws | snapping jaws | 19 | contracts inward |
| spit | debris arc | 27 | head travels along path |
| fall | falling seeds | 34 | streaks downstream, wind-pushed |
| grove | rising spires | 24 | grows outward/up |
| mushroom | cloud bloom | 38 | grows outward/up |
| web | web | 19 | grows outward/up |
| hood | dome | 19 | grows outward/up |
| lance | straight thrust | 9 | fast slash sweep |
| spray | spray | 48 | head travels along path |
| petals | falling petals | 37 | streaks downstream, wind-pushed |
| braid | double braid | 9 | grows outward/up |
| tide | surge | 14 | sways/flows |
| branch | branching streams | 33 | grows outward/up |
| lattice | grid | 14 | grows outward/up |
| tether | coiled thread | 6 | sways/flows |
| cocoon | cocoon | 18 | spins about vertical |
| burst | detonation | 47 | head travels along path |
| crown | spiked crown | 21 | grows outward/up |
| bow | drawn bow | 9 | fast slash sweep |
| dart | converging darts | 16 | head travels along path |
| shards | shard volley | 43 | streaks downstream, wind-pushed |
| spine | rising spikes | 15 | grows outward/up |
| sickle | crescent | 8 | fast slash sweep |
| twin | twin slashes | 10 | fast slash sweep |
| coil | coil | 8 | spins about vertical |
| whip | whip | 6 | fast slash sweep |
| snare | closing snare | 10 | wipes on, tail follows, slight spin |
| basket | woven cage | 22 | grows outward/up |
| inward | compression | 32 | wipes on, tail follows, slight spin |
| cut | cleave | 5 | fast slash sweep |
| split | rift | 12 | fast slash sweep |
| spiral | spiral | 5 | spins about vertical |
| needles | needle volley | 36 | head travels along path |
| claw | claw marks | 12 | fast slash sweep |
| crash | vertical strike | 16 | head travels along path |
| fork | fork | 17 | grows outward/up |
| frond | spreading fronds | 24 | grows outward/up |
| surf | breaking wave | 20 | sways/flows |
| wing | wingspan | 32 | grows outward/up |
| wakes | ground wake | 20 | fast slash sweep |
| bell | bell | 29 | spins about vertical |
| trident | trident | 15 | grows outward/up |
| spring | jet | 6 | sways/flows |
| shelf | shelf | 15 | grows outward/up |
| cataract | waterfall | 33 | streaks downstream, wind-pushed |
| rib | vault | 19 | grows outward/up |
| helix | double helix | 13 | spins about vertical |
| veil | veil | 20 | sways/flows |
| fountain | fountain | 24 | grows outward/up |
| fan | fan | 22 | head travels along path |
| shoal | shoal | 32 | head travels along path |
| pool | pool | 14 | spins about vertical |
| knot | knot | 6 | spins about vertical |
| auger | auger | 8 | fast slash sweep |
| break | breakup | 22 | head travels along path |
| rain | rain | 50 | streaks downstream, wind-pushed |
| twister | funnel | 18 | spins about vertical |
| fissure | fissure | 12 | fast slash sweep |
| geysers | geysers | 24 | grows outward/up |
| plates | breach | 18 | grows outward/up |
| islands | levitation | 17 | spins about vertical |
| field | force field | 22 | spins about vertical |
| crush | recoil | 27 | head travels along path |
| glass | hourglass | 16 | spins about vertical |
| dunes | dunes | 17 | sways/flows |
| tremor | vibration | 8 | fast slash sweep |
| comet | comet | 12 | head travels along path |
| stairs | staggered ledges | 11 | grows outward/up |
| leaves | foliage | 35 | streaks downstream, wind-pushed |
| plume | smoke column | 15 | sways/flows |
| bolt | lightning | 6 | fast slash sweep |
| prism | prism | 11 | grows outward/up |

### curse (3501-3600, "Cursed Seals")

**Verdict: worth a handful; cheapest pack with ground control and debuffs.**

**1. Composition.** packs/curse/catalog.js: name|palette seconds S/M/L beat..., 6-9 beats, each beat = onset percent + motif + optional rotation. 12 palettes (flux, red, force, ion, noir, acid, amber, shrine, ember, scar, jade, edge). Renderer shared/spirit.js in "domain" mode.

Own motifs (packs/curse/index.js): sink/repel (19 spiral strokes running in/out), lens (13 lines bending round a point), split (two diverging braids), spark (5 branching jagged bolts), cage (12 rising bars and rings), boil (26 bubbling rings), fault (two branching ground rifts), null (concentric rings, empty centre), tooth (two jaws, 13 fangs), cuff (two manacles), grid/veilwall (11 bars as grid or wall), punch (converging lines then burst and flash), nail (vertical spike), ink (23 radial blots), sigil (heptagram), sting (converging twisted spike), rift (offset slashes), eclipse (ring stack and arcs), spine (17 vertebrae), divide (13 split spokes).

Shared gestures (shared/spirit/gestures.js), also used by breath: sweeps (arc, scoop, hook, bell); slashes (line, slice, dart, fall, reed); crosscuts (twin, cross, fork); seals (tri, polygon, square, seal); shoal; box; ground rings (floor, pool, waves, press, lift, roar, invert); gates (arcane, dome, ribs, gate, bars, veil); orbs (clock, halo, eye, mirror, orb, hole, palm); spirals (hour, helix, knot, lasso, drain, spiral, braid); pages (chain, lock, script, pages, quill, brush); flowers (lotus, flake, wreath, wings, thorn, crown, spires); rays (fan, needles, sun, flare, glint, spray, shards, swarm, sky); lightning (web, bolt, quake, scar, zig); weather (mist, plume, flame, jet, foam, rain, wisp, wave, gust); projectiles (comet, droplet, arrow).

**2. Drawing.** Two merged static buffers: camera-facing ribbons (tip-to-tail reveal, noise, toon and real modes; order 7) and spark quads (4 vertices each, not instanced, 7 sprite kinds with floor bounce; order 9). `NormalBlending`, `depthWrite:false`, `DoubleSide`, `forceSinglePass` (shared/spirit.js:45-70). No textures.

**3. Cost.** 2 draws at every LOD (+ layers). Tessellation factor [1,.82,.59,.39][lod] x .91 toon x 1.12 ultra (shared/spirit.js:62); cheaper line shader at LOD >= 2 (spirit.js:70); spark count follows density, .65 for eco (spirit/brush.js:41).

**4. Time.** One-shot, 2.4-6.5 s. Pure: only `time`, `age`, `wind` uniforms (shared/spirit.js:72-75). Contacts come from a gesture table with per-gesture delay and type (shared/spiritContacts.js:21); looped copies emit none.

**5. Sliders.** Generic set; `spiritScore` is an editable recipe string (onset+gesture), which is the most interesting authoring handle.

**6. r180.** Nothing specific.

**7. Overlap.** Seals/binding/cage overlap `binding-curse`, `darkchain-detonation`, spell indicators, `dimensional-rend`. New: restraint and body-horror gestures (fang jaws, manacles, vertebrae, ink-brush calligraphy, gravity press/invert) and timed melee "punch" accents.

**8. Picks.**

| id | name | why (from the code) | gap it fills |
|---|---|---|---|
| 3505 | Anchor of Matter | orb, nail, cuffs and chain closing into a sink | root/anchor debuff on a target |
| 3566 | Axis Sever | grid and reed lines then a cross cut and split spokes | spatial execution cut with a clear hit |
| 3522 | Black Tide | ink pool rising into a wall of teeth | shadow ground wave |
| 3592 | Cathedral of Teeth | gate, spires, ribs, fangs, dome | boss domain cast |
| 3533 | Courtyard of Whispers | mist gate, wall, eye, cage, seal | arena-closing ritual without damage |
| 3510 | Bent Horizon | fault, lens, rift and split | reality-distortion debuff |

**9. Borrowed.** The pack reads as a homage to a popular sorcery-and-curses manga (cursed-energy wording, closed-domain idea, punch-accent names). Rename the pack and any "Domain" wording; individual preset names are generic.

#### All 100 (curse)

| id | name | element | builders | phrase |
|---|---|---|---|---|
| 3501 | Weight of Absence | Cosmos | glint sink lens null spark repel shards | glint first, shards last |
| 3502 | Broken Poles | Arcane | split cuff spark drain punch divide | split first, divide last |
| 3503 | Floating Cobblestones | Earth | quake lift shards sink press fault plume | quake first, plume last |
| 3504 | Pressure Fold | Arcane | wave lens rift line repel gust | wave first, gust last |
| 3505 | Anchor of Matter | Shadow | orb nail cuff chain sink scar | orb first, scar last |
| 3506 | Endless Exhale | Lightning | spiral lens dome null helix repel mist | spiral first, mist last |
| 3507 | Pulse in a Vacuum | Blood | floor punch eclipse sink roar spark | floor first, spark last |
| 3508 | Reversed Plumb | Cosmos | spine press invert lift split repel sky | spine first, sky last |
| 3509 | Scale of Shadows | Shadow | mirror cuff hour ink sink veil | mirror first, veil last |
| 3510 | Bent Horizon | Arcane | line fault lens null rift divide flare | line first, flare last |
| 3511 | Storm Knuckles | Lightning | spark palm punch bolt spray roar | spark first, roar last |
| 3512 | Buried Fist | Earth | pool fault spires punch lift quake | pool first, quake last |
| 3513 | Serpentine Reprisal | Poison | wisp spine hook sting tooth mist | wisp first, mist last |
| 3514 | Collision of Scars | Blood | scar split punch punch cross ink repel | scar first, repel last |
| 3515 | Second of Silence | Shadow | clock null hour nail punch glint | clock first, glint last |
| 3516 | Palm Ignition | Fire | boil palm spark punch flame plume | boil first, plume last |
| 3517 | Strike from the Mirror | Arcane | square mirror rift punch fork shards | square first, shards last |
| 3518 | Ram Elbow | Metal | bars cuff hook punch fault spray | bars first, spray last |
| 3519 | Midnight Kick | Arcane | mist scoop arc spark repel ribs | mist first, ribs last |
| 3520 | Fifth Bone | Shadow | spine ribs tooth punch ink shards veil | spine first, veil last |
| 3521 | Signed Sentence | Shadow | pages quill ink script sigil nail lock | pages first, lock last |
| 3522 | Black Tide | Shadow | pool ink wave veilwall tooth spray | pool first, spray last |
| 3523 | Spilled Testament | Blood | seal fault drain ink pages divide mist | seal first, mist last |
| 3524 | Drop on Glass | Arcane | mirror droplet ink web lens scar shards | mirror first, shards last |
| 3525 | Lightning Graffiti | Lightning | grid brush ink spark zig sigil bolt | grid first, bolt last |
| 3526 | Squid Eye | Shadow | mist braid ink eye spine sting sink | mist first, sink last |
| 3527 | Ink Lips | Shadow | brush brush tooth ink roar needles | brush first, needles last |
| 3528 | Blurred Map | Arcane | pages grid pool ink rift gate invert | pages first, invert last |
| 3529 | Night Blister | Poison | thorn boil ink orb divide swarm | thorn first, swarm last |
| 3530 | Fire Calligraphy | Fire | glint script ink flame sigil sun spray | glint first, spray last |
| 3531 | Oath of Six Walls | Light | polygon floor cage veilwall sigil lock halo | polygon first, halo last |
| 3532 | Doorless Cell | Cosmos | grid bars box cuff null press divide | grid first, divide last |
| 3533 | Courtyard of Whispers | Shadow | mist gate veilwall wisp eye cage seal | mist first, seal last |
| 3534 | Cornered Flame | Fire | flame ribs cage boil sun split plume | flame first, plume last |
| 3535 | Great Clamp | Metal | chain twin cuff tooth lock nail shards | chain first, shards last |
| 3536 | Mirror Loop | Arcane | mirror lasso rift cage lens invert sky | mirror first, sky last |
| 3537 | Buried Altar | Earth | spires gate sigil press fault quake mist | spires first, mist last |
| 3538 | Double Partition | Lightning | line grid split veilwall spark shards | line first, shards last |
| 3539 | Acid Chamber | Poison | pool boil bars dome tooth mist rain | pool first, rain last |
| 3540 | Membrane Beyond | Arcane | veil eclipse web lens sting rift waves | veil first, waves last |
| 3541 | Venom Stitch | Poison | scar zig sting thorn boil spray | scar first, spray last |
| 3542 | Raven Rib | Shadow | quill spine ribs wings sink ink | quill first, ink last |
| 3543 | Avalanche Teeth | Metal | rain spires tooth fall shards fault quake | rain first, quake last |
| 3544 | Salamander Crest | Fire | comet boil spine flame crown fan | comet first, fan last |
| 3545 | Beast Beneath | Blood | orb ribs palm tooth ink spine roar | orb first, roar last |
| 3546 | Copper Bird | Earth | quill wings lift spark sting fall plume | quill first, plume last |
| 3547 | Tongue of Dusk | Shadow | eye tooth braid sting hook ink | eye first, ink last |
| 3548 | Mantis Armor | Arcane | polygon cage fork hook sting split shards | polygon first, shards last |
| 3549 | Tempest Scales | Lightning | spine spark ribs helix bolt divide mist | spine first, mist last |
| 3550 | Gravity Maw | Cosmos | lens orb sink tooth null drain eclipse | lens first, eclipse last |
| 3551 | Zenith Nail | Light | sun nail seal bolt quake halo | sun first, halo last |
| 3552 | Two-Sided Knife | Metal | line split dart cross spark scar | line first, scar last |
| 3553 | Wall Piercer | Cosmos | veilwall arrow lens nail rift shards | veilwall first, shards last |
| 3554 | Three Sentences | Shadow | tri nail nail nail ink sigil press | tri first, press last |
| 3555 | Orbital Puncture | Arcane | clock spiral lens sting eclipse comet divide | clock first, divide last |
| 3556 | Long Reckoning | Blood | chain nail cuff drain tooth spray | chain first, spray last |
| 3557 | Shrapnel Threads | Metal | web needles spark split shards fan roar | web first, roar last |
| 3558 | Overload Blade | Lightning | reed spark line fault bolt repel | reed first, repel last |
| 3559 | Ember Harpoon | Fire | flame nail hook chain press boil | flame first, boil last |
| 3560 | Dead Light Javelin | Shadow | halo null dart sting scar ink sky | halo first, sky last |
| 3561 | Vacuum Equation | Cosmos | pages grid lens hour null sink divide | pages first, divide last |
| 3562 | Division by Shadow | Shadow | eclipse mirror split rift divide sky | eclipse first, sky last |
| 3563 | Curve of Time | Arcane | clock hour spine invert lens sigil glint | clock first, glint last |
| 3564 | Fatal Chessboard | Shadow | floor grid square nail ink cage press | floor first, press last |
| 3565 | Echo Cube | Lightning | roar box spark grid repel dome waves | roar first, waves last |
| 3566 | Axis Sever | Metal | grid line reed cross divide split shards | grid first, shards last |
| 3567 | Clock of Captives | Light | halo cuff clock bars hour lock sigil | halo first, sigil last |
| 3568 | Between Points | Arcane | twin spark knot lens rift punch spray | twin first, spray last |
| 3569 | Broken Continuum | Cosmos | gate rift line fault grid divide mist | gate first, mist last |
| 3570 | Prayer of Numbers | Arcane | script sigil polygon grid spiral lotus glint | script first, glint last |
| 3571 | Well Beneath the City | Shadow | spires quake sink fault hole invert plume | spires first, plume last |
| 3572 | Molten Fissure | Fire | scar fault boil jet flame divide spray | scar first, spray last |
| 3573 | Thunder Wall | Lightning | bolt spark veilwall press roar fault rain | bolt first, rain last |
| 3574 | Desert Tribunal | Earth | gust gate tooth sigil nail quake plume | gust first, plume last |
| 3575 | Heart Pillar | Blood | glint punch spine lift jet ink rain | glint first, rain last |
| 3576 | Blight Bloom | Poison | floor boil lotus thorn sting swarm mist | floor first, mist last |
| 3577 | Far Bank | Arcane | pool rift mirror wave veilwall drain sky | pool first, sky last |
| 3578 | Shard Underfoot | Metal | glint shards fault sting spray floor | glint first, floor last |
| 3579 | Black Star Rising | Arcane | floor lift null eclipse sun spark sky | floor first, sky last |
| 3580 | Sacrificial Chasm | Shadow | seal nail fault ink tooth hole mist | seal first, mist last |
| 3581 | Betrothed to Shadow | Shadow | wreath cuff mirror ink sigil lock | wreath first, lock last |
| 3582 | Torn Ribbon Curse | Blood | braid knot split scar divide spray | braid first, spray last |
| 3583 | Oath of Thorns | Poison | thorn cuff sting seal ink swarm veil | thorn first, veil last |
| 3584 | Ash Witness | Earth | plume eye spine sigil press divide gust | plume first, gust last |
| 3585 | Untouchable Vault | Light | box chain lock cage repel sun seal | box first, seal last |
| 3586 | Fire Pact | Fire | palm sigil flame cuff spark crown plume | palm first, plume last |
| 3587 | Witness of the Void | Shadow | eye grid cuff null nail eclipse mist | eye first, mist last |
| 3588 | Liar's Noose | Arcane | script lasso cuff chain sink knot glint | script first, glint last |
| 3589 | Law of Lightning | Lightning | pages sigil bolt spark polygon nail seal | pages first, seal last |
| 3590 | No Return | Cosmos | gate null veilwall cuff seal rift repel | gate first, repel last |
| 3591 | Dimensionless Night | Arcane | grid drain lens split null spark eclipse divide sky | grid first, sky last |
| 3592 | Cathedral of Teeth | Shadow | gate spires ribs tooth dome ink roar quake | gate first, quake last |
| 3593 | Storm Devourer | Lightning | rain bolt spark sink cage boil repel flare | rain first, flare last |
| 3594 | Burnt Geometry | Fire | square grid box boil fault flame divide plume | square first, plume last |
| 3595 | Red Circle of Guilt | Blood | floor sigil chain cuff punch ink eclipse rain | floor first, rain last |
| 3596 | Heart of a Heavy Star | Cosmos | sky orb sink lens null spine sun repel | sky first, repel last |
| 3597 | Leaden Sanctuary | Metal | bars veilwall cage nail press shards fault quake | bars first, quake last |
| 3598 | Garden of Final Sleep | Arcane | mist pool lotus spine eye rift eclipse swarm | mist first, swarm last |
| 3599 | Womb of Shifting Earth | Earth | fault quake tooth boil lift spires divide plume | fault first, plume last |
| 3600 | Beyond Zero | Shadow | glint split rift hour sink null invert repel sky | glint first, sky last |

### pyre (3601-3700, "Pyre Spellbook")

**Verdict: moderate value; mostly more fire, but the staged structure is useful.**

**1. Composition.** `name|spectrum|seconds|b1 b2 b3 b4`; a beat `a+b` layers two ops. All Fire. Shares compiler shared/spellbook.js, shared/mythos.js, shared/mythosScore.js with ritual. Variants 50-59 add a mid-clip freeze.

Op vocabulary (both spellbooks):
- Stroke ops (ribbons along a path, count/width/spin per op): bird, ark, lotus, shell, cross, stream, roots, helix, sweep, arch, launch, shower, grid, rays, lace, cage, snake, shock, flame, spokes, horizon, arms, bolt, cannon, sword, feather, snow, scale, portal, harp, orbit, scythe, fan, coil, jet, whip, ink, inferno, vortex, pump, wavefront, burst, prongs, blaze, firewall, meteor, pyramid, crown, lacework, starseal, orrery, thorn, sigils, rings, spire.
- Glyph ops (flat masks): sun, void, clock, pearl, veil, seal, gate, eye, heal, star, lune, glyph, script, detonate, plume, ground impact plate.
- Solid ops (instanced shards): core, field, teeth, hail, gear, rupture, halo, bladeRain.
- Particle ops: rain, pyre, soul, dust, wave, blast, fog, embers.

**2. Drawing.** Up to four batches: path ribbons (order 9, additive except toon), glyph mask quads (order 4, normal), instanced 3D shards (bevelled lathe at LOD 0-1, octahedron at LOD >= 2 or stylized/toon; order 6), spark quads (order 11, additive). All `depthWrite:false`, double-sided (shared/mythos.js:13-43).

**3. Cost.** 1-4 draws (+ layers). Stone counts per op up to 112 and dust up to ~760 x density; detonate 268 x density; path segments `[86 (116 ultra),65,41,26][lod]`; eco x.67 density and forces LOD >= 2 (shared/mythos.js:30-32).

**4. Time.** One-shot, 2.9-7.2 s. Beat onsets about 0, .126, .29, .53 of duration (engine/events/flames.js:4). Pure: phase = clamp(t/duration) (shared/mythos.js:72). Variants 50-59 hold at .365-.518 for .21 of the clip as a pure remap (flames.js:9-10). Contacts from the op table with minimum gap .29 s (shared/spellContacts.js:26-31); variants 34, 35, 40-49, 52, 63 are quiet.

**5. Sliders.** Generic set; the four-beat recipe; a "fire" measure control.

**6. r180.** `LatheGeometry` and instancing only.

**7. Overlap.** Fire bursts/pillar/meteor duplicate `fire-explosion`, `hellfire-pillar`, `meteor-strike`, `rolling-fireburst`, `flame-surge`. New: multi-stage choreographies (charge, release, aftermath), gears/pistons, fire creatures (bird), time-freeze burst, shields made of fire.

**8. Picks.**

| id | name | why (from the code) | gap it fills |
|---|---|---|---|
| 3607 | Ballistic Ascension | launch-stage beats with a blast at 0.8 s | rocket jump / leap-off |
| 3622 | Pressure Stack | fog, pump, inferno burst, launch dust | charged heavy release |
| 3651 | Suspended Burst | clock and gears freeze, then detonate and rupture | delayed/time-stopped explosion |
| 3678 | Foundry Phoenix | pump, gears, bird, feather burst | fire summon / ultimate |
| 3650 | Rescue Curtain | veil, firewall, bird, embers, no contact | fire wall/defence |
| 3655 | Interrupted Avalanche | hail and gears, meteor, shockwave | boss fire-and-rock ultimate |

**9. Borrowed.** None seen in the names.

#### All 100 (pyre)

| id | name | element | builders | phrase |
|---|---|---|---|---|
| 3601 | Twin Recoil | Fire | pyre+coil jet+flame launch+embers shock+fog | pyre and coil first, shock and fog last |
| 3602 | Forge Leap | Fire | roots+embers pump+blast jet+launch burst+dust | roots and embers first, burst and dust last |
| 3603 | Comet Dash | Fire | pearl+pyre meteor+jet sweep+blast shock+wave | pearl and pyre first, shock and wave last |
| 3604 | Cloud Pivot | Fire | helix+launch scythe+jet vortex+embers meteor+burst | helix and launch first, meteor and burst last |
| 3605 | Orbital Drive | Fire | orbit+pyre pump+gear jet+helix sun+star | orbit and pyre first, sun and star last |
| 3606 | Ember Corkscrew | Fire | coil+fog helix+jet snake+pyre shower+blast | coil and fog first, shower and blast last |
| 3607 | Ballistic Ascension | Fire | pyre+shock launch+burst arch+jet feather+embers | pyre and shock first, feather and embers last |
| 3608 | Flame Propeller | Fire | pump+gear arms+jet spokes+blast launch+star | pump and gear first, launch and star last |
| 3609 | Skim the Surface | Fire | wave+fog stream+jet whip+wave horizon+embers | wave and fog first, horizon and embers last |
| 3610 | Final Afterburner | Fire | coil+pump jet+pyre launch+inferno burst+shower | coil and pump first, burst and shower last |
| 3611 | Ignition Edge | Fire | pearl+embers sword+pyre sweep+flame prongs+star | pearl and embers first, prongs and star last |
| 3612 | Steel Talon | Fire | gear+pyre prongs+fan sword+meteor rupture+blast | gear and pyre first, rupture and blast last |
| 3613 | Dance of Sickles | Fire | scythe+pyre whip+lune prongs+vortex burst+feather | scythe and pyre first, burst and feather last |
| 3614 | Plasma Lunge | Fire | spokes+star sword+jet cannon+bolt shock+embers | spokes and star first, shock and embers last |
| 3615 | Incandescent Cross | Fire | cross+pyre prongs+embers sweep+cross star+blast | cross and pyre first, star and blast last |
| 3616 | Rain of Molten Steel | Fire | pyre+gear sword+launch bladeRain+shower teeth+embers | pyre and gear first, teeth and embers last |
| 3617 | Ash Lash | Fire | dust+flame whip+snake ink+burst sweep+fog | dust and flame first, sweep and fog last |
| 3618 | Fan of Sparks | Fire | fan+pyre bladeRain+vortex scythe+feather embers+blast | fan and pyre first, embers and blast last |
| 3619 | Flash Duel | Fire | pearl+cross sword+bolt prongs+jet sweep+star | pearl and cross first, sweep and star last |
| 3620 | Smelter's Harvest | Fire | field+pyre scythe+ink bladeRain+firewall rupture+dust | field and pyre first, rupture and dust last |
| 3621 | Turbine Heart | Fire | gear+flame pump+core spokes+jet vortex+embers | gear and flame first, vortex and embers last |
| 3622 | Pressure Stack | Fire | fog+pyre pump+teeth inferno+burst launch+dust | fog and pyre first, launch and dust last |
| 3623 | Piston Shot | Fire | pump+coil gear+bolt cannon+jet blast+shock | pump and coil first, blast and shock last |
| 3624 | Circuit Overload | Fire | grid+bolt roots+pump inferno+gear detonate+burst | grid and bolt first, detonate and burst last |
| 3625 | Stellar Gearbox | Fire | gear+orbit sun+spokes pump+cannon jet+star | gear and orbit first, jet and star last |
| 3626 | Rotary Furnace | Fire | teeth+pyre vortex+gear inferno+arms bladeRain+dust | teeth and pyre first, bladeRain and dust last |
| 3627 | Pressure Relief | Fire | fog+halo cage+pump burst+jet wavefront+blast | fog and halo first, wavefront and blast last |
| 3628 | Core Meltdown | Fire | core+field coil+gear sun+inferno burst+rupture | core and field first, burst and rupture last |
| 3629 | Detonation Chamber | Fire | pump+ark gear+cage pearl+jet detonate+shock | pump and ark first, detonate and shock last |
| 3630 | Hydraulic Hammer | Fire | gear+wave pump+stream meteor+teeth wave+blast | gear and wave first, wave and blast last |
| 3631 | Script of Soot | Fire | pyre+fog ink+stream whip+glyph feather+dust | pyre and fog first, feather and dust last |
| 3632 | Sign of Noon | Fire | sun+embers ink+cross rays+vortex star+rays | sun and embers first, star and rays last |
| 3633 | Night Script | Fire | lune+pyre ink+lace eye+prongs scythe+embers | lune and pyre first, scythe and embers last |
| 3634 | Knot of Sparks | Fire | pearl+whip lace+ink helix+jet arms+pyre | pearl and whip first, arms and pyre last |
| 3635 | Brushstroke | Fire | stream+pyre ink+fan sweep+feather whip+blast | stream and pyre first, whip and blast last |
| 3636 | Seal of the Hearth | Fire | seal+flame ink+lotus cage+sun burst+fog | seal and flame first, burst and fog last |
| 3637 | Vermilion Circle | Fire | lune+ink portal+vortex glyph+arms blaze+shock | lune and ink first, blaze and shock last |
| 3638 | Storm Script | Fire | veil+rain ink+bolt grid+whip inferno+jet | veil and rain first, inferno and jet last |
| 3639 | Record of Ashes | Fire | roots+dust harp+ink clock+flame feather+embers | roots and dust first, feather and embers last |
| 3640 | Firebird's Signature | Fire | ink+pyre arch+feather bird+blaze sun+shower | ink and pyre first, sun and shower last |
| 3641 | Gale Wall | Fire | dust+roots firewall+wavefront blaze+bolt shock+fog | dust and roots first, shock and fog last |
| 3642 | Paladin's Mantle | Fire | seal+arch blaze+sword ark+pyre fan+embers | seal and arch first, fan and embers last |
| 3643 | Boiler Guard | Fire | pump+seal cage+firewall blast+gear vortex+shock | pump and seal first, vortex and shock last |
| 3644 | Sentinel Wings | Fire | launch+flame bird+jet arch+vortex cross+feather | launch and flame first, cross and feather last |
| 3645 | Cooling Dome | Fire | stream+fog ark+snow vortex+jet wave+embers | stream and fog first, wave and embers last |
| 3646 | Charcoal Armor | Fire | teeth+dust field+blaze cage+core rupture+firewall | teeth and dust first, rupture and firewall last |
| 3647 | Reactor Shield | Fire | gear+core grid+vortex cage+orbit arms+jet | gear and core first, arms and jet last |
| 3648 | Escape Ring | Fire | shock+seal blaze+vortex firewall+arch launch+pyre | shock and seal first, launch and pyre last |
| 3649 | Emergency Stairway | Fire | roots+pyre pump+helix gear+launch jet+fan | roots and pyre first, jet and fan last |
| 3650 | Rescue Curtain | Fire | fog+veil heal+firewall lace+ark bird+embers | fog and veil first, bird and embers last |
| 3651 | Suspended Burst | Fire | clock+gear burst+shock detonate+blast rupture+embers | clock and gear first, rupture and embers last |
| 3652 | Minute Without Heat | Fire | lune+clock snow+flame vortex+inferno wavefront+pyre | lune and clock first, wavefront and pyre last |
| 3653 | Sparks in Amber | Fire | core+pyre clock+field burst+halo arms+embers | core and pyre first, arms and embers last |
| 3654 | Blade Intermission | Fire | clock+sword bladeRain+jet cross+prongs sweep+burst | clock and sword first, sweep and burst last |
| 3655 | Interrupted Avalanche | Fire | snow+gear hail+shower meteor+inferno teeth+shock | snow and gear first, teeth and shock last |
| 3656 | Wind at Rest | Fire | stream+feather clock+whip arms+vortex blast+jet | stream and feather first, blast and jet last |
| 3657 | Swallowed Second | Fire | clock+void flame+eye jet+cage detonate+scythe | clock and void first, detonate and scythe last |
| 3658 | Igniter Loop | Fire | coil+clock pump+gear cannon+bladeRain bolt+burst | coil and clock first, bolt and burst last |
| 3659 | Frozen Wings | Fire | clock+veil bird+snow feather+blaze vortex+launch | clock and veil first, vortex and launch last |
| 3660 | End of Stillness | Fire | gear+grid clock+shower sun+firewall inferno+shock | gear and grid first, inferno and shock last |
| 3661 | Incandescent Tide | Fire | flame+stream wavefront+vortex wave+burst horizon+pyre | flame and stream first, horizon and pyre last |
| 3662 | Petrol Cascade | Fire | fog+rain shower+firewall stream+inferno burst+embers | fog and rain first, burst and embers last |
| 3663 | Abyssal Tide | Fire | coil+wave shell+jet snake+wavefront vortex+fog | coil and wave first, vortex and fog last |
| 3664 | Furnace Wind | Fire | teeth+embers stream+pump whip+wavefront blaze+dust | teeth and embers first, blaze and dust last |
| 3665 | Chimney Breath | Fire | fog+roots flame+helix snake+pyre arch+jet | fog and roots first, arch and jet last |
| 3666 | Eclipse Heat | Fire | sun+lune void+vortex rays+firewall detonate+shower | sun and lune first, detonate and shower last |
| 3667 | Plasma Thunder | Fire | veil+bolt jet+spokes cannon+wavefront star+shock | veil and bolt first, star and shock last |
| 3668 | Copper Aurora | Fire | horizon+embers veil+firewall lace+bird coil+feather | horizon and embers first, coil and feather last |
| 3669 | Blazing Downpour | Fire | rain+star shower+prongs hail+jet burst+wave | rain and star first, burst and wave last |
| 3670 | Storm Mane | Fire | whip+pyre bolt+blaze wavefront+fan stream+blast | whip and pyre first, stream and blast last |
| 3671 | Crimson Lion | Fire | flame+eye prongs+blaze sun+vortex burst+teeth | flame and eye first, burst and teeth last |
| 3672 | Dragon of Burning Ore | Fire | teeth+gear snake+inferno bird+prongs cannon+embers | teeth and gear first, cannon and embers last |
| 3673 | Scarlet Swarm | Fire | lotus+pyre arms+feather bladeRain+whip vortex+blast | lotus and pyre first, vortex and blast last |
| 3674 | Comet Tail | Fire | pearl+launch arch+helix meteor+stream burst+star | pearl and launch first, burst and star last |
| 3675 | Quicksilver Serpent | Fire | gear+coil snake+jet scale+sword sweep+rupture | gear and coil first, sweep and rupture last |
| 3676 | Salamander Crown | Fire | seal+teeth flame+crown snake+bladeRain wavefront+fog | seal and teeth first, wavefront and fog last |
| 3677 | Ash Moth | Fire | veil+flame bird+lace eye+feather blaze+dust | veil and flame first, blaze and dust last |
| 3678 | Foundry Phoenix | Fire | pump+launch gear+inferno bird+sun burst+feather | pump and launch first, burst and feather last |
| 3679 | Hound's Roar | Fire | fog+eye teeth+prongs wavefront+whip shock+star | fog and eye first, shock and star last |
| 3680 | Wolf Sun | Fire | lune+flame rays+prongs sun+jet cross+blast | lune and flame first, cross and blast last |
| 3681 | Subterranean Fire | Fire | roots+pyre teeth+burst field+flame shock+dust | roots and pyre first, shock and dust last |
| 3682 | City Kindling | Fire | grid+embers horizon+flame firewall+inferno detonate+fog | grid and embers first, detonate and fog last |
| 3683 | Dam Break | Fire | ark+fog grid+rupture wavefront+wave stream+jet | ark and fog first, stream and jet last |
| 3684 | River of Steel | Fire | gear+stream shower+bladeRain sweep+firewall blast+spokes | gear and stream first, blast and spokes last |
| 3685 | Piston Volcano | Fire | teeth+pump inferno+launch shower+burst rupture+fog | teeth and pump first, rupture and fog last |
| 3686 | Rift of Wildfire | Fire | roots+bolt portal+flame bladeRain+inferno sweep+embers | roots and bolt first, sweep and embers last |
| 3687 | Sky Ignition | Fire | veil+arms launch+jet sun+bolt horizon+detonate | veil and arms first, horizon and detonate last |
| 3688 | Vertical Shock Front | Fire | spokes+jet arch+cross vortex+cannon wavefront+blast | spokes and jet first, wavefront and blast last |
| 3689 | Crawling Fire | Fire | roots+fog coil+whip flame+wave burst+firewall | roots and fog first, burst and firewall last |
| 3690 | Corequake | Fire | core+shock teeth+bolt rupture+jet arms+inferno | core and shock first, arms and inferno last |
| 3691 | Doom Chalice | Fire | lotus+flame cage+sun void+burst launch+detonate | lotus and flame first, launch and detonate last |
| 3692 | Beyond the Boiler Gate | Fire | gear+arch portal+pump gate+cannon meteor+firewall | gear and arch first, meteor and firewall last |
| 3693 | Banner of Burning Night | Fire | lune+horizon ink+harp bird+bladeRain inferno+feather | lune and horizon first, inferno and feather last |
| 3694 | Ninth Orbit | Fire | orbit+gear arms+jet shower+vortex sun+blast | orbit and gear first, sun and blast last |
| 3695 | Trial by Fire | Fire | scale+flame sword+ink sun+bladeRain detonate+shock | scale and flame first, detonate and shock last |
| 3696 | Inner Sun | Fire | core+orbit pearl+inferno sun+blaze rays+detonate | core and orbit first, rays and detonate last |
| 3697 | City of Smoke | Fire | fog+field grid+teeth horizon+firewall shower+dust | fog and field first, shower and dust last |
| 3698 | Infinite Heat Threshold | Fire | gate+clock void+jet helix+inferno detonate+wavefront | gate and clock first, detonate and wavefront last |
| 3699 | Star's Last Flame | Fire | sun+arms void+rupture coil+blast bird+pyre | sun and arms first, bird and pyre last |
| 3700 | The Great Ignition | Fire | seal+gear pump+vortex jet+inferno detonate+burst | seal and gear first, detonate and burst last |

### prism (3701-3800, "Prismatic Arsenal")

**Verdict: worth importing a few; distinctive faceted style, cheap, readable.**

**1. Composition.** `pigment+length|name|script`, script = cue letters with onset percent (5-6 cues). Renderer shared/frontier.js with `prism:true`, plus extra folded facet geometry (packs/prism/facets.js: foil, node, track). Preset index 24 has a special zigzag dressing.

52 cues (packs/prism/score.js): A triangle flare, B fuse, C flame crown, D pyramid, E jet blast, F wings, G upthrust, H ice grid, I tall needle, J rightward surge, K blade spin, L left cascade, M sheet fracture, N fire band, O collapse, P peaks, Q backdraft, R launch rack, S falling tips, T twin wedges, U frost chips, V split, W fan, X shear, Y beam split, Z short circuit, a auger, b diamond, c heat swirl, d glass rain, e surge, f horizon, g core rupture, h cube, i pillars, j ricochet, k phase shift, l iris, m reverse cut, n paired trails, o cone, p side blast, q quench, r edge ignition, s focal point, t stairs, u shattered mirror, v downstroke, w droplet jet, x rift, y skyburst, z pressure wave.

**2. Drawing.** Merged non-instanced buffers: faceted chips (order 3, `depthWrite:true`), lines (6), flecks (8) and a "folded optics" facet mesh (order 4, `depthWrite:true`, packs/prism/index.js:93,152). Flat-shading from screen derivatives and `fwidth` edge anti-aliasing (shared/frontier/shaders.js:35-101). Normal blending, so it reads on bright backgrounds.

**3. Cost.** Up to 4 draws (+ layers). Sample spacing [1.64,1.22,.78,.47][lod]; density x .56 toon / .74 stylized / .92 natural / .72 eco (shared/frontier.js:26-27); LOD >= 2 or eco drops facet detail and switches shader variant.

**4. Time.** One-shot, 2.4-4.3 s. Pure: phase = 100*clamp(t/duration) (shared/frontier.js:54), `lcg(seed)` at build. Contacts replay the script with dummy tools, gap .185 (shared/forceContacts.js:11-26).

**5. Sliders.** Generic set; `script` recipe string.

**6. r180.** dFdx/fwidth are native in WebGL2; fine.

**7. Overlap.** Ice/crystal pieces overlap `ice-shatter`, `ice-shard`, `ice-pillar-skill`, `prism-guard`. New: hard-edged low-poly faceted combat shapes in any element (blades, cubes, stairs, turrets) as short attacks.

**8. Picks.**

| id | name | why (from the code) | gap it fills |
|---|---|---|---|
| 3724 | Return Knife | shear, reverse cut, ricochet, cube, surge; 2.6 s, early hit | boomerang blade skill |
| 3725 | Neon Zigzag | special dressing on fuse, ricochet, pressure wave | dash/teleport strike |
| 3770 | High Voltage | peaks, short circuit, beam split, impact | faceted electric nuke |
| 3766 | Turret Nest | stairs, cube, launch rack, blade spin | deployable/turret spawn |
| 3776 | Flux Diamond | diamond, ice grid, surge, split, shear | compact crystal strike |

**9. Borrowed.** None seen.

#### All 100 (prism)

| id | name | element | builders | phrase |
|---|---|---|---|---|
| 3701 | Ignition Crown | Fire | B D C I y d | fuse first, glass rain last |
| 3702 | Solar Turbine | Fire | A K l E g | triangle flare first, core rupture last |
| 3703 | Great Moth | Arcane | b F n X u | diamond first, shattered mirror last |
| 3704 | Tunnel Flash | Fire | x G o a y | rift first, skyburst last |
| 3705 | Noon Edge | Light | s Y v M z | focal point first, pressure wave last |
| 3706 | Razor Mill | Metal | r K J p e | edge ignition first, surge last |
| 3707 | Spark Knot | Lightning | Z n T e g | short circuit first, core rupture last |
| 3708 | Split Thruster | Fire | B R N V F y | fuse first, skyburst last |
| 3709 | Plasma Flower | Arcane | A l W C g | triangle flare first, core rupture last |
| 3710 | Stellar Fall | Cosmos | y S d O G z | skyburst first, pressure wave last |
| 3711 | Thermal Cage | Ice | M H h Q u | sheet fracture first, shattered mirror last |
| 3712 | Cold Wedge | Ice | U t T v q | frost chips first, quench last |
| 3713 | Block Storm | Water | w h R i U | droplet jet first, frost chips last |
| 3714 | Mirror Bastion | Ice | r P H J u d | edge ignition first, glass rain last |
| 3715 | Ice Run | Ice | x t j I y U | rift first, frost chips last |
| 3716 | Snow Prism | Ice | d D b s q | glass rain first, quench last |
| 3717 | Tidal Wall | Water | L w H O z | left cascade first, pressure wave last |
| 3718 | Live Frost | Lightning | H U Z e X | ice grid first, shear last |
| 3719 | Frozen Bloom | Ice | M I W F d q | sheet fracture first, quench last |
| 3720 | Crystal Collapse | Ice | i b h v M U | pillars first, frost chips last |
| 3721 | Crimson Drift | Metal | J p j V r | rightward surge first, edge ignition last |
| 3722 | Heat Ram | Fire | N T J z M | fire band first, sheet fracture last |
| 3723 | Triple Spur | Fire | R J L g Q | launch rack first, backdraft last |
| 3724 | Return Knife | Metal | X m j K e | shear first, surge last |
| 3725 | Neon Zigzag | Lightning | B j Z r Y y | fuse first, skyburst last |
| 3726 | Wall Ride | Arcane | H t k m x E | ice grid first, jet blast last |
| 3727 | Hinge Turn | Fire | A m K V g | triangle flare first, core rupture last |
| 3728 | Comet Tail | Light | y L Q c E | skyburst first, jet blast last |
| 3729 | Raging Arc | Fire | n j G a F | paired trails first, wings last |
| 3730 | Swallow Turn | Arcane | F V m n s g | wings first, core rupture last |
| 3731 | Sky Beacon | Cosmos | D o I y l d | pyramid first, glass rain last |
| 3732 | Storm Lens | Light | l s Z e E | iris first, jet blast last |
| 3733 | Orbital Glass | Arcane | u b K k d O | shattered mirror first, collapse last |
| 3734 | Pulsar | Lightning | e l o Y E | surge first, jet blast last |
| 3735 | Antistar | Cosmos | S c O b X g | falling tips first, core rupture last |
| 3736 | Dimensional Sill | Arcane | r h k F p | edge ignition first, side blast last |
| 3737 | Dawn Ring | Light | f l s I y | horizon first, skyburst last |
| 3738 | Zenith Gate | Cosmos | i V D a k y | pillars first, skyburst last |
| 3739 | Satellite Crash | Metal | h u S v x z | cube first, pressure wave last |
| 3740 | Core Fission | Lightning | b Z T Y g F | diamond first, wings last |
| 3741 | Jet Cooler | Water | N w c q U | fire band first, frost chips last |
| 3742 | Pressure Test | Ice | M h s w u z | sheet fracture first, pressure wave last |
| 3743 | Hot Valve | Fire | K N Z c G Q | blade spin first, backdraft last |
| 3744 | Cold Nebula | Ice | U n k O d | frost chips first, glass rain last |
| 3745 | Arc Extinguisher | Water | C G w J q M | flame crown first, sheet fracture last |
| 3746 | Glacial Tube | Ice | t H a L U | stairs first, frost chips last |
| 3747 | Cooling Well | Water | x o S w c q | rift first, quench last |
| 3748 | Twin Dam | Ice | P i f T H | peaks first, ice grid last |
| 3749 | Capacitor | Lightning | h e n Z I z | cube first, pressure wave last |
| 3750 | Water Grind | Ice | w K b m V d | droplet jet first, glass rain last |
| 3751 | Ember Stack | Fire | G i c C E y | upthrust first, skyburst last |
| 3752 | Furnace Keel | Fire | r T o v Q | edge ignition first, backdraft last |
| 3753 | Cathedral of Fire | Fire | P i D W I d | peaks first, glass rain last |
| 3754 | Grid Breaker | Metal | H J m X u p | ice grid first, side blast last |
| 3755 | Underground Forge | Fire | M N r G W C | sheet fracture first, flame crown last |
| 3756 | Red Spotlight | Fire | s o A E C | focal point first, flame crown last |
| 3757 | Vertical Rotor | Metal | B a I K F y | fuse first, skyburst last |
| 3758 | Ember Staircase | Fire | r t J L Q | edge ignition first, backdraft last |
| 3759 | Crown Hammer | Light | C b v z R | flame crown first, launch rack last |
| 3760 | Kiln Breach | Fire | D Q O x G p | pyramid first, side blast last |
| 3761 | Cross Salvo | Lightning | R n X Z g | launch rack first, core rupture last |
| 3762 | Triangle Cipher | Arcane | A r K l Y | triangle flare first, beam split last |
| 3763 | Ammo Belt | Metal | f R p J j e | horizon first, surge last |
| 3764 | Spike Cascade | Light | W S v i M | fan first, sheet fracture last |
| 3765 | Electromagnet | Lightning | i Z O E z | pillars first, pressure wave last |
| 3766 | Turret Nest | Metal | t h R K Y d | stairs first, glass rain last |
| 3767 | Vacuum Lance | Arcane | o a T p g | cone first, core rupture last |
| 3768 | Satellite Rain | Cosmos | l y S h d z | iris first, pressure wave last |
| 3769 | Crescent Volley | Light | n W L j V | paired trails first, split last |
| 3770 | High Voltage | Lightning | P Z Y e I y | peaks first, skyburst last |
| 3771 | Light Dispersion | Arcane | f s D b Y F | horizon first, wings last |
| 3772 | Mirror Maze | Cosmos | h i k j u d | cube first, glass rain last |
| 3773 | Folded Horizon | Metal | f m t v M | horizon first, sheet fracture last |
| 3774 | Solar Mosaic | Light | b D A l W s | diamond first, focal point last |
| 3775 | Meridians | Arcane | n k o a g | paired trails first, core rupture last |
| 3776 | Flux Diamond | Lightning | b H e V X | diamond first, shear last |
| 3777 | Folding Star | Cosmos | K W O T b y | blade spin first, skyburst last |
| 3778 | Oblique Cut | Light | t r X v J | stairs first, rightward surge last |
| 3779 | Fine Faceting | Ice | H l m b u U | ice grid first, frost chips last |
| 3780 | Seam Blade | Metal | N f T V x Q | fire band first, backdraft last |
| 3781 | Cloudburst Wheel | Water | L d K w M q | left cascade first, quench last |
| 3782 | Under the Ice | Ice | H M c o G U | ice grid first, frost chips last |
| 3783 | Eastern Glacier | Ice | P J i t S v | peaks first, downstroke last |
| 3784 | Neon Falls | Water | f n d L w z | horizon first, pressure wave last |
| 3785 | Grid Jump | Lightning | H j G k E | ice grid first, jet blast last |
| 3786 | Ice Curtain | Ice | y d P H u w q | skyburst first, quench last |
| 3787 | Glass Corkscrew | Ice | b a U I Z u | diamond first, shattered mirror last |
| 3788 | Chamber Rupture | Fire | h C x s g Q | cube first, backdraft last |
| 3789 | Thermal Plating | Metal | N A H p e T | fire band first, twin wedges last |
| 3790 | Scorched Mirror | Fire | f Q u O D C | horizon first, flame crown last |
| 3791 | Orbit End | Cosmos | k c S O G Y | phase shift first, beam split last |
| 3792 | Light Volcano | Arcane | x P g a W d | rift first, glass rain last |
| 3793 | Steel Wing Snap | Metal | F X T r K p | wings first, side blast last |
| 3794 | Spectrum Accelerator | Lightning | A K n e E z | triangle flare first, pressure wave last |
| 3795 | Reverse Engine | Fire | R Q V N J M | launch rack first, sheet fracture last |
| 3796 | Wildfire | Fire | B N x C F G y | fuse first, skyburst last |
| 3797 | Permafrost | Ice | w q P b V I d | droplet jet first, glass rain last |
| 3798 | Golden Hour | Light | f l Y W C s | horizon first, focal point last |
| 3799 | First Refraction | Arcane | A b k T Z Y g | triangle flare first, core rupture last |
| 3800 | Final Spark | Fire | B r D O G F y | fuse first, skyburst last |

### breath (3801-3900, "Elemental Swordplay")

**Verdict: highest value of the ten for an action game.**

**1. Composition.** Same row format and engine as curse (shared/spirit.js, water option). 14 palettes mapped to elements.

24 own motifs (packs/breath/index.js): crest (breaking wave with curls), fin, river, ripple, cascade, coil (water coil), oar, talon (claw cuts), scorch, cinder, blaze (fire ring), mane, rush, sparkline / strike / rail (electric edge, lightning drop, zigzag trail), fern, petal, leaf, cliff, silk, drift, lunar (crescent), furrow. Helpers: `ribbon()` = main stroke plus 3 companion contours; `curl()` = spiral hooks with droplets. Plus the shared gestures listed under curse.

**2. Drawing.** As curse: ribbons plus spark quads, normal blending, no depth write (shared/spirit.js:45-70). Brush-ink arcs are the signature.

**3. Cost.** 2 draws (+ layers); LOD as curse (shared/spirit.js:62,70).

**4. Time.** One-shot, 2.3-6.4 s. Pure (shared/spirit.js:72-75). Contacts from the gesture table (shared/spiritContacts.js:21).

**5. Sliders.** Generic set; `spiritScore`; a "sweep" measure control.

**6. r180.** Nothing specific.

**7. Overlap.** Slashes overlap `azure-sweep`, `weapon-smear`, `spatial-sweep`, `energy-sword-wave`, `comic-ink-arcs`, `tidal-surge`. New: element-themed calligraphic sword forms (water, flame, petal, moon, wind), the largest set of melee skill visuals in the ten packs.

**8. Picks.**

| id | name | why (from the code) | gap it fills |
|---|---|---|---|
| 3801 | Rising Breaker | pool, river, crest, foam, fin | water sword skill |
| 3811 | Campfire Claw | talon cuts, scorch, cinder, plume; 2.7 s | fire claw combo |
| 3824 | Lightning in the Sheath | short draw-cut with flare and scar; 2.3 s | quick-draw strike |
| 3827 | Divided Sky | sky scar, lightning drop, cross | heavy lightning finisher |
| 3822 | Cloud Edge | mist, rail, fork, roar | lightning dash slash |
| 3863 | Silver Full Moon | lunar, halo, cascade, flakes | ice/moon arc skill |
| 3900 | Breath of First Light | sun, mane, blaze, wings | light ultimate |

**9. Borrowed.** Clearly modelled on the elemental sword styles of a well-known demon-hunting anime (the pack concept plus the ink-wave look). Rename the pack away from "breath"; keep to our own naming for skills. The preset names themselves are original-sounding.

#### All 100 (breath)

| id | name | element | builders | phrase |
|---|---|---|---|---|
| 3801 | Rising Breaker | Water | pool river crest foam arc fin spray | pool first, spray last |
| 3802 | Current at My Back | Water | wisp river rush scoop ripple mist | wisp first, mist last |
| 3803 | Waterfall Edge | Water | rain cascade reed pool crest foam | rain first, foam last |
| 3804 | Cup of the Spring | Water | droplet ripple oar lotus jet mist | droplet first, mist last |
| 3805 | Coiled River | Water | river coil drain hook foam spray | river first, spray last |
| 3806 | Azure Fin | Ice | pool fin line rush slice ripple | pool first, ripple last |
| 3807 | Steaming Cut | Water | mist oar wave sparkline foam plume | mist first, plume last |
| 3808 | Twin Harbors | Water | twin oar oar crest cross ripple spray | twin first, spray last |
| 3809 | Wheel of the Deep | Water | drain coil halo fin arc cascade pool | drain first, pool last |
| 3810 | Ocean Floor | Water | mist river dome press quake jet crest foam | mist first, foam last |
| 3811 | Campfire Claw | Fire | glint talon scorch cinder fan plume | glint first, plume last |
| 3812 | Split Torch | Fire | flame fork mane twin scorch spray | flame first, spray last |
| 3813 | Kindling Circle | Light | floor cinder blaze lift palm sun | floor first, sun last |
| 3814 | Flame Gallop | Fire | rush mane hook scorch flare plume | rush first, plume last |
| 3815 | Hearth Dance | Fire | pool flame scorch arc blaze cinder mist | pool first, mist last |
| 3816 | Sun Leap | Light | scoop lift rush sun fall cinder quake | scoop first, quake last |
| 3817 | Glowing Trail | Fire | furrow rush scorch line flame gust | furrow first, gust last |
| 3818 | Forge Roar | Light | glint cinder roar mane fan blaze spray | glint first, spray last |
| 3819 | Meteor Trace | Fire | sky comet scorch quake cinder spires plume | sky first, plume last |
| 3820 | Scarlet Wildfire | Blood | brush scorch cross blaze wings mane cinder mist | brush first, mist last |
| 3821 | Raindrop Dash | Lightning | rain rush sparkline dart strike spray | rain first, spray last |
| 3822 | Cloud Edge | Lightning | mist rail line sparkline fork bolt roar | mist first, roar last |
| 3823 | Thunder Trident | Lightning | tri rail fork strike needles quake | tri first, quake last |
| 3824 | Lightning in the Sheath | Lightning | glint line sparkline rush flare scar | glint first, scar last |
| 3825 | Tempest Arch | Lightning | bolt scoop sparkline dome rail rain | bolt first, rain last |
| 3826 | Grass Spark | Lightning | fern glint rail furrow cinder gust | fern first, gust last |
| 3827 | Divided Sky | Lightning | sky scar strike cross sparkline shards mist | sky first, mist last |
| 3828 | Return Current | Lightning | river sparkline invert rail hook bolt | river first, bolt last |
| 3829 | Silver Lightning Rod | Metal | reed lift strike helix bars sparkline spray | reed first, spray last |
| 3830 | Chain of Sparks | Lightning | glint rush rail zig rush sparkline strike roar | glint first, roar last |
| 3831 | Moorland Streak | Air | mist drift wisp silk line gust | mist first, gust last |
| 3832 | Turning Fern | Air | leaf fern spiral arc swarm drift mist | leaf first, mist last |
| 3833 | Wind Wedge | Air | gust rush fork talon fan drift | gust first, drift last |
| 3834 | Unseen Step | Air | floor mist rush veil lunar wisp ripple | floor first, ripple last |
| 3835 | Migration Arc | Air | quill swarm leaf wings scoop drift sky | quill first, sky last |
| 3836 | Cloud Ribbon | Air | mist silk braid drift helix dome rain | mist first, rain last |
| 3837 | Quiet Circle | Air | pool ripple wreath leaf lasso silk mist | pool first, mist last |
| 3838 | Swallow Curtain | Air | veil talon twin wings rush quill | veil first, quill last |
| 3839 | Vertical Squall | Air | furrow jet drift lift reed gust swarm | furrow first, swarm last |
| 3840 | Silent Eye of the Gale | Air | drift spiral eye hole silk invert roar | drift first, roar last |
| 3841 | Petals After Rain | Nature | rain ripple leaf petal lotus gust swarm | rain first, swarm last |
| 3842 | Bud in a Closed Palm | Nature | palm knot lotus petal fan glint | palm first, glint last |
| 3843 | Orchid Venom | Poison | thorn leaf needles dart petal spray mist | thorn first, mist last |
| 3844 | Fern on Stone | Nature | cliff scar fern lift leaf scoop swarm | cliff first, swarm last |
| 3845 | Bough Turn | Nature | reed fork fern hook arc leaf | reed first, leaf last |
| 3846 | Late Summer Fragrance | Nature | wisp silk wreath petal drift sky mist | wisp first, mist last |
| 3847 | Twilight Sting | Poison | glint wings rush needles talon petal veil | glint first, veil last |
| 3848 | Rose Maze | Nature | floor thorn fern spiral petal cross lotus | floor first, lotus last |
| 3849 | Green Rain | Nature | leaf swarm rain furrow fern wreath glint | leaf first, glint last |
| 3850 | Nectar Trap | Poison | droplet petal pool drain thorn ribs swarm | droplet first, swarm last |
| 3851 | First Fault | Earth | quake furrow cliff palm shards plume | quake first, plume last |
| 3852 | Iron Trail | Metal | chain rush furrow line sparkline scar | chain first, scar last |
| 3853 | Avalanche Edge | Ice | cliff flake fall drift shards arc mist | cliff first, mist last |
| 3854 | Broken Looking Glass | Metal | mirror talon cross shards lunar spray | mirror first, spray last |
| 3855 | Dune Wall | Earth | gust drift cliff wave scoop plume mist | gust first, mist last |
| 3856 | Steel Cable Knot | Metal | braid knot chain lasso rush sparkline lock | braid first, lock last |
| 3857 | Precipice Edge | Earth | cliff line scar fall furrow quake shards | cliff first, shards last |
| 3858 | Wolf Teeth | Metal | roar talon fork hook twin spray | roar first, spray last |
| 3859 | Snow Shelf | Ice | drift furrow cliff spires flake shards rain | drift first, rain last |
| 3860 | Column of Dust | Earth | floor furrow plume helix lift drift sky | floor first, sky last |
| 3861 | Crescent on Water | Shadow | pool lunar mirror oar ripple sky mist | pool first, mist last |
| 3862 | Sickle Glint | Metal | glint hook lunar rush line spray | glint first, spray last |
| 3863 | Silver Full Moon | Ice | sky lunar halo orb cascade flake mist | sky first, mist last |
| 3864 | Comet Braid | Shadow | quill silk braid comet lunar shards sky | quill first, sky last |
| 3865 | Shadow on the Summit | Shadow | cliff veil lunar fall talon plume mist | cliff first, mist last |
| 3866 | New Moon Mirror | Shadow | mirror hole lunar invert scar glint | mirror first, glint last |
| 3867 | Severed Constellation | Lightning | sky lunar cross sparkline shards rail spray | sky first, spray last |
| 3868 | Night Under Snow | Ice | mist drift lunar flake ripple pool | mist first, pool last |
| 3869 | Clock of Clear Skies | Light | clock lunar hour silk sun lift sky | clock first, sky last |
| 3870 | Crown Eclipse | Shadow | crown halo lunar veil hole talon roar | crown first, roar last |
| 3871 | Acrobat's Ribbon | Nature | silk scoop invert rush lasso petal | silk first, petal last |
| 3872 | Spinning Whip | Blood | knot silk spiral hook scorch scar | knot first, scar last |
| 3873 | Dancing Sleeves | Nature | twin silk mirror wings silk lotus petal | twin first, petal last |
| 3874 | Vine Braid | Nature | fern braid silk knot leaf swarm gust | fern first, gust last |
| 3875 | Stream Serpent | Water | river silk coil dart fin crest foam | river first, foam last |
| 3876 | Thread of Fire | Fire | glint wisp silk scorch cinder mist | glint first, mist last |
| 3877 | Wind Beneath the Cloak | Air | veil gust silk lift rush drift | veil first, drift last |
| 3878 | Scarlet Knot | Blood | silk lasso knot palm cross petal spray | silk first, spray last |
| 3879 | Nine Bends | Poison | zig silk thorn chain dart talon swarm | zig first, swarm last |
| 3880 | Scarf in a Blizzard | Ice | rain silk drift helix flake rush mist | rain first, mist last |
| 3881 | Rainbow Over the Falls | Water | cliff cascade foam halo lunar crest spray | cliff first, spray last |
| 3882 | Baptism by Lightning | Lightning | pool ripple strike jet sparkline cascade mist | pool first, mist last |
| 3883 | Magma River | Fire | furrow river flame crest scorch cinder plume | furrow first, plume last |
| 3884 | Water Lily | Nature | pool ripple leaf oar lotus foam petal | pool first, petal last |
| 3885 | Sandstorm | Earth | gust furrow drift helix cliff talon plume | gust first, plume last |
| 3886 | Sunlit Thunder | Lightning | sun strike rail mane sparkline blaze roar | sun first, roar last |
| 3887 | Bloom on Ice | Ice | flake cliff fern shards petal cascade mist | flake first, mist last |
| 3888 | Flower in Moonshadow | Shadow | lunar veil leaf lotus talon petal sky | lunar first, sky last |
| 3889 | Northern Lights | Air | sky silk drift wave sparkline wings mist | sky first, mist last |
| 3890 | Forge Awakening | Metal | cliff reed cinder strike scorch chain shards | cliff first, shards last |
| 3891 | Great Ocean Arc | Water | pool river crest coil fin arc cascade foam spray | pool first, spray last |
| 3892 | Day of Burning Skies | Fire | sky sun mane rush scorch blaze wings cinder plume | sky first, plume last |
| 3893 | Storm Hunter | Lightning | rain rail rush strike talon sparkline zig bolt roar | rain first, roar last |
| 3894 | Flowers on Four Winds | Nature | fern leaf gust silk petal wings drift lotus | fern first, lotus last |
| 3895 | Ridge of the Earth | Earth | furrow quake cliff spires rush cross shards plume | furrow first, plume last |
| 3896 | Moon Between Worlds | Shadow | sky mirror lunar drain veil arc lunar spray | sky first, spray last |
| 3897 | White Gorge | Ice | cliff cascade drift flake talon fall shards mist | cliff first, mist last |
| 3898 | Torn Silk Sky | Blood | wisp silk braid rush sparkline scorch scar petal | wisp first, petal last |
| 3899 | Forest Spirit Vortex | Nature | floor fern leaf swarm helix drift wreath sky | floor first, sky last |
| 3900 | Breath of First Light | Light | glint lunar lift sun rush mane blaze sparkline wings | glint first, wings last |

### tempest (3901-4000, "High Sorcery")

**Verdict: worth importing; broad element coverage and loops.**

**1. Composition.** name|pigment length(negative = loop) direction cue...; cue = shape+onset[/angle[/scale]]. Renderer shared/biome.js (mode 1) plus a pack-own "kernel" quad. The 100 shapes are listed in section 0b (shared with duel).

**2. Drawing.** Biome: one merged ribbon mesh (order 6, normal) and one pollen/star quad mesh (order 9, additive unless toon), `depthWrite:false` (shared/biome.js:20-24); 8 motion modes in the vertex shader. Kernel: one camera-facing quad with a value-noise fake volume (charge .14-.43, ejection .43-.71), additive, order 8 (packs/tempest/index.js:16-74).

**3. Cost.** 3 draws (+ layers). Stars max(42, (1180 film / 720 natural / 446 stylized / 215 toon)*density); segment budget 72/64/52/42 x detail [1,.77,.53,.33][lod] (shared/biomeGeometry.js:13-20,112).

**4. Time.** 88 one-shot, 12 loop; 2.8-7.8 s. Pure: loop (t/d)%1, else clamp (shared/biome.js:31). Lead blast contact at .43; 15 ids are contact-free (packs/tempest/pack.js:5).

**5. Sliders.** Generic set, `tilt`, `cues` array (shape, onset, angle, scale).

**6. r180.** Nothing specific.

**7. Overlap.** Vortex/lightning/tide duplicate `wind-vortex`, `thunder-strike`, `thunderstorm`, `tidal-surge`, `magma-fissure`. New: nature/earth control (vines, webs, cocoons, sand dunes, geysers, floating islands) with a shared charge-and-eject core.

**8. Picks.**

| id | name | why (from the code) | gap it fills |
|---|---|---|---|
| 3901 | Dewshot | dew gather, cocoon, slug, spray | water bolt with charge-up |
| 3906 | Dam Breach | plates, river, tremor, cataract | water wave attack |
| 3913 | Hail Blades | cap, hail, steel, fissure | ice area damage |
| 3950 | Supercell Rupture | cap, twister, tether, bolts | storm ultimate |
| 3958 | Faraday Cage | basket, lattice, bolt, crown | electric prison |
| 3953 | Charge Network (loop) | branching web and tremor, looping | persistent electric ground hazard |
| 3998 | Prison of Time | orbit, lattice, glass, snare, break | stun/time-lock status |

**9. Borrowed.** None seen.

#### All 100 (tempest)

| id | name | element | builders | phrase |
|---|---|---|---|---|
| 3901 | Dewshot | Water | dew cocoon slug spray | dew first, spray last |
| 3902 | Living Spring | Water | pool fountain river | pool first, river last |
| 3903 | Aquifer Trail | Water | river fissure spring wakes | river first, wakes last |
| 3904 | Tidal Charge | Water | tide dew auger surf | tide first, surf last |
| 3905 | Captive Drop | Water | tether dew snare crash pool | tether first, pool last |
| 3906 | Dam Breach | Water | plates river tremor break cataract | plates first, cataract last |
| 3907 | Twin Shore Vortex | Water | wakes funnel braid pressure shoal | wakes first, shoal last |
| 3908 | Reverse Falls | Water | cataract hood needles cap | cataract first, cap last |
| 3909 | Foam Bloom | Water | pool dew lotus fan petals | pool first, petals last |
| 3910 | Deepwater Chime | Water | bell hanging inward crash burst tide | bell first, tide last |
| 3911 | First Frost | Ice | dew lattice wedge fall | dew first, fall last |
| 3912 | Crystal Denial | Ice | field dart prism split shards | field first, shards last |
| 3913 | Hail Blades | Ice | cap dew hail steel fissure | cap first, fissure last |
| 3914 | Glacier Upended | Ice | river shelf plates break spring | river first, spring last |
| 3915 | Frozen Mist Needle | Ice | veil snare lance tremor | veil first, tremor last |
| 3916 | Rime Trap | Ice | pool creep jaws wedge crown | pool first, crown last |
| 3917 | Glass Thaw | Water | prism glass split rain river | prism first, river last |
| 3918 | Bay Freeze | Ice | tide lattice shelf spine shards | tide first, shards last |
| 3919 | Icicle Roof | Ice | hood hanging hail | hood first, hail last |
| 3920 | Polar Roller | Ice | orbit coil auger wedge break | orbit first, break last |
| 3921 | Fired Clay | Earth | creep funnel plume plates burst | creep first, burst last |
| 3922 | Stone Round | Earth | dunes inward slug crush | dunes first, crush last |
| 3923 | Quicksand | Earth | dunes funnel glass | dunes first, glass last |
| 3924 | Vein Mining | Metal | fissure branch tremor split geysers | fissure first, geysers last |
| 3925 | Escarpment Shard | Earth | stairs islands comet wedge ash | stairs first, ash last |
| 3926 | Stone Rib | Earth | plates rib trident shards arch | plates first, arch last |
| 3927 | Mine Siege | Metal | arch steel drill crash pressure | arch first, pressure last |
| 3928 | Silence Beneath Stone | Earth | hood snare jaws fissure | hood first, fissure last |
| 3929 | Golden Canyon Dust | Earth | spine ash swarm | spine first, swarm last |
| 3930 | Wandering Bluff | Earth | plates islands lattice tremor crush dunes | plates first, dunes last |
| 3931 | Ember Scratch | Fire | inward cut flare ash | inward first, ash last |
| 3932 | White Heat Bolt | Fire | funnel cocoon slug pressure flare | funnel first, flare last |
| 3933 | Furnace Chimney | Fire | creep plume ash | creep first, ash last |
| 3934 | Blue Fire Tongues | Fire | dew trident whip flare | dew first, flare last |
| 3935 | Ignition Trail | Fire | fissure ash lance geysers | fissure first, geysers last |
| 3936 | Searing Ribs | Fire | rib inward glass crash crown | rib first, crown last |
| 3937 | Torch Wake | Fire | tether cut wakes swarm | tether first, swarm last |
| 3938 | Lava Glaze | Fire | river plates tremor fissure fountain | river first, fountain last |
| 3939 | Ashland Verge | Air | ash dunes fan counter shards | ash first, shards last |
| 3940 | Storm Furnace | Fire | rain funnel coil bolt flare cap | rain first, cap last |
| 3941 | Pressure Tower | Air | pool funnel helix cap pressure | pool first, pressure last |
| 3942 | Feather Turn | Air | fern sickle wing leaves | fern first, leaves last |
| 3943 | Silence Fracture | Air | veil split inward lance | veil first, lance last |
| 3944 | Gust Trail | Air | ash shoal leaves | ash first, leaves last |
| 3945 | Jet Deflection | Air | river parry spring spray | river first, spray last |
| 3946 | Air Cushion | Air | fall field crash pressure plume | fall first, plume last |
| 3947 | Isthmus Wind | Air | plates ash auger break wing | plates first, wing last |
| 3948 | Captive Gale | Air | twister basket snare knot burst | twister first, burst last |
| 3949 | Vertical Shear | Air | helix twin sabre needles | helix first, needles last |
| 3950 | Supercell Rupture | Air | cap twister tether bolt split spray ash | cap first, ash last |
| 3951 | Dry Storm Roar | Lightning | dunes ash cap bolt fissure flare | dunes first, flare last |
| 3952 | Lightning Eye | Lightning | orbit field inward bolt burst | orbit first, burst last |
| 3953 | Charge Network | Lightning | branch web tremor | branch first, tremor last |
| 3954 | Leaping Spark | Lightning | tremor whip fork swarm | tremor first, swarm last |
| 3955 | Parallel Thunder | Lightning | cap lattice bolt bolt pressure | cap first, pressure last |
| 3956 | Water Conductor | Lightning | river dew spring bolt branch | river first, branch last |
| 3957 | Amber Flash | Lightning | prism inward lance split flare | prism first, flare last |
| 3958 | Faraday Cage | Lightning | basket lattice bolt arch crown | basket first, crown last |
| 3959 | Arc Shock | Lightning | fork twin tremor slug spray | fork first, spray last |
| 3960 | Spire Attraction | Lightning | spine snare steel geysers bolt | spine first, bolt last |
| 3961 | Seed of Spring | Nature | dew fall creep lotus stamen | dew first, stamen last |
| 3962 | Spore Harvest | Nature | mushroom swarm inward ash | mushroom first, ash last |
| 3963 | Root Sap | Nature | river trunk branch hanging | river first, hanging last |
| 3964 | Venom Breath | Poison | hood spit tide plume | hood first, plume last |
| 3965 | Vine Weave | Nature | braid basket snare petals | braid first, petals last |
| 3966 | Bark Scar | Nature | trunk cut split swarm | trunk first, swarm last |
| 3967 | Fetid Marsh | Poison | pool frond plume | pool first, plume last |
| 3968 | Forest Grip | Nature | grove branch jaws tether spine | grove first, spine last |
| 3969 | Poison Barb | Poison | fern dart lance spit | fern first, spit last |
| 3970 | Rain Rite | Nature | dunes cap rain dew fountain lotus | dunes first, lotus last |
| 3971 | Prism Breaker | Arcane | orbit prism drill break burst | orbit first, burst last |
| 3972 | Pocket Nebula | Cosmos | orbit field swarm helix | orbit first, helix last |
| 3973 | Space Twist | Arcane | lattice knot snare auger split | lattice first, split last |
| 3974 | Curse Dispersal | Light | cocoon ward wing pressure fall | cocoon first, fall last |
| 3975 | Night Hunger | Shadow | cap funnel jaws inward | cap first, inward last |
| 3976 | Edge of Radiance | Light | sabre cut twin flare | sabre first, flare last |
| 3977 | Invisible Seam | Arcane | web split braid lattice | web first, lattice last |
| 3978 | Falling Orbit | Cosmos | islands orbit comet crush swarm | islands first, swarm last |
| 3979 | Dream Loop | Shadow | knot hanging spiral | knot first, spiral last |
| 3980 | Noon Fracture | Light | glass tether split burst wing petals | glass first, petals last |
| 3981 | Underwater Blaze | Fire | river funnel flare fountain cap rain | river first, rain last |
| 3982 | Eclipse Fragments | Shadow | field orbit sickle shards islands | field first, islands last |
| 3983 | Sand Lightning | Lightning | ash twister bolt prism break | ash first, break last |
| 3984 | Crystal River | Ice | river wedge lattice shoal fall | river first, fall last |
| 3985 | Vapor Spiral | Water | fountain dew twister plume | fountain first, plume last |
| 3986 | Dome Eruption | Fire | hood snare bolt flare shards | hood first, shards last |
| 3987 | Glass Storm | Metal | dunes ash prism steel auger | dunes first, auger last |
| 3988 | Snow Ash | Ice | plume cap hail ash pool | plume first, pool last |
| 3989 | Spark in the Fumes | Poison | plume tether tremor burst pressure | plume first, pressure last |
| 3990 | Lodestone | Metal | islands snare field inward needles | islands first, needles last |
| 3991 | Seven Estuaries | Water | cap cataract pool fork river shoal | cap first, shoal last |
| 3992 | Cracking Sky | Lightning | cap web prism lance split rain | cap first, rain last |
| 3993 | Ocean Crater | Water | tide pool comet pressure spray funnel | tide first, funnel last |
| 3994 | Red Drought | Fire | pool dew ash fissure plume | pool first, plume last |
| 3995 | Gale Elevator | Air | wakes funnel stairs islands leaves | wakes first, leaves last |
| 3996 | Dusk of the Elements | Light | grove petals field crash pressure frond swarm | grove first, swarm last |
| 3997 | Glass Needle Valley | Ice | cap rain glass wedge needles steel | cap first, steel last |
| 3998 | Prison of Time | Cosmos | orbit lattice glass snare counter break | orbit first, break last |
| 3999 | Deep Mantle Pulse | Earth | creep fissure tremor plates geysers crush | creep first, crush last |
| 4000 | Starbirth | Fire | ash orbit inward cocoon flare pressure burst fall | ash first, fall last |

### psyche (4001-4100, "Emotional Tides")

**Verdict: worth 3-6 for force/telekinesis.**

**1. Composition.** `pigment+length|name|script`; same frontier renderer as prism with `psy:true` (rainbow hue mix, cube debris).

52 cues (packs/psyche/score.js): A aura flash, B pavement lift, C side pressure, D gravity point, E eye opening, F paint cascade, G compression, H translation, I impulse ripple, J upthrow, K vortex, L thought loop, M block wall, N tremor, O orbit, P palm pulse, Q fault, R repulsion, S ascent, T tunnel, U discharge, V divide, W pendulum, X crossing, Y descent, Z reflection, a dome, b towers, c cloud, d black well, e spark leap, f brush strokes, g fracture, h levitation, i quake, j wind surge, k torsion, l aperture, m launch, n spring, o halo, p explosion, q cube, r ebb, s heartbeat, t distortion, u rip, v avalanche, w immersion, x strain, y dispersion, z charge.

**2. Drawing.** Chips, lines, flecks as prism (no facet mesh). Id 4073 (or `typhoon:true`) adds instanced helical ribbons (additive) and octahedron splinters (depth-writing) (packs/psyche/index.js:9-55).

**3. Cost.** 3 draws (+ layers); typhoon 5 with `[43,31,24,16]` ribbons of `[92,68,46,26]` segments and `[135,95,64,34]` splinters by LOD (packs/psyche/index.js:31,55).

**4. Time.** One-shot, 2.6-4.4 s. Pure (shared/frontier.js:54). Contacts as prism (and the water-splash bug).

**5. Sliders.** Generic set; `script`; `typhoon` flag.

**6. r180.** Nothing specific.

**7. Overlap.** Gravity and shockwaves overlap `black-hole`, `dark-gravity-sphere`, `shockwave`, `energy-vortex`. New: telekinesis (lifting pavement, orbiting debris, crush/repel) and bare-hand force hits.

**8. Picks.**

| id | name | why (from the code) | gap it fills |
|---|---|---|---|
| 4003 | Zero Gravity | lift and release | levitation/knock-up |
| 4014 | Cobblestone Strike | pavement lift then throw | telekinetic rock throw |
| 4023 | Great Attraction | gravity point pull then burst | pull-in crowd control |
| 4035 | Leg Sweep | wind surge, fan, repulsion | low sweep shockwave |
| 4012 | City in Orbit | towers, black well, orbit, vortex | psychic ultimate |
| 4073 | Typhoon Wall | the only dense instanced storm here | wind wall / barrier |

**9. Borrowed.** No names taken; the theme loosely evokes psychic-power anime. No rename needed.

#### All 100 (psyche)

| id | name | element | builders | phrase |
|---|---|---|---|---|
| 4001 | Emotional Threshold | Arcane | s A B l U p | heartbeat first, explosion last |
| 4002 | Mind’s Eye | Shadow | o E l D G p | halo first, explosion last |
| 4003 | Zero Gravity | Cosmos | Q B h O R | fault first, repulsion last |
| 4004 | Breath of Silence | Air | c a A j r | cloud first, ebb last |
| 4005 | Anger Spark | Fire | e N s U J p | spark leap first, explosion last |
| 4006 | Echo of Fear | Lightning | N W E X I | tremor first, impulse ripple last |
| 4007 | Spiral of Emotions | Arcane | A K L n l y | aura flash first, dispersion last |
| 4008 | Sudden Numbness | Shadow | s G q h d w | heartbeat first, immersion last |
| 4009 | Clarity of Thought | Light | f o A S R | brush strokes first, repulsion last |
| 4010 | Relief | Nature | B c s a F y | pavement lift first, dispersion last |
| 4011 | Flying Street | Earth | Q M H m g | fault first, fracture last |
| 4012 | City in Orbit | Cosmos | i b O K J v | quake first, avalanche last |
| 4013 | Defensive Formation | Metal | M a x C Z | block wall first, reflection last |
| 4014 | Cobblestone Strike | Earth | B P m G g | pavement lift first, fracture last |
| 4015 | Sun of Debris | Cosmos | Q h O D o p | fault first, explosion last |
| 4016 | Freight Lift | Metal | q J S Y i | cube first, quake last |
| 4017 | Fallen Viaduct | Earth | b M Q V v | towers first, avalanche last |
| 4018 | Shard Dance | Air | h W t k m | levitation first, launch last |
| 4019 | Basement Level | Earth | g d B w i c | fracture first, cloud last |
| 4020 | Kinetic Cushion | Arcane | J B a Y I R | upthrow first, repulsion last |
| 4021 | Spatial Hunger | Shadow | u d O G D p | rip first, explosion last |
| 4022 | Red Gravity | Cosmos | o h S D w g | halo first, fracture last |
| 4023 | Great Attraction | Arcane | C x L G J y | side pressure first, dispersion last |
| 4024 | Singularity Valley | Shadow | b Q d C p | towers first, explosion last |
| 4025 | Stellar Tide | Cosmos | f O K t r | brush strokes first, ebb last |
| 4026 | Pole Shift | Air | N U Z Y S | tremor first, ascent last |
| 4027 | Center of Mass | Metal | q B C h H | cube first, translation last |
| 4028 | Maze of Weight | Shadow | M T L d R u | block wall first, rip last |
| 4029 | Retrograde Orbit | Cosmos | o O X k w I | halo first, impulse ripple last |
| 4030 | Constellation | Light | h e z o S y | levitation first, dispersion last |
| 4031 | Repelling Palm | Lightning | s P H Z R | heartbeat first, repulsion last |
| 4032 | Phantom Elbow | Arcane | x t X J G | strain first, compression last |
| 4033 | Straight Punch | Fire | A n P m p | aura flash first, explosion last |
| 4034 | Giant Heel | Earth | J o Y w i g | upthrow first, fracture last |
| 4035 | Leg Sweep | Air | j W Q B R | wind surge first, repulsion last |
| 4036 | Lever | Metal | x q W m Z | strain first, reflection last |
| 4037 | Wrist Barrier | Light | P l a G I | palm pulse first, impulse ripple last |
| 4038 | Racing Pulse | Fire | s n s X P p | heartbeat first, explosion last |
| 4039 | Lightning in Hand | Lightning | C e z U P Z | side pressure first, reflection last |
| 4040 | Distant Grip | Arcane | L C G H g | thought loop first, fracture last |
| 4041 | Spilled Paint | Nature | c F f t I y | cloud first, dispersion last |
| 4042 | Funhouse Mirror | Arcane | E Z t X u | eye opening first, rip last |
| 4043 | Air Brush | Air | f j F k S | brush strokes first, ascent last |
| 4044 | Chromatic Rain | Light | o c e F Y I | halo first, impulse ripple last |
| 4045 | Ink Shadow | Shadow | f u E d G | brush strokes first, compression last |
| 4046 | Crown Sketch | Nature | N f b a o y | tremor first, dispersion last |
| 4047 | Emotional Lava | Fire | i A f F g p | quake first, explosion last |
| 4048 | Memory Ribbon | Arcane | s L t n W r | heartbeat first, ebb last |
| 4049 | Neon Noise | Lightning | N z f U X | tremor first, crossing last |
| 4050 | Portrait of the Sky | Cosmos | c o F l E S | cloud first, ascent last |
| 4051 | Silence Tube | Air | r T G P c | ebb first, cloud last |
| 4052 | Protection Sphere | Arcane | s a l x C Z | heartbeat first, reflection last |
| 4053 | Mind Vault | Metal | q M z G R | cube first, repulsion last |
| 4054 | Well Cover | Shadow | d B a w g | black well first, fracture last |
| 4055 | Discharge Cage | Lightning | b z e U l J | towers first, upthrow last |
| 4056 | Vacuum Pipe | Cosmos | T n m D y | tunnel first, dispersion last |
| 4057 | Circle of Refuge | Light | I x A C a o | impulse ripple first, halo last |
| 4058 | Deadlock | Metal | M C q P X g | block wall first, fracture last |
| 4059 | Spatial Pocket | Shadow | u T q h G w | rip first, immersion last |
| 4060 | Reflected Wave | Air | j P Z I H r | wind surge first, ebb last |
| 4061 | Short Fuse | Lightning | e N z s p | spark leap first, explosion last |
| 4062 | Interwoven Thoughts | Arcane | L k X t g | thought loop first, fracture last |
| 4063 | Golden Synapse | Light | o e L S I R | halo first, repulsion last |
| 4064 | Neuralgia | Shadow | x N u U W | strain first, pendulum last |
| 4065 | Paving Induction | Metal | Q z B e m | fault first, launch last |
| 4066 | Relay | Lightning | b H e T P | towers first, palm pulse last |
| 4067 | Burnout | Fire | A z X G i | aura flash first, quake last |
| 4068 | Two Minds | Cosmos | W L C E Z V | pendulum first, divide last |
| 4069 | Cloudless Thunder | Lightning | l U Y g H | aperture first, translation last |
| 4070 | Memory Flash | Arcane | s E f z l p | heartbeat first, explosion last |
| 4071 | Seismic Wave | Earth | i Q M j v I | quake first, impulse ripple last |
| 4072 | Overpressure | Air | c n k G R | cloud first, repulsion last |
| 4073 | Typhoon Wall | Nature | j K B O c | wind surge first, cloud last |
| 4074 | Storm Tongue | Fire | z U f H V | charge first, divide last |
| 4075 | Divided Street | Earth | Q i V b H | fault first, translation last |
| 4076 | Updrafts | Air | r j S h k y | ebb first, dispersion last |
| 4077 | Landslide | Metal | M b t v Q i | block wall first, quake last |
| 4078 | Boulder Shower | Nature | h o Y v B p | levitation first, explosion last |
| 4079 | Dream Epicenter | Shadow | E N d i R F | eye opening first, paint cascade last |
| 4080 | Inverted World | Cosmos | B J O X D g | pavement lift first, fracture last |
| 4081 | Perception Crack | Shadow | E u V F Z | eye opening first, reflection last |
| 4082 | Ambiguity | Arcane | t L E G R | distortion first, repulsion last |
| 4083 | Signal From Below | Lightning | d z N S e o | black well first, halo last |
| 4084 | First Awakening | Air | s c A B J F | heartbeat first, paint cascade last |
| 4085 | Mirror Grove | Nature | f b Z O y | brush strokes first, dispersion last |
| 4086 | Hypnotic Wheel | Light | o K l E t r | halo first, ebb last |
| 4087 | Door Torn Free | Metal | q x u H p | cube first, explosion last |
| 4088 | Street Frenzy | Fire | B m s P v g | pavement lift first, fracture last |
| 4089 | Broken Loop | Arcane | L n t X u J | thought loop first, upthrow last |
| 4090 | Signal Loss | Shadow | N z E W d r | tremor first, ebb last |
| 4091 | Weight of a City | Cosmos | b B S M D v | towers first, avalanche last |
| 4092 | Calm Restored | Nature | i c j a o y | quake first, dispersion last |
| 4093 | Steel Solstice | Metal | q O b C X m | cube first, launch last |
| 4094 | Burning Psyche | Fire | s z A U K p | heartbeat first, explosion last |
| 4095 | Warped Horizon | Air | f t W V T R | brush strokes first, repulsion last |
| 4096 | Dawn of Awareness | Light | I L o E S F | impulse ripple first, paint cascade last |
| 4097 | Hour of Silence | Shadow | r G d O l u | ebb first, rip last |
| 4098 | Soul Color | Arcane | A f s F E y | aura flash first, dispersion last |
| 4099 | Storm Nexus | Lightning | N K x h U z p | tremor first, explosion last |
| 4100 | Past the Limit | Arcane | s A B D l V R | heartbeat first, repulsion last |

### umbra (4101-4200, "Shadow Monarch")

**Verdict: worth importing for summons and traps; rename.**

**1. Composition.** name|ink length[+] cue1..cue4 (`+` = loop). Ten themed blocks of ten: ground shades, beasts, runic cages, gravity, daggers, necropolis, ambushes, armies, elemental abyss, world-scale. Renderer shared/celestia.js.

Own motifs (packs/umbra/index.js): pitch (shadow tongues), wisp (rising ghost flames), mask (horned helm with eyes), smoke, grave (headstones), eyes, rib, march (7 spear-bearing silhouettes), orb, spark, fissure, lantern, spire, claw, jaw, bite, coils, ward (rune pillars), snare, duel (crossed daggers), weight (compressing rings), dart, knot. Shared cues (shared/celestia/cues.js): wings, void, flock, feathers, altar, basin, spiral, tide, lilies, hands, wolf, fault, tree, shrine, steps, arch, nest, hour, crown, spear, bow, blades, star, sun, eclipse, rose, moon, sickle, sphere, shield, harp, books, chains, smite, storm, rip, comet, cross, arrow, embers, veil.

**2. Drawing.** Two draws: etched ribbons (order 7, normal; plain shader at LOD >= 2 or stylized/toon) and instanced residue quads (order 9, additive unless toon), no depth write (shared/celestia.js:35-57). Silhouettes are line drawings, not meshes.

**3. Cost.** 2 draws (+ layers). Residue floor((1024 cinematic / 346 toon / 612 else)*density*[1,.77,.53,.32][lod]) (shared/celestia.js:47,57).

**4. Time.** 75 one-shot, 25 loop; 2.9-8.4 s. Pure: loop phase is the wrapped time, else clamp (shared/celestia.js:61); cue starts 0, .088, .29, .505. Contacts from a hits table with min gap .32 s and a quiet-id set (shared/scoreContacts.js:6-35).

**5. Sliders.** Generic set; `score` array of four cues.

**6. r180.** Nothing specific.

**7. Overlap.** Chains/daggers overlap `golden-chain-rain`, `thousand-slashes`. New: everything summoning-related (marching soldiers, beasts, jaws, hands, graves, eyes) and ambush traps. None of our 100 summons creatures.

**8. Picks.**

| id | name | why (from the code) | gap it fills |
|---|---|---|---|
| 4101 | Shadow's First Breath | shadow tongues, wisps, helm, smoke | minion summon / spawn |
| 4172 | Halberd Charge | march of spearmen, spears, darts | army charge skill |
| 4128 | Dawn Trap | snare, steps, ward, smite | triggered floor trap |
| 4141 | Crossed Daggers | helm, dagger pair, cross | assassin strike |
| 4165 | Strangler's Loop | shadow, snare, coils, hands | grab / immobilise |
| 4193 | Last Gate Breach | arch, march, clash, fissure | boss phase transition |
| 4173 | Crown of Spears (loop) | ring of spears and soldiers | persistent guard aura |

**9. Borrowed.** "Shadow Monarch" is the signature title of a popular Korean webtoon/anime about commanding a shadow army, and the army/dagger themes follow it. Rename the pack (e.g. "Shadow Host") and do not use that title anywhere.

#### All 100 (umbra)

| id | name | element | builders | phrase |
|---|---|---|---|---|
| 4101 | Shadow’s First Breath | Shadow | pitch wisp mask smoke | pitch first, smoke last |
| 4102 | Crypt Whisper | Shadow | grave smoke eyes rib | grave first, rib last |
| 4103 | Smouldering Battlefield | Fire | fault wisp march embers | fault first, embers last |
| 4104 | Dusk Messenger | Shadow | pitch mask wings comet | pitch first, comet last |
| 4105 | Wraith Core | Arcane | smoke rib orb spark | smoke first, spark last |
| 4106 | Poisoned Seams | Poison | fissure pitch hands smoke | fissure first, smoke last |
| 4107 | Watch Awakens | Metal | steps march mask blades | steps first, blades last |
| 4108 | Grave Lights | Arcane | grave lantern wisp flock | grave first, flock last |
| 4109 | Sunless City | Cosmos | eclipse spire grave smoke | eclipse first, smoke last |
| 4110 | Blood Trace | Blood | claw pitch eyes wolf | claw first, wolf last |
| 4111 | Gaping Night | Shadow | eyes jaw smoke bite | eyes first, bite last |
| 4112 | Pack Call | Shadow | moon eyes wolf march | moon first, march last |
| 4113 | Buried Hook | Earth | fault claw sickle rib | fault first, rib last |
| 4114 | Glacier Talon | Ice | fissure claw cross arrow | fissure first, arrow last |
| 4115 | Night Tracker | Arcane | pitch eyes steps flock | pitch first, flock last |
| 4116 | Viper Nest | Poison | nest coils jaw smoke | nest first, smoke last |
| 4117 | Raptor Flight | Air | void eyes comet claw | void first, claw last |
| 4118 | Twin Bite | Blood | sickle jaw bite cross | sickle first, cross last |
| 4119 | Fangs Beneath the Ice | Ice | basin rib wolf fissure | basin first, fissure last |
| 4120 | Deepwater Fiend | Shadow | tide coils eyes jaw | tide first, jaw last |
| 4121 | Bastion of Seals | Arcane | altar ward mask crown | altar first, crown last |
| 4122 | Thorn Cordon | Poison | fault spire ward chains | fault first, chains last |
| 4123 | Gate for a Night | Shadow | arch ward lantern rip | arch first, rip last |
| 4124 | Broken Order | Lightning | march ward storm cross | march first, cross last |
| 4125 | Giant’s Cage | Metal | shrine rib chains ward | shrine first, ward last |
| 4126 | Cursed Ring | Cosmos | moon knot ward orb | moon first, orb last |
| 4127 | Red Watch Sigil | Blood | mask ward cross claw | mask first, claw last |
| 4128 | Dawn Trap | Earth | snare steps ward smite | snare first, smite last |
| 4129 | Oathbreaker | Shadow | ward shield fissure smoke | ward first, smoke last |
| 4130 | Knight’s Trial | Metal | shield duel mask blades | shield first, blades last |
| 4131 | Weight of Heaven | Cosmos | sphere weight fissure pitch | sphere first, pitch last |
| 4132 | Moon Collision | Arcane | moon orb weight spark | moon first, spark last |
| 4133 | Whorl in the Armour | Metal | mask coils weight blades | mask first, blades last |
| 4134 | Gravity Pendulum | Shadow | chains orb hour weight | chains first, weight last |
| 4135 | Vacuum Leap | Shadow | steps rip weight comet | steps first, comet last |
| 4136 | Sealed Sky | Lightning | storm ward weight smite | storm first, smite last |
| 4137 | Swallowed Spear | Cosmos | spear weight orb eclipse | spear first, eclipse last |
| 4138 | Space Bend | Cosmos | arch coils weight rip | arch first, rip last |
| 4139 | Subterranean Star | Earth | fissure weight star spire | fissure first, spire last |
| 4140 | Lunar Well | Ice | basin pitch orb moon | basin first, moon last |
| 4141 | Crossed Daggers | Metal | mask duel cross spark | mask first, spark last |
| 4142 | Throat Mark | Blood | eyes sickle duel bite | eyes first, bite last |
| 4143 | Upwind Cut | Air | flock dart duel spiral | flock first, spiral last |
| 4144 | Blades Behind the Veil | Shadow | veil smoke duel arrow | veil first, arrow last |
| 4145 | Black Knife Flight | Shadow | duel dart moon rip | duel first, rip last |
| 4146 | Sickle Underfoot | Poison | snare pitch sickle coils | snare first, coils last |
| 4147 | Wing Piercer | Metal | void dart spear feathers | void first, feathers last |
| 4148 | Blade Wake | Arcane | dart fissure blades tide | dart first, tide last |
| 4149 | Thunder Unstitched | Lightning | storm duel rip spark | storm first, spark last |
| 4150 | Cut Through the Shroud | Ice | smoke claw veil cross | smoke first, cross last |
| 4151 | Restless Mound | Earth | grave rib lantern hands | grave first, hands last |
| 4152 | Wraith Harvest | Shadow | grave sickle march wisp | grave first, wisp last |
| 4153 | Bone Path | Shadow | steps rib jaw pitch | steps first, pitch last |
| 4154 | Ossuary Gate | Metal | arch rib mask chains | arch first, chains last |
| 4155 | Poison Bones | Poison | grave coils rib bite | grave first, bite last |
| 4156 | Soul in a Lantern | Arcane | smoke lantern orb nest | smoke first, nest last |
| 4157 | Grave Watch | Ice | grave mask spear veil | grave first, veil last |
| 4158 | Crypt Under Ice | Ice | basin grave spire fissure | basin first, fissure last |
| 4159 | Funeral Flame | Fire | grave wisp smite embers | grave first, embers last |
| 4160 | Book of the Dead | Shadow | books lantern ward march | books first, march last |
| 4161 | Step Through the Crack | Shadow | fissure steps rip duel | fissure first, duel last |
| 4162 | Fog Hunt | Air | veil smoke eyes dart | veil first, dart last |
| 4163 | Crystal Bait | Ice | orb snare spire jaw | orb first, jaw last |
| 4164 | Bridge Ambush | Metal | steps chains snare spear | steps first, spear last |
| 4165 | Strangler’s Loop | Poison | pitch snare coils hands | pitch first, hands last |
| 4166 | Under the Shield | Arcane | shield pitch dart claw | shield first, claw last |
| 4167 | Hunter’s Brand | Blood | eyes altar snare bite | eyes first, bite last |
| 4168 | Spark Vanish | Lightning | mask spark smoke rip | mask first, rip last |
| 4169 | Lightning Net | Lightning | snare storm ward chains | snare first, chains last |
| 4170 | Exitless Trap | Cosmos | arch snare weight eclipse | arch first, eclipse last |
| 4171 | Faceless Parade | Shadow | pitch march ward smoke | pitch first, smoke last |
| 4172 | Halberd Charge | Metal | march spear dart spark | march first, spark last |
| 4173 | Crown of Spears | Arcane | spire march spear crown | spire first, crown last |
| 4174 | Watchtower Siege | Earth | shrine march comet fissure | shrine first, fissure last |
| 4175 | Rear Guard | Ice | march shield ward arrow | march first, arrow last |
| 4176 | Armoured Wings | Metal | rib mask wings blades | rib first, blades last |
| 4177 | Crypt Archers | Shadow | grave bow arrow wisp | grave first, wisp last |
| 4178 | Venom Spill | Poison | march fissure pitch coils | march first, coils last |
| 4179 | Blade Avalanche | Ice | spire blades arrow tide | spire first, tide last |
| 4180 | Assault Throne | Blood | march crown mask duel | march first, duel last |
| 4181 | Sea of Burning Shade | Fire | pitch wisp tide embers | pitch first, embers last |
| 4182 | Gale in the Abyss | Air | spiral coils smoke feathers | spiral first, feathers last |
| 4183 | Permafrost | Ice | fault spire rib veil | fault first, veil last |
| 4184 | Venom Breath | Poison | jaw smoke dart tide | jaw first, tide last |
| 4185 | Dark Voltage | Lightning | pitch spark storm orb | pitch first, orb last |
| 4186 | Fire in the Seam | Fire | fissure wisp rip sun | fissure first, sun last |
| 4187 | Stone Hunger | Earth | fault jaw weight bite | fault first, bite last |
| 4188 | Stellar Soot Rain | Cosmos | sphere lantern smoke arrow | sphere first, arrow last |
| 4189 | Shackled Thunder | Lightning | chains spark spire storm | chains first, storm last |
| 4190 | Red Tides | Blood | tide claw wisp moon | tide first, moon last |
| 4191 | Eclipse Above the Crypt | Cosmos | grave eclipse jaw wisp | grave first, wisp last |
| 4192 | Hunger of the Black Crown | Shadow | crown mask weight pitch | crown first, pitch last |
| 4193 | Last Gate Breach | Metal | arch march duel fissure | arch first, fissure last |
| 4194 | Eyes Over the Battlefield | Shadow | march eyes smoke moon | march first, moon last |
| 4195 | Giant from the Depths | Earth | fissure hands rib mask | fissure first, mask last |
| 4196 | Storm’s Last Breath | Lightning | storm orb void spark | storm first, spark last |
| 4197 | Underground Cataclysm | Fire | weight comet spire wisp | weight first, wisp last |
| 4198 | Flight of the Dead | Arcane | grave lantern wings flock | grave first, flock last |
| 4199 | Rite of Decay | Poison | altar rib coils eyes | altar first, eyes last |
| 4200 | Extinguishing the Firmament | Cosmos | star orb eclipse fissure | star first, fissure last |

### ritual (4201-4300, "Grimoire of Fates")

**Verdict: import few; long cinematics suit cutscenes more than combat.**

**1. Composition.** Identical format and op vocabulary as pyre (see above), mostly Arcane, with a rotating inscription ring parameterised by variant (packs/ritual/index.js).

**2. Drawing.** Same four batches as pyre (shared/mythos.js).

**3. Cost.** 1-4 draws (+ layers); counts as pyre. Longest and densest recipes (starseal, orrery, script).

**4. Time.** One-shot, 4.4-8.4 s; beats near 0, .185, .387, .627 (engine/events/flames.js:5). Pure (shared/mythos.js:72). 24 variants are quiet (packs/ritual/catalog.js:106).

**5. Sliders.** Generic set; four-beat recipe; inscription count/speed could be exposed.

**6. r180.** Nothing specific.

**7. Overlap.** Sigils overlap `arcane-matrix`, `healing-field`, `astral-convergence`, `frost-field`. New: long cinematic casts, sanctuary/revival and astrolabe set pieces, joke spells.

**8. Picks.**

| id | name | why (from the code) | gap it fills |
|---|---|---|---|
| 4236 | Verdant Sanctuary | roots, thorn lotus, ark, bird | nature heal / sanctuary |
| 4267 | Shield of Seven Vows | star seal, halo, ark, rays | team-shield ultimate |
| 4272 | Ball Lightning | coil, pearl bolt, orrery, meteor | arcane-lightning orb cast |
| 4261 | Approaching Lances | seal, spires, blade rain | sword-rain cast (near our missing precision-sword-rain) |
| 4293 | Break Seven Seals | seals, rupture, detonate, blade rain | boss seal-break cinematic |

**9. Borrowed.** None seen.

#### All 100 (ritual)

| id | name | element | builders | phrase |
|---|---|---|---|---|
| 4201 | Red Star Oath | Arcane | script+pyre starseal+launch sun+spire detonate+burst | script and pyre first, detonate and burst last |
| 4202 | Scripture of Burning Skies | Arcane | ink+veil script+shower meteor+sigils detonate+shock | ink and veil first, detonate and shock last |
| 4203 | Spell of the Last Spark | Arcane | pearl+fog sigils+pyre script+void rays+detonate | pearl and fog first, rays and detonate last |
| 4204 | Excess of Power | Fire | rings+seal grid+flame script+inferno burst+blast | rings and seal first, burst and blast last |
| 4205 | The Great Schism | Arcane | script+roots pyramid+bolt rupture+sun detonate+wavefront | script and roots first, detonate and wavefront last |
| 4206 | Seven Hearths | Arcane | pyre+starseal crown+flame rings+shower blast+inferno | pyre and starseal first, blast and inferno last |
| 4207 | Chalice of Scarlet | Arcane | seal+lotus script+crown pearl+vortex burst+sun | seal and lotus first, burst and sun last |
| 4208 | Golden Exclamation | Light | glyph+harp launch+sigils spire+star detonate+spokes | glyph and harp first, detonate and spokes last |
| 4209 | Elemental Roar | Fire | wave+seal script+bolt field+inferno meteor+detonate | wave and seal first, meteor and detonate last |
| 4210 | Night of Two Suns | Fire | lune+sun script+orrery void+star detonate+arms | lune and sun first, detonate and arms last |
| 4211 | Call the Water Court | Water | rain+sigils shell+script crown+wave stream+lotus | rain and sigils first, stream and lotus last |
| 4212 | Amphora of Clouds | Arcane | pearl+rain cage+seal veil+wavefront shower+fog | pearl and rain first, shower and fog last |
| 4213 | Fountain Leap | Water | coil+wave launch+sigils burst+arch feather+rain | coil and wave first, feather and rain last |
| 4214 | Seal of Deep Water | Water | script+coil void+shell snake+wave horizon+shock | script and coil first, horizon and shock last |
| 4215 | Well of Blessings | Water | seal+fog rings+stream soul+heal crown+wave | seal and fog first, crown and wave last |
| 4216 | Flood in a Bottle | Arcane | pearl+wave pyramid+script rupture+wavefront stream+blast | pearl and wave first, stream and blast last |
| 4217 | Rain Bell | Water | ark+harp clock+sigils rain+spire shock+lotus | ark and harp first, shock and lotus last |
| 4218 | Sea Procession | Water | rain+arch shell+thorn script+snake crown+wave | rain and arch first, crown and wave last |
| 4219 | Aqueous Maze | Arcane | grid+seal rings+wave stream+lacework gate+rain | grid and seal first, gate and rain last |
| 4220 | Great Cleansing Wave | Water | sigils+heal pearl+script bird+wavefront wave+star | sigils and heal first, wave and star last |
| 4221 | Book of Winter Dust | Ice | dust+glyph snow+harp script+feather hail+shock | dust and glyph first, hail and shock last |
| 4222 | Icicle Vault | Ice | seal+teeth ark+field thorn+hail rupture+star | seal and teeth first, rupture and star last |
| 4223 | Transmute Dew | Water | rain+roots lotus+sigils pearl+snow core+field | rain and roots first, core and field last |
| 4224 | Frost on the Dial | Ice | clock+gear snow+script rings+field hail+burst | clock and gear first, hail and burst last |
| 4225 | Hexagonal Tempest | Ice | seal+snow sigils+bolt orrery+hail detonate+feather | seal and snow first, detonate and feather last |
| 4226 | Ice Road | Arcane | grid+wave horizon+field arch+spire stream+snow | grid and wave first, stream and snow last |
| 4227 | Captured Snowflake | Ice | feather+rain cage+glyph snow+lacework heal+rupture | feather and rain first, heal and rupture last |
| 4228 | Frozen Bastion | Ice | seal+core teeth+script pyramid+snow ark+halo | seal and core first, ark and halo last |
| 4229 | Silver Slide | Metal | pearl+seal sweep+hail wavefront+snow star+dust | pearl and seal first, star and dust last |
| 4230 | Midnight Blizzard | Ice | lune+clock veil+script shower+hail vortex+snow | lune and clock first, vortex and snow last |
| 4231 | Absolution | Light | script+feather scale+heal starseal+bird launch+soul | script and feather first, launch and soul last |
| 4232 | Charm of Fortune | Arcane | lotus+rain glyph+gear crown+pearl rays+feather | lotus and rain first, rays and feather last |
| 4233 | Daybreak Spell | Light | seal+horizon sun+lotus sigils+heal bird+star | seal and horizon first, bird and star last |
| 4234 | Cloak of Patience | Nature | roots+feather harp+lacework blaze+heal ark+soul | roots and feather first, ark and soul last |
| 4235 | Healer's Crown | Light | rain+seal script+heal crown+core soul+launch | rain and seal first, soul and launch last |
| 4236 | Verdant Sanctuary | Nature | roots+sigils thorn+lotus ark+script wave+bird | roots and sigils first, wave and bird last |
| 4237 | Garden Rebirth | Arcane | dust+roots rain+heal spire+lotus arms+feather | dust and roots first, arms and feather last |
| 4238 | Hidden Haven | Air | fog+arch gate+lacework ark+heal veil+wave | fog and arch first, veil and wave last |
| 4239 | Wheel of Redemption | Light | scale+seal script+gear orrery+heal star+shock | scale and seal first, star and shock last |
| 4240 | Dawn's Final Gift | Light | sun+star script+crown bird+spire detonate+heal | sun and star first, detonate and heal last |
| 4241 | Summon a Tapestry | Arcane | harp+glyph grid+lace fan+sigils horizon+stream | harp and glyph first, horizon and stream last |
| 4242 | Dance of Coins | Metal | gear+seal orbit+sigils halo+crown blast+rain | gear and seal first, blast and rain last |
| 4243 | Teleport Mishap | Arcane | seal+gate script+bolt eye+rupture detonate+dust | seal and gate first, detonate and dust last |
| 4244 | Lost Compass | Arcane | spokes+clock gear+star orrery+harp gate+launch | spokes and clock first, gate and launch last |
| 4245 | Apprentice Fireworks | Fire | glyph+pyre launch+star burst+shower feather+detonate | glyph and pyre first, feather and detonate last |
| 4246 | Disobedient Dowser | Arcane | pearl+sword sigils+roots bolt+stream wave+burst | pearl and sword first, wave and burst last |
| 4247 | The Hat Trick | Arcane | lune+fog pyramid+ink portal+fan bird+feather | lune and fog first, bird and feather last |
| 4248 | Enchanted Carousel | Nature | seal+gear rings+feather crown+arms burst+rain | seal and gear first, burst and rain last |
| 4249 | Steal Fortune | Shadow | glyph+pearl eye+scythe void+halo gate+star | glyph and pearl first, gate and star last |
| 4250 | Involuntary Exchange | Arcane | scale+sigils shell+gear gate+cross rupture+wave | scale and sigils first, rupture and wave last |
| 4251 | Shadow Over the Tome | Shadow | glyph+veil script+eye thorn+void soul+fog | glyph and veil first, soul and fog last |
| 4252 | Violet Edict | Arcane | starseal+ink grid+cage crown+prongs halo+burst | starseal and ink first, halo and burst last |
| 4253 | Dream Thief | Arcane | lune+fog lacework+eye portal+soul void+feather | lune and fog first, void and feather last |
| 4254 | Curse of the Red Bell | Arcane | ark+clock harp+script scythe+prongs shock+bladeRain | ark and clock first, shock and bladeRain last |
| 4255 | Venom Quill | Poison | feather+ink sigils+fog snake+thorn wave+dust | feather and ink first, wave and dust last |
| 4256 | Pact in the Dark | Shadow | scale+ink script+void sword+crown bladeRain+gate | scale and ink first, bladeRain and gate last |
| 4257 | Tangle of Restless Spirits | Arcane | soul+seal lace+cage eye+orrery launch+veil | soul and seal first, launch and veil last |
| 4258 | Briar Oath | Poison | roots+glyph thorn+script snake+lotus rupture+fog | roots and glyph first, rupture and fog last |
| 4259 | Rend the Spell | Arcane | script+grid ink+scythe cross+void burst+gate | script and grid first, burst and gate last |
| 4260 | Price of Immortality | Fire | heal+clock soul+scale script+eye detonate+void | heal and clock first, detonate and void last |
| 4261 | Approaching Lances | Metal | seal+harp spire+sword thorn+bladeRain meteor+blast | seal and harp first, meteor and blast last |
| 4262 | Lightforged Hammer | Light | gear+star script+core launch+meteor shock+teeth | gear and star first, shock and teeth last |
| 4263 | Armor of Enchanted Plates | Metal | field+seal rings+gear ark+core sweep+halo | field and seal first, sweep and halo last |
| 4264 | Sacred Riposte | Light | cross+heal sword+sigils prongs+star sweep+burst | cross and heal first, sweep and burst last |
| 4265 | Siege Tower | Metal | teeth+script pump+spire gear+cannon detonate+rupture | teeth and script first, detonate and rupture last |
| 4266 | Spiny Bastion | Earth | roots+teeth thorn+pyramid field+seal ark+blast | roots and teeth first, ark and blast last |
| 4267 | Shield of Seven Vows | Arcane | starseal+halo script+grid ark+orbit shock+rays | starseal and halo first, shock and rays last |
| 4268 | Gilded Blade Verdict | Metal | scale+gear sword+script bladeRain+spokes burst+star | scale and gear first, burst and star last |
| 4269 | Cursebreaker | Arcane | void+glyph sword+heal cross+lacework rupture+soul | void and glyph first, rupture and soul last |
| 4270 | The Last Wall | Metal | grid+teeth script+gear firewall+ark blast+field | grid and teeth first, blast and field last |
| 4271 | Debt of Heaven | Lightning | scale+veil script+bolt spire+rain shock+detonate | scale and veil first, shock and detonate last |
| 4272 | Ball Lightning | Arcane | coil+star pearl+bolt orrery+jet meteor+shock | coil and star first, meteor and shock last |
| 4273 | Tempest Drums | Lightning | rings+fog clock+rain bolt+spokes wavefront+blast | rings and fog first, wavefront and blast last |
| 4274 | Cloudburst | Air | veil+harp script+prongs fan+bolt shower+wave | veil and harp first, shower and wave last |
| 4275 | Rune Relay | Arcane | sigils+star grid+bolt ink+launch gate+blast | sigils and star first, gate and blast last |
| 4276 | Magnetic Field | Lightning | gear+coil halo+wave orrery+bolt rupture+shock | gear and coil first, rupture and shock last |
| 4277 | Goblet Tornado | Air | lotus+seal helix+feather arms+wave launch+burst | lotus and seal first, launch and burst last |
| 4278 | Lightning Rod Array | Metal | thorn+field grid+script bolt+core cannon+shock | thorn and field first, cannon and shock last |
| 4279 | Azure Tempest | Arcane | rain+sigils veil+helix bolt+wavefront burst+spire | rain and sigils first, burst and spire last |
| 4280 | Night of a Thousand Bolts | Lightning | lune+script halo+rain bolt+shower detonate+cross | lune and script first, detonate and cross last |
| 4281 | The Great Star Chart | Cosmos | grid+star sigils+orbit orrery+arms shower+veil | grid and star first, shower and veil last |
| 4282 | Astrolabe | Cosmos | gear+spokes script+clock orrery+pearl star+gate | gear and spokes first, star and gate last |
| 4283 | Horizon Breach | Arcane | horizon+seal cross+script portal+rupture gate+wavefront | horizon and seal first, gate and wavefront last |
| 4284 | Moon Vortex | Ice | lune+coil shell+sigils vortex+veil void+rain | lune and coil first, void and rain last |
| 4285 | Rosette of Three Worlds | Arcane | lacework+glyph script+orrery core+gate bird+arms | lacework and glyph first, bird and arms last |
| 4286 | Cosmic Mirror | Cosmos | portal+rain eye+grid veil+starseal cross+halo | portal and rain first, cross and halo last |
| 4287 | Rain from Another Realm | Cosmos | sigils+arch gate+orbit shower+bladeRain wave+shock | sigils and arch first, wave and shock last |
| 4288 | Captive Eclipse | Arcane | script+sun lune+cage void+thorn detonate+feather | script and sun first, detonate and feather last |
| 4289 | Planetary Procession | Cosmos | orbit+core orrery+halo rings+meteor burst+veil | orbit and core first, burst and veil last |
| 4290 | Orbital Breakaway | Cosmos | seal+orrery clock+orbit arms+rupture launch+detonate | seal and orrery first, launch and detonate last |
| 4291 | Incantation Tower | Arcane | rings+script pyramid+harp spire+inferno detonate+shower | rings and script first, detonate and shower last |
| 4292 | Cathedral of Fire | Arcane | arch+glyph script+thorn crown+sun detonate+wave | arch and glyph first, detonate and wave last |
| 4293 | Break Seven Seals | Arcane | script+starseal halo+ink rupture+gate detonate+bladeRain | script and starseal first, detonate and bladeRain last |
| 4294 | Forbidden Theatre | Arcane | horizon+veil harp+script bird+firewall detonate+fan | horizon and veil first, detonate and fan last |
| 4295 | Fire Giant's Crown | Fire | teeth+crown script+blaze sun+meteor inferno+detonate | teeth and crown first, inferno and detonate last |
| 4296 | End of the Calendar | Cosmos | clock+sigils gear+script void+orrery detonate+grid | clock and sigils first, detonate and grid last |
| 4297 | Prayer for Fire Rain | Arcane | script+heal launch+flame shower+sun detonate+pyre | script and heal first, detonate and pyre last |
| 4298 | Empire of Burning Roses | Arcane | roots+starseal script+lotus flame+lacework burst+detonate | roots and starseal first, burst and detonate last |
| 4299 | The Final Paragraph | Arcane | ink+glyph script+rings starseal+cannon detonate+arms | ink and glyph first, detonate and arms last |
| 4300 | Sun at World's End | Arcane | script+orrery crown+launch sun+inferno detonate+shock | script and orrery first, detonate and shock last |

### duel (4301-4400, "Spellblade Duels")

**Verdict: import the clash idea and a few presets, not the pack.**

**1. Composition.** tempest format plus a two-letter weapon pair: l longsword, r rapier, s sabre, a axe, p spear, h hammer, k hooked blade, d dagger, b breaker, t trident, f flamberge. shared/biome.js mode 2 + forged weapon pair + clash sparks. Shapes in section 0b.

**2. Drawing.** Biome ribbons and pollen; two procedural bevelled solid weapons in one geometry (packs/duel/weapons.js), transparent, no depth write, order 7, that swing to clash at phase .444 (packs/duel/index.js:19-79); instanced additive sparks (packs/duel/clash.js:9-49). Ids 4325 and 4369 add rivets + ribbons / lightning arcs (clash.js:51-68). Weapons are lit by a fake shader term, not scene lights.

**3. Cost.** 4 draws typical, up to 6 (+ layers). Sparks `max(16, round(density*(129|68)))`, none when looped or LOD 3 (clash.js:9-10).

**4. Time.** 93 one-shot, 7 loop; 2.7-7.1 s. Pure. Lead contact at .444 (packs/duel/pack.js:5).

**5. Sliders.** Generic set, `arms`, `tilt`, `cues`.

**6. r180.** Nothing specific.

**7. Overlap.** Clash sparks overlap `prism-parry`, `impact-frame`. New: weapon-on-weapon clashes and parries with visible weapons. Caveat: our game has its own weapons on characters, so for gameplay the floating pair should be switchable off and only clash sparks plus element trails kept.

**8. Picks.**

| id | name | why (from the code) | gap it fills |
|---|---|---|---|
| 4333 | Shield Ricochet | field, lance, tremor, bolt | parry / block flash |
| 4325 | Rivet Burst | hammer-blade clash with rivets | heavy armour-break hit |
| 4369 | Arc Between Spears | clash with lightning arcs | electric weapon clash |
| 4305 | Thaw Charge | ice-to-water clash | elemental parry |
| 4382 | Eclipse Duel | shadow sickles and cross flare | dark clash finisher |

**9. Borrowed.** None seen.

#### All 100 (duel)

| id | name | element | builders | phrase |
|---|---|---|---|---|
| 4301 | Tempering Trial | Fire | edge wedge cross burst steel arms=ls | edge first, steel last |
| 4302 | Under Ice | Ice | shelf sabre split flare hail arms=sr | shelf first, hail last |
| 4303 | Frost on the Guard | Ice | dew ward parry shards arms=ll | dew first, shards last |
| 4304 | Thermal Divide | Fire | plume wedge tremor axe pressure spray arms=ap | plume first, spray last |
| 4305 | Thaw Charge | Ice | spine drill flare break river arms=pb | spine first, river last |
| 4306 | Glacial Guillotine | Ice | arch hail crash axe fissure burst arms=ah | arch first, burst last |
| 4307 | Blade Ignition | Fire | ash cut bolt flare arms=fl | ash first, flare last |
| 4308 | Ice and Coal | Fire | hanging steel fan crush plume arms=th | hanging first, plume last |
| 4309 | Forge Trap | Fire | jaws lattice parry pressure basket arms=ba | jaws first, basket last |
| 4310 | Solstice Collision | Ice | orbit inward cross flare wedge rain arms=lf | orbit first, rain last |
| 4311 | Fencing Master’s Feint | Metal | bow lance parry counter arms=rr | bow first, counter last |
| 4312 | Second Wrist | Metal | dart twin sickle lance arms=dr | dart first, lance last |
| 4313 | Blade from Behind | Metal | coil claw sabre shards arms=ds | coil first, shards last |
| 4314 | Fountain Lunge | Metal | fountain drill split spray arms=rp | fountain first, spray last |
| 4315 | Overhead Feint | Metal | edge sickle twin counter burst arms=sl | edge first, burst last |
| 4316 | Half Circle Step | Air | wakes sickle parry wing arms=sr | wakes first, wing last |
| 4317 | Retreating Slash | Metal | cut counter wakes leaves arms=sk | cut first, leaves last |
| 4318 | Blind Fencing | Metal | veil dart lance lattice arms=rf | veil first, lattice last |
| 4319 | Pommel Lock | Metal | snare parry jaws shards arms=dd | snare first, shards last |
| 4320 | Broken Line | Metal | stairs drill tremor counter break pressure arms=lp | stairs first, pressure last |
| 4321 | Miner’s Roller | Earth | dunes coil axe crush ash arms=hb | dunes first, ash last |
| 4322 | Armor Breach | Metal | plates drill split shards lance arms=bp | plates first, lance last |
| 4323 | Weight of the Vault | Earth | rib tether crash fissure break plume arms=ha | rib first, plume last |
| 4324 | Avalanche Axe | Ice | wedge shelf axe hail crush arms=ab | wedge first, crush last |
| 4325 | Rivet Burst | Metal | basket tremor cross burst steel arms=hl | basket first, steel last |
| 4326 | Stone Vise | Earth | plates snare jaws crash spine arms=bh | plates first, spine last |
| 4327 | Foundry Bell | Fire | bell bolt trident pressure flare arms=hf | bell first, flare last |
| 4328 | Hammer Aflame | Fire | plume comet crush fissure geysers arms=hh | plume first, geysers last |
| 4329 | Split Anvil | Fire | shelf split axe burst ash arms=ah | shelf first, ash last |
| 4330 | Marching Wall | Earth | spine stairs drill plates pressure dunes arms=bp | spine first, dunes last |
| 4331 | Scorched Rune | Arcane | web knot cut flare ash arms=lf | web first, ash last |
| 4332 | School of Reflection | Light | ward dart parry dart swarm arms=rr | ward first, swarm last |
| 4333 | Shield Ricochet | Lightning | field lance tremor bolt burst arms=rl | field first, burst last |
| 4334 | Radiant Guard | Light | ward wing orbit arms=ll | ward first, orbit last |
| 4335 | Enchanter’s Blades | Arcane | prism tether trident steel counter petals arms=ft | prism first, petals last |
| 4336 | Edge Enchantment | Arcane | cocoon ward helix arms=fk | cocoon first, helix last |
| 4337 | Open Grimoire | Light | wing lattice bolt split spray arms=lp | wing first, spray last |
| 4338 | Fractured Seal | Shadow | ward orbit claw split break arms=br | ward first, break last |
| 4339 | Trial Without Magic | Metal | veil parry sabre cross crush arms=ld | veil first, crush last |
| 4340 | Sword Against Storm | Lightning | cap rain bolt ward cross flare shards arms=lt | cap first, shards last |
| 4341 | Tidecleaver | Water | tide edge split wakes shoal arms=st | tide first, shoal last |
| 4342 | Three Blades Bay | Water | pool trident claw spray fountain arms=ts | pool first, fountain last |
| 4343 | Captive Spear | Ice | dew lance cocoon wedge break arms=pk | dew first, break last |
| 4344 | Tidewater Duel | Air | river frond cross surf leaves arms=rs | river first, leaves last |
| 4345 | Storm Shaft | Lightning | twister lance bolt trident spray arms=pt | twister first, spray last |
| 4346 | Abyssal Jab | Water | snare lance crash pressure burst arms=pr | snare first, burst last |
| 4347 | Copper Beneath the Wave | Light | surf hood drill geysers field arms=tb | surf first, field last |
| 4348 | Shattered Pier | Water | stairs cataract axe split tide arms=at | stairs first, tide last |
| 4349 | Squall on Steel | Air | ash shoal sabre twin wing arms=sk | ash first, wing last |
| 4350 | Reef Ring | Water | pool crown orbit shoal arms=tt | pool first, shoal last |
| 4351 | Dagger Under the Rib | Blood | rib dart cut spit arms=dr | rib first, spit last |
| 4352 | Price of Shadow | Shadow | tether snare claw sickle swarm arms=kd | tether first, swarm last |
| 4353 | Twilight Scar | Shadow | veil sabre split ash arms=dl | veil first, ash last |
| 4354 | Stolen Thrust | Blood | lance snare parry counter pressure arms=dk | lance first, pressure last |
| 4355 | Crimson Wound | Blood | cross split fork fountain fall arms=sk | cross first, fall last |
| 4356 | Nocturnal Order | Shadow | arch hanging steel crash pressure hood arms=fp | arch first, hood last |
| 4357 | Silent Executioner | Shadow | coil sickle axe crush shards arms=ak | coil first, shards last |
| 4358 | Last Dodge | Air | drill edge wakes leaves arms=ds | drill first, leaves last |
| 4359 | Veil Ripper | Shadow | veil jaws twin split spiral arms=kk | veil first, spiral last |
| 4360 | Hunter’s Oath | Blood | web claw field swarm arms=dd | web first, swarm last |
| 4361 | Hilt Lightning | Lightning | tremor tether dart bolt parry arms=rl | tremor first, parry last |
| 4362 | Blade Tension | Lightning | orbit cross tremor bolt arms=rr | orbit first, bolt last |
| 4363 | Conductive Pair | Lightning | braid fork twin bolt cross arms=ss | braid first, cross last |
| 4364 | Divided Thunder | Lightning | cap trident bolt split pressure arms=ft | cap first, pressure last |
| 4365 | Magnetic Retreat | Lightning | steel field inward drill fall arms=pb | steel first, fall last |
| 4366 | First Thunder | Lightning | lance bolt flare pressure arms=rh | lance first, pressure last |
| 4367 | Spark in the Fissure | Lightning | fissure branch tremor cross bolt plume arms=hl | fissure first, plume last |
| 4368 | Double Short | Lightning | dart parry burst twin flare arms=ds | dart first, flare last |
| 4369 | Arc Between Spears | Lightning | fork lance tremor whip spray arms=pp | fork first, spray last |
| 4370 | Crown of Thunder | Lightning | crown field orbit trident bolt shards arms=th | crown first, shards last |
| 4371 | Garden Verdict | Nature | creep frond sabre jaws petals arms=kr | creep first, petals last |
| 4372 | Bramble and Silk | Nature | braid spine whip parry leaves arms=fr | braid first, leaves last |
| 4373 | Enchanted Leaf | Nature | leaves edge dart swarm arms=sd | leaves first, swarm last |
| 4374 | Petal Blade | Ice | lotus petals inward sabre wing arms=sf | lotus first, wing last |
| 4375 | Living Blade | Nature | trunk branch fern swarm arms=kl | trunk first, swarm last |
| 4376 | Freezing Roses | Ice | lotus dew prism needles hail arms=rp | lotus first, hail last |
| 4377 | Broken Dance | Air | helix twin parry counter petals arms=sr | helix first, petals last |
| 4378 | Dagger Garden | Nature | grove steel crown jaws spray arms=dd | grove first, spray last |
| 4379 | Orchard Gale | Air | leaves twister lance axe crush arms=pa | leaves first, crush last |
| 4380 | Petals on Steel | Ice | petals sickle cross counter fall arms=ss | petals first, fall last |
| 4381 | The Space Between | Cosmos | knot split orbit sabre spiral arms=kf | knot first, spiral last |
| 4382 | Eclipse Duel | Shadow | orbit field sickle cross flare arms=lb | orbit first, flare last |
| 4383 | Comet Fang | Cosmos | cap comet claw crash steel arms=kp | cap first, steel last |
| 4384 | Horizon Spear | Light | shelf dew drill pressure wing arms=pr | shelf first, wing last |
| 4385 | Against Gravity | Cosmos | islands inward axe needles stairs fall arms=hp | islands first, fall last |
| 4386 | Star Seam | Cosmos | lattice twin knot bolt swarm arms=rf | lattice first, swarm last |
| 4387 | Dawnbreak Strike | Light | hood cut flare fan spray arms=lf | hood first, spray last |
| 4388 | Double Moon | Ice | orbit sickle sickle dew arms=kk | orbit first, dew last |
| 4389 | Shattered Hourglass | Cosmos | glass tether cross split shards dunes arms=hb | glass first, dunes last |
| 4390 | Night Breaker | Light | veil field axe flare wing pressure arms=bl | veil first, pressure last |
| 4391 | The Last Tower | Metal | stairs arch crash break cross ash arms=bh | stairs first, ash last |
| 4392 | Guardian Awakening | Light | ward helix trident edge pressure leaves arms=tt | ward first, leaves last |
| 4393 | War of the Poles | Ice | wedge plume lance axe flare hail arms=fa | wedge first, hail last |
| 4394 | Vanguard | Metal | plates drill parry counter steel arms=pl | plates first, steel last |
| 4395 | Storm Legacy | Lightning | rain bolt fork snare cut shards arms=sp | rain first, shards last |
| 4396 | Ash Coronation | Fire | ash inward axe plume crown swarm arms=ak | ash first, swarm last |
| 4397 | Timeless Cleave | Arcane | glass orbit sabre field split petals arms=sr | glass first, petals last |
| 4398 | Trial of Three Blades | Fire | trident twin ward parry flare pressure arms=tf | trident first, pressure last |
| 4399 | Winter’s Last Ray | Ice | hail wedge lance break spray wing arms=rp | hail first, wing last |
| 4400 | Summit Finale | Fire | stairs edge parry cross flare wing steel burst arms=lb | stairs first, burst last |

### babylon (4401-4500, "Astral Arsenal")

**Verdict: import the architecture (source/flight/impact) and a few presets; budget the CPU work.**

**1. Composition.** `ink duration source flight impact|name|sentence`: one gate (source) + one projectile path (flight) + one finish (impact).

20 sources (packs/babylon/cast.js): sun (rayed disc), fault (long diagonal crack), twins (two facing gates), tidal (two floor pools), iris (eye-shaped slit), locks (square lock with chains), lily (7 petals), abyss (dark disc with spiral arms), kite (diamond frame), furnace (stacked rings), spire (tall needle gate), steps (square stair), roots (branching downward), moon (two crescents), eclipse (disc and occluder), horns (two curved horns), pendulum (swinging gate), basin (flat overhead dish), pylons (two towers), wheel (12 spokes).

19 flights (launch.js): lance (beam with side streams), braid, zig (re-jagging bolt), arch, bite (two-sided pincer), chain, flute (beam with travelling rings), spiral, arc (swung crescent), drill, refract (one beam to six), rake (seven sweeping rays), vein (branching), orbit, cut (five slashes), spear, pendulum, rain, ribbon (13 strands).

18 impacts (finish.js): crater, petals, fence, wave, cuts, prison, well, wings, lava, shard, wall, tree, halo, rift, cross, net, crown, veil.

**2. Drawing.** Three dynamic draws: gate surfaces (procedural starfield/nebula with view parallax, normal blending, order 4), streams (additive, order 9), instanced sparks (additive, order 11), no depth write (packs/babylon/materials.js:23-25). No textures.

**3. Cost.** 3 draws (+ layers), up to 72 gate quads and 5632 ribbon segments (3072 low), sparks `max(32, round(density*(635|342|126)))` (materials.js:195). **CPU cost**: buffers rewritten and re-uploaded every new frame (packs/babylon/index.js:115-148); path steps `[84 (108 ultra),62,42,27][lod]` (index.js:14). The most expensive pack on the main thread.

**4. Time.** One-shot, 4.1-9.2 s. Pure in (t, wind): early return on identical input, scratch points reset each frame (index.js:125). Impact at .55 (contacts.js:19), second wave at .65 for wall/crater when duration >= 4.8 (contacts.js:21); contacts only for hard flights or heavy impacts (contacts.js:14-16).

**5. Sliders.** Declares `size` 0.4-2.4 (pack.js:39), anchors origin/source/flight/impact/muzzle/target and events contact/impact/blast. The only one of the ten made for point-to-point targeting; source x flight x impact is 6,840 combinations.

**6. r180.** `addUpdateRange`/`setDrawRange` exist in r180.

**7. Overlap.** Beams overlap `continuous-beam`, `charged-beam`, `starblade-cataclysm`; gates overlap `astral-gate`. New: gate-to-target volleys with swappable parts and real anchors.

**8. Picks.**

| id | name | why (from the code) | gap it fills |
|---|---|---|---|
| 4421 | Gate Cannon | lock gate, spear flight, crater | gate artillery with heavy hit |
| 4401 | Zenith Awakening | sun gate and beam, quake | light ultimate |
| 4403 | Storm Border | twin gates, zig bolt, fence | line barrier cast |
| 4433 | Needle of Judgment | spire gate, pendulum swing, cuts | execution strike |
| 4453 | Caldera Gate | horned gate, arch path, lava | arcing ground eruption |
| 4500 | The Vault Breaks | eclipse gate, drill, rift; 9.2 s | cinematic ultimate |

**9. Borrowed.** The golden gates that launch weapons and the pack key "babylon" evoke the signature weapon-volley power of a well-known visual-novel/anime franchise. Use our own name (the display name "Astral Arsenal" is fine), drop the key, and avoid gold-ripple-portals-full-of-swords art direction.

#### All 100 (babylon)

| id | name | element | builders | phrase |
|---|---|---|---|---|
| 4401 | Zenith Awakening | Light | src:sun, flight:lance, impact:crater | sun gate, lance path, crater finish |
| 4402 | Aeon Fissure | Cosmos | src:fault, flight:braid, impact:petals | fault gate, braid path, petals finish |
| 4403 | Storm Border | Lightning | src:twins, flight:zig, impact:fence | twins gate, zig path, fence finish |
| 4404 | Tidal Bridge | Water | src:tidal, flight:arch, impact:wave | tidal gate, arch path, wave finish |
| 4405 | Nightbite | Blood | src:iris, flight:bite, impact:cuts | iris gate, bite path, cuts finish |
| 4406 | Command of Fetters | Metal | src:locks, flight:chain, impact:prison | locks gate, chain path, prison finish |
| 4407 | Lily of the Spheres | Arcane | src:lily, flight:flute, impact:petals | lily gate, flute path, petals finish |
| 4408 | Throat of the Void | Shadow | src:abyss, flight:spiral, impact:well | abyss gate, spiral path, well finish |
| 4409 | Herald in Flight | Air | src:kite, flight:arc, impact:wings | kite gate, arc path, wings finish |
| 4410 | Foundry Heart | Fire | src:furnace, flight:drill, impact:lava | furnace gate, drill path, lava finish |
| 4411 | Ice Dispersion | Ice | src:spire, flight:refract, impact:shard | spire gate, refract path, shard finish |
| 4412 | Sand Stair | Earth | src:steps, flight:rake, impact:wall | steps gate, rake path, wall finish |
| 4413 | Heartbeat of the Grove | Nature | src:roots, flight:vein, impact:tree | roots gate, vein path, tree finish |
| 4414 | Perigee | Light | src:moon, flight:orbit, impact:halo | moon gate, orbit path, halo finish |
| 4415 | Eclipse Fracture | Cosmos | src:eclipse, flight:cut, impact:rift | eclipse gate, cut path, rift finish |
| 4416 | Golden Meridian | Light | src:horns, flight:spear, impact:cross | horns gate, spear path, cross finish |
| 4417 | Pendulum of Debt | Blood | src:pendulum, flight:pendulum, impact:net | pendulum gate, pendulum path, net finish |
| 4418 | Sea Above the Sands | Water | src:basin, flight:rain, impact:wave | basin gate, rain path, wave finish |
| 4419 | Between Obelisks | Lightning | src:pylons, flight:zig, impact:crown | pylons gate, zig path, crown finish |
| 4420 | Veil of Omens | Shadow | src:wheel, flight:ribbon, impact:veil | wheel gate, ribbon path, veil finish |
| 4421 | Gate Cannon | Light | src:locks, flight:spear, impact:crater | locks gate, spear path, crater finish |
| 4422 | Copper Bastion | Metal | src:horns, flight:chain, impact:wall | horns gate, chain path, wall finish |
| 4423 | Chasm Jaws | Shadow | src:fault, flight:bite, impact:prison | fault gate, bite path, prison finish |
| 4424 | Twin Burners | Fire | src:twins, flight:drill, impact:cross | twins gate, drill path, cross finish |
| 4425 | Solar Wind | Air | src:sun, flight:rake, impact:wings | sun gate, rake path, wings finish |
| 4426 | Frost Mirror | Ice | src:kite, flight:orbit, impact:shard | kite gate, orbit path, shard finish |
| 4427 | Eye of the Tree | Arcane | src:iris, flight:vein, impact:tree | iris gate, vein path, tree finish |
| 4428 | Abyss Bell | Water | src:abyss, flight:flute, impact:well | abyss gate, flute path, well finish |
| 4429 | Sky Commutator | Lightning | src:wheel, flight:refract, impact:fence | wheel gate, refract path, fence finish |
| 4430 | Solstice Bloom | Cosmos | src:lily, flight:cut, impact:halo | lily gate, cut path, halo finish |
| 4431 | Crustfall | Earth | src:furnace, flight:rain, impact:lava | furnace gate, rain path, lava finish |
| 4432 | Garden Terraces | Nature | src:steps, flight:spiral, impact:petals | steps gate, spiral path, petals finish |
| 4433 | Needle of Judgment | Blood | src:spire, flight:pendulum, impact:cuts | spire gate, pendulum path, cuts finish |
| 4434 | River Mist | Light | src:tidal, flight:ribbon, impact:veil | tidal gate, ribbon path, veil finish |
| 4435 | Noon Loom | Light | src:pylons, flight:braid, impact:net | pylons gate, braid path, net finish |
| 4436 | Moonbreak | Shadow | src:moon, flight:arc, impact:rift | moon gate, arc path, rift finish |
| 4437 | Wellspring of Clouds | Air | src:roots, flight:arch, impact:wave | roots gate, arch path, wave finish |
| 4438 | Dusk Sceptre | Arcane | src:eclipse, flight:lance, impact:crown | eclipse gate, lance path, crown finish |
| 4439 | Bronze Ram | Metal | src:pendulum, flight:rake, impact:wall | pendulum gate, rake path, wall finish |
| 4440 | Storm Well | Water | src:basin, flight:zig, impact:well | basin gate, zig path, well finish |
| 4441 | Rend the Firmament | Cosmos | src:fault, flight:orbit, impact:rift | fault gate, orbit path, rift finish |
| 4442 | Morning Trumpets | Light | src:sun, flight:flute, impact:crown | sun gate, flute path, crown finish |
| 4443 | Pupil of the Abyss | Shadow | src:iris, flight:chain, impact:well | iris gate, chain path, well finish |
| 4444 | Lotus Veins | Nature | src:lily, flight:refract, impact:tree | lily gate, refract path, tree finish |
| 4445 | Siege Furnace | Fire | src:locks, flight:rain, impact:crater | locks gate, rain path, crater finish |
| 4446 | Glacial Fault | Ice | src:abyss, flight:zig, impact:shard | abyss gate, zig path, shard finish |
| 4447 | Night Stitches | Arcane | src:moon, flight:braid, impact:veil | moon gate, braid path, veil finish |
| 4448 | Temple Trap | Metal | src:steps, flight:bite, impact:prison | steps gate, bite path, prison finish |
| 4449 | Charge Horizon | Lightning | src:twins, flight:cut, impact:cuts | twins gate, cut path, cuts finish |
| 4450 | Wandering Compass | Air | src:kite, flight:spiral, impact:wings | kite gate, spiral path, wings finish |
| 4451 | Wheel of Penitence | Blood | src:wheel, flight:pendulum, impact:prison | wheel gate, pendulum path, prison finish |
| 4452 | Tower Cascade | Water | src:spire, flight:ribbon, impact:wave | spire gate, ribbon path, wave finish |
| 4453 | Caldera Gate | Earth | src:horns, flight:arch, impact:lava | horns gate, arch path, lava finish |
| 4454 | Fisher’s Net | Light | src:tidal, flight:spear, impact:net | tidal gate, spear path, net finish |
| 4455 | Midnight Observatory | Shadow | src:basin, flight:orbit, impact:halo | basin gate, orbit path, halo finish |
| 4456 | Root of Dimensions | Cosmos | src:roots, flight:drill, impact:rift | roots gate, drill path, rift finish |
| 4457 | Lock the Sun | Metal | src:eclipse, flight:chain, impact:cross | eclipse gate, chain path, cross finish |
| 4458 | New Moon Arc | Light | src:pylons, flight:arc, impact:petals | pylons gate, arc path, petals finish |
| 4459 | Seed in Motion | Nature | src:pendulum, flight:vein, impact:tree | pendulum gate, vein path, tree finish |
| 4460 | High Voltage | Lightning | src:furnace, flight:lance, impact:fence | furnace gate, lance path, fence finish |
| 4461 | Gale Release | Air | src:locks, flight:arch, impact:wings | locks gate, arch path, wings finish |
| 4462 | Volcanic Eye | Fire | src:iris, flight:drill, impact:lava | iris gate, drill path, lava finish |
| 4463 | Last Light | Shadow | src:sun, flight:cut, impact:veil | sun gate, cut path, veil finish |
| 4464 | Coronation of the Sky | Light | src:fault, flight:rain, impact:crown | fault gate, rain path, crown finish |
| 4465 | Double Rose | Arcane | src:twins, flight:spiral, impact:petals | twins gate, spiral path, petals finish |
| 4466 | Frost on the Spokes | Ice | src:wheel, flight:braid, impact:shard | wheel gate, braid path, shard finish |
| 4467 | Moon Hunt | Metal | src:moon, flight:chain, impact:net | moon gate, chain path, net finish |
| 4468 | Voltage Thorns | Blood | src:lily, flight:zig, impact:cuts | lily gate, zig path, cuts finish |
| 4469 | Mirror Rain | Water | src:kite, flight:rain, impact:well | kite gate, rain path, well finish |
| 4470 | The Long Return | Cosmos | src:abyss, flight:refract, impact:halo | abyss gate, refract path, halo finish |
| 4471 | Procession of Light | Light | src:steps, flight:flute, impact:wall | steps gate, flute path, wall finish |
| 4472 | River Forest | Nature | src:tidal, flight:vein, impact:tree | tidal gate, vein path, tree finish |
| 4473 | Storm Fork | Lightning | src:horns, flight:zig, impact:cross | horns gate, zig path, cross finish |
| 4474 | Colossus Furrow | Earth | src:spire, flight:rake, impact:crater | spire gate, rake path, crater finish |
| 4475 | Garden Stars | Light | src:roots, flight:orbit, impact:petals | roots gate, orbit path, petals finish |
| 4476 | Rift Bell | Shadow | src:pendulum, flight:bite, impact:rift | pendulum gate, bite path, rift finish |
| 4477 | Incandescent Rods | Fire | src:pylons, flight:spear, impact:lava | pylons gate, spear path, lava finish |
| 4478 | Steam Pressure | Water | src:furnace, flight:arch, impact:wave | furnace gate, arch path, wave finish |
| 4479 | Eclipse Feathers | Air | src:eclipse, flight:ribbon, impact:wings | eclipse gate, ribbon path, wings finish |
| 4480 | Scales of Dreams | Arcane | src:basin, flight:pendulum, impact:net | basin gate, pendulum path, net finish |
| 4481 | Iron Day | Metal | src:sun, flight:chain, impact:prison | sun gate, chain path, prison finish |
| 4482 | Fault Prism | Ice | src:fault, flight:refract, impact:shard | fault gate, refract path, shard finish |
| 4483 | Binary Horizon | Cosmos | src:twins, flight:orbit, impact:rift | twins gate, orbit path, rift finish |
| 4484 | Dawn Pupil | Light | src:iris, flight:flute, impact:halo | iris gate, flute path, halo finish |
| 4485 | Tesla Bloom | Lightning | src:lily, flight:lance, impact:fence | lily gate, lance path, fence finish |
| 4486 | Severed Oaths | Blood | src:locks, flight:cut, impact:cuts | locks gate, cut path, cuts finish |
| 4487 | Fire Funnel | Fire | src:abyss, flight:bite, impact:crater | abyss gate, bite path, crater finish |
| 4488 | Revolving Diadem | Light | src:wheel, flight:spiral, impact:crown | wheel gate, spiral path, crown finish |
| 4489 | Desert Wedge | Earth | src:kite, flight:drill, impact:wall | kite gate, drill path, wall finish |
| 4490 | Night Sowing | Nature | src:moon, flight:rain, impact:tree | moon gate, rain path, tree finish |
| 4491 | Shadow Lullaby | Shadow | src:tidal, flight:pendulum, impact:veil | tidal gate, pendulum path, veil finish |
| 4492 | Earth Anchor | Metal | src:roots, flight:chain, impact:cross | roots gate, chain path, cross finish |
| 4493 | Step Voltage | Lightning | src:steps, flight:zig, impact:fence | steps gate, zig path, fence finish |
| 4494 | Delta Horns | Water | src:horns, flight:ribbon, impact:wave | horns gate, ribbon path, wave finish |
| 4495 | Alchemist’s Rose | Arcane | src:furnace, flight:braid, impact:petals | furnace gate, braid path, petals finish |
| 4496 | Pendulum Flight | Air | src:pendulum, flight:arc, impact:wings | pendulum gate, arc path, wings finish |
| 4497 | Crimson Snare | Blood | src:pylons, flight:bite, impact:net | pylons gate, bite path, net finish |
| 4498 | Ocean of Galaxies | Cosmos | src:basin, flight:spiral, impact:well | basin gate, spiral path, well finish |
| 4499 | Tower of a Thousand Suns | Light | src:spire, flight:spear, impact:crown | spire gate, spear path, crown finish |
| 4500 | The Vault Breaks | Cosmos | src:eclipse, flight:drill, impact:rift | eclipse gate, drill path, rift finish |

## Newest hand-made packs and surface reactions (4501 to 4930)

Static reading only; nothing from the source was executed. Source root: `the repository` (paths below are relative to src/).

### 0. Facts common to all packs

- Draws are THREE.ShaderMaterial made by core/material.js (`fxMaterial`, shader-pair cache of 1536), mostly instanced quads/ribbons shaded analytically. No image assets.
- Soft particles: engine/engine.js:89 calls `installSoftParticles` on every effect. It patches qualifying transparent materials and copies the host frame's depth texture into its own `WebGLRenderTarget` (engine/particleDepth.js:46,73,76). It returns false unless their host frame target with a depth texture is current, so in our engine edges stay hard until we port that pass or our own soft-depth.
- No pack listed here reads the scene colour (no refraction/distortion of the background). "Glass", "lensing" and "rift" looks are fake, computed in the shader.
- A grep of the listed packs and their shared helpers found no Math.random, Date.now or performance.now. Exceptions to pure `update(t)` are the pointer/body histories in atlas and grove (below). Atelier's block internals were not audited.
- createVFX.update passes cycle*0.42 for still shields and an unwrapped time for some looping kinds (engine/engine.js:96-106), and applies a fade envelope to non-loops. A port must keep this or call renderers directly with the same convention.
- LOD: 0 (full) to 3; thresholds by distance 14.2 / 15.95 / 17.8 (engine/engine.js:122). `setLOD` builds and caches a separate renderer per level.
- Draw counts below are counted from the draw/add/batch calls at LOD 0; they are estimates from reading, not measured. GPU time was not measured.

#### r180 vs r187 (applies to all)

Nothing seen in these packs needs a post-r180 API by inspection. To verify by running, none determined here:
1. particleDepth.js uses the `USE_REVERSED_DEPTH_BUFFER` define, `initRenderTarget`, `copyTextureToTexture` on depth textures. The define name and depth-copy behaviour are the riskiest points on r180.
2. `onBeforeCompile` + `customProgramCacheKey` patching (particle depth, `bindDrawUniforms`, reactions).
3. `premultipliedAlpha` blending (aureole glass), `forceSinglePass`, `textureLod`/`texelFetch` (WebGL2 only).

### 1. bastion (4501-4540), barriers

| id | name | s | seen and motion (auditor wording) |
|---|---|---|---|
| 4501 | Sovereign mirror | 6 loop | domed round shield, ringed gold inlay |
| 4502 | Dawn crest | 6 loop | pointed kite shield with ridge |
| 4503 | Last watch | 5.2 loop | flat pane that splits where struck |
| 4504 | Thousand scales | 6 loop | full dome of hex cells |
| 4505 | Magnetosphere | 6 loop | sphere wrapped in field lines |
| 4506 | Sealed well | 6 loop | upright cylinder with seals |
| 4507 | Raven wings | 6 loop | two serrated wing fans |
| 4508 | Garden arch | 6 loop | tall arch with a film inside |
| 4509 | Glass phalanx | 5.2 loop | five overlapping pavise slabs |
| 4510 | Glacier curtain | 5.2 loop | row of jagged ice spikes |
| 4511 | Observer cage | 6 loop | open rib cage sphere |
| 4512 | Sixfold keep | 5.2 loop | six flat walls ringing a centre |
| 4513 | Time vault | 6 loop | prismatic cube |
| 4514 | Hourglass | 6 loop | hourglass-waisted tube |
| 4515 | Vernal lotus | 6 loop | eight petals closing over |
| 4516 | Double helix | 6 loop | two twisting ribbons round an axis |
| 4517 | Atlantean ring | 6 loop | floating torus |
| 4518 | Three orbits | 6 loop | three crossed hoops |
| 4519 | Vanguard wedge | 5.2 loop | wedge prow |
| 4520 | Rose window | 6 loop | twelve-lobe rosette disc |
| 4521 | Breakwater | 6 loop | curved wave-shaped wall |
| 4522 | Dusk boundary | 5.2 loop | two facing crescents |
| 4523 | Crown of thorns | 6 loop | outward spike ring |
| 4524 | Sanctuary | 6 loop | four-sided pyramid |
| 4525 | Void diamond | 5.2 loop | octahedron crystal |
| 4526 | Storm pavilion | 5.2 loop | mushroom-shaped canopy |
| 4527 | Carapace | 6 loop | segmented shell along an axis |
| 4528 | Silk snare | 5.2 loop | radial octagon web |
| 4529 | Light cathedral | 6 loop | six pointed arches |
| 4530 | Cyclone arc | 6 loop | flaring funnel with rim |
| 4531 | Titan ribs | 5.2 loop | ribbed tunnel vault |
| 4532 | Endless ribbon | 6 loop | Moebius band |
| 4533 | Light shutter | 6 loop | stacked tilting slats |
| 4534 | Mirror flower | 6 loop | seven discs around a lens |
| 4535 | Twin bastion | 5.2 loop | two nested domes |
| 4536 | Avalanche | 5.2 loop | twelve leaning crystal blocks |
| 4537 | Sunshade | 6 loop | scalloped parasol |
| 4538 | Iris shutter | 5.2 loop | eight iris leaves |
| 4539 | Rolling wave | 6 loop | curling wave crest |
| 4540 | Broken sky | 5.2 loop | 24 separate shards that drift apart |

**Drawn.** One indexed parametric shell per form (40 point functions, packs/bastion/surfaces.js), hex/seal/magnetic/metal/ice/prism fragment pattern chosen by `finish`, fake environment reflection, no lights or textures; all additive, `depthWrite:false` (NormalBlending when the host marks the actor as guarded). Second inner-engraving shell at LOD<2. Edge pins and detached shards are one instanced quad batch. Attack modes add a converging ribbon "lance", a 4-instance metal head and the shared `ejecta` (instanced sphere shell + octahedron spall, shared/ejecta.js).

**Cost.** 3 draws steady, up to about 7 struck. Pins 88 (34 at LOD 2+), shards 149 (46) times density (geometry.js:39-40); tessellation factor 1 / .72 / .48 / .29 (geometry.js:7). LOD 2+ drops inner skin and metal head, LOD 3 drops compression shell.

**Time.** Contact at phase 0.36 of duration (5.2 or 6 s); only in `impact` and `break` modes (contacts.js). `impact`/`powered` loop, `break`/`raise` one-shot. Pure in t (renderer.js:72).

**Sliders.** shieldMode (powered/still/raise/impact/break), finish 0-5, damage, force, shockRadius, spall, impactX/Y/Z, density, three colours. The declared input schema is the best of these packs (pack.js).

**Overlap.** magic-barrier, prism-guard, prism-parry, aegis-weave, ice-shield-study cover "shield exists" and "shield breaks". New: many silhouettes, hit at an arbitrary point on the surface, damage cracks that recover.

**Picks.** 4504 Thousand scales (standard hex dome); 4501 Sovereign mirror (front buckler); 4502 Dawn crest (kite shield for a tank); 4509 Glass phalanx (wall of pavises); 4510 Glacier curtain (ice wall); 4515 Vernal lotus (heal-ward silhouette); 4521 Breakwater (water guard); 4527 Carapace (segmented armour); 4538 Iris shutter (timed block window); 4540 Broken sky (shield that fragments). Gap: a barrier family with hit, crack, break states. One renderer, so importing all 40 costs little extra code.

### 2. tide (4541-4548), water

| id | name | s | seen and motion (auditor wording) |
|---|---|---|---|
| 4541 | Throat of the Ocean | 8 loop | funnel whirlpool, crests spiralling down, spray rising |
| 4542 | Waterspout | 6 loop | narrow water vortex with orbiting mist |
| 4543 | Hot Springs | 3.8 | geyser splitting into several jets that fall back |
| 4544 | Glacial Calving | 5.2 | ice columns lift out of water then break into crystals |
| 4545 | Splash Crown | 3.2 | impact crown of water, droplets, rings |
| 4546 | Breaking Swell | 7 loop | rolling barrel wave with foam on the face |
| 4547 | Tidal Sabre | 2.6 | flying crescent water blade that shatters |
| 4548 | Cataract | 6 loop | uneven sheets pouring off a ledge into mist |

**Drawn.** One analytic instanced surface (1 sheet, 9 for Hot Springs, 13 for Calving) with procedural foam, fake fresnel/refraction tint and a normal from derivatives; writes depth (index.js:19, surfaceShader.js). Additive filament ribbons, additive spray quads, one foam plane for variants 1, 2, 4, 5, 7. No lights, textures or scene reads.

**Cost.** 3-4 draws. Grid 164/116/76/48 columns (index.js:20); spray up to about 2000 quads (index.js:40), filaments 56 to 17. Fragment noise is heavy and overdraw large; the vertex shader evaluates the surface three times at LOD<2 for normals.

**Time.** Contacts as phases per variant (contacts.js: e.g. 0.16, 0.46/0.745, 0.49/0.665). Loops 1, 2, 6, 8; others one-shot. Pure (index.js:48).

**Sliders.** turbulence, density, duration, style, three colours; wind via update.

**Overlap.** tidal-surge, steam-jet only. New: whirlpool, waterspout, geyser, splash crown, barrel wave, water blade, waterfall.

**Picks.** 4541, 4542, 4543, 4545, 4547, 4548 (and 4546 for coast levels). Gap: we have almost no water. Worth importing whole.

### 3. combinations (4549-4560), records only

| id | name | s | seen and motion (auditor wording) |
|---|---|---|---|
| 4549 | Falcon downpour | 3.784 | hawk-head arrows from scattered origins onto one honeycomb cell |
| 4550 | Siege wedge | 3.7 | heavy bolts in pairs punching a glass wall |
| 4551 | Thorn and frost | 4.294 | barbed pairs cracking a frost ward |
| 4552 | Comet braid | 3.564 | braided fire cores into a rune ward |
| 4553 | Silver crescents | 3.848 | moon-head arrows sweeping a diagonal on a lattice |
| 4554 | Cliff hail | 4.4 | crystal arrows raining in salvos over a honeycomb |
| 4555 | Runebreaker | 4.705 | electric orbs orbiting into a self-healing seal |
| 4556 | Storm bodkins | 4.367 | steel bodkins accelerating on one point |
| 4557 | Forest archers | 3.225 | leaf-head arrows on ballistic arcs onto one spot, no shield field |
| 4558 | Silk ripper | 3.89 | broadheads in pairs from two flanks, whorl aim, no shield field |
| 4559 | Crossfire | 4.335 | native shots in salvos sweeping a cross pattern on a frost ward |
| 4560 | Trial of the bastion | 4.1 | line of arrows raking across a shield |

These are 12 parameter records over the `volley` renderer (effects/ballistics/catalog.js, effects/collections/volley.js), each borrowing a base volley variant and adding pattern, aim, shield field (honeycomb/glass/frost/sigil/lattice), arrow head and cadence. Import cost is the volley engine, not this pack. Draw count not determined (layers built by `volleyBatch`; instances are `count * per`, volley.js:54). `update` sets uniforms only, so pure as far as read; flight plan is precomputed. Impact about 1.8-2.2 s, one-shot. Sliders: count, interval, pattern, aim, spread, target, arrow, payload, cadenceMode, lob, damagePerHit, healing, woundRadius, flightSpeed (catalog.js `arsenalDefaults`). Overlap: arcane-arrow-rain, celestial-arrow-rain, meteor arrows. New: a parametric volley with accumulating shield damage.

**Picks (only if the volley engine is imported by its owner).** 4549, 4550, 4554, 4560. Gap: volley-versus-shield combat response.

### 4. judgment (4561-4600), sky beams

Grid of 8 schools x 5 scripts.

| id | name | s | seen and motion (auditor wording) |
|---|---|---|---|
| 4561 | Judgment from Heaven | 8 | gold solar disc and dawn light on ground; single lance straight down |
| 4562 | Twin solstice | 8.15 | gold solar disc and dawn light on ground; two crossing blades |
| 4563 | Helix at dawn | 8.45 | gold solar disc and dawn light on ground; tightening helix braid |
| 4564 | Meridian halo | 8.75 | gold solar disc and dawn light on ground; ring of light pillars |
| 4565 | Second sun | 8.22 | gold solar disc and dawn light on ground; two strikes in sequence |
| 4566 | Rime column | 8.4 | snowflake seal, ice needles; single lance straight down |
| 4567 | Glacier shears | 8.55 | snowflake seal, ice needles; two crossing blades |
| 4568 | Heart of permafrost | 8.85 | snowflake seal, ice needles; tightening helix braid |
| 4569 | Aurora splinters | 9.15 | snowflake seal, ice needles; ring of light pillars |
| 4570 | Splitting floes | 8.62 | snowflake seal, ice needles; two strikes in sequence |
| 4571 | Wrath of the clouds | 6.8 | zigzag runes, sparks along ground faults; single lance straight down |
| 4572 | Polar short circuit | 6.95 | zigzag runes, sparks along ground faults; two crossing blades |
| 4573 | Storm coil | 7.25 | zigzag runes, sparks along ground faults; tightening helix braid |
| 4574 | Thunder towers | 7.55 | zigzag runes, sparks along ground faults; ring of light pillars |
| 4575 | Thunderclap echo | 7.02 | zigzag runes, sparks along ground faults; two strikes in sequence |
| 4576 | Black meridian | 9.2 | eclipse rings, dark crater; single lance straight down |
| 4577 | Moonless nights | 9.35 | eclipse rings, dark crater; two crossing blades |
| 4578 | Oblivion spiral | 9.65 | eclipse rings, dark crater; tightening helix braid |
| 4579 | Twilight prison | 9.95 | eclipse rings, dark crater; ring of light pillars |
| 4580 | Hunger of the abyss | 9.42 | eclipse rings, dark crater; two strikes in sequence |
| 4581 | Spring spindle | 8.7 | petals overhead, seed cloud; single lance straight down |
| 4582 | Forking roots | 8.85 | petals overhead, seed cloud; two crossing blades |
| 4583 | Star ivy | 9.15 | petals overhead, seed cloud; tightening helix braid |
| 4584 | Comet garden | 9.45 | petals overhead, seed cloud; ring of light pillars |
| 4585 | Two seasons | 8.92 | petals overhead, seed cloud; two strikes in sequence |
| 4586 | The great nave | 8.2 | gothic arches, ground corona; single lance straight down |
| 4587 | Stained-glass blades | 8.35 | gothic arches, ground corona; two crossing blades |
| 4588 | Prayer of light | 8.65 | gothic arches, ground corona; tightening helix braid |
| 4589 | Heavenly cloisters | 8.95 | gothic arches, ground corona; ring of light pillars |
| 4590 | Dawn bell | 8.42 | gothic arches, ground corona; two strikes in sequence |
| 4591 | Star forge hammer | 7.4 | toothed hot rings, lava crater; single lance straight down |
| 4592 | Smith’s tongs | 7.55 | toothed hot rings, lava crater; two crossing blades |
| 4593 | Caldera drill | 7.85 | toothed hot rings, lava crater; tightening helix braid |
| 4594 | Magma pillars | 8.15 | toothed hot rings, lava crater; ring of light pillars |
| 4595 | Heart of the furnace | 7.62 | toothed hot rings, lava crater; two strikes in sequence |
| 4596 | Skyfall cataract | 7.95 | wave-crest seal, spray; single lance straight down |
| 4597 | Colliding currents | 8.1 | wave-crest seal, spray; two crossing blades |
| 4598 | Gale vortices | 8.4 | wave-crest seal, spray; tightening helix braid |
| 4599 | Tidal cage | 8.7 | wave-crest seal, spray; ring of light pillars |
| 4600 | Second breaker | 8.17 | wave-crest seal, spray; two strikes in sequence |

**Drawn.** Sky seal plane, 30 m ground shock/fault plane, instanced thread ribbons, instanced dust and sparks, a school-specific "recoil" batch, plus shared `eruption` (noise-displaced hemisphere, ground cracks, dust) and `fractureBed` (5 InstancedMesh pools of rock slabs) (index.js:19-36, shared/eruption.js:38,62,89). Additive mostly, `depthWrite:false`. No lights or scene reads.

**Cost.** About 13-14 draws. About 1570 particles (instances.js:4) plus strips of 160/112/72/48 segments (instances.js:21); shell 104x43 (48x19 at LOD 2+). Large fill-rate: 30 m and 19 m ground planes plus 12 m seal.

**Time.** 6.8-10 s one-shot; hit at about 0.49-0.66 of duration (3.3-6.5 s), wave +0.07, form 4 has a second pulse. Pure.

**Sliders.** colours, turbulence, density, duration; cine values (height, launch, hit) are data but not exposed.

**Overlap.** radiant-beam, five-thunder-lances, dark-pillar-burst, fire-god-sword, starblade-cataclysm. New: long cast-seal-beam-aftermath staging per element.

**Picks.** 4561 (holy ultimate), 4566 (ice), 4571 (lightning, shortest at 6.8 s), 4578 (shadow), 4582 (nature), 4591 (fire), 4596 (water). Gap: elemental sky-strike ultimates. The 7-10 s timing is cinematic and too slow for in-combat skills without retiming; one per school is enough.

### 5. bolide (4601-4640), meteors

| id | name | s | seen and motion (auditor wording) |
|---|---|---|---|
| 4601 | Heart of the asteroid | 8.6 | fiery rock, straight ablating descent; 1 body |
| 4602 | Grazing strike | 8.73 | fiery rock, straight ablating descent; 2 bodies |
| 4603 | Giant clinker | 9.05 | fiery rock, straight ablating descent; 3 bodies |
| 4604 | Dead vertical | 8.44 | fiery rock, straight ablating descent; 1 body |
| 4605 | Caravan of ash | 8.82 | fiery rock, straight ablating descent; 4 bodies |
| 4606 | Comet tear | 8.2 | ice body with needle ring; 1 body |
| 4607 | Three polar nights | 8.33 | ice body with needle ring; 3 bodies |
| 4608 | Stratosphere crystal | 8.65 | ice body with needle ring; 2 bodies |
| 4609 | Boreal mantle | 8.04 | ice body with needle ring; 5 bodies |
| 4610 | White pulse | 8.42 | ice body with needle ring; 1 body |
| 4611 | Double perigee | 9.3 | large bodies on crossing orbits; 2 bodies |
| 4612 | Sirius braid | 9.43 | large bodies on crossing orbits; 3 bodies |
| 4613 | Split heavens | 9.75 | large bodies on crossing orbits; 2 bodies |
| 4614 | Scarlet pursuit | 9.14 | large bodies on crossing orbits; 2 bodies |
| 4615 | Little chariot | 9.52 | large bodies on crossing orbits; 4 bodies |
| 4616 | Vacuum collapse | 8.7 | dark lensing body, spiral descent; 1 body |
| 4617 | Twin singularities | 8.83 | dark lensing body, spiral descent; 2 bodies |
| 4618 | Light bending | 9.15 | dark lensing body, spiral descent; 1 body |
| 4619 | Empty triangle | 8.54 | dark lensing body, spiral descent; 3 bodies |
| 4620 | Dark cluster | 8.92 | dark lensing body, spiral descent; 5 bodies |
| 4621 | Shrapnel rain | 8.4 | core that splits in flight into fragments; 9 bodies |
| 4622 | Equatorial furrow | 8.53 | core that splits in flight into fragments; 8 bodies |
| 4623 | Ember archipelago | 8.85 | core that splits in flight into fragments; 9 bodies |
| 4624 | Zero hour | 8.24 | core that splits in flight into fragments; 7 bodies |
| 4625 | Orbital breach | 8.62 | core that splits in flight into fragments; 4 bodies |
| 4626 | Golden meridian | 9.1 | body with circling satellites; 3 bodies |
| 4627 | Heliocentrism | 9.23 | body with circling satellites; 7 bodies |
| 4628 | Copper nebula | 9.55 | body with circling satellites; 5 bodies |
| 4629 | Saturn ring | 8.94 | body with circling satellites; 9 bodies |
| 4630 | Near moon | 9.32 | body with circling satellites; 2 bodies |
| 4631 | Ion storm | 7.8 | plasma stones linked by arcs; 2 bodies |
| 4632 | Volta arc | 7.93 | plasma stones linked by arcs; 3 bodies |
| 4633 | Ball lightning | 8.25 | plasma stones linked by arcs; 1 body |
| 4634 | Field cascade | 7.64 | plasma stones linked by arcs; 6 bodies |
| 4635 | Blue barrage | 8.02 | plasma stones linked by arcs; 4 bodies |
| 4636 | Sun fang | 8.5 | needle-like solar spears; 1 body |
| 4637 | Coronal spears | 8.63 | needle-like solar spears; 3 bodies |
| 4638 | Crimson nail | 8.95 | needle-like solar spears; 1 body |
| 4639 | Zenith scratch | 8.34 | needle-like solar spears; 2 bodies |
| 4640 | Flare bouquet | 8.72 | needle-like solar spears; 5 bodies |

**Drawn.** Full-screen sky quad during entry (hidden when the host has no background or fog, index.js:74, `depthTest` off), icosahedron rock with voronoi-like shader that writes depth, ribbon wake, additive pressure fronts, ash clouds, ejecta motes, lens flash without depth test, plus `eruption`. 4601 has an optional waterline response (reactions/shore.js).

**Cost.** About 16-17 draws. Icosahedron detail 17/12/8/5 (index.js:17), about 6500 triangles per body at LOD 0; ejecta 1560 x density on the main body plus fewer per fragment (index.js:98-99). The most expensive pack read here for overdraw.

**Time.** 7.6-9.8 s; impact at about 0.59-0.63 (4.5-6.1 s); secondary impacts staggered (motion.js `flights`). Pure.

**Sliders.** colours, density, turbulence, duration, surfaceResponse/shore (4601).

**Overlap.** meteor-strike, doomsday-meteor, colorful-big-explosion, fireball. New: multi-body patterns, ice/shadow/lightning variants.

**Picks.** 4601 (hero meteor), 4602 (glancing), 4606 (ice comet), 4616 (shadow), 4621 (cluster shrapnel), 4633 (ball lightning). Gap: non-fire and multi-body meteors. Do not import all 40; long lead-in.

### 6. siege (4641-4680), attack and defence exchanges

| id | name | s | seen and motion (auditor wording) |
|---|---|---|---|
| 4641 | Aegis reversal | 6.4 | shield sends a lance back to its launcher |
| 4642 | Battery splitter | 5.9 | one pulse ricochets as three arcs |
| 4643 | Double guard | 6.1 | two volleys hit a shield then one counter-shot |
| 4644 | Broken bulwark | 5.7 | hits scar a ward until a shell breaks through |
| 4645 | Ice fan | 6.7 | wall frosts at contact then throws ice splinters |
| 4646 | Storm pincers | 6.2 | two cannons pin a core and drive it down |
| 4647 | Siege furnace | 5.8 | three barrels squeeze a charge that bursts |
| 4648 | Fortress scissors | 6.6 | crossed tracers between low and high guns |
| 4649 | Escape the vise | 6.5 | two guns trap a sphere then it slips sideways |
| 4650 | Artillery crown | 6.9 | five hanging guns feed a core, secondary shot spirals down |
| 4651 | Powder train | 6.6 | mortar sets off five mines in a chain |
| 4652 | Crossfire at the keep | 6.4 | opposed barrages merge into one charge |
| 4653 | Golden umbrella | 6.8 | shell opens at apex, ring of submunitions |
| 4654 | Rampart staircase | 7.1 | barrage steps up tiers to the top |
| 4655 | Harbor defense | 6.2 | side shells raise fountains that meet |
| 4656 | Mirror zigzag | 6.9 | ray bounces over four mirrors into a lens |
| 4657 | Solar triangle | 6.7 | ray hops three lenses in a triangle |
| 4658 | Defensive rosette | 6.3 | five points relay a beam to a centre mirror |
| 4659 | Broken axis | 6.1 | lenses split a shot, crossfire low |
| 4660 | Moat crossing | 6.4 | tilted gates carry a beam over a gap and down |
| 4661 | Spirit stake | 6.5 | three lances breach one seal in turn |
| 4662 | Pike wall | 6.4 | vertical rank of spears through a veil |
| 4663 | Castle fangs | 6.7 | two lance wings converge into a crack |
| 4664 | Ballista frost | 6.8 | big bolt lodges, sheds small blades |
| 4665 | Sylvan trap | 6.3 | javelins rise from ground and close overhead |
| 4666 | Five conductors | 6.7 | five relays pass a discharge |
| 4667 | Tempest knot | 7.1 | forked lightning down two arms, braided |
| 4668 | Fractured crest | 6.2 | hanging rail drops four strikes |
| 4669 | Ember cage | 6.6 | five hooks draw current out and back into core |
| 4670 | Bay serpents | 6.7 | twin water-like currents skip between cradles |
| 4671 | The far gate | 6.4 | bolt enters a low gate, drops from above |
| 4672 | Flank exchange | 6.6 | gates swap shots to opposite flanks |
| 4673 | Well of arrows | 7.2 | one inlet, three curved exits |
| 4674 | False loop | 6.9 | shot loops through a rift twice then hits |
| 4675 | Frost spire | 6.3 | two low gates charge, top gate fires ice |
| 4676 | Heart of collapse | 7.2 | orbiting debris falls into dark core, rebounds |
| 4677 | Rose pulsar | 6.9 | double spiral feeding opposed jets |
| 4678 | Shattered orbit | 6.5 | frozen rings eject two cores obliquely |
| 4679 | Coronal eruption | 7.1 | four flame tongues into a sun that rains molten drops |
| 4680 | Fall of the citadel | 7.6 | six beacons collapse inward then ring blast |

**Drawn.** Data-driven score of nodes, paths and hits (score.js), rendered as six instanced batches: hex guard walls with up to 8 scars, torus collars, etched aperture seals, octahedron warheads, ribbon wakes, sparks; plus shared `ejecta` (index.js:136-141). No lights or scene reads.

**Cost.** Up to 8 draws, the best complexity-per-draw ratio here. Sparks about 428 per big hit and 101 per small hit (x density); detail 1/.77/.53/.29 (index.js:59,77).

**Time.** 5.7-7.6 s one-shot, impact 3.7-5.0 s. Pure (index.js tick).

**Sliders.** shockRadius, spall, density, turbulence, duration.

**Overlap.** prism-parry only partially. New: reflect, redirect, portals, relay, chain mines. Note each preset is a whole staged scene with fixed cannon positions, not a reusable single effect.

**Picks.** 4641 (projectile reflect), 4644 (shield break-through), 4651 (chain explosions), 4653 (cluster shell), 4656 (mirror ricochet), 4671 (portal strike). Gap: counter/reflect feedback and chained traps. Better mined as parts than imported whole.

### 7. conflux (4681-4720), elemental clashes

| id | name | s | seen and motion (auditor wording) |
|---|---|---|---|
| 4681 | Clash of Tides | 6.4 | two counter-running water arcs -> droplet fan / geyser |
| 4682 | Rime Channel | 5.5 | two counter-running water arcs -> crystal pillars |
| 4683 | Storm on the Levee | 5.2 | two counter-running water arcs -> forked discharge |
| 4684 | Solstice Eye | 6.8 | two counter-running water arcs -> vortex column |
| 4685 | Crown of Geysers | 5.8 | two counter-running water arcs -> petal loops |
| 4686 | Caldera Rupture | 5.7 | lava rivulets plus plunging ice blades -> crystal pillars |
| 4687 | Glacial Siphon | 5.2 | lava rivulets plus plunging ice blades -> droplet fan / geyser |
| 4688 | Aurora in Ash | 6.1 | lava rivulets plus plunging ice blades -> forked discharge |
| 4689 | Obsidian Sword | 4.7 | lava rivulets plus plunging ice blades -> crossing slashes |
| 4690 | Sun Crystal | 6.3 | lava rivulets plus plunging ice blades -> radial spectral rays |
| 4691 | Giant’s Conductor | 4.5 | stone core with branching leaders -> forked discharge |
| 4692 | Peak Crusher | 5.7 | stone core with branching leaders -> crystal pillars |
| 4693 | Cyclone Grit | 5.1 | stone core with branching leaders -> vortex column |
| 4694 | Thunder Under the Skin | 4.9 | stone core with branching leaders -> crossing slashes |
| 4695 | Mine Collapse | 6.4 | stone core with branching leaders -> collapse into dark core and re-burst |
| 4696 | Fang of Winter | 6.6 | cyclone spirals -> crystal pillars |
| 4697 | Snow Flare | 5.7 | cyclone spirals -> forked discharge |
| 4698 | Northern Needles | 5.3 | cyclone spirals -> crossing slashes |
| 4699 | Pole Star | 6.2 | cyclone spirals -> petal loops |
| 4700 | Blizzard Prism | 6.8 | cyclone spirals -> radial spectral rays |
| 4701 | Monsoon Sickles | 4.8 | crossed crescent blades -> droplet fan / geyser |
| 4702 | Split Sky | 4.5 | crossed crescent blades -> forked discharge |
| 4703 | Crimson Typhoon | 5.4 | crossed crescent blades -> vortex column |
| 4704 | Four Winds | 4.6 | crossed crescent blades -> crossing slashes |
| 4705 | Horizon Cut | 5.8 | crossed crescent blades -> collapse into dark core and re-burst |
| 4706 | Mangrove Well | 6.9 | rising twisting shoots -> droplet fan / geyser |
| 4707 | Glass Thorn | 6.2 | rising twisting shoots -> crystal pillars |
| 4708 | Storm Veins | 6.7 | rising twisting shoots -> forked discharge |
| 4709 | Volcanic Bloom | 7.2 | rising twisting shoots -> petal loops |
| 4710 | Forest Pearl | 6.6 | rising twisting shoots -> radial spectral rays |
| 4711 | Chalice of Light | 6.3 | converging light rays -> droplet fan / geyser |
| 4712 | Amethyst Rift | 5.7 | converging light rays -> crystal pillars |
| 4713 | Mirror Storm | 6.4 | converging light rays -> vortex column |
| 4714 | Solstice Rosette | 5.8 | converging light rays -> petal loops |
| 4715 | Spectral Split | 5.4 | converging light rays -> radial spectral rays |
| 4716 | Black Spring | 6.2 | inward orbiting streams -> droplet fan / geyser |
| 4717 | Star Entanglement | 5.9 | inward orbiting streams -> forked discharge |
| 4718 | Pressure Chamber | 6.7 | inward orbiting streams -> vortex column |
| 4719 | Pericentre Tear | 5.2 | inward orbiting streams -> crossing slashes |
| 4720 | Well of Two Suns | 7.1 | inward orbiting streams -> collapse into dark core and re-burst |

**Drawn.** Ground pressure plane, instanced basalt/crystal shards (writes depth), spline ribbons and droplets from score.js, bloom/vapour sprites, and a dark disc for collapse reactions (index.js). All procedural.

**Cost.** 5-6 draws. Sprites 863/592/390/235 (index.js:47), shards 93 to 32 plus specials, ribbon segments 84/66/42/27 (ribbons.js:13).

**Time.** 4.5-7.2 s one-shot; hit and wave per row (0.40-0.66). Pure (uniforms only).

**Sliders.** colours, density, turbulence, duration.

**Overlap.** none of our 100 is an elemental-reaction pair. Source and reaction are independent data (`sourceMotion`, `reaction`), so an 8x8 combiner is possible.

**Picks.** 4681 (water+fire steam), 4686 (ice vs lava), 4691 (lightning impact), 4699 (snow burst), 4704 (quad slash), 4709 (nature+fire), 4718 (pressure implosion), 4720 (twin-sun collapse). Gap: elemental reaction feedback.

### 8. fracture (4721-4760), dimensional rifts

| id | name | s | seen and motion (auditor wording) |
|---|---|---|---|
| 4721 | Firmament cleaver | 5.6 | blade cuts opening a tear: single oblique cut over a disc |
| 4722 | Orion's belt | 5.1 | blade cuts opening a tear: three parallel cuts through one point |
| 4723 | World crossing | 4.7 | blade cuts opening a tear: crossed tears with a spark |
| 4724 | Storm spectrum | 6.2 | blade cuts opening a tear: several thin fissures rotating round a blade |
| 4725 | Equatorial scar | 4.9 | blade cuts opening a tear: one long horizontal fault |
| 4726 | Accretion crown | 7.5 | lensing black disc with accretion, jet: spiral plasma belt |
| 4727 | Gravity tides | 6.8 | lensing black disc with accretion, jet: two dark cores colliding |
| 4728 | Last pulsar | 7.1 | lensing black disc with accretion, jet: polar jets |
| 4729 | Orbit jump | 5.5 | lensing black disc with accretion, jet: tilted discs colliding |
| 4730 | Light limit | 7.8 | lensing black disc with accretion, jet: cloud curling round a black disc |
| 4731 | Thirteenth hour | 7.4 | clock dials; geometry freezes then releases: hands meet, sparks freeze |
| 4732 | Second minute | 6.5 | clock dials; geometry freezes then releases: offset dials, shards suspended |
| 4733 | Contact second | 6.9 | clock dials; geometry freezes then releases: pendulum cuts the dial |
| 4734 | Retrograde | 5.9 | clock dials; geometry freezes then releases: hands run backwards |
| 4735 | Eclipse of hours | 8.1 | clock dials; geometry freezes then releases: three dials collide |
| 4736 | Tunnel threads | 6.2 | two portal mouths joined by threads: braided threads knot between gates |
| 4737 | Gates of zenith | 5.4 | two portal mouths joined by threads: vertical discharge gate to gate |
| 4738 | Twin arc | 5.9 | two portal mouths joined by threads: paired charges arcing |
| 4739 | Serpent route | 6.3 | two portal mouths joined by threads: ring where two twisting paths meet |
| 4740 | Bridge collapse | 6.6 | two portal mouths joined by threads: gates drift apart |
| 4741 | Abyssal gaze | 6.7 | giant eye: lids, pupil focus, recoil: eye in star cloud, pupil contracts |
| 4742 | Seer's dream | 7.3 | giant eye: lids, pupil focus, recoil: tilted golden eye |
| 4743 | Meridian eye | 5.5 | giant eye: lids, pupil focus, recoil: vertical slit focusing side rays |
| 4744 | Great watcher | 7.5 | giant eye: lids, pupil focus, recoil: central eye with small orbiting pupils |
| 4745 | Medusa's gaze | 5.3 | giant eye: lids, pupil focus, recoil: winding beams into an iris |
| 4746 | Star battery | 5.3 | ring of portals firing bolts: three portals salvo |
| 4747 | Cross of fire | 5.6 | ring of portals firing bolts: four cannons pincer |
| 4748 | Needle constellation | 6.1 | ring of portals firing bolts: five needles into one well |
| 4749 | Six poles | 6.7 | ring of portals firing bolts: six eddies, curved shots |
| 4750 | Siege wreath | 7.2 | ring of portals firing bolts: seven foci merge in a ring |
| 4751 | Shattered mirror | 5.6 | mirror slab that stresses and shatters: monolith splits radially |
| 4752 | Midnight triangle | 6.8 | mirror slab that stresses and shatters: three edges cross and break |
| 4753 | Astral prison | 5.7 | mirror slab that stresses and shatters: cage around a core breaks into scales |
| 4754 | Crown fault | 6.3 | mirror slab that stresses and shatters: crown spires turn inward |
| 4755 | Glass rose | 6.5 | mirror slab that stresses and shatters: layered mirror flexes, throws petals |
| 4756 | Nebula blossom | 7.3 | petal/shoot rift flower: streams around a blossoming rift |
| 4757 | Tidal lily | 6.9 | petal/shoot rift flower: cold petals curl into a narrow gap |
| 4758 | Union of suns | 7.1 | petal/shoot rift flower: two star rosettes fuse |
| 4759 | Void fern | 6.2 | petal/shoot rift flower: green shoots between folding petals |
| 4760 | Falling star garden | 8 | petal/shoot rift flower: open blooms throw streamers |

**Drawn.** Instanced "event horizon" quads whose interior is a shader-computed background (not the real scene), CPU-built curve ribbons (up to 61 strips, dynamic buffers with update ranges), instanced glass shards and embers (aperture.js, index.js, ejecta.js).

**Cost.** 3-4 draws, but CPU writes up to about 8400 vertices per changed time (steps 68/51/37/24, index.js:23). Particles 1350 x density, 750 at LOD 2+ (ejecta.js:60).

**Time.** 4.7-8.1 s one-shot. Pure; caches the last t (index.js:124), and family "Dial" deliberately freezes geometry (score.js:12), still a function of t.

**Sliders.** colours, density, turbulence, duration.

**Overlap.** dimensional-rend, spatial-sweep, black-hole, astral-gate (ours appear to distort the background; these do not). New: clock time-stop, eyes, portal volleys, petal rifts.

**Picks.** 4721 (dimension slash), 4726 (accretion collapse), 4731 (time stop), 4737 (paired gates), 4741 (watching eye), 4746 (portal salvo), 4751 (mirror shatter). Gap: time-stop, gaze/debuff and portal-pair tells.

### 9. aureole (4761-4766), light-vault wards

| id | name | s | seen and motion (auditor wording) |
|---|---|---|---|
| 4761 | Golden firmament | 3.15 | gold thread closes a dome, two hits, honeycomb then glass break |
| 4762 | Conjunction | 5.4 | orbit bands around a floating sphere, two hits |
| 4763 | Winter glass | 4.4 | ice arches seal then vault cracks |
| 4764 | Lotus guardian | 5.85 | two petal whorls grow, pollen, no hit contacts |
| 4765 | Ash citadel | 4.26 | six black walls from lava, hit seams, breach |
| 4766 | Solstice eye | 4.8 | convex buckler with iris rings deflects a dart |

**Drawn.** Premultiplied-alpha laminated shell, ground engraving, ribbon threads, instanced glyphs/sparks, tumbling glass (shared/aureole/index.js). **Cost.** about 5 draws; sparks up to about 900 x density, chips 76-112 (`:61,78`); detail 1/.75/.49/.33 (`:26`). **Time.** first hit 0.56, second 0.80 of 3.15-5.85 s; 4764 has no contacts. Pure. **Sliders.** density, colours, duration. **Overlap.** same five shields as bastion; nicer two-hit staging. **Picks.** 4761, 4763, 4764, 4766. Gap: premium one-shot ward cast with two-hit break.

### 10. current (4767-4772) and breaker (4805-4812), choreographed water

| id | name | s | seen and motion (auditor wording) |
|---|---|---|---|
| 4767 | Heart of the Tide | 10.4 | two fish-like gliders lift water ribbons from a whirlpool round a pearl, double splash |
| 4768 | Estuary Gate | 6.5 loop | twin currents weave a hanging arch |
| 4769 | Eye of the Deep | 7.2 loop | three crests circling a vortex eye |
| 4770 | Weight of a Drop | 5.2 | droplet condenses, falls, splash lifts stones |
| 4771 | Lagoon Knot | 7 loop | three ribbon currents passing at different heights |
| 4772 | Squall Crown | 3.65 | ragged water chalice erupts, second pulse of six streams |

| id | name | s | seen and motion (auditor wording) |
|---|---|---|---|
| 4805 | Undertow Well | 5.8 | basin drains into a needle jet then ripples |
| 4806 | Broadside | 4.6 | travelling breaking wall with curling lip |
| 4807 | Fault Spring | 4.1 | three vents tear along a fault and erupt |
| 4808 | Tidal Scissors | 5.2 | two crossing scythe currents |
| 4809 | Glass Nautilus | 6.3 | rising shell spiral that unrolls and slams |
| 4810 | Rain Harp | 5.5 | falling water cords with ground pressure wave |
| 4811 | Manta Current | 5.9 | two wing sheets skimming, tips fold |
| 4812 | Riptide Relay | 6.8 | three slanted crests in turn, final spray spiral |

**Drawn.** Shared shared/current: a seeded 128x128 RG `DataTexture` (index.js:19), parametric water sheets and foam tapes, spray sprites, glider meshes (4767), rocks, unclipped lens-flash quad, wet-ground pool (skipped at LOD>1, pool.js:83), `fractureBed` for 4767 only. Camera rigs and a "wet lens" helper exist in the pack but are presentation, not effect.

**Cost.** about 6-20 draws (bodies each add sheet, foam, spray; index.js:61-90). Sheet width up to 196 segments, 100%/73%/50%/31% by LOD (`:64-66`). 4767 is the heaviest; breakers are moderate.

**Time.** current: 3.65-10.4 s, 4767 hits at 7.29 and 7.85 s; 4768, 4769, 4771 loop. breaker: 4.1-6.8 s one-shot with `hit` 0.26-0.73 per row. Pure (uniforms from t).

**Sliders.** colours, density, turbulence, sink, duration.

**Overlap.** tidal-surge, steam-jet. Everything else is new.

**Picks.** 4770 (drop splash), 4772 (eruption), 4805 (pull-in well), 4806 (wave wall), 4807 (fault geysers), 4808 (water slash), 4811 (skimming wake), 4812 (multi-stage). Gap: water combat skills. current 4767 is a showpiece; skip unless a cutscene needs it.

### 11. kiln (4773-4784), fire and plasma

| id | name | s | seen and motion (auditor wording) |
|---|---|---|---|
| 4773 | Cinder sphere | 12.28 | burning glass orb with coronal loops over a coal bed, burns out |
| 4774 | Noon eclipse | 9.2 loop | orb darkened by an eclipsing disc |
| 4775 | Twin white dwarfs | 7.1 | two small white orbs orbiting |
| 4776 | Heart of collapse | 6.4 | orb that shrinks and blows up |
| 4777 | Lantern procession | 7.3 | three lantern orbs appearing in turn |
| 4778 | Accretion disc | 8.8 loop | orb with flat spinning disc |
| 4779 | Windblown flame | 8.6 | ray-marched flame leaning in wind |
| 4780 | Fire whirl | 6.4 loop | ray-marched fire whirl |
| 4781 | Curtain of fire | 7.7 loop | long wall of flame |
| 4782 | Wisp circle | 8.2 loop | ring of small wisps |
| 4783 | Converging jets | 5.8 loop | side jets meeting in the middle |
| 4784 | Grassfire | 5.4 | flame front spreading along ground |

**Drawn.** 4773-4778 orbs: transparent sphere with analytic inner flow, coronal loop ribbons, embers, scorch plane, coal bed (4773, writes depth), smoke plume, noise from a 128x128 RGBA `DataTexture` (shared/kiln/burn.js:21). 4779-4784: ray-marched flame volume inside a box, 33/25/17/11 steps (shared/kiln/hearth.js:45,171), plus tongue sprites and embers.

**Cost.** orbs 5-12 draws, embers 827 x density (packs/kiln/index.js:61); hearth about 4-6 draws, the ray march is the cost and scales with screen coverage. No depth-texture clipping in the volume code read.

**Time.** contact flags exist mostly for the camera; 4773, 4775-4777, 4779, 4784 one-shot, rest loop. Pure.

**Sliders.** colours, density, turbulence, duration.

**Overlap.** fire-vortex, burning-ground, fireball. New: persistent fire props and volumetric flame shapes.

**Picks.** 4776 (implode-explode), 4779 (campfire/blaze), 4780 (fire whirl), 4781 (fire wall), 4782 (wisps), 4784 (grassfire spread), 4773 (orb core). Gap: fire wall, spreading ground fire, ambient flames.

### 12. electric (4785-4804)

| id | name | s | seen and motion (auditor wording) |
|---|---|---|---|
| 4785 | Summit thunderstorm | 4.6 | cloud with repeated ground strikes |
| 4786 | Vertical lightning | 2.4 loop | standing vertical bolt |
| 4787 | Sky strike | 1.85 | one bolt that splits into five ground points |
| 4788 | Upward leader | 2.6 | leader climbing from ground |
| 4789 | Counterwound helix | 4.8 loop | two arcs wound round each other |
| 4790 | Horizontal arc | 3.3 loop | arc between two side points |
| 4791 | Ion beam | 2.9 | charged beam to a far target |
| 4792 | Conductor chain | 4.2 | hops across a chain of points |
| 4793 | Tesla coil | 5.5 loop | coil with toroid throwing arcs |
| 4794 | Contact spark | 0.88 | small spark burst |
| 4795 | Core overload | 3.7 | core overloading then blasting |
| 4796 | Ball lightning | 5 loop | wandering plasma ball |
| 4797 | Static aura | 4 loop | crackling aura around a body volume |
| 4798 | Lichtenberg figure | 3.45 | ground branching fern figure |
| 4799 | Five-pronged bolt | 2.82 | five bolts in sequence |
| 4800 | Voltage cage | 4.65 loop | cage of arcs |
| 4801 | Jacob’s ladder | 3.2 loop | rails with arc climbing upward |
| 4802 | Electromagnetic pulse | 2.56 | expanding ring pulse |
| 4803 | Lightning barrage | 4.4 | seven strikes walking sideways |
| 4804 | Plasma cyclone | 5.7 loop | rotating plasma funnel |

**Drawn.** circuit.js builds path segments once; one instanced ribbon batch draws leaders, forks and corona with time-gated shader noise; terminal flare/scorch and ion spray sprites; optional sphere dielectric (3 presets), coil and rail meshes, cloud quads (4785) (index.js:40-85). Additive, no lights.

**Cost.** 2-7 draws, the cheapest family with `legends`. Segments 119/88/57/35, forks 7 x detail 1/.72/.51/.28 (index.js:40-41,61); sparks about 214 x power per hit.

**Time.** 0.88-5.7 s; loops 4786, 4789, 4790, 4793, 4796, 4797, 4800, 4801, 4804; impacts per variant as phases (catalog.js). Pure (index.js tick).

**Sliders.** voltage, width, branches (declared), turbulence, density. Anchors origin/target declared, but endpoints are baked in circuit.js; retargeting needs a code change.

**Overlap.** arc-ray, sustained-arc, dark-lightning, thunder-strike, thunderstorm, energy-burst. New: chain jumps, coil, contact spark, ball, aura, Lichtenberg floor, cage, ladder, EMP ring.

**Picks.** 4794 (hit spark), 4787 (quick strike), 4792 (chain lightning), 4797 (charged status), 4796 (ball), 4800 (stun cage), 4798 (ground mark), 4802 (EMP), 4803 (line barrage). Gap: small, fast, reusable lightning gameplay pieces. Best value pack of this set.

### 13. atelier (4813-4816)

| id | name | s | seen and motion (auditor wording) |
|---|---|---|---|
| 4813 | Golden Loom | 3.6 | woven light seam between two seals, then spark snap (blk aether-loom, runic-ring, spark-burst) |
| 4814 | Chronoshatter Astrolabe | 4.6 | clockwork astrolabe, helix orbit, shock ring (blk chrono-astrolabe, orbital-helix, shockwave-ring) |
| 4815 | Mycelial Nocturne Bloom | 6.4 loop | growing fungal net with dust shaft (blk mycelium-bloom, dust-shaft) |
| 4816 | Ferrofluid Crucible | 3.8 | spiking magnetic fluid, ground cracks and wave (blk ferro-crucible, ground-crack, ground-wave) |

**Drawn.** No renderer of its own: composes "Blocks" from core/blocks.js with time windows (packs/atelier/index.js:10-40, list at `:57-136`). Block internals (geometry, shaders, cost, purity) not determined. Importing needs the block registry and those 11 blocks. **Time.** 3.6-6.4 s; contacts 0.32/0.74, 0.26/0.92, none, 0.56. **Sliders.** weaveSpan, harmonicDrive and similar (pack.js inputs). **Overlap.** 4815, 4816 look new (fungal net, ferrofluid). **Verdict.** Low priority; optional picks 4814, 4816 after someone audits the blocks.

### 14. legends (4817-4825)

| id | name | s | seen and motion (auditor wording) |
|---|---|---|---|
| 4817 | Fire Sweep | 3 | sweeping wall of flame ribbons (elements.fire) |
| 4818 | Ice Ridge | 3 | running ridge of ice spikes (elements.ice) |
| 4819 | Kitsunebi | 3 | nine-element fox-fire flock (spirits.fox) |
| 4820 | Akai Ito | 3 | red thread strands looping and tying (spirits.thread) |
| 4821 | Tsukuyomi | 3 | moon disc with ribbons and specks (spirits.moon) |
| 4822 | Ryūmon | 3 | serpentine dragon built from 42+ segments (creatures.dragon) |
| 4823 | Kintsugi Quake | 3 | gold-seamed ground breaking (earth.quake) |
| 4824 | Hoshi Fall | 3 | falling star with rays (earth.star) |
| 4825 | Koi Ascension | 3 | two koi swimming upward (creatures.koi) |

**Drawn.** Geometry rebuilt on the CPU each frame into three dynamic batches (lit-look surface, additive light, vapour) with fixed vertex budgets 3840-8704 surface, 2816-5632 light, 0-1216 cloud (art/index.js:12-14). Frustum bounds are maintained in art/mesh.js. No lights or textures.

**Cost.** 2-3 draws; CPU time per frame is the cost, and several instances at once add up. detail 1/.79/.60/.39.

**Time.** all 3 s one-shot; contacts only on 4818 (0.4 s), 4823 (0.5 s), 4824 (0.8 s). Pure; skips rebuild when t and wind are unchanged (art/index.js:35); random numbers come from a 1024-entry seeded table.

**Sliders.** density, turbulence, duration, colours.

**Overlap.** fire-sweep vs flame-surge; ice ridge vs ice-pillar-skill. New: creature forms (fox fire, dragon, koi), thread tether, moon.

**Picks.** 4817, 4818 (line attacks), 4819 (homing wisps), 4820 (tether/link, rename), 4822 (serpent summon), 4823 (quake with gold seams). Gap: creature-shaped and tether effects.

### 15. atlas (4826-4925)

| id | name | inspired by (00GameDevs slug) | our library |
|---|---|---|---|
| 4826 | Copper Loom | continuous-beam | have |
| 4827 | Pulse Relay | pulse-beam | have |
| 4828 | Dawn Cannon | charged-beam | have |
| 4829 | Daybreak Lens | radiant-beam | have |
| 4830 | Hollow Veins | soul-siphon | have |
| 4831 | Bile Fountain | venom-stream | have |
| 4832 | Helios Crucible | starblade-cataclysm | have |
| 4833 | Cinder Deflection | anime-flame-shield | have |
| 4834 | Event Horizon Lance | dark-annihilation-beam | have |
| 4835 | Forked Current | arc-ray | have |
| 4836 | Storm Tether | sustained-arc | have |
| 4837 | Coal Comet | fireball | have |
| 4838 | Ion Needle | plasma-bolt | have |
| 4839 | Rime Splinter | ice-shard | have |
| 4840 | Trinity Cipher | arcane-missile | have |
| 4841 | Glacier Saw | frost-wheel | have |
| 4842 | Umbral Return | shadow-glaive | have |
| 4843 | Zephyr Drill | spiral-gale | have |
| 4844 | Thunder Fletching | electric-magic-arrow-strike | have |
| 4845 | Hoarfrost Pike | ice-lance-study | have |
| 4846 | Vesper Fire | flame-magic-bolt | have |
| 4847 | Glass Divide | dimensional-rend | have |
| 4848 | Azure Orbit | azure-sweep | have |
| 4849 | Parallax Cut | spatial-sweep | have |
| 4850 | Crescent Furrows | energy-sword-wave | have |
| 4851 | Vermilion Flurry | thousand-slashes | have |
| 4852 | Cerulean Reprise | weapon-smear | have |
| 4853 | Glass Afterstroke | spatial-smear | have |
| 4854 | Breaker Volley | energy-blade-flying-slash | have |
| 4855 | Cipher Vault | magic-barrier | have |
| 4856 | Prism Rampart | prism-guard | have |
| 4857 | Sunstone Parry | prism-parry | have |
| 4858 | Pulse Mantle | aegis-weave | have |
| 4859 | Winter Buckler | ice-shield-study | have |
| 4860 | Clover Bank | painterly-grass | have |
| 4861 | Chain Eclipse | darkchain-detonation | have |
| 4862 | Ember Script | burning-ground | have |
| 4863 | Spectrum Pyre | rainbow-flame | MISSING |
| 4864 | Scarlet Radius | spell-indicator-circle | have |
| 4865 | Scarlet Fan | spell-indicator-sector | have |
| 4866 | Scarlet Corridor | spell-indicator-rectangle | have |
| 4867 | Briar Diadem | thorn-crown | have |
| 4868 | Carmine Florist | watercolor-rose | have |
| 4869 | Wellspring Cross | healing-field | have |
| 4870 | Petal Resurgence | revival-bloom | have |
| 4871 | Spring Embrace | verdant-restoration | have |
| 4872 | Glacier Bloom | ground-freeze-study | have |
| 4873 | Rime March | ice-pillar-skill | have |
| 4874 | Ivory Keystone | sacred-relic-descent | have |
| 4875 | Gravity Hammer | dark-gravity-sphere | have |
| 4876 | Meridian Door | astral-gate | have |
| 4877 | Orbit of Glass | black-hole | have |
| 4878 | Chromatic Quasar | rainbow-black-hole | have |
| 4879 | Hoarfrost Compass | frost-field | have |
| 4880 | Suspended Cipher | arcane-matrix | have |
| 4881 | Violet Shackles | binding-curse | have |
| 4882 | Dune Triangle | quicksand-seal | have |
| 4883 | Viper Cauldron | venom-pool | have |
| 4884 | Parting Veil | interactive-ground-fog | have |
| 4885 | Furnace Twister | fire-vortex | have |
| 4886 | Thunder Kiln | lightning-fire-tornado | have |
| 4887 | Cipher Cyclone | energy-vortex | have |
| 4888 | Kiln Stack | smoke-column | have |
| 4889 | Valley Blanket | ground-fog | have |
| 4890 | Pressure Vent | steam-jet | have |
| 4891 | Chalk Bloom | smoke-puff | have |
| 4892 | Eteru • Aurora Loom | - | original, no reference |
| 4893 | Birch Spindle | wind-vortex | have |
| 4894 | Ochre Gyre | dust-devil | have |
| 4895 | Cinder Bell | fire-explosion | have |
| 4896 | Glass Orchard | ice-shatter | have |
| 4897 | Orrery Collapse | astral-convergence | have |
| 4898 | Charcoal Comet Bloom | billowing-airburst | have |
| 4899 | Solar Cross | starblade-explosion | have |
| 4900 | Coal Avalanche | rolling-fireburst | have |
| 4901 | Umbra Spindle | dark-pillar-burst | have |
| 4902 | Opal Caldera | colorful-big-explosion | have |
| 4903 | Chrysanthemum Night | fireworks-bloom | have |
| 4904 | Stellar Cascade | stellar-explosion | have |
| 4905 | Silhouette Punch | impact-frame | have |
| 4906 | Whiteout Puncture | impact-frame-2 | have |
| 4907 | Furnace Fan | flame-surge | have |
| 4908 | Furnace Procession | hellfire-pillar | have |
| 4909 | Basalt Wound | magma-fissure | have |
| 4910 | Sumi Talons | comic-ink-arcs | have |
| 4911 | Slagfall | meteor-strike | have |
| 4912 | Mountain from Orbit | doomsday-meteor | have |
| 4913 | Sword of the Zenith | fire-god-sword | have |
| 4914 | Arc Urchin | energy-burst | have |
| 4915 | Tempest Needle | thunder-strike | have |
| 4916 | Oxblood Storm | dark-lightning | have |
| 4917 | Five Thunder Nails | five-thunder-lances | have |
| 4918 | Ochre Tremor | shockwave | have |
| 4919 | Rime Barrage | frost-lance-rain | have |
| 4920 | Gilded Fetters | golden-chain-rain | have |
| 4921 | Quills of Dusk | arcane-arrow-rain | have |
| 4922 | Sovereign Arrow | celestial-arrow-rain | have |
| 4923 | Rift Archers | hyperdimensional-meteor-arrow | have |
| 4924 | Shoal Breaker | tidal-surge | have |
| 4925 | Cloudbreaker | thunderstorm | have |

**Drawn.** brush.js: pooled InstancedMesh of rotated ellipsoid ray-marched volumes (256), filaments (3000) and crystal/rock/box/orb/cone slots (512 each), painted procedurally per preset from flight/fields/air/impacts.js. Volumes integrate 12 steps (6 low) and clip against the soft-particle depth copy (material.js:100,139,146). roses.js (4868) is its own instanced petal mesh; stardust.js/starFlow.js (4832) precompute a vortex flow table once; pointer.js, flameFlow.js, fogFlow.js handle input.

**Cost.** about 7-8 pooled draws plus extras; cost is volume overdraw (up to 256 volumes x 12 steps). CPU writes all instance matrices each frame.

**Time.** one-shot; authored `hit` per record; most about 2.6 s, 4832 is 21 s. **Not pure:** 4833 (deflect) and 4884 (wake) keep a pointer history; seeking backwards clears it (pointer.js:33-37). Without a pointer they follow a scripted path. All others read as pure.

**Sliders.** colours, duration, density, rose themes, motion/physics controls (gravity, morph, point force; documented in docs/VOLUME_ATLAS.md), plus "minis" that isolate single layers.

**What adds something new.** Against the have/MISSING list only **4863 Spectrum Pyre** (rainbow-flame, MISSING) and **4892 Aurora Loom** (no reference) are new. Our other missing item, precision-sword-rain, has no atlas entry (not found in the atlas table). The other 98 duplicate effects we already know; their only extra value is as alternative art or as separable volume minis.

**Picks.** 4863, 4892; if our own version is weaker or unimplemented as code: 4845, 4864-4866 (telegraph decals), 4884 (interactive fog). Gap: rainbow flame, plus one original. "have" in our list was taken at face value; whether we hold working code for those 98 was not determined.

### 16. ultimates (4926-4927)

| id | name | s | seen and motion (auditor wording) |
|---|---|---|---|
| 4926 | Angel Strike | 2.65 | winged giant sword rises, hovers, plunges, with feathers, rings and debris |
| 4927 | Dawn Pillar | 2.65 | ground rings and light ribbons drive a tall column upward, with halos and debris |

**Drawn.** Survival-mode stage authored in an 8 m space: vertex-coloured `MeshBasicMaterial` sword, ribbons, ground rings, additive sprays and debris; no lights (packs/ultimates/angel.js:50, pillar.js, impact.js). The shared block is a "cast" sampler, so it takes a cast object (age, radius, power). **Cost.** draw count not determined; spray (64+lod*78)*(1+.45*power)*density (impact.js:52), note here lod is inverted to 0..2. **Time.** 2.65 s, hit 1.1 s, one-shot; `flash` is geometry brightness, no screen effect found. Read as pure. **Sliders.** ultimateLevel, density, colours, duration. **Overlap.** fire-god-sword, sacred-relic-descent, radiant-beam. **Picks.** 4926 (short, combat-paced holy ultimate), 4927. Gap: ultimates that fit gameplay timing (2.65 s) with a radius and level.

### 17. grove (4928-4930), trees and bush

| id | name | s | seen and motion (auditor wording) |
|---|---|---|---|
| 4928 | Watercolor Tree | 10 loop | tall painted tree: gust, leaf drift, spring back |
| 4929 | Watercolor Spreading Tree | 10 loop | wide-boughed tree with layered bough dip and long leaf stream |
| 4930 | Watercolor Bush | 10 loop | low bush with mounds rippling and loose leaves |

**Drawn.** Tube wood mesh, instanced leaf cards, drifting leaves, wind ribbons, ground shade; leaf and brush textures generated at run time as `DataTexture` (leafSheet.js:259,269). reveal.js:16 adds a `PointLight` for the walk-behind preview. Custom lighting in shader.

**Cost.** about 5 draws; card count thinned by LOD (plant.js:93), ribbon steps 42/24 (`:110`). Card totals not determined.

**Time.** 10 s loop. **Not pure when touched:** touch.js:51 keeps a 1.4 s history of pointer/body presses (`aimRay`, `pressAt`). Without input, pure.

**Sliders.** leafGlow, paperGrain, windRibbons, swayLag, cutaway, naturalLight, touchResponse (pack.js), the best slider set of these packs.

**Overlap.** painterly-grass, watercolor-rose are related; trees and bush are not in the 100 list. **Licence: MIT**, derived from 00GameDevs Watercolor Tree 1, Tree 2 and Bush (THIRD_PARTY.md:15, vendor/watercolor-plants.LICENSE.txt); keep that notice.

**Picks.** 4928, 4929, 4930. Gap: stylised foliage with wind and cutaway.

### 18. Surface reactions (src/reactions, 7)

Add-ons bound to specific presets (docs/REACTIONS.md): disintegration dissolve (#977, patches actor materials and shadows, dissolve.js), charged wet puddle (#518, routes current through a generated wetness map `DataTexture`, conductionField.js:108), freezing wave (#476), directional blade scar on parry (#317), waterline response for meteor (#4601), mana drain return ribbon (#678), regrowth from hits (#577, InstancedMesh vines, bloom.js:102). They consume combat events/plans (hit, miss, block), have Full and Compact levels, and their doc states time is sampled directly on scrub. They need actor/shield/event hooks, so port as behaviour ideas rather than drop-in VFX. Most valuable: dissolve, parry scar, wet-surface conduction, drain return.

### 19. Names and licences

No pack name read here is clearly a trademark. Flags to rename or check before shipping:
- 4821 Tsukuyomi: a Japanese moon deity, but widely associated with the Naruto technique. Rename.
- 4820 Akai Ito, 4819 Kitsunebi, 4822 Ryumon, 4825 Koi Ascension, 4823 Kintsugi: folklore/craft terms, low risk; generic names are still safer.
- 4517 Atlantean ring, 4722 Orion's belt, 4745 Medusa's gaze, 4801 Jacob's ladder, 4798 Lichtenberg figure: myth, astronomy or science terms, low risk.
- atlas: own names, but designs deliberately follow 00GameDevs effects ("original geometry, shaders and timing" per docs/VOLUME_ATLAS.md); optional comparison modules there are MIT and not in the default build.
- grove: MIT (00GameDevs). Everything else: Apache-2.0 as checked by the caller; keep NOTICE.

### 20. Porting notes and order

1. electric (cheap, gameplay-sized) 2. tide + breaker (fills water) 3. bastion (one renderer, many shields) 4. kiln hearth + legends 5. grove 6. conflux/fracture picks 7. judgment/bolide as cinematic extras with their shared `eruption`/`fractureBed`. Skip atlas except 4863/4892, and atelier until audited.

Shared code to bring along: core/material.js, core/glsl, core/geometry, core/rng.js, shared/{ejecta,eruption,fractureBed,sculpt}.js, and either engine/particleDepth.js or our own soft-depth.

Not determined: actual GPU/CPU timings, visual quality (nothing was rendered), atelier block internals, volley draw counts, per-preset colour-space behaviour in our pipeline (several materials set `colorspace:false`).
