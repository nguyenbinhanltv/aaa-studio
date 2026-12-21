# Brush, flipbook and contact studies 05–08

Use the Studio room Nét chém ([rooms/brush.ts](../../../../apps/studio/vfx/rooms/brush.ts)) to separate silhouette, exposure and contact timing. Since Studio v2 (loop V7, 2026-12-19) it replaces the offline lab, and the two modules live in the project at packages/vfx/library. These are original vector studies with adjustable timing. They describe no commercial game's internals.

Open the room in the project Studio (`window.__studio.vfx.open("brush")` until the shell lists rooms). The lab's checkboxes are the source's layers, hit, miss and cancel its outcomes. From the repository root run `node tests/vfxlib.mjs` (the swing, no browser) and `node tests/studio-vfx.mjs work/<build> brush` (the room, in a muted headless Chrome). The room's paint pad edits the mask of the ink shown, or one of the two sheets of impact drawings, with five undo steps, and its Xuất PNG saves the mask: this replaces the old test's export of six masks.

## 05 — Shape language

Start with glow and echoes off, miss selected and the slider at 300 ms. Compare the same silhouette at full size and thumbnail size. Silk has long negative spaces, quill breaks the leading edge, flame varies curvature and shard separates rigid islands. Pick a dominant contour. If changing hue is necessary to tell them apart, revise the shape first.

[Brush generator](../../../../packages/vfx/library/brushes.mjs) exports 1024 × 256 white alpha masks, tail left, leading edge right. Author closed paths with gaps wide enough to survive downsampling. Read alpha as coverage, keep color in shader space and leave texture colorSpace unset. Check texture orientation with the asymmetrical quill before authoring a new stroke.

## 06 — Animate the drawing

Select each numbered tile. Read the compact start, expanded star, opening ring and remaining flecks as distinct graphic poses. Compare cuts alone and rings alone by putting each sheet on the paint pad (Vẽ tấm cắt, Vẽ tấm vòng), or by opening the exported sheets. Preserve the center of action when redrawing each pose. Change spacing by altering pose sizes or holding a frame, avoid linear blending that doubles the contour.

Each 1024 × 512 sheet has four columns and two rows, top left first. With flipY false, sample the center-to-center range of the 256 texels per cell and invert local V. Disable atlas mipmaps to prevent neighbor bleed. Frame index is floor(ageMs × 30 / 1000), visible only for indices 0 through 7. The Studio's frame steps advance the timeline at 60 Hz, twice the drawing rate, so a tile holds the second of its drawing's two frames.

## 07 — Curved stroke

[Three.js module](../../../../packages/vfx/library/brush-fx.mjs) uses a subdivided strip, accelerating angular sweep and delayed narrow echoes. The leading point arrives at 300 ms. Compare 210, 300 and 382 ms. If a secondary line reads as a second attack, reduce its width or delay. Check bloom last. If white regions merge, reduce bloom strength and emitter area before altering the brush.

```js
import { makeBrushSet } from './brushes.mjs'
import { swing } from './brush-fx.mjs'
const kit = makeBrushSet()
const effect = swing(kit)
scene.add(effect.group)
effect.seek(382, {brush: 'quill', confirmed: true})
// On teardown, release shared maps after the final instance.
effect.dispose()
kit.dispose()
```

## 08 — Hit feedback

Compare hit, miss and cancel at equal times. Hit holds only stroke time for 48 ms while the two sheets and seeded fragments advance. Toggle freeze at 345 ms to see the difference. Camera kick is optional and starts disabled. Cancel clips the sweep at 210 ms and fades it by 280 ms. A miss carries through without emitting contact. Reset with seek(0).

Treat confirmed as a latched result for this simulated attack. The fixture uses a fixed crystal, arc endpoint and camera. Before live integration replace these with evaluated weapon sockets, a confirmed world contact and its timestamp, oriented impact planes and an owner cancellation signal. Keep hit authority in gameplay. Check bright terrain, occlusion, camera rotations, concurrent strikes and actual device frame cost separately. Offline checks cover rendering and interaction, not combat correctness or target GPU budgets.
