# Atlas 03 · 00GameDevs effects for Three.js

The [official collection](https://00gamedevs.com/en/) supplies the original effect modules under MIT. The [integration guide](https://00gamedevs.com/ai/integration.en.md) and [catalog](https://00gamedevs.com/ai/catalog.v2.json) describe timing, dependencies, options, origin and rendering hooks. The local [manifest](../../../../vendor/00gamedevs/manifest.json) pins the catalog content version, per-file SHA-256 and source links. The Vietnamese labels, adapter and shot choices are independent additions. Since Studio v2 (loop V3, 2026-12-19) the files live in `vendor/00gamedevs/` (100 since 2026-12-23) and play in the project Studio's reference room, one file at a time. The original website UI and media are excluded.

## Build, inspect and maintain

Open the reference room in the project Studio (the "00GameDevs" button of the VFX drawer, or `window.__studio.vfx.shelf("<id>")`). The files are served by the dev server and `vite preview` only, never copied into a build. From the repository root:

```powershell
node tests/vfx-vendor.mjs work/<build>
node tools/test/harbour.mjs --back node tests/vfx-vendor-all.mjs work/<name>-harbour
```

The [plugin](../../../../tools/vite-vfx-vendor.ts) checks every pinned digest and MIT marker when the server or build starts and points the files' bare `three` imports at the app's own copy through an import map. The [byte test](../../../../tests/vfx-vendor.mjs) checks the files and that the build carries none of them. The [room test](../../../../tests/vfx-vendor-all.mjs) loads every effect from a preview server, draws five moments of each and checks the browser error stream, GL status and that the picture differs from the empty room. It exercises reset, replacement, portrait layout and monochrome. It does not certify artistic quality or benchmark a GPU.

The [reference room](../../../../apps/studio/vfx/library.ts) frames each effect from its [shot](../../../../apps/studio/vfx/shots.ts) and plays it on the Studio timeline: pause, scrub and replay there. Displayed draw calls include the test scene. Large effects have different framing. Never compare range by screenshot size alone.

On update fetch the selected official export, check its license and hash against the same catalog revision and retain all original notices. If hashes disagree refresh the catalog once and stop on persistent mismatch. Keep vendor bytes unchanged. Write adaptations outside that directory. Review new imports and side effects before running. Do not add telemetry to a game or transmit project data. Recheck all changed APIs. The Studio uses r180 while the supplier specifies r187. Treat the successful WebGL2 smoke tests as specific to this pinned set.

## Choose a study

| Question | Selected IDs | Look for |
| --- | --- | --- |
| How can the cut read at speed? | thousand-slashes, energy-blade-flying-slash | Hide color. Separate the primary edge, staggered cuts and ground residue. |
| Can a player predict a landing? | meteor-strike, doomsday-meteor, fire-god-sword | Compare a frame before and after the implied strike. Check whether the landing mark survives the flash. |
| How do several targets stay distinct? | five-thunder-lances, hyperdimensional-meteor-arrow, dark-lightning | Label each arrival separately. Limit repeated camera impulses during a volley. |
| How can sustained force retain a silhouette? | dark-pillar-burst, lightning-fire-tornado, dark-annihilation-beam | Separate the major axis from wandering edges. Maintain the narrow damage-bearing core at lower quality. |
| How does scale change over a cast? | stellar-explosion, dark-gravity-sphere | Compare gather, compression and release. The gallery compensates for Stellar's remote source and scales by 0.018 solely for preview. |
| How do trails communicate direction? | flame-magic-bolt, fireworks-bloom | Follow the head at quarter speed and check whether older tails cover incoming projectiles. |
| Can a motif survive a palette change? | watercolor-rose, colorful-big-explosion | Compare petal grouping and color bands in monochrome. Keep distinguishing shapes where hues collapse. |

## Art direction experiments

1. **Identity across states.** [Kuro Games](https://www.unrealengine.com/developer-interviews/exploring-the-post-apocalyptic-charm-of-asg-open-worlds-in-wuthering-waves?lang=en-au) describes coordinating Echo materials and effects. Choose one repeatable contour or movement rule across charge, travel and residuals. Compare the same effect with three unrelated palettes against one shared ramp. Keep enemy warning colors independent.
2. **Shape before density.** [HoYoverse's design notes](https://genshin.hoyoverse.com/m/en/news/detail/103849) relate a directional action to a clear mental image. Write one verb and sketch the silhouette at release and impact. Test with decorative layers removed. Restore accents only where they reinforce direction or depth.
3. **Cause and contact.** [Blizzard's animated target regions](https://news.blizzard.com/en-us/article/23746639/diablo-iv-quarterly-updatedecember-2021) connect motion and impact. Align the first visible crossing with the confirmed event in world units. If a whole prefab contains an unavoidable explosion, do not use it on a miss. Isolate the traveling cue or use a different preset. Do not stretch gameplay to fit a cinematic.
4. **Priority under overlap.** [Riot](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/) prioritizes actionable cues. In a matched replay overlay an enemy warning behind the brightest cast. Mask the warning region separately and compare edge visibility before raising particle count. Test at close camera distance and in grayscale. Cut broad low-priority glow before narrowing real boundaries.
5. **Spend pixels selectively.** [GPU Gems on offscreen particles](https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-23-high-speed-screen-particles) describes the frequency tradeoff for diffuse effects. Try half resolution for soft smoke only, retaining hard slash edges at full resolution. Check halos along foreground depth discontinuities and include the extra depth and composite passes in the measurement. This is an experiment, not an optimization already applied to the exports.

## Integration contract

The [vendor adapter](../../../../apps/studio/vfx/adapters/vendor.ts) wraps one effect at a time as an effect source. For gameplay import a single chosen default factory directly. Apply its recorded origin and options. Prewarm outside the active combat pass where the exporter requires it. Use one clock, either absolute seek for inspection or update with seconds for live playback. Respect the specific camera and render hooks. Use the documented normal draw for dark-annihilation-beam in this gallery. Rapid disposal during its optional async glow warm-up produced a renderer readiness error in the r180 test. Re-evaluate that path separately if enabling it.

Remove the group and dispose once on retirement. Do not dispose shared host resources. See [Three.js cleanup](https://threejs.org/manual/pages/cleanup.html). Verify transforms, first use, interruption, replay, render state, repeated allocation and real hardware cost in the intended host before shipping. Neither imported effects nor their visual timing authorize damage, scene replacement or model changes.
