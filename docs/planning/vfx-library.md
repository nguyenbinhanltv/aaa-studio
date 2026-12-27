# VFX library: new sources

**Status: V1 and V2 approved by the user on 2026-12-23, with the one run of Eteru's catalogue in a closed container without network. V3 to V7 approved the same day. All seven are built; what they cost is [below](#what-v4-built).** The library's 98 reference effects of that day are strong in large spells and have almost nothing for the small things a fight shows every second. This plan adds the two effects 00GameDevs published since, and 120 presets of a second source, Eteru. What both sources hold, and how it was read: [VFX sources](../research/vfx-sources.md).

## What is there today

| | Today | Where |
|---|---|---|
| 1 | 98 effects of 00GameDevs, pinned by SHA-256, one file each, loaded when tried | `vendor/00gamedevs/manifest.json`, `tools/vite-vfx-vendor.ts` |
| 2 | Cards in ten groups by shape (projectile, beam, area…). Search by name. No filter by element, by source, or by "loops" | `apps/studio/vfx/library.ts`, `apps/studio/vfx/shots.ts` |
| 3 | An effect plays as its author set it. Colour, size and seed cannot be changed | `apps/studio/vfx/adapters/vendor.ts` |
| 4 | Licence, author and page are written once, for one source | `apps/studio/vfx/library.ts` |
| 5 | An effect can be placed in the scene at the character, blade tip, hilt or a socket, when it passed a check | `apps/studio/vfx/place.ts`, `scene.ts`, `placed.ts`, `tools/studio/vfx-scene-ok.json` |
| 6 | The number 98 and the total size are fixed in the tests, the picture tool and the server's image | `tests/vfx-vendor.mjs`, `tests/vfx-vendor-all.mjs`, `tools/studio/vfx-thumbs.mjs`, `tools/host-image.mjs` |

**Missing:** weapon sweeps by weapon, parries and clashes, footsteps and landings, water, weather, buffs, status, level-up and loot, camp and wall fire, marks on the ground.

## What the user gets

- **220 effects instead of 98**, in groups that say what they are for: melee, hits, steps, water, weather, buffs, status, feedback, besides today's ten.
- **Filters**: source, element, one-shot or loop.
- **Sliders on an Eteru effect**: three colours, size, density, turbulence, seed, speed. **Back to the original** undoes them. What was changed can be copied and is kept with the project.
- **Exact scrubbing**: any frame of an Eteru effect, forwards or back, without a replay.
- The right licence, author and page under each effect.

## Rounds

Each round is one pull request with its own tests, and is useful alone.

| Round | Contents | Done when |
|---|---|---|
| **V1 · 00GameDevs up to date** | Add `rainbow-flame` and `precision-sword-rain`, replace `ice-shard` by its new version. Names in both languages, framing, pictures (the sheet has room for exactly 100), the scene check for the three, tests and server from 98 to 100. The rule "unchanged since the frozen tag" gets a list of the three exceptions | All 100 play in the room at five moments without an error; the three pass or fail the scene check on record; the hosted Studio serves them |
| **V2 · Eteru's engine, five effects** | A second vendor folder: the published module, its licence and notice, a file of settings, a manifest with SHA-256. The Studio serves the module with its one placeholder filled, and checks the original's hash first. An adapter on the exact-scrub contract. Five effects from different renderers: Rock Splitter (1981), Contact spark (4794), Splash Crown (4545), Hiking boots on clay (2302), Haste (2597). Measure on this Mac: first compile, frame time, draws, memory, twenty copies at once | The five match the author's website by eye at three moments each; the same second drawn twice gives the same picture; leaving the effect frees its memory; the numbers are in this page |
| **V3 · The library for two sources** | New groups, the three filters, licence and page per source, sliders with **Back to the original**, a picture sheet per source. Keyboard, screen reader, both themes, both languages | Finding "water, loops" takes two clicks; a changed colour survives a reload |
| **V4 · First 40** | Melee, hits, steps, water, weather, status, feedback (wave 1 in the research) | Every effect plays without an error, has a name in both languages, a picture and its measured cost |
| **V5 · Next 40** | Wave 2: volleys, shields, status, buffs, two short ultimates, a tree | As V4 |
| **V6 · Last 40** | Wave 3: ultimates, the rarer control and water | As V4 |
| **V7 · On a character** | Bind the weapon sweeps to the real blade's path, the volleys to a hand and a target, the prints to the clip's footfalls. Asked again after V6, approved on 2026-12-23 | A trail lies on the real blade within 2 cm, a volley leaves the hand at the blow, a print is where and when the foot lands; the second round compiles nothing |

