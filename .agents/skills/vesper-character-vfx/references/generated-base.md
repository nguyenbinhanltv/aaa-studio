# Tripo or Meshy to an editable Blender master

Use the same intake checks regardless of provider. An existing GLB is enough to start locally. Keep the actual file, its revision and the user's last decisions together.

## Choose the input

| Starting point | Action |
| --- | --- |
| Supplied GLB, FBX or Blender file | Inspect it first. Keep a read-only original, work on a copy and record the SHA-256 of the source and any external maps. Skip generation. |
| Concept only, user wants Tripo or Meshy | Prepare the view set and brief below. Use the selected service only with authorization for the files, job and any credit spend. Check available modes before choosing inputs. |
| User will generate the model | Deliver the input images, brief, selection checks and return format. Resume with their download. |
| No available service or quota | Continue local work on the supplied mesh or prepare the handoff. Preserve the job ID and check its state before any retry. Never resubmit, switch provider or spend more credits on the strength of an earlier job approval. |

For either provider, select a single clean full-body view when the input accepts one image. For a multi-view job use separate, aligned front, back and side views in the supported order. Use the character's own left and right. Match floor, crown, pelvis, elbow and knee heights. Resolve conflicting accessories before submission. Keep hands off the hips, legs separated, and long hair, cloth and weapon silhouettes readable. Use a separate weapon job or local build when the prop needs independent motion. Keep action art as an identity reference.

When a text field is available, adapt this brief to the approved design.

> One complete [character] in a neutral A-pose, matching the reference proportions, face, hair volume and costume layers. Preserve [left/right details] and [number and attachment points of long locks and panels]. Clear gaps between hands and hips, cloth and legs, hair and shoulders. Bare ground, no base, no effects, no cast shadows. Exclude [independent props]. Preserve distinct material regions and the full silhouette from crown to soles.

Prefer an editable high-detail source with textures and UVs. Request a rest pose for a new rig. Keep any remeshed or auto-rigged variant separate for comparison. Retain original maps even when repainting. If the service offers a geometry preview, compare the profile, nape, hands, heels and layered panels before spending on further refinement.

## Inspect and choose what to keep

From the repository root, run the read-only [GLB inventory](../scripts/glb_inventory.py) on a local GLB.

```powershell
python -B .agents/skills/vesper-character-vfx/scripts/glb_inventory.py "path/to/character.glb"
```

This reads declarations and hashes the file. It counts primitives once per mesh definition, including stored LODs, regardless of scene instances. Check actual scale, active scene, textures, normals, topology, UVs and deformation in Blender. Use the same Blender checks for other formats. Do not follow external resource links automatically.

1. Record units, axes, ground, rest pose, transforms, cameras, height and game scale. Use one uniform conversion for review. Compare front, both profiles, back, three-quarter and a low angle in clay and unlit color. Distinguish sculpted features from features painted into a flat surface. Check the jaw, fingers, fused strands, cloth backs and holes under the arms.
2. Record a decision per region with its authority, allowed change and verification. Example for Xiao: Meshy governed neutral face, body proportions and existing hair volume. The concept governed missing details, ornament design and linework. For a 1:1 comparison align matching cameras by uniform scale and translation. Measure shoulders, waist, hips and knees at the same heights. For the face use pupil centers and inspect the jaw and hairline separately.
3. Keep a sound base intact. Repair isolated defects or missing layers locally. If extensive fusion makes the intended motion impossible, document the affected poses and propose rebuilding those regions. Reopen a locked decision only with user direction. A later request to keep the original hair supersedes an earlier replacement even if the replacement was approved in isolation.

## Refine on copies

- **Face.** Save the neutral Basis and source correspondence. For expression-only work preserve resting landmarks. If painted lids or lips cannot close or open, plan local seam cuts and mouth lining before topology lock. Preserve the rest surface, interpolate corner UVs, transfer existing deltas and test return to neutral. Isolate brows, lashes, lids, irises, lips and the forehead mark from fringe motion. Check partial blinks, one-sided wink, gaze, brow raise, smile, open mouth, vowels and transitions. Keep approved channels and driver mappings. Xiao used 25 channels.
- **Hair and costume.** Use an annotated missing-part list before adding geometry. Classify each item as present, missing, fused, painted or intentionally absent. Use geometry for silhouette, parallax and independent motion, local maps for fine trim. Toggle additions against the original in identical views. Check gaps behind the neck and under the arms. Add just the missing tail when a pair is required. Mirror only verified counterparts, rebuild the attachment, correct winding and give the copy independent UV space for asymmetric paint.
- **Separation.** Save a source face index for retained triangles, mark new faces separately and assign stable per-face `PartID` values. Split by motion or material where necessary. Preserve corner UVs across seams. Add lining at exposed cuts and verify mounts, normals and gaps. Check the evaluated mesh for duplicate surfaces, including any hidden original face. Record seam pairs for weight matching.
- **UV lock.** Retain the source UV set. Create a separate `BakeUV` and atlas page mapping for repainting. Test for overlaps, collapsed triangles, flipped islands, insufficient padding and out-of-tile coordinates per page. Preserve independent masks for separately animated or emissive parts. Reopen the packed copy and compare transforms, vertex positions and indices, part IDs, corner UVs and shape key coordinates to the approved baseline. Record a new baseline after authorized topology edits. The file hash alone changes with material edits.
- **Projection.** Capture only after the pose, geometry and UVs are stable. Follow [paint and bake](texture-projection.md). Recompute affected projections after a mesh, camera or UV change. During paint-only work verify that geometry and expressions still match the baseline.

## Review and handoff

For Xiao the combined stages were 4a missing parts, 4b geometry and UVs, 4c capture and registration, 4d projection, 4e local repairs and material preview. This covered the standalone texture stage. Use the project's own numbering.

At face lock compare the same head, expression, light and camera in Blender and the target renderer. Include side and back light, fringe shadow, close-ups of the collar, and gameplay distance. Log missing shader features, unresolved fusions and any rig risks. A local material test leaves shared game shading unchanged.

Hand off the packed rest-pose master, SHA-256, part and UV map, expression controls, required sockets, affected seam pairs, masks and matched renders. Keep independent weapon versions with grip pivot, blade tip and accessory mounts. If another person owns rigging, request joint-placement and range-of-motion findings on a copy. Resolve mesh issues at the source before transferring weights to the gameplay copy. Follow [the review gates](review.md) and [export checks](model-export.md) for the remaining assigned work.

For a separately modeled weapon, compare close and gameplay versions on the same camera. Check local grip origin, blade axis, trail start and tip after export. Attach moving ornaments at their hinge. List obsolete node lookups such as Xiao's omitted scabbard for the integration owner. Keep the equipped, flying and stowed variants explicit.
