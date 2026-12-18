# From Blender to a gameplay asset

## Master and retopology

For supplied, Tripo or Meshy models, start with [the imported master checks](generated-base.md). Apply the construction order below to missing or authorized replacement parts only. Preserve original controls and neutral proportions wherever the brief locks them.

1. Keep the editable VRoid source when using it for the face. Take topology and base morphs from it, and shape the likeness in Blender instead of searching presets for an exact match. Apply every shape change to the Basis and to each expression. Refine the jaw, cheeks, lashes, eyes, and expressions in Blender. Preserve vertex order while editing shape keys. If topology changes, transfer the deltas and retest key expressions.
2. Model the face, hair and head accessories, body, clothing, armor, and props in that order. Separate layers by construction, rigidity, and motion. Check thickness, lining, folds, trim, attachment points, and intersections. Build purposeful final geometry for the silhouette. Record the scale used, in millimeters per concept pixel, and reuse it. Write a part list at step 07 (legacy 4).
3. Preserve the high-detail master. After visual approval, retopologize a copy with edge loops around eyes, lips, shoulders, elbows, hips, and knees. Bake small details, preserve geometry that affects silhouettes or deformation, and atlas compatible materials together.
4. Compare the part list against every LOD. Each part is present or listed as a deliberate removal. Render master and LODs in the same neutral clay from at least 8 cameras, including low angles, and compare silhouettes. Triangle, bone, and weight counts do not reveal a missing part. All three Rin LODs once lost their stiletto heels while passing those checks.

## Hair

- Build named layers: crown, fringe, cheek locks, nape, long waves, cross locks, and flyaways.
- Give each lock a flattened, slightly twisting section, an S-curve, and a tapered tip. Vary width, length, and spacing. Split wide fringe locks into narrow branches and leave gaps at the outline.
- Avoid rows of uniform swept tubes. They read as noodles and the user has rejected them.
- Show one strong close-up before building the rest.
- Review profile, back, and black silhouette first, since the front view hides a bulging nape. The line from nape to back should be one continuous curve.
- Check hair against the face, shoulders, and earrings.

## Starting budgets

| Component | Initial target |
| --- | --- |
| LOD0 close-ups | 60k–100k triangles |
| LOD1 gameplay | 25k–45k triangles |
| LOD2 distance | 10k–20k triangles |
| Export rig | Follow the target rig contract. Rin used a 94-bone limit. Xiao's new rig permits twist bones and has no fixed bone count. |
| Skinning | Up to four influences per vertex, normalized to a total weight of 1 |
| Facial morphs | Preserve the approved set and names. For new work budget by required expressions, visemes and independent controls. |
| Textures and materials | 2K–4K for primary surfaces, 5–10 slots depending on shader needs |

Apply export budgets to the gameplay copy. Count exported outline meshes. Measure actual target-device costs before tuning LODs, texture resolutions, and draw calls. Explain trade-offs before reducing approved visual quality.

## Anime materials

Separate base color, normals, AO and cavity, metallic masks, emission, and alpha. Prepare cel ramps, directional face SDF shadows, custom facial normals, layered irises, strand-aligned highlights, material-specific rim lighting, and variable-width outlines. Assign color spaces by map purpose. Record each map's channels, UV set, and function. Map Blender nodes to Three.js shader inputs. Check rotating light around the head, both sides of translucent cloth, and distant outlines.

## Rigging and export

- Rin used 55 core bones for body, fingers, and face, 15 hair bones, 18 cloth bones, and 5 accessory bones, for 93 of 94. It left no room for front skirt bones. Before rigging, decide whether each front skirt panel follows the thigh behind it or gets its own chain, and reserve the bones. Count sockets exported as bones. Keep complex control rigs in Blender and recount the actual exported bones.
- Name secondary bones with `dtl_o_*`, such as `dtl_o_hair_back_01`, `dtl_o_skirt_front_01`, `dtl_o_cape_L_01`, and `dtl_o_cape_R_01`. Record root-to-tip order, anchors, rotation limits, stiffness, damping, and capsule collisions. Assign each motion to baking or runtime simulation. Reset on teleport. Test abrupt stops, turns, knee bends, jumps, and wind.
- Pass the [range-of-motion gate](review.md) on the first rigged build, before making LODs. Scan weights as well. Hand vertices carry no hip or leg influence, and front cloth follows the thigh. A fault found later must be fixed in every copy.
- Use meters and Z-up in Blender. Export glTF with Y-up. Record the forward axis and check it in the viewer. Finalize transforms before binding. Bake required constraint results. On reload, check rest pose, orientation, scale, and ground contact.
- Choose in-place animation or root motion per clip type. Apply each displacement once. Preserve hip motion, lock planted feet, and test loops and transitions. Use the approved active range from previsualization and exclude review holds.
- Export an uncompressed GLB for comparison. Try Meshopt and KTX2 when the target loader supports them. If using Draco, configure the matching decoder and test the delivered file. Preserve empty sockets, names, UVs, masks, morphs, and clips during optimization.
- Account for what glTF drops. Animated custom properties and shader nodes are not exported. Save per-frame material tracks, such as iris, gem, and blush intensity, in a sidecar file and bind them to shader uniforms. Disable rotation limits on a baked copy so they are not applied twice. Compare triangle counts after reimport and split vertices where faces disappear.
- Compare deformed vertices, bones, sockets, and morphs with Blender at sampled frames, then compare images from the same camera. A clean validator report does not prove that the look matches.
- Reload with the target loader. Compare LODs, clip names and durations, socket positions, bone counts, weights, Blink, Wink, Shout, Smile, and vowel visemes. Test against the [event timeline](motion-vfx.md).