V1 stands alone. V2 decides whether V3 to V6 happen: if the five look flat without the author's film pass, or cost too much, the plan stops there and says so.

## What V2 found

Five effects of Eteru play in the library. Measured on this Mac (M4) at 1920 x 1080 on 2026-12-23: the effect's own GPU time, without the scene, taken at 16 moments of its length. **Library** is about the framing of its card; **close** is a camera 7 m away, where a fight is watched.

| Effect | Draws | Triangles | Library: middle, highest | Close: middle, highest | Twenty at once |
|---|---|---|---|---|---|
| Rock Splitter | 7 | 5,278 | 0.1, 1.1 ms | 0.3, **5.7 ms** | 14.1 ms |
| Contact Spark | 3 | 1,082 | 0.0, 0.1 ms | 0.0, 0.1 ms | 0.1 ms |
| Splash Crown | 6 | 34,808 | 0.6, 1.0 ms | 1.1, 2.0 ms | 12.2 ms |
| Boot Prints in Clay | 2 | 52,208 | 0.3, 1.0 ms | 0.4, 1.0 ms | 2.1 ms |
| Haste | 8 | 9,116 | 0.3, 0.7 ms | 1.1, 1.3 ms | 3.3 ms |

For comparison, four effects of 00GameDevs in their cards' framing: Fireball 0.1, Frostcrystal Dart 0.2, Fire Explosion 0.2, Meteor Strike 1.3 ms at the highest.

- **It runs on three r180** without an error, adds no light to the scene, and gives all its memory back when it is closed.
- **It looks as on the author's site**: the same shapes, colours and glow at three moments of each effect. Without the author's film pass the glow is gone but the shapes hold, so the room uses that pass and the scene uses the Studio's own glow. The film pass costs 3 to 10 ms, in the room only.
- **Any second can be sought**: every number of the effect is the same when it is sought again. The picture differs in at most 4 pixels of 10,000, by the GPU's rounding.
- **The first play of an effect waits** 0.2 to 0.9 s for its shaders, once in a browser; the page stands still for up to 0.4 s of it. Later effects share some. In the scene the shaders are ready before the effect plays: the second play compiles nothing.
- **Twenty at once** compile nothing more and take 1 to 13 MB of the GPU.
- **Over the budget: Rock Splitter close up.** Its smoke covers the picture. The engine's lower detail level (2 of 0 to 3) keeps the bolt, the cracks and the dust and brings it to 1.3 ms, inside the budget. So the room shows all of it, the Studio's scene plays the lighter one (`sceneDetail` in the manifest), and its card says so.

**What this means for V3 to V6:** Eteru holds. Each batch measures its effects close up. One above 2 ms is tried at a lower detail level by eye, as here; what still costs more stays in the room. Twenty at once stay under a frame's 16.7 ms, but Rock Splitter and Splash Crown take most of it: a fight should not play them in crowds.

## What V3 built

- **Groups by use** beside the ones by shape: melee, hits and parries, steps and landings, water, buffs and healing. Weather, fires, ground marks, status and feedback come with their first effects in V4.
- **Filters**: element, plays once or continuous, source. Eteru's presets say their element and whether they loop; for 00GameDevs the elements are the schools of its own catalogue (`apps/studio/vfx/tags.ts`), and the 12 effects it gives none have none here.
- **Adjust** on an Eteru effect: three colours, size, density, turbulence, speed, variation. The effect is built again from its settings, which compiles nothing, and shows in the next frame or two. All of them change the picture in each of the five effects, and taking them back gives the same picture to the pixel.
- **Kept** in the browser and with the project, as the document's part `vfx.effects`. Where effects are placed is the part `vfx.placed` since AX5 of the [plan for agents](agent-access.md#what-ax5-settled).

