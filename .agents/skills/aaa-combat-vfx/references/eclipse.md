# Nhật thực · independent ultimate exercise

Use the [offline build and test commands](library.md). Choose Nhật thực for this exercise and Quỹ đạo lam for the original. The new scene uses an original articulated rigid training mannequin. No game models, art files, textures or sounds are required. The source is split into [effect factories](../../../../packages/vfx/library/eclipse-fx.mjs) and [staging](../../../../packages/vfx/library/duel.mjs).

## Layer recipes and limits

| Capability | Implementation | Check before reuse |
| --- | --- | --- |
| Ink texture | ink() rasterizes hand-authored vector contours into a 1024×256 CanvasTexture. RGB stores body, detached strokes and negative cuts. | Treat as linear masks. This is procedural vector art, not a painted image sequence. |
| Layered slash | crescent(map) combines white-hot core, amber body, broken scarlet edges and thin trailing marks. | Check the reveal in grayscale. Reduce highlights if masks merge. |
| 3D sword wave | The strip bends along the sweep and across its width in the vertex shader. | This is an independent energy arc. For steel contact use the paired socket ribbon instead. |
| Manga impact | manga() creates angular speed lines and a four-point accent. | Gate on confirmed contact. Keep the accent local and check rapid recasts. |
| Lightning and beam | A seeded bundle of bent segments rotates around a tapered luminous core. | Sample grip and tip after posing. Suppress the visual if their separation collapses. |
| GPU curl | curl(field) uses central differences of noise for a planar curl plus a divergence-free 3D field. Ten midpoint steps from seed make the position seekable. | Use a bounded age. This is not a persistent fluid solver. Compare half count and fewer steps on slower devices. |
| Character afterimage | Three independent poses spaced by 84 ms fade in additive layers. Static pieces are merged by rigid parent. | For skinned characters snapshot independent bone and morph states. Avoid mutating the live rig to seek history. |
| Magic circle | sigil() combines radial distance bands, angular repetition and derivative-smoothed marks. | Keep decorative geometry distinct from damaging boundaries. |
| Fracture and debris | Ground line segments expand with 52 seeded instanced shards following ballistic paths. | This is cosmetic geometry on a plane. For uneven ground sample the receiver. No destruction or collision simulation. |
| Cinematic ultimate | duel(tex).render(renderer,target,post,camera,seconds,mode,on) coordinates the five lab checkboxes, camera push and restoration. | Own the preview camera and renderer. Do not run its counter reset or target switching inside an unrelated composer. |
| Domain | eclipse(field) replaces the preview sky with a noise-modulated eclipse and animated corona. | Keep a dedicated background layer and restore the underlying scene on interruption. |
| Volumetric shafts | shafts(field) integrates extinction over 14 samples in a bounded background slab. | This is a local approximation without scene shadowing. Avoid filling the entire screen at high resolution. |

## Review timeline

At 0.35 s load the sword, at 0.37 s reveal the independent arc and pose echoes, at 0.61 s test cancellation, at 0.63 s ignite the beam and at 0.77 s use the proxy blade tip for the simulated hit. Review the strongest contact at 0.817 s and the delayed ground response at 1.10 s. The release ends at 2.20 s. On a miss retain the wave but suppress the contact accent, shock distortion, cracks and stones. Test the 0 and 2.20 s images for identical restoration. A real cast must store the confirmed point at the event rather than resampling the demonstration timestamp.

Use the scene selector, scrubber and layer switches for matched captures. In this exercise Vòng ấn controls the seal, Vệt kiếm controls blade, beam and echoes, Hạt nền controls curl points, Va chạm controls confirmed feedback and Không gian controls sky, shaft volume, camera and wave distortion. The base mannequin and floor remain visible. Dispose the exercise through its dispose() before releasing shared textures. The lab uses one scene instance per page. Browser pixel tests are not a target-device frame-time measurement.
