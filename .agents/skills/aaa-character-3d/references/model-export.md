# From design to an editable character model

## Master and retopology

For supplied, Tripo or Meshy models, start with [the imported master checks](generated-base.md). Apply the construction order below to missing or authorized replacement parts only. Preserve original controls and neutral proportions wherever the brief locks them.

1. Keep editable VRoid or Blender sources and refine the likeness against approved references. Preserve vertex order on supplied meshes with locked data. If a topology change would invalidate existing controls, isolate the proposed change and flag the dependency before proceeding.
2. Model the face, hair and head accessories, body, clothing, armor, and props in that order. Separate layers by construction, rigidity, and motion. Check thickness, lining, folds, trim, attachment points, and intersections. Build purposeful final geometry for the silhouette. Record the scale used, in millimeters per concept pixel, and reuse it. Write a part list at step 07 (legacy 4).
3. Preserve the high-detail master. After visual approval, retopologize a copy with edge loops around eyes, lips, shoulders, elbows, hips, and knees. Bake small details, preserve geometry that affects silhouettes or deformation, and atlas compatible materials together.
4. Compare the part list against every LOD. Each part is present or listed as a deliberate removal. Render master and LODs in the same neutral clay from at least 8 cameras, including low angles, and compare silhouettes. Triangle, bone, and weight counts do not reveal a missing part. All three LODs of an earlier character once lost their stiletto heels while passing those checks.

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
| Textures and materials | 2K–4K for primary surfaces, 5–10 slots depending on shader needs |

Apply export budgets to the gameplay copy. Count exported outline meshes. Measure actual target-device costs before tuning LODs, texture resolutions, and draw calls. Explain trade-offs before reducing approved visual quality.

## Anime materials

Separate base color, normals, AO and cavity, metallic masks, emission, and alpha. Prepare cel ramps, directional face SDF shadows, custom facial normals, layered irises, strand-aligned highlights, material-specific rim lighting, and variable-width outlines. Assign color spaces by map purpose. Record each map's channels, UV set, and function. Map Blender nodes to Three.js shader inputs. Check rotating light around the head, both sides of translucent cloth, and distant outlines.

## Static model delivery

Preserve an editable master and a separate export copy. Work in meters with Blender Z up. Verify glTF Y up, forward direction, floor contact and camera scale after reload. Export only the selected character, costume and agreed props. Disable animation export. Exclude helpers, comparison variants and preview lights. Never strip a supplied rig from the source. If a static derivative is needed, inspect the neutral evaluated surface on a copy.

Compare uncompressed GLB against the same rest pose in Blender, including part names, triangle counts, UVs, custom normals, transparency, texture color spaces and material assignments. Document unsupported nodes and deliver source maps. Retest after optional compression. For an animated derivative provide the approved source to the animation skill.