## What V4 built

35 more effects of Eteru, 40 with those of V2: eight weapon and claw sweeps, six hits and parries, six steps and landings, four of water, three of weather, two fires, two marks on the ground, three buffs, two states of a body, three rewards and one shot. Five groups came with them: weather, fires, ground marks, status, level-up and loot. Each has a name in both languages, a card picture and a camera of its own, set by eye.

**Their cost** is measured by `tools/studio/vfx-cost.mjs` and kept in `vendor/eteru/manifest.json`; the card says it. It is the effect's own GPU time on this Mac (M4) at 1920 x 1080, 7 m away, at 16 moments of its length. The GPU changes its clock as it likes and the same picture then takes up to three times as long, so each picture is timed against an empty one drawn right after it; two runs agree within about a quarter. V2's numbers did not do this: it gave Rock Splitter 5.7 ms where this gives 3.6.

33 of the 40 stay under 2 ms as they are. The other seven:

| Effect | Full: middle, highest ms | In the scene: middle, highest ms |
|---|---|---|
| Rock Splitter · Iron | 0.2, 3.6 | level 2: 0.1, 0.7 |
| Avalanche Hammer · Quartz | 0.9, 3.6 | level 2: 0.3, 0.7 |
| Spear Wedge · Iron | 0.6, 2.8 | level 2: 0.1, 0.7 |
| Broadside | 1.4, 3.4 | level 2: 0.7, 1.9 |
| Throat of the Ocean | 2.0, 2.4 | level 1: 1.5, 1.8 |
| Campfire | 2.4, 2.5 | level 1: 1.7, 1.9 |
| Curtain of fire | 7.4, 8.0 | room only |

The lighter levels were compared with the full ones by eye. Throat of the Ocean shows torn triangles at its rim from level 2 on, so it stops at level 1. Curtain of Fire fills the picture with smoke and is over 2 ms even at the engine's lightest level, so it plays in the room only and its card says why.

**Adjust** shows only what changes the picture (`tools/studio/vfx-settings.mjs`): turbulence does nothing in Downpour and Broken Bulwark, nor the dark colour in Light Snow and Critical Hit, so those four go without that control.

**Worth a second look when the next ones are chosen:** Heavy Slash and Katana Draw draw nearly the same crescent. Critical Hit is the faintest, a puff of soft stars without a flash.

## What V5 built

40 more, 80 of Eteru now: a shield rush and a thrown blade, three ways to turn a blow back, a double jump, a dash and bloody boot prints, two of water, three of weather, two fires, a fault line, a stone ridge and a cracked wall, three buffs, three states of a body, three rewards, five shots, two shields, a portal, four ultimates and a tree. **Ultimates** is the one new group.

34 of the 40 stay under 2 ms as they are. Five more play lighter in the scene, compared by eye, and one stays in the room:

| Effect | Full: middle, highest ms | In the scene: middle, highest ms |
|---|---|---|
| Shield Rush · Iron | 0.2, 3.8 | level 2: 0, 1.0 |
| Fire Whirl | 3.6, 3.7 | level 2: 1.6, 1.6 |
| Fault Line · Source | 1.8, 2.3 | level 1: 1.2, 1.7 |
| Stone Ridge · Source | 2.2, 3.4 | level 3: 0.8, 1.5 |
| Foundry Phoenix | 1.5, 2.7 | level 2: 0.5, 1.0 |
| Grassfire | 5.6, 7.4 | room only |

Grassfire was measured five times at its lightest level: 1.7, 2.1, 2.1, 2.2 and 2.5 ms at its highest, so it is over. Stone Ridge was over at level 2 in four of five; at level 3 it keeps its stones and loses most of its dust.

