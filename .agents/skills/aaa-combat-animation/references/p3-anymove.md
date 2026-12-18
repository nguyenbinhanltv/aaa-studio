# P3 · AnyMove, fal.ai and Blender

Use these ten modules as optional decisions inside the [22-step workflow](workflow.md), never as permission to run a batch. The numbers identify capabilities, not execution order. For each requested module, action and separate output: inspect it, fix feasible defects locally, retest on matching evidence, send a versioned preview in chat, ask for the current decision and end the turn. Do not start the next decision until that version is explicitly approved. Keep the earlier best and compare again when a dependency changes.

## Entry and route

- Existing approved animation or mocap: start at 39, use 37–38 only if needed. Existing approved AnyMove motion.json: verify source at 31, diagnose at 36, then choose 37. Existing dual-view footage: check 34 and reader compatibility before inference. Ordinary single-camera footage goes through [footage analysis](tool-recipes.md). Never invent a second view by mirroring.
- A new AI move starts with steps 00–08 as applicable, then the approved pilot at 10–11. Decide source at 39. Typical AI order: 31 → 33 → 34 reference → 35 reader readiness → 32 permission and one submission → 34 take review → 35 detection → 36 solve → 37 transfer → 38 polish → 39 comparison → 40 delivery. Return to steps 12–18 for artistic review, 19 for export, 20 for authorized playback and 21 for handoff. Respect approvals even where one module has multiple decisions.
- For internet research or maintenance use synthetic or public sample inputs only. These checks grant no permission to start a character. [Tool recipes](p3-tools.md) describe the reviewed upstream revision, commands and limits.

## Non-negotiable spend and upload gate

Default to local, no upload and zero credits. A prompt approval, take approval, earlier generation, API key, account balance or general budget cannot authorize a charge. Treat paid retries, LoRA training, GPU rentals, changed seeds, models and additional outputs as new decisions. Do not use a paid endpoint to check readiness.

