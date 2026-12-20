# Painted-view texture projection

Use this route at the texture checkpoint, including combined stages such as Xiao 4c–4e. Start from an approved master in a fixed pose. Reuse suitable supplied paintings. Uploading views to a service and generating each batch both need the user's approval. Track which source files, service, number of outputs and retries were authorized.

Generic AI pattern tiles per material were tried on an earlier character and not continued. Painting whole views and projecting them back gave a result close enough to build on.

## Capture

1. Freeze one pose. Use orthographic cameras at 16 azimuths, 22.5° apart, at elevations of 0°, +32°, and −24°. Keep scale, center, and resolution constant.
2. Save neutral clay, depth, normal, bake UV, atlas page and per-face part ID for every camera, with the camera matrices, pose frame and master hash. Read the evaluated surface. One object can contain many part IDs.
3. Render sheer cloth as an opaque first hit so color, depth, and ID describe the same surface.

The 48 cameras serve capture, projection, and checking. They are not 48 images to generate.

## Paint

1. Choose the few cameras that cover the most surface. Add close-ups of the head, bust, and hips, where full-body pixels are too coarse. An earlier character used 13 plates.
2. Pilot one front view with the exact clay and the approved concept. Preserve the original result, prompt, camera ID and source hashes. For later angles supply an approved color reference, preferably a render of the current bake from that camera. Follow the user's selected tool or prepare the same files for manual painting.

> Paint this exact clay render using the approved design for colors and markings. Keep the canvas, margins, outline, pose, camera, proportions, visible parts and occlusion order unchanged. [Identity and fixed design details]. Paint all cloth opaque for projection. [Panel and material list]. On the character's left [items]. On the character's right [items]. Flat even light, no cast shadows, plain contrasting background. Add no ornaments that are not listed.

3. Prefer separate full-resolution views for projection. A 2×2 sheet can test front, back and profiles for color continuity. Record the tile-to-camera mapping, split the result and validate each tile independently. Never project a whole sheet as a single camera. Keep the original full-resolution plate for an already approved angle.

## Register before baking

1. Compare raw art with clay before applying the mesh mask. Reject or exclude swapped sides, missing panels, invented objects, cropped areas and incorrect occlusion. A preview may use the previous bake to show a missing region. Mark those pixels invalid in the projection layer.
2. For recoverable drift, align body landmarks first. Warp the painting locally within each corresponding PartID while holding the 3D master fixed. Reject samples crossing ID or depth boundaries, including interpolation neighbors. Check internal landmarks such as the eye line, collar gem, glove seam and tail roots.
3. Match colors on shared surface samples by material. Protect face controls and approved linework. Test pale stockings and silk against contrasting backgrounds. Check that corrections leave unrelated IDs and alpha untouched.
4. Report raw and registered silhouette IoU (intersection divided by union), resolution, mask source and exclusions. Compare masks independently of the target wherever possible. If alpha was already clipped to PartID, an RGB mask measures background separation. It cannot prove correct placement of motifs.

## Project and bake

1. Project valid samples with depth, normal, atlas page and PartID. Drop grazing views, depth breaks and background spill. Preserve a source and weight map per atlas. Keep color in sRGB and weights as data.
2. Retain high-confidence areas. Record direct paint, nearby same-part fill, original material and UV padding separately. Render the coverage map through every camera. Rank additional source views by newly visible uncovered surface, including undersides. Repaint only the useful angles within scope and rebake from the accepted set.
3. Keep approved eye, brow, lash, and lip textures outside the atlas. Match only the skin base to the body.
4. Flatten painted light in hair and cloth before adding NPR shading. Otherwise highlights appear twice.
5. Set the opacity of sheer cloth in the material, not in the plate.
6. When moving the atlas to LODs, remap by original part and UV island. Check triangles that cross islands.

## Check and repair

- Compare outlines with the clay set and confirm that all views use the same cameras.
- Count direct coverage as visible eligible pixels with valid projected paint divided by all visible eligible pixels in each camera. Exclude fill from the numerator. Report the worst camera, affected parts, exclusions and weighted paint contribution separately. Compare the same reprojected surface points across overlapping views. Report median and P95 color difference and inspect outliers.
- Inspect source transitions, UV seams and fill boundaries separately. When the collar prints onto hair within one fused part, split the sampling mask using triangle connectivity and depth. Keep hair, collar, shoulder and skin separate. Restore fine trim in local UV space. Test both profiles, rear and the original complaint crop under rotating light.
- For a partial rollback, restore just the requested feature from the named revision. Recheck the neutral face and all neighboring regions at the same camera and frame. Verify unchanged geometry, UVs and expression data after reopening the file.
- Use the targets in [review](review.md). List filled areas and remaining painted light in the handoff.

**Xiao example.** Four main plates passed the 97% outline check after registration. Only 31 of 48 cameras reached 85% direct coverage in the trial bake. Three additional low views (39, 44, 48) raised the worst camera to 88.25% with seven plates. Hair and collar still needed separate masks. Select new views from each character's coverage gaps.
