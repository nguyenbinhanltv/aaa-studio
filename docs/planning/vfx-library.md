# VFX library: new sources

**Status: V1 and V2 approved by the user on 2026-12-23, with the one run of Eteru's catalogue in a closed container without network. V1 is built. V3 to V7 wait for V2's numbers and the user.** The library's 98 reference effects of that day are strong in large spells and have almost nothing for the small things a fight shows every second. This plan adds the two effects 00GameDevs published since, and 120 presets of a second source, Eteru. What both sources hold, and how it was read: [VFX sources](../research/vfx-sources.md).

## What is there today

| | Today | Where |
|---|---|---|
| 1 | 98 effects of 00GameDevs, pinned by SHA-256, one file each, loaded when tried | `vendor/00gamedevs/manifest.json`, `tools/vite-vfx-vendor.ts` |
| 2 | Cards in ten groups by shape (projectile, beam, area…). Search by name. No filter by element, by source, or by "loops" | `apps/studio/vfx/library.ts`, `apps/studio/vfx/shots.ts` |
| 3 | An effect plays as its author set it. Colour, size and seed cannot be changed | `apps/studio/vfx/adapters/vendor.ts` |
| 4 | Licence, author and page are written once, for one source | `apps/studio/vfx/library.ts` |
| 5 | An effect can be placed in the scene at the character, blade tip, hilt or a socket, when it passed a check | `apps/studio/vfx/place.ts`, `tools/studio/vfx-scene-ok.json` |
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
| **V7 · On a character** | Bind the weapon sweeps to the real blade's path, the volleys to a hand and a target, the prints to the clip's footfalls. Kept as a proposal until the user has chosen from V4 to V6 | Decided then |

V1 stands alone. V2 decides whether V3 to V6 happen: if the five look flat without the author's film pass, or cost too much, the plan stops there and says so.

## How Eteru comes in

1. **One module, many settings.** The module is 4.28 MB, 1.29 MB compressed, once for all effects. It loads when the first Eteru effect is tried, never at start. Each effect is then a few hundred bytes of settings.
2. **The settings have to be written out once.** Eteru keeps them as code, not as data. The proposed way: run its catalogue once in a closed container on this Mac, with no network and its folder read-only, and keep only the resulting list, which is then read through and pinned. This runs third-party code, so **it needs the user's yes**; an earlier try outside a container was stopped by the safety check. The slow way is to export the 120 one by one from the author's website.
3. **Nothing else comes along**: no sound, no music, no actors, no editor.
4. **Never in the public page.** Like today's effects, they are served beside the build, behind the login on the server, and are not used on the landing page.

## Rules that hold

- Third-party files stay byte for byte. A changed byte stops the build.
- Reference effects are not part of a character's moves until the user says so (V7).
- An effect goes in the scene only after the scene check: no new shader compiles on the second play, no change to the scene's lights.
- Budgets, checked in V2 and written here with the numbers: a small effect (hit, step, status) at most 6 draws and 1 ms; a skill at most 12 draws and 2 ms; an ultimate alone on the stage at most 4 ms. Whatever is over stays in the library, marked **heavy**, and is not offered for the scene.
- The Studio gives names of its own where the original recalls a known series.
- New words in English and Vietnamese, both themes ([studio-ui](../../.agents/skills/studio-ui/SKILL.md)); effect work follows [aaa-combat-vfx](../../.agents/skills/aaa-combat-vfx/SKILL.md).

## Risks

- **Three r180.** Eteru is written for r187. Every name it uses exists here, but it has not run here. V2 answers this before anything is built on it.
- **Flatter than on the author's site.** Its film pass adds bloom and lens effects. The library room shows effects without bloom today. V2 compares both and proposes one.
- **First play stutters.** Many shaders compile on the first play. The library already warms an effect before it is placed; the same is used here.
- **Hard edges on smoke and water** without the scene's depth. Soft edges are left out at first.
- **Size of the repository**: about 4.6 MB more, against 45 MB of vendor files today.
- **Upstream changes.** Both sites publish often. The version here is pinned; an update is a pull request of its own, like V1.

## Left out

The other 4,810 presets (colour variants, repeats of what the library has, looks from known series), the 29 new 3D objects of 00GameDevs, Eteru's surface reactions (they need fighters and hit events), its survival game and editor, automatic updates.

## To decide

1. **The order**: V1, then V2, then the rest if V2 holds. V1 and V2 approved on 2026-12-23; the rest is asked again with V2's numbers.
2. **Running Eteru's catalogue once in the closed container** to write the settings. Approved on 2026-12-23.
3. **How many**: the 120 in three waves, or only the first 40. Proposed: 40, then look.
4. **On the server**: Eteru's effects behind the login, as the 98 are. Its licence allows it. Proposed: yes.