1. Verify the current provider page and account-specific rate without triggering inference. State model, provider, duration, resolution, job count, seed, files, data destination, rate basis, currency, estimated total, possible extras, and whether a hard limit exists. For rentals include device, hourly rate, runtime limit and stop procedure. If the cost basis is unknown, pause paid work.
2. Present the actual prompt and local image, file hash, quote and no-cost alternative. Obtain explicit consent for the exact upload and one charge. Ask in Vietnamese, for example “Bạn có duyệt gửi ảnh tham chiếu này và prompt đã xem lên fal.ai để chạy đúng 1 lần H3 Max, 5 giây, 768P, seed …, dự kiến … USD, không tự thử lại không?” End the turn. If consent covers only one of upload or spend, keep waiting. No paid action on a bare “tiếp tục”.
3. Record the actual user reply, time, quote digest and scope. Recheck price, expiration and inputs before submission. Do not synthesize permission or request secrets in chat. Use the single-use client only after this gate. Never run upstream film.sh, mocap.generate, LoRA or multi-seed commands as shortcuts: [film.sh](https://github.com/patch-gg/anymove/blob/8b42c4818ea702de90edd7f2cb22195b6a34dbf0/tools/film.sh) defaults to two seeds and the upstream client retries submissions.
4. Persist the receipt. Poll the same request. On ambiguous failure reconcile with the provider before proposing a new job. Never remove an attempt marker to retry. Report actual billed units only if verified. Do not expose media tokens, signed URLs, queue credentials or private asset paths outside the approved scope.

## 31 · AnyMove integration and rig contract

Use a separate capture asset. Record mesh, rig, reader, layout, paint and source hashes, environment and clip revision. An existing production rig is valuable. Never replace it with an automatically weighted capture rig. Check anatomy, rest axes, floor, joint limits, scale and left/right landmarks against the approved master. The [AnyMove rig guide](https://github.com/patch-gg/anymove/tree/8b42c4818ea702de90edd7f2cb22195b6a34dbf0/skills/anymove-rig) requires explicit joint placement. Ordinary GLB names alone do not supply its metadata. Preview front/side/top joint overlays and a bend test separately. Reopen if silhouettes change.

## 32 · fal.ai generation

Use [MiniMax H3 Max I2V](https://fal.ai/models/minimax/h3-max/image-to-video/api) with one PNG, one prompt, one seed and disabled prompt expansion. The local tool supports only this exact endpoint. Check the [price display](https://fal.ai/models/minimax/h3-max/image-to-video) at quote time. Never reuse historical README prices. The [queue](https://docs.fal.ai/model-apis/model-endpoints/queue) separates submit, status and result. Disable [queue retries](https://fal.ai/docs/api-reference/inference-api/queue/submit-path). A client-side estimate cannot cap provider billing. First gate the quote, then present the returned raw take and known spend. If a job fails, recover evidence and offer local alternatives.

## 33 · Combat prompt design

Start from one approved beat sheet. Specify stance, support foot, moving limb, direction relative to the character, contact height, follow-through, exit, return and visible negative space. Use one legible gesture. Avoid asking the video generator to solve a combo or exact gameplay hit frames. Use the official prompt builder with a character-specific action, e.g.:

> From a low right-handed guard, the fighter loads the rear foot, rotates the hips and sweeps the right forearm diagonally down across the torso toward the opposite hip. The lead foot stays planted. The left hand opens away from the striking arm. The fighter checks the momentum, regains balance and settles into the opening guard.

Retain locked front and side cameras, one shared instant, unchanged limb colors, full body and fixed floor. Exclude particles, impact flashes, hit-stop, cuts, lens motion and opponents. For fast blades capture the body and an unambiguous grip first. Animate the blade and any flight independently at step 14. Present the generated prompt, translated beat intent, risk and reference. Pause before spending.

## 34 · Two-view capture

Use the same pose and instant in both views of a single frame. [Layout](https://github.com/patch-gg/anymove/blob/8b42c4818ea702de90edd7f2cb22195b6a34dbf0/mocap/layout.py) uses the left panel for front X, the right panel for side −Y, common vertical −Z and a shared ground row. Use the asset-specific widths and scale. A half split is not universal. Inspect apex reach, floor, wrists, feet, limb paint, divider, margins and potential occlusion at the planned extreme poses. Preview the reference before upload. For the returned video compare both halves at load, contact, recovery and ±2 frames, check color swaps, drifting floor, inconsistent footfalls and missing limbs. Watch the whole take. Reject mismatched actions or slipping cameras. Never pay to reroll automatically.

## 35 · Per-rig DINOv2 reader

The [reader procedure](https://github.com/patch-gg/anymove/tree/8b42c4818ea702de90edd7f2cb22195b6a34dbf0/skills/anymove-reader) renders labeled synthetic poses and trains a joint heatmap predictor using [DINOv2 with registers](https://huggingface.co/facebook/dinov2-with-registers-base). Reuse only matching reader, paint, geometry, joint order and layout. Cover guard, deep load, cross-body occlusion, extension, landing and mirrored danger poses within real joint limits. Keep independent held-out poses. Review dataset overlays before training, then per-view error, worst joints and held-out exam before detection. Monitor relative error against character height. Do not promote a checkpoint solely by average score. Verify the saved epoch because upstream writes to the same checkpoint path. On detection inspect the overlay and ECC alignment warnings. At this revision the detector explicitly calls CUDA. CPU fitting does not imply CPU detection. A video LoRA changes image generation, not the joint reader. Optional [LoRA training](https://fal.ai/learn/devs/how-to-train-a-lora-for-minimax-h3) needs separate authorization and rights review.

## 36 · Reconstruction and triage

Use [the solver](https://github.com/patch-gg/anymove/blob/8b42c4818ea702de90edd7f2cb22195b6a34dbf0/mocap/solve.py) on raw detections. Preserve confidence, time offsets, swaps, ground velocity and contact runs. The fit reconciles observations with a shared skeleton, joint limits, temporal smoothness and contact regularization. Inspect weak observations rather than forcing both heights to agree. A smooth fit can erase acceleration. Compare silhouettes on both sides of the strike. Show projected joints, worst frame, confidence-filtered residuals and ambiguous contacts. Review the actual overlay and moving render separately. Only diagnose a single changed parameter per trial.

Use [upstream screening](https://github.com/patch-gg/anymove/blob/8b42c4818ea702de90edd7f2cb22195b6a34dbf0/tools/score_takes.py) at its original layout scale. Correlate vertical foot tracks where confidence exceeds 0.3 in both views with at least 30 pairs. Ignore barely moving tracks below 8 px in both views. Compare leg mean ≥0.8, horizontal front error ≤3 px and side error ≤8.5 px. Inspect wrists separately. The local report keeps an absent leg score pending even where upstream allows it. Missing evidence and high-confidence wrong identities are risks. Reprojection is not 3D ground truth.

## 37 · Blender reconstruction and retarget

First rebuild the proxy and compare evaluated joint positions at every frame against the solved world coordinates. For the pinned format use Z up, meters, root quaternion WXYZ, world translation offsets and local XYZ Euler deltas in radians for children. Convert to Three.js XYZW only at a defined boundary. On aligned FK rigs conjugate deltas by the rest basis and map root displacement once. Keep quaternion signs continuous. Show proxy evidence first. After approval apply an explicit reviewed map to a fresh target copy. Inspect contact, stature, twist, neutral offsets, different limb lengths and missing chains. If chains or axes differ fundamentally, use manual intermediate FK controls, IK replants and [retarget diagnostics](capabilities.md) instead of guessing. Preserve the rig owner's source.

## 38 · Cleanup and combat polish

Compare the raw motion with the approved clock in seconds. Preserve source fps and remap by elapsed time. A 24 Hz observation cannot locate an unsampled 60 Hz hit exactly. Pin authored hit and cancel markers, adjust anticipation and recovery around them. Trim only with explicit boundaries, keep the contact ledger, remap local frame offsets and rebuild plant intervals. Fix swaps before smoothing, then feet, hips, shoulder twist, grip, tip arcs and secondary lag. Keep contact, intentional accents and extremes out of spike removal. Use [visual comparison](visual-loop.md) and [regression tools](tool-recipes.md). Show before/after at normal and half speed. Gate each revised clip separately.

## 39 · Compare sources

Compare existing authored motion, user-approved mocap, dual-view capture and local Blender blocking using identical target, camera, event schedule and distance. Reject rights or consent problems, incorrect hit/cancel behavior, rig incompatibility and unreadable silhouettes before ranking. Prefer the best visible weight shift, foot stability, grip, identity and recoverable detail at the lowest additional cost. Report missing measures as unknown. Use a table with source, hash, range, contacts, release, exit, effort to repair, limitations and cost. A local fallback may win even after paid generation. Show the alternatives and wait for the user's choice.

## 40 · Moveset orchestration and delivery

Maintain one record per move, version, source, quote, request, fit, target, approved trim, root policy and user decision. Pilot one action. Then review entry, exit and each real combo branch. The pack helper writes only approved, hash-matched AnyMove entries. Keep rejected takes outside the release. The [AnyMove packer](https://github.com/patch-gg/anymove/blob/8b42c4818ea702de90edd7f2cb22195b6a34dbf0/docs/PACKS.md) targets its own rig and may reshape loops. Never substitute it for the approved target rig. For mixed sources or edited target actions assemble the approved Blender actions on a separate copy and use steps 19–21. Inspect clip names, root ownership, grip sockets, event clock, seamless loops and reloaded runtime behavior before final approval. No automatic gameplay integration.
