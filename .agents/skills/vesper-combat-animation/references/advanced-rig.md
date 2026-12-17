# Advanced character rigging · checkpoint 7a

Use the [character review gates](../../vesper-character-vfx/references/review.md) and [corrective workflow](continuity.md). The tests below isolate causes before a skeleton change.

## Separate the authoring rig from runtime deformation

Maintain an ownership table for control, driven joint, parent space, exported node and consumer. Express an attachment as inverse(parent world) times attachment world at the switch. Recompose under the new parent and check the world transform immediately before and after. For a moving hand also inspect the next two frames for a velocity kink. Avoid nonuniform scale on a rotating parent when a local TRS decomposition would discard shear.

At bind pose compare mesh-space vertices before and after skinning. In a conventional glTF skin compute each joint contribution with inverse(mesh world) times joint world times inverse bind matrix, using the matching index in skin.joints. Compare the weighted result to a trusted reference in the same space. Account for any baked bind shape. Joint indices are local to that skin. See [Khronos skins](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#skins).

## Diagnose a collapsing joint

[Kavan and colleagues](https://users.cs.utah.edu/~ladislav/dq/) demonstrate dual quaternion skinning against linear blend collapse and discuss shortest-way flipping and separate treatment of scale. [Disney's Zootopia work](https://media.disneyanimation.com/uploads/production/publication_asset/134/asset/flesh_final_2016_04_22_10_00.pdf) separates simulation deltas from artistic corrections. Neither establishes what a given GLB renderer does.

1. Render neutral, isolated swing, isolated twist and combined motion at the same camera. Repeat with the production sleeve. Track a stable ring of vertices perpendicular to the limb. Compare projected ring area and center drift against the neutral ring. Reject the measurement if the ring folds or becomes self-intersecting.
2. If a rigid marker misses the intended pivot, correct joint placement or parent space. If the marker follows correctly but the surface folds, inspect influences, normalization and any export pruning. If only the sleeve fails, check its weights and clearance independently.
3. Compare the authoring viewport with linear skinning and the actual target renderer. Treat a preserve-volume preview as a diagnostic. Do not assume its deformation model travels with a GLB. For a residual angle-specific defect test a local corrective. For a long twisting region compare distributed twist only when permitted. Keep existing rig approvals intact.
4. For a proposed twist distribution, measure relative to rest. Project the vector part of a unit quaternion onto the normalized local limb axis, retain its scalar part and renormalize. Extract swing by removing that twist. Near a zero-length projected quaternion the decomposition is ambiguous. Use the previous continuous solution or an authored fallback. Distribute incremental twist fractions along the chain, avoiding double rotation of the hand. Verify grip, forearm volume and wrist orientation through reversals.
5. Recheck an unseen diagonal pose, clip blend and each exported LOD. Report which change fixed which symptom. No universal bone count follows from these tests.
