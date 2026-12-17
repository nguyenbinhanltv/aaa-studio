---
name: vesper-combat-vfx
description: Research, design, build and review original anime ability VFX for Vesper in Three.js. Use for hiệu ứng chiêu thức, vệt kiếm, va chạm, biến hình, tuyệt kỹ, particles, combat shaders, screen effects, VFX timing and performance. Exclude standalone rigging, moveset design and general site graphics.
---

# Vesper combat VFX

Respond in Vietnamese. Read AGENTS.md, SESSION-STATE.md and the [character skill](../vesper-character-vfx/SKILL.md). Follow its current approvals, [socket and playback rules](../vesper-character-vfx/references/motion-vfx.md) and [review gates](../vesper-character-vfx/references/review.md). Use [combat animation](../vesper-combat-animation/SKILL.md) when investigating or changing action timing or choreography. For internet-only research use external evidence and avoid project analysis.

## Route by deliverable

- **Unified studio, shape language, brush editing, procedural fields, HDR, disintegration, instancing, aura paths, world transitions, party budgets or preset collections**. Start with [Vesper VFX Studio 61–70](references/studio.md). Use the offline shell to access all labs. Export secondary-room edits before switching. Preserve the difference between palette transfer and complete effect conversion.

- **Flow maps, synchronized ribbons, contact effects, refraction, shot timing, skinned summons, material changes, pooling or preset browsing**. Use [Cẩm Lý studies 51–60](references/koi.md) for reusable components, the synthetic clip and lifecycle checks. Preserve authored marker times and distinguish a sampled preview from live gameplay confirmation.

- **Signature art direction, painted masks, elemental variants, dynamic light, preset exchange or visual benchmarks**. Use [Tam Ấn studies 41–50](references/trinity.md) for three original character studies, the texture editor and repeatable review. Distinguish display luma, renderer counts, readback timing and actual device GPU measurements.

- **Slash direction, frame drawing, plasma, summoned spirits, world transitions, screen accents, clothing response, ultimate layering, material graphs or quality tiers**. Use [Long Ấn studies 31–40](references/wyrm.md) for research, shader tools and review. Keep the screen accent opt-in. Distinguish renderer counters from target-device timing.

- **RGB mask painting, VAT, GPU particles, light shafts, stylized smoke, weapon ribbons, pose ghosts, portals, reactive foliage or shot tracks**. Use [Nguyệt Môn studies 21–30](references/moon.md) for the Three.js modules, export formats and offline checks. Verify external VAT layout and skinned snapshots against the actual source asset before claiming compatibility.

- **Mesh deformation, painted dissolve, elemental motion, transformation aura, debris, grading or ultimate direction**. Follow [Tứ Linh studies 14–20](references/bloom.md) for the editable grayscale mask, four elemental studies and Three.js/GLSL modules. Separate the rigid preview from skinned-character integration and keep terrain collision under host control.

- **Directed particles, branching lightning, screen distortion, ground telegraphs or cinematic ultimates**. Use [Thiên Lôi studies 09–13](references/tempest.md) for source-backed exercises, independent Three.js modules, a combined preview and verification. Keep the targeting rim stable and let the host own its camera and contact events.

- **Brush masks, flipbooks, slash arcs or hit feedback**. Use [studies 05–08](references/brush.md) for the interactive lab, PNG export, Three.js module and hit, miss and cancel comparisons.

- **Research or direction**. Start with [studio findings and design brief](references/direction.md). Distinguish sourced facts, proposed experiments and measured output. Never infer an engine implementation from video alone. Use original motifs.
- **Prototype or implement**. Select only the relevant numbered techniques below. Confirm renderer, scene units, effect owner, animation phase, hit authority and anchor availability before binding. Keep previews separate. An effects request does not authorize changes to damage, motion, audio defaults, character shading or playable asset replacement.
- **Diagnose**. Reproduce with a fixed camera, input sequence and seed. Isolate the failing layer. Use [timing and performance checks](references/verification.md) before adding complexity. Report unsupported paths and missing measurements.

## Runnable library and review

For an executable Three.js example, reusable shaders, slash geometry, particle presets, impact, cinematic pass, procedural textures or visual tests, use the [eight-module library guide](references/library.md). It maps the external sources to the [isolated lab](assets/library/lab.mjs) and [headless checks](assets/library/qa.mjs). Build the standalone HTML to a fresh preview path. Do not package the lab UI or test dependencies into gameplay. Treat the synthetic exercise separately from a rendered character or a hardware benchmark.

## Technique library

For original six-family presets (Kiếm thuật, Huyết thực, Phi kiếm, Nguyên tố, Trọng lực or Tuyệt kỹ), start with [Lục thức 04](references/arts.md). Choose by gameplay shape and clock. Use its 14 isolated previews for direction and its [cast factory](assets/library/arts.mjs) for experiments. Keep simulated contact and camera ownership separate from gameplay.

For 00GameDevs exports, an existing reusable spell, or a comparison across attack families, consult [Atlas 03](references/atlas.md) before authoring another shader. Its separate offline gallery includes 17 verified MIT exports. Use the manifest and source license, then select only the needed module for production. Follow the [combat art-direction experiments](references/atlas.md#art-direction-experiments) when improving readability, density or perceived scale. Treat gallery framing as preview-only.

For layered anime strikes, manga impact, a jointed afterimage, a rune circle, curl particles, lightning, debris or an ultimate with an environment change, start with the [Eclipse exercise](references/eclipse.md). The lab opens on Nhật thực. Select Quỹ đạo lam for the original material and particle controls. Preserve the distinction between simulated confirmation and actual gameplay.

The priorities describe study order. Use the cheapest option that preserves the intended cue. The list is not a layer count.

- [P0 · 01–15](references/foundation.md) — stylized materials, UV motion and distortion, dissolve, Fresnel, gradients, noise, slash geometry, ribbon, flipbook, particles, events, impact, timing and hierarchy.
- [P1 · 16–30](references/advanced.md) — GPU particles, curl, fields, SDF, refraction, distortion, depth, soft particles, decals, bloom, radial blur, ghosts, lightning, waves and camera.
- [P2 · 31–40](references/cinematic.md) — shafts, fog, raymarching, domains, fracture, disintegration, history, fluid simulation, grading and compositing.

## Production loop

1. Mark anticipation, motion, confirmed impact, secondary detail and dissipation against the approved action. For each selected layer specify owner, trigger, clock, space, end condition and reduced-cost equivalent. Distinguish misses, blocks and cancels.
2. Block an unlit silhouette at gameplay distance and confirm boundaries. Add material motion, then particles, then optional post effects. Never hide weak targeting with a flash.
3. For an actual preview deliver a matched clean and VFX take plus a beat sheet. For timing traces run the [audit](scripts/audit.mjs) using the [sample format](assets/trace.json). For a plan only, describe the tests without claiming a render.
4. Test interruptions, repeated casts, target loss, frame skips, crowded scenes and restoration. Report actual device, clocks, effect cost and untested conditions. Keep game tests silent and clean up opened tabs and servers.
