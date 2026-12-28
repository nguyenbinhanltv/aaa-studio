# Picking a motion source · P3 39 → 32

Use this before proposing a purchase. For each move show up to three relevant routes in Vietnamese, including a local option. Give the expected artifact, privacy boundary, principal failure, estimated cost and cleanup. Recommend one and wait for the choice. When a source was already chosen, proceed to its input review. A choice never authorizes transfer or spending. Follow the [approval gates](p3-anymove.md) for every route, including hosted trials, cloud nodes, storage and paid exports. Never fail over automatically.

## Choose by the evidence you have

| Source and access | Use for | First check before investing further |
| --- | --- | --- |
| [Gait Motion](gait.md), offline | Walk and jog timing, double support, flight, mixed cadence | Verify paired BVH/CSV, then recalibrate soles, length and travel on the visible rig. |
| Blender, local key poses | Precise parry, planted pivot, two hands on a weapon, unusual anatomy | Block guard, load, contact and recovery on the approved rig. Scrub both feet and grip in side and gameplay views. |
| [HY-Motion](https://github.com/Tencent-Hunyuan/HY-Motion-1.0), local text → human motion | No filming, explore weight transfer and anticipation | Review model and body-data licenses, input language, installed exporter and joint schema. Inspect a skeleton preview before retarget. |
| [Local video mocap](video-mocap.md), MediaPipe on this machine → motion.json → new action | Private one-person recording, a lunge, dodge or acting beat, no upload | Watch overlay.mp4 and the cleaned preview. Check report warnings, swaps, depth range and foot slide before retargeting. |
| [FlowHMR](https://github.com/flowhmr/flowhmr), local monocular video → NPZ, optional FBX | Private human performance, a lunge or dodge | Verify model dependencies and actual FBX exporter. Watch camera drift and planted heel. NPZ needs a schema-specific converter. |
| [DeepMotion Animate 3D](https://www.deepmotion.com/animate-3d), hosted video → FBX/BVH/GLB | Full-body acting from a clean recording | Check export entitlement and foot sliding. Use a stock skeleton to avoid sending the target rig. |
| [Rokoko Vision](https://www.rokoko.com/products/vision), hosted single view → Studio → FBX/BVH | Recorded performance needing manual cleanup | Check plan, take length and export. Inspect crossed wrists and occluded legs. |
| [Wan2.2 TI2V-5B](https://github.com/Wan-Video/Wan2.2), local image → video | Private stylized motion studies with local compute | Check VRAM, local weights and framing. Disable remote prompt expansion. |
| [Runway](https://docs.dev.runwayml.com/guides/using-the-api/), direct client below | One fixed first-frame image → video pilot | Inspect drift, switched limb colors and contact synchrony. |
| [Google Gemini Omni Flash](https://aistudio.google.com/docs/omni), external video | Explore posing with reference images | Verify current [model availability](https://aistudio.google.com/docs/video). Treat reference adherence as unproven. Review muted. |
| [Luma](https://docs.lumalabs.ai/docs/video-generation), external image keyframes | Explore an entry and return pose | Check current endpoint, keyframe support and any separate image hosting. Reject interpolated contact without a convincing load. |
| [Dreamina](motion-prompts.md), external video | Prompt-led animation preview | Check identity and framing against the approved pose sheet. |
| [fal.ai](p3-tools.md), optional existing client | A specifically requested H3 Max pilot | Recheck endpoint and cost. Never assume the upstream default is preferred. |

Only Runway and fal have direct submission scripts here; local video mocap has its own scripts and sends nothing out. Other rows describe operator workflows with imported results. Verify actual licenses, service availability, retention, hardware and pricing per account. Treat all suitability judgments as hypotheses until tested on that move.

## What the terms allow with the file

Read on 2026-12-28, in short and in our words. The page of the maker counts, so read it again before a motion goes into a product, and write author, page and licence into the window that **Keep** opens. In all of these the motion may play inside a finished game only where the second column says so. Never put a file of theirs in this repository or in the library.

| From | In a game that is sold | The file itself passed on |
| --- | --- | --- |
| [DeepMotion](https://www.deepmotion.com/terms-of-use) (2025-03-30) | Paid plans only | No, also not changed or retargeted and sold |
| [Meshy](https://www.meshy.ai/terms-of-use) | Yes. Free plan: CC BY 4.0, name Meshy | Free plan with the name, paid plans are the user's. Clips of its own library only as part of a result |
| [Tripo](https://studio.tripo3d.ai/sitehost-legal/legal-center/) | Paid plans. For the free plan its own pages contradict one another | Nothing is said of its preset motions: ask first |
| [Mixamo](https://community.adobe.com/questions-696/mixamo-faq-licensing-royalties-ownership-eula-and-tos-589400) (Adobe's page itself could not be read, this is its forum) | Yes | No, and not for training a model |
| [ActorCore](https://actorcore.reallusion.com/eula) | Yes, packed so that nobody can take the motion out | No |
| Rokoko, Truebones | Not found: read the terms of the account or the pack | Not found |
| [Quaternius](https://quaternius.com/license.html) (2026-08-28) | Yes | By the pack: CC0 yes, QAL no. The text file in the pack says which |
| [HY-Motion](https://github.com/Tencent-Hunyuan/HY-Motion-1.0/blob/main/License.txt) | Tencent claims nothing in the result, but neither tool nor result may be used in the EU, the United Kingdom or South Korea | Not into those places, and not to train another model |
| [FlowHMR](https://github.com/flowhmr/flowhmr/blob/main/LICENSE) with [SMPL](https://smpl.is.tue.mpg.de/modellicense.html) | The code is Apache 2.0, the body model is for research, teaching and art without gain. Ask before a sale | Not the body model |

Of Blender, Gait Motion and the local video mocap the result is the user's own, as is what they film of themselves.

## Route the resulting file

- **Into the Studio.** **Animation** opens `.vrma`, `.fbx`, `.glb` and `.gltf` by **Add a motion**, **From a file on this computer…**, on any character of the workshop or saved VRM: no retarget by hand. Export with a key on every frame, and with the mesh or as `.glb`, so that the file says how the skeleton rests. BVH and NPZ go through Blender first.

- **Motion first.** With HY-Motion inspect the selected local checkpoint and its local_infer.py options. Check sample count and disable external prompt rewriting. With FlowHMR follow its [inference guide](https://github.com/flowhmr/flowhmr/blob/main/docs/inference.md) for the actual camera. Use a single continuous take with visible feet and safe prop clearance. Preserve timestamps. For any skeleton import use a clean Blender scene, check units, FPS, rest axes, root vs pelvis and handedness. Show source motion, then after approval map the target and apply 37–38. No AnyMove reader or motion.json conversion needed. Rebuild prop sockets from the target grip. Compare tip path and contact frame to the approved beat sheet.
- **Video first.** For local Wan use the upstream TI2V 5B image recipe with the approved pair, one action, fixed seed and local weights. Its documented landscape output is 1280×704 at 24 fps. Record any padding, scaling and crop. Map landmarks back to the 1280×720 reference with a known inverse transform. Never stretch or guess missing feet. Verify overlays at guard, maximum extension, contact and recovery. At 24 fps a frame spans 41.7 ms. Mark between-frame events uncertain.
- **Any provider.** A single view goes to [footage review](tool-recipes.md), the [local video mocap](video-mocap.md) pipeline or an approved monocular solver. Only a single locked take with matching front and side poses, same actor, paint, scale, frame timing and reader layout may enter 34–36 via [detect](p3-tools.md). Reject phase drift, cuts, missing joints and camera changes. Two independent generations cannot establish synchronized views. Show failures and propose a local block before another paid attempt.
- **Review example.** For a right-handed stepping slash compare Blender and an existing mocap take at the same guard, front-foot plant, peak tip speed, contact and exit. Record support-foot displacement while planted, hand-to-hilt separation, hit timing error and lost silhouette. Exclude clips with invalid event order. Self-review, repair locally, retest and send the selected preview with remaining defects. Stop for approval at every decision.

## Direct Runway pilot

Check [pricing](https://docs.dev.runwayml.com/guides/pricing/), [image limits](https://docs.dev.runwayml.com/assets/inputs/) and [payload](https://github.com/runwayml/sdk-python/blob/main/src/runwayml/types/image_to_video_create_params.py) first. The [client](../scripts/runway_take.py) accepts one 1280×720 PNG, inline URI up to 5 MB, prompt up to 1000 UTF-16 units and a seed. Use a fresh private folder outside source control. Planning uses Pillow and no network.

```powershell
$s = ".agents/skills/aaa-combat-animation/scripts"
python -B "$s/runway_take.py" plan $job $ref $prompt --seed 7 --credits-per-second $verifiedRate
```

Read quote.json. Show the PNG, hash, frozen prompt, account, destination, Gen-4 Turbo, 5 seconds, 1280×720, seed, one job, current credits per second × 5, currency equivalent, extras and absence of a hard billing cap. Offer local blocking. **Ask and stop.** The printed token binds the quote, it cannot prove consent. Record explicit approval for both upload and spend. Recheck account and pricing. Never reveal RUNWAYML_API_SECRET. Changed inputs or an hour elapsed require a new quote and approval.

Only after approval use `python -B "$s/runway_take.py" submit $job --user-approval $confirmedQuoteToken` once. Never delete attempt.json. On timeout reconcile in task history. With a receipt use `python -B "$s/runway_take.py" status $job` at least five seconds apart. Keep result.json private, retrieve the approved output without forwarding credentials, then show the muted raw take and confirmed billing or mark billing unknown. Stop for user review. Offline tests use `python -B "$s/test_runway.py"`.