**The room's floor** now hides what is under the ground for Eteru's effects, as the scene's floor does: the stones of Fault Line and Stone Ridge wait there and showed through the grid. For 00GameDevs' effects it stays open, since three of them reach below it on their author's page.

**Worth a second look:** Ashfall is a thin veil of specks, the faintest of these. Open Chest is a burst of gold dust without a chest.

## What V6 built

The last 40, all 120 of Eteru now: four melee effects, two kinds of tracks, four of water, the northern lights, two fires, three marks on the ground, two buffs, four ways to hold a body, three rewards, two shots, three shields, a portal, six ultimates, a bush, a canopy and fireflies.

29 of the 40 stay under 2 ms as they are. Eight more play lighter in the scene, compared by eye, and three stay in the room:

| Effect | Full: middle, highest ms | In the scene: middle, highest ms |
|---|---|---|
| Four Winds | 0.7, 3.1 | level 2: 0.4, 1.5 |
| Tidal Scissors | 0.6, 2.4 | level 1: 0.4, 1.7 |
| Fault Spring | 1.7, 2.8 | level 2: 0.9, 1.5 |
| Anchor of Matter | 0.2, 2.2 | level 1: 0.1, 0.4 |
| Law of Gravity | 0.5, 2.5 | level 1: 0.3, 1.0 |
| Quest Complete | 2.0, 2.7 | level 2: 0.6, 0.8 |
| Legendary Chest | 2.1, 2.2 | level 1: 1.8, 1.8 |
| King's Prism | 0.7, 2.2 | level 1: 0.6, 0.7 |
| Wisp Circle | 6.0, 6.6 | room only |
| Judgment from Heaven | 0.1, 11.4 | room only |
| Heart of the Asteroid | 2.0, 6.6 | room only |

Wisp Circle comes under 2 ms at the lightest level, but its flames then show a pattern of dots and hard steps at the foot. The two large ultimates are over even there, and fill far more than a fight's picture.

**Heart of the Asteroid begins in space.** The engine draws that sky only in a scene with a background, so the room now has one while it draws; the stage covers it for every other effect.

**All 120 together:** 96 play in the scene as they are, 19 at a lighter level and five in the room only.

**Worth a second look:** Hunter's Scan and Double Jump are nearly the same ring on the ground. Wall Collapse is dust and crumbs without a wall. On the light stage Fireflies are nearly lost, and Dawn Crest and Iris Shutter turn pale.

## What V7 built

23 effects can **follow the move** when they are placed by the character, instead of one point. The clip that plays is read ahead, 60 moments a second, and the effect is played once for each swing, throw or step it holds. Another clip picked is read in its turn. Where a clip names its own swings and blows, as HIYUKI's do, those are taken; otherwise the fastest stretches of the weapon are.

| Follows | Effects | What it does |
|---|---|---|
| The blade | Rock Splitter, Rising Cut, Avalanche Hammer, Spear Wedge, Glaive Sweep, Beast Claws, Shield Rush, Close Quarters; of 00GameDevs Gleaming Blade Trail and Riftblade Trail | The trail runs along the character's own blade, from the grip to the point, and the blow falls where the blade is when the clip's lands |
| A hand and a target | Ember Arrow, its volley of three, Breeze Blade, Mountain Fist, Storm Needle | The charge stays in the hand until the blow, then flies at the target dummy, or five metres ahead without one |
| The feet | Boot prints in clay, snow, water, sand and blood, wolf tracks, dragon tracks, Footfall on dry earth | A print where and when a foot lands. On the spot the prints go back with the ground; on a walk that travels they stay where they were made |

