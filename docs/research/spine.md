# Spine 4.1: reference notes

This page is only for comparison when discussing rigging and animation in Spine 4.1 terms. The project **has no Spine runtime and no Spine dependency**: no npm package, no `.skel` or `.atlas` files, no code that reads Spine data. Studio characters are GLB (glTF 2.0) read with three.js's GLTFLoader. The `spine` field in the character register (`apps/studio/characters/registry.ts`) is only a note sentence, currently read only in the **Sổ nhân vật** (character register) tab of the **Nhân vật** (Characters) workspace ([Studio guide](../studio/guide.md)).

## What Spine 4.1 data maps to in GLB

| Spine 4.1 | GLB and three.js in the project | Notes |
|---|---|---|
| Skeleton (bone tree, root `root`) | one glTF `skin`: a list of joints (nodes) and inverse bind matrices; in three.js, the `Skeleton` of a `SkinnedMesh` | Qingxiao had 160 (`Root`, removed 2026-12-21); HIYUKI 138 (`root`). Bone counts are recorded in `projects/studio-demo/catalog/budgets.json`. |
| Bone: x, y, rotation, scaleX/Y, shearX/Y, inherit mode | node with translation, rotation (quaternion), scale | glTF has no shear and no inherit modes: a Spine bone with shear or "don't inherit rotation" must be baked into keys on the node. Spine is 2D (one rotation angle), GLB is 3D. |
| Slot (draw order, color, dark color) | one mesh primitive; draw order is three.js `renderOrder`, color is the material | Changing draw order over time (draw order timeline) does not exist in glTF. |
| Skin (swappable attachment set) | no direct equivalent; the project toggles meshes by name, or uses separate meshes | KHR_materials_variants could be used for material swaps; the project does not use it yet. |
| Region attachment (one rectangular image) | one textured quad | |
| Weighted mesh attachment | skinned primitive: `JOINTS_0` and `WEIGHTS_0` (4 bones per vertex per set, plus a `_1` set if needed) | Spine allows more bones per vertex; converting to GLB must cut down to 4 (or 8) and renormalize. The **Trọng số** (weights) and **Xương chi phối** (dominant bone) modes of the Rig tab show the result. |
| Deform timeline (moving mesh vertices) | morph targets (blendshapes) and the clip's `weights` channel | Qingxiao's face had 25 blendshapes (Blink, Look…, A I U E O), HIYUKI has 26 (EA_…). The Rig tab groups them into Mắt, Miệng, Mày, Khác (eyes, mouth, brows, other). |
| Point attachment | an attach bone (socket) | For example HIYUKI's `katana_grip.R` (Qingxiao's `weapon_socket` went with her); the **Điểm gắn** (attach points) button of the Rig tab draws axes there. |
| Bounding box, path, clipping attachment | not in glTF | Collision and move paths are in the game's code. |
| IK, transform, path constraint | not in glTF; baked into keys on export | The project bakes in Blender (`docs/production/animation.md`). |
| Animation: rotate, translate, scale, shear, attachment, color, deform, draw order timelines | glTF clip: translation, rotation, scale, weights channels | Shear, attachment, color and draw order have no glTF channel. Spine 4.1 has no physics constraint yet (added in 4.2). |
| Event (name, int, float, string, audio) | glTF has no events; the project records them in a companion JSON file or in code | For example Qingxiao's events JSON (foot locks, lunge momentum; removed 2026-12-21) and the `cues`, `phases` of the Studio timeline (`apps/studio/timeline.ts`). |

## Exporting reference images

When you need images to rebuild a character in Spine (or to compare poses), take them from the Studio; no new tool is needed:

1. Choose the character in the item tree, workspace **Nhân vật**. The character stands on the shared stage, in Sáng (light) or Tối (dark) mode in the **Cảnh** (scene) overlay.
2. Camera angle **Toàn thân** (full body), **Chân dung** (portrait) or **Phía sau** (back) in the transport row; turn off **Xoay** (turntable). For a still pose, pause (Space) on the frame you want.
3. Rig tab: **Gốc** (original) for color images, **Wireframe** for the mesh lines, **Xương chi phối** for each bone's area of influence, **Khung xương** (skeleton) and **Điểm gắn** to see bone positions.
4. **Ctrl+\\** hides the panels for screenshots. **Ghi chú** (notes, N) saves the viewport image to `AAA_HOME/projects/studio-demo/annotations/shots/`. To capture many frames at a fixed step through a move, run `node tools/studio/golden.mjs <build>` (see the top of that file).

Images taken this way are perspective views from the Studio camera, not orthographic projections; each part (hair, sleeves…) has to be separated in a painting program before going into Spine.
