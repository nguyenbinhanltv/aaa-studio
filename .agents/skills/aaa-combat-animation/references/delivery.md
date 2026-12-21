# Rig, acting and animated export

Use for rigging, skinning, expressions, visemes, cloth dynamics, acting or animated asset delivery. Start from the approved editable model. Keep its neutral shape, material IDs, part names and reference renders. Work on a separate copy. Route model changes back to the character owner.

Use the [22-step workflow](workflow.md) at every stage, substep and individual clip. Inspect, correct, retest and send the actual preview, then stop for explicit approval. Preserve the last approved version. Rig and deformation review precedes clip production. A list approval authorizes only the next production decision. Reopen the animated export and compare against the source. Integration needs separate authorization.

## Evidence and range checks

- **Motion** — Identify the reference source and distinguish a pose sheet, Blender proxy, generated reference, and production rig. For paired previews, check camera, frame rate, frame count, action timing, and support foot. Compare normal and slow playback. Check balance, foot contact, transitions, clipping, and hair and cloth motion during turns. Inspect facial close-ups, blinks, and lip sync on the exported model.
- **Range of motion · before clip production.** Pose both hands overhead, hand to face, hand to heart, full elbow bend, deep bow, each knee at hip height, crossed-leg sit, kneel, long lunge, and full spin. Inspect fingertips, armpits, hips, knees, and bracelets. Reject stretched fingers and cloth that stays behind when the thigh rises.

Check foot slide against the planted interval and secondary discontinuities at 60 fps. Starting diagnostics are 2 mm of foot slip and 50 mm of unintentional secondary jumps. Compare corresponding deformed GLB positions with Blender at matched frames, starting with a 0.01 mm tolerance. Report actual scale, frame, pose, camera, missing checks, playback method and user decision. Preserve source-specific limits.

- **Export rig** — Follow the target rig contract. An earlier character used a 94-bone limit; Xiao's last rig (removed 2026-12-21) permitted twist bones and had no fixed bone count.
- **Skinning** — Up to four influences per vertex, normalized to a total weight of 1
- **Facial morphs** — Preserve the approved set and names. For new work budget by required expressions, visemes and independent controls.

## Rigging and export

- An earlier character used 55 core bones for body, fingers, and face, 15 hair bones, 18 cloth bones, and 5 accessory bones, for 93 of 94. It left no room for front skirt bones. Before rigging, decide whether each front skirt panel follows the thigh behind it or gets its own chain, and reserve the bones. Count sockets exported as bones. Keep complex control rigs in Blender and recount the actual exported bones.
- Name secondary bones with `dtl_o_*`, such as `dtl_o_hair_back_01`, `dtl_o_skirt_front_01`, `dtl_o_cape_L_01`, and `dtl_o_cape_R_01`. Record root-to-tip order, anchors, rotation limits, stiffness, damping, and capsule collisions. Assign each motion to baking or runtime simulation. Reset on teleport. Test abrupt stops, turns, knee bends, jumps, and wind.
- Pass the range-of-motion checks above on the first rigged build, before making LODs. Scan weights as well. Hand vertices carry no hip or leg influence, and front cloth follows the thigh. A fault found later must be fixed in every copy.
- Use meters and Z-up in Blender. Export glTF with Y-up. Record the forward axis and check it in the viewer. Finalize transforms before binding. Bake required constraint results. On reload, check rest pose, orientation, scale, and ground contact.
- Choose in-place animation or root motion per clip type. Apply each displacement once. Preserve hip motion, lock planted feet, and test loops and transitions. Use the approved active range from previsualization and exclude review holds.
- Export an uncompressed GLB for comparison. Try Meshopt and KTX2 when the target loader supports them. If using Draco, configure the matching decoder and test the delivered file. Preserve empty sockets, names, UVs, masks, morphs, and clips during optimization.
- Account for what glTF drops. Animated custom properties and shader nodes are not exported. Save per-frame material tracks, such as iris, gem, and blush intensity, in a sidecar file and bind them to shader uniforms. Disable rotation limits on a baked copy so they are not applied twice. Compare triangle counts after reimport and split vertices where faces disappear.
- Compare deformed vertices, bones, sockets, and morphs with Blender at sampled frames, then compare images from the same camera. A clean validator report does not prove that the look matches.
- Reload with the target loader. Compare LODs, clip names and durations, socket positions, bone counts, weights, Blink, Wink, Shout, Smile, and vowel visemes. Test against the [event timeline](../../aaa-combat-vfx/references/motion-vfx.md).

## Optional study controls

Only for an approved procedural blockout from form_study.py. Run Blender in a fresh background process with the saved study, --disable-autoexec and --python-exit-code 11. Pass `-P scripts/study_controls.py -- <study>/controls.json <study>/output.blend` using [the animation helper](../scripts/study_controls.py) relative to this skill. Copy only requested feature entries from the study JSON for the Close morph. For drape include the original cloth gaps and set cloth.simulate to true on this separate input. Never supply this option to the static builder. Inspect partial and full closure, waist pins, contact, consecutive settling frames and the modifier order before adopting a setup. Keep the source unchanged.
