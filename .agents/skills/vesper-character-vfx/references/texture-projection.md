# Painted-view texture projection

Use this route at checkpoint 5 to carry the concept's colors onto finished geometry with an image model. It needs an approved master in a fixed pose. Uploading views to a service and generating each batch both need the user's approval.

Generic AI pattern tiles per material were tried on Rin and not continued. Painting whole views and projecting them back gave a result close enough to build on.

## Capture

1. Freeze one pose. Use orthographic cameras at 16 azimuths, 22.5° apart, at elevations of 0°, +32°, and −24°. Keep scale, center, and resolution constant.
2. Save neutral clay, depth, normal, UV, and part ID for every camera, with the camera matrices.
3. Render sheer cloth as an opaque first hit so color, depth, and ID describe the same surface.

The 48 cameras serve capture, projection, and checking. They are not 48 images to generate.

## Paint

1. Choose the few cameras that cover the most surface. Add close-ups of the head, bust, and hips, where full-body pixels are too coarse. Rin used 13 plates.
2. Give the image model the clay view and the approved concept, one image per call.

> Paint this exact clay render using the approved design. Keep the outline, pose, camera and every edge unchanged. [Identity and fixed design details]. All cloth is opaque, with one material per panel: [panel and material list]. On the character's left: [items]. On the character's right: [items]. Flat even light, no cast shadows, plain background. Add no ornaments that are not listed.

3. Reject a plate that changes the outline, paints legs through a skirt, swaps sides, invents ornaments, or gives a panel the wrong color. Correct the prompt, not the projection.

## Project and bake

1. Match plates to model edges locally, then project with depth and part ID. Drop steep angles, depth breaks, and background spill.
2. Use one color family per part, taken from the plate that sees most of it. Fill unseen areas from the same part nearby.
3. Keep approved eye, brow, lash, and lip textures outside the atlas. Match only the skin base to the body.
4. Flatten painted light in hair and cloth before adding NPR shading. Otherwise highlights appear twice.
5. Set the opacity of sheer cloth in the material, not in the plate.
6. When moving the atlas to LODs, remap by original part and UV island. Check triangles that cross islands.

## Check

- Compare outlines with the clay set and confirm that all views use the same cameras.
- Measure how much visible surface comes from a plate, per view, and how far one surface point differs in color between views.
- Inspect close-ups for seams between plates, patterns printed onto a neighboring layer, and blotches in hair.
- Use the targets in [review](review.md). List filled areas and remaining painted light in the handoff.