- **It is a trial on the stage.** A trial is not saved with the project; an effect that is placed is, in the project's document. No move of a character in a package uses these effects.
- **No vendor file changed.** The engine takes the path of a blade as a setting and the ends of a volley through its own calls.
- **Measured** on this Mac (M4) at 1920 x 1080 with the Studio's own framing, at 14 moments of HIYUKI's longest combo (five swings): the ten blade effects draw 3 to 16 times at once and take at most 0.5 to 1.6 ms, but for Riftblade Trail, which draws the scene behind it a second time and takes 3 to 4 ms wherever it is placed. A volley with three in the air draws 22 or 23 times and takes at most 1.1 to 1.9 ms. Prints draw 2 to 4 times, Footfall 12, at most 1.5 ms. A combo shows the last two trails and the next one gathering; what is left of an older one goes.
- **Reading a clip** takes 0.05 to 1.2 s when the effect is placed, then 0.02 to 0.13 s when another clip is picked. The second round and a changed clip compile nothing, and the scene keeps its lights.

**What it cannot do:** the Tacet has no bones, so nothing follows it. A clip that grows while it is played (HIYUKI under the player's own keys) is not read. Smoke still ends in a straight edge where it meets the scene's floor, as it does at the other places.

## How Eteru comes in

1. **One module, many settings.** The module is 4.28 MB, 1.29 MB compressed, once for all effects. It loads when the first Eteru effect is tried, never at start. Each effect is then a few hundred bytes of settings.
2. **The settings have to be written out once.** Eteru keeps them as code, not as data. The proposed way: run its catalogue once in a closed container on this Mac, with no network and its folder read-only, and keep only the resulting list, which is then read through and pinned. This runs third-party code, so **it needs the user's yes**; an earlier try outside a container was stopped by the safety check. The slow way is to export the 120 one by one from the author's website.
3. **Nothing else comes along**: no sound, no music, no actors, no editor.
4. **Never in the public page.** Like today's effects, they are served beside the build, behind the login on the server, and are not used on the landing page.

## Rules that hold

- Third-party files stay byte for byte. A changed byte stops the build.
- Reference effects are not part of a character's moves until the user says so. V7 lets them follow a move on the stage, as a trial.
- An effect goes in the scene only after the scene check: no new shader compiles on the second play, no change to the scene's lights.
- Budgets, checked in V2 and written here with the numbers: a small effect (hit, step, status) at most 6 draws and 1 ms; a skill at most 12 draws and 2 ms; an ultimate alone on the stage at most 4 ms. Whatever is over plays in the scene at its engine's lower detail level, if that holds by eye; otherwise it stays in the library, marked **heavy**, and is not offered for the scene.
- The Studio gives names of its own where the original recalls a known series.
- New words in English and Vietnamese, both themes ([studio-ui](../../.agents/skills/studio-ui/SKILL.md)); effect work follows [aaa-combat-vfx](../../.agents/skills/aaa-combat-vfx/SKILL.md).

## Risks

- **Three r180.** Eteru is written for r187. V2 answered this: the five run here without an error. Each new one is played in the room and in the scene before it is listed.
- **Flatter than on the author's site.** Its film pass adds bloom and lens effects. V2 compared both: Eteru's effects go through it in the room, the other source's stay as they were.
- **First play stutters.** Many shaders compile on the first play. The library already warms an effect before it is placed; the same is used here.
- **Hard edges on smoke and water** without the scene's depth. Soft edges are left out at first.
- **Size of the repository**: about 4.6 MB more, against 45 MB of vendor files today.
- **Upstream changes.** Both sites publish often. The version here is pinned; an update is a pull request of its own, like V1.

## Left out

The other 4,810 presets (colour variants, repeats of what the library has, looks from known series), the 29 new 3D objects of 00GameDevs, Eteru's surface reactions (they need fighters and hit events), its survival game and editor, automatic updates.

## To decide

1. **The order**: V1, then V2, then the rest if V2 holds. V1 and V2 approved on 2026-12-23, V3 and V4 the same day with V2's numbers, V5 and V6 with V4's, V7 after V6.
2. **Running Eteru's catalogue once in the closed container** to write the settings. Approved on 2026-12-23.
3. **How many**: the 120 in three waves, or only the first 40. The first 40 approved on 2026-12-23 (V4), then a look.
4. **On the server**: Eteru's effects behind the login, as the 98 are. Its licence allows it. Proposed: yes.
