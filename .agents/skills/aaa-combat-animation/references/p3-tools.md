# P3 tools · one reviewed operation at a time

[Approval and decision rules](p3-anymove.md) apply before these recipes. Examples are independent. Never execute the page as a batch. Only the submit command sends a billable request. A rented machine or a paid background service can still cost money for local commands. Do not start either without explicit permission.

## Isolate upstream

Use [AnyMove revision 8b42c48](https://github.com/patch-gg/anymove/tree/8b42c4818ea702de90edd7f2cb22195b6a34dbf0) outside the game and skill. Inspect upstream code and license. Pin its exact revision, keep tracked code clean, use unique asset names and fresh output paths. Keep reference images, motion, weights, model downloads, logs and receipts out of Git. No embedded secrets. Check terms for every model, uploaded reference, generated clip and third-party asset.

PowerShell setup from project root, with a user-owned working folder. Define $repo, $work and $b as absolute paths to the separate checkout, working folder and Blender 5 executable. Use a clean Python 3.11 virtual environment there. For CPU solve only, install the pinned torch and numpy versions in that isolated environment. Full training/detection needs the [upstream dependencies](https://github.com/patch-gg/anymove/blob/8b42c4818ea702de90edd7f2cb22195b6a34dbf0/requirements.txt), local CUDA-capable hardware and cached backbone weights. Keep the system Python for Pillow/NumPy utilities. Use Pillow 10.1+ for the diagnostic chart.

```powershell
$s = (Resolve-Path '.agents/skills/aaa-combat-animation/scripts').Path
$py = "$repo/.venv/Scripts/python.exe"
$c = 'dragon'
$info = "$repo/assets/$c/rigged/rig_info.json"
git -C $repo rev-parse HEAD
```

For new assets use the pinned upstream preparation tools from Git Bash inside an isolated working checkout. Use separate current decisions for prep.sh NAME, rig.sh NAME preview, rig.sh NAME and dataset.sh NAME COUNT PROCESSES SEED. Check that assets/NAME contains the approved model.glb, creature.json and rig.json. Preview the prep views, preview joints, two-panel runs/NAME/ref/ref.png and dataset_samples.jpg respectively. Dataset count can round up to a process multiple. Start with a small sample before a full dataset. Keep paths simple. Do not use an upstream script that submits a generation job. Existing rigs require matching rig_info.json, keypoints, paint and reference, or an explicit transfer via proxy.

## Stage adapter

[anymove_stage.py](../scripts/anymove_stage.py) checks the pinned implementation. It launches a single operation with the selected creature configuration, offline Hugging Face flags and no inherited FAL_KEY. It does not install the repository. Pass an absolute path for every input in the spec and a new directory for the output. Inspect stage.log, hashes in stage.json and the actual artifacts. For training store dataset manifest, seed, GPU, mean and worst held-out errors separately. Check GPU memory before starting.

```powershell
& $py "$s/anymove_stage.py" $repo $c $stage $spec $out
```

| stage | Example spec | Output and stop point |
| --- | --- | --- |
| prompt | `{"action":"Brace, sweep the right arm and recover."}` | Read prompt.txt and verify both camera directions, character labels and action. |
| train | `{"dataset":"D:/study/data","epochs":20,"batch":20}` | Inspect reader.pt, training log and separate held-out exam. Example settings only. |
| detect | `{"video":"D:/study/input.mp4","reader":"D:/study/reader.pt","ref":"D:/study/ref.png"}` | Verify det.npz and overlay.mp4. Reject a different rig or layout. |
| solve | `{"detections":"D:/study/det.npz"}` | Review motion.json and capture metrics. For the public CPU example point to examples/dragon_roar/det.npz under the checkout and use dragon. |
| trim | `{"motion":"D:/study/motion.json","start":3,"end":100,"protected_frames":[5,87]}` | Inspect the new motion.json. Start inclusive, end exclusive. Supply all protected frames. Returned diagnostics and contacts inherited from raw capture still describe the original take. Never reuse them as trimmed-frame metrics. |

For Runway, local generation, imported videos or direct skeleton sources, use the [provider recipes](motion-sources.md). The following quote applies only to fal.ai.

## Spending boundary · single H3 Max take

Use [fal_take.py](../scripts/fal_take.py) only after the prompt and reference are ready. Use an original 1280×720 PNG and one verified price per second in USD from the current [endpoint](https://fal.ai/models/minimax/h3-max/image-to-video). If its schema, rate basis or duration changes, stop and update the adapter. The quote is local and valid for one hour.

```powershell
python "$s/fal_take.py" plan $job $ref $prompt --seed 7 --usd-per-second $verifiedRate
```

Open quote.json. Present its ID, reference, prompt, seed, destination, duration, rate, estimated total and quote SHA-256. State that one image and the text would leave the machine. Ask the user for explicit permission for this single upload and paid job. Stop here. Do not construct a submit token until an explicit matching reply is present. No permission can be inferred from previously approved work.

Upon explicit approval only, record the exact user decision against the quote hash. The argument below is APPROVE- followed by the full approved quote digest. It guards against mismatched inputs, **not** proof of human consent. Never derive permission from the digest itself. Use FAL_KEY in the caller's environment only. Check that no earlier attempt exists. Do not duplicate jobs or copy the quote elsewhere.

```powershell
python "$s/fal_take.py" submit $job --user-approval $confirmedQuoteToken
```

The client embeds the PNG as a data URI, uses one HTTPS POST and X-Fal-No-Retry, and records attempt.json before the call. The marker survives failures. A timeout with no receipt is uncertain. Check provider records manually and never resubmit without a fresh decision. With receipt.json poll only its existing ID.

```powershell
python "$s/fal_take.py" status $job
```

Read result.json privately. Retrieve the generated output from its video.url as an authorized media result, without forwarding the API key to storage. Check expected host, file type, duration, panel geometry and audio handling. Save the original and its digest. Show a silent review copy. If the result is missing or expired, inspect the existing job. No implicit reroll.

## Fit report and Blender bridge

[Take review](../scripts/take_review.py) accepts the untrimmed motion, exact rig and its original detections. It emits review.json and skeleton.png. The graphic projects solved coordinates. It does not verify image alignment. Compare the joint overlay to the real clip. A clean screening result remains pending.

```powershell
python "$s/take_review.py" review $info $motion $detections $evidence
```

[Blender bridge](../scripts/anymove_blender.py) in proxy mode uses only the skeleton and motion. It writes candidate.blend and a report. A maximum FK mismatch over 1 mm prevents saving this study. This numerical guard is relative to rounded solved joints, not reference likeness.

```powershell
& $b -b --factory-startup --disable-autoexec --python-exit-code 11 -P "$s/anymove_blender.py" -- $info $motion $proxyOut
```

In target mode use an approved copy with no active rig animation data, no mapped pose constraints, no parent on the rig object and identity world transform. Rest frames must share world orientation. Use a JSON map below. Replace names with actual source and destination names. Include the root and all mapped parents. Review omissions and avoid semantic guesses. For humanoid targets with extra twist or control bones, author an intermediate FK chain before transferring. Confirm travel scale from approved leg lengths.

```json
{"rig":"Pilot","clip":"AttackStudy","travel_scale":1.0,"map":{"pelvis":"Pelvis","spine":"Spine"}}
```

```powershell
& $b -b --factory-startup --disable-autoexec $targetCopy --python-exit-code 11 -P "$s/anymove_blender.py" -- $info $motion $targetOut $map
```

Capture approved target geometry at frames 0 through count minus one using [the existing review process](tool-recipes.md). The empty proxy contains bones only and needs a viewport bone overlay or the diagnostic chart. For target contacts, evaluate again in Blender. Never present proxy errors as target errors.

## Pack preparation and tests

For native AnyMove captures, use a JSON array of approved records. Include the actual linked approval of each exact trim, source revision and take. The tool validates fields, not user intent. Match the provider's folder convention runs/NAME/clips/TAKE/motion.json. Never manufacture approvals or include a failed capture.

```json
[{"clip":"Attack01","take":"pilot_s7","sha256":"REPLACE_WITH_ACTUAL_DIGEST","decision":"pending","user_reply":"","options":{"start":3,"end":100}}]
```

```powershell
python "$s/take_review.py" picks $records "$repo/runs/$c/clips" $picks
```

Use the resulting picks.json only after inspecting the list. For loops supply loop true, skip and cycle bounds, plus locomotion only for authored travel. Never feed a modified Blender target back through native pack.sh. That script repacks native takes and removes existing named outputs. Use a new empty destination and inspect shape_report.json before release. For a production target use the existing [animated export](delivery.md) instead.

Run [offline guard tests](../scripts/test_p3.py) via `python -B "$s/test_p3.py"`. They mock the network and test missing consent tokens, changed references, unexpected failures, duplicate attempts, status collection and stale picks. No real paid operation is part of validation.
