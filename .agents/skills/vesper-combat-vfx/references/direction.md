# From reference to an original effect

## Evidence and transfer

| First-hand finding | Design experiment for Vesper |
| --- | --- |
| [Kuro Games with Epic](https://www.unrealengine.com/developer-interviews/exploring-the-post-apocalyptic-charm-of-asg-open-worlds-in-wuthering-waves?lang=en-au) describes a shared material controller and Niagara for Echo effects, with a consistent hue across states. | Drive weapon emission, ground response and release particles from one theme and independent envelopes. Compare two simultaneous casts to detect shared-uniform leakage. |
| [Kuro with Famitsu, Chinese edition](https://www.gcores.com/articles/215077) describes metal collision details and the attention budget of environment changes. | Vary debris by receiver material. A domain should remain recognizable when decorative particles are removed. |
| [HoYoverse Developer Insight](https://genshin.hoyoverse.com/m/en/news/detail/103849) describes selecting a directional image for a fast elemental move. | Give the move a verb and silhouette before selecting a shader. Test whether a still image conveys direction without color. |
| [PlatinumGames on NieR](https://www.platinumgames.com/official-blog/article/9018) discusses projectile appearance under dense barrages and scattering particles. | Test a full encounter as well as one emitter. Preserve projectile cores while reducing tails. |
| [Blizzard on Diablo IV](https://news.blizzard.com/en-us/article/23746639/diablo-iv-quarterly-updatedecember-2021) relates moving damage regions to weapon motion and impact direction. | Draw the gameplay volume alongside the visible sweep. Separate damage-bearing edges from decorative spill. |
| [Riot on clarity](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/) discusses hierarchy and visual noise. | Check an enemy warning during an allied finisher. Preserve warning shape and contrast on every tier. |

These examples inform design. They do not establish a studio's shader code, numeric budgets or clip timings. For new sources record author, URL, demonstrated behavior and uncertainty. For video record visible timestamps, edits and playback rate when actually observed.

## Design brief

Specify action and variant, player intent, highest-priority threat, signature contour, dark backing, core color, secondary motif, motion direction, confirmed material response and forbidden overlap. Select from character, weapon, charge, trail, projectile, impact, wave, particles, ground, environment, camera and post. Map each to a beat rather than forcing all twelve into a move.

## Original exercise · Tidal needle

A thin cobalt loop winds around the grip and uncoils into a directional stroke. The negative space in the loop points toward travel. A forked white notch belongs exclusively to confirmed contact. These are invented timings for an isolated exercise.

| Trigger | Space and clock | Visible behavior | Exit or fallback |
| --- | --- | --- | --- |
| Entry | Grip local, clip phase | Open a dim loop | Remove on cancel |
| Phase 0.25 | Blade pair, pose clock | Emit a tapered ribbon | Stop at 0.65 or interrupt, keep a short natural tail |
| Confirmed contact | World point, real seconds | Orient notch and chips along impulse | Keep notch, drop chips on low tier |
| Miss | World trail only | Taper without notch | No shake or contact burst |
| End | Cast owner | Release buffers and grades | Check the next idle frame |

For a stationary projectile use its own simulation position instead of a held weapon socket. For a persistent damage zone bind the edge to the active radius even if the source character exits.
