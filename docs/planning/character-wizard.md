# Character workshop Wizard

The local workshop gains a second way to work on the same character. This is the graph interaction reconsidered from [the research](../research/humanoit.md). The seven steps still own the pictures, meshes, assembly, rig, expressions, motion tests and export. No extra editor, renderer, account, service or model is involved.

```text
                           ┌ Body ─────┐
                           ├ Head ─────┤
Ideation → Preview assets ─┤           ├─ Final fitting → Final result → Finish
                           ├ Hair ─────┤
                           └ Clothing ─┘
```

## Delivery and checks

| Round | Change | Proof |
|---|---|---|
| WZ0 | Prove the limits of editing two meshes and keeping four decisions. Give a worker a private copy with its own write lock. | [Node tests](../../tests/avatar-wizard-proof.mjs) change one hair asset, then a whole head. The body and clothes keep their decisions. A late save reaches only its old job folder. |
| WZ1 | Local, per-character state, immutable pictures and owner decisions. | Two tabs, partial writes, lost files, trash and restore, copy, transfer and archive. |
| WZ2 | A keyboard-accessible graph in the workshop, sharing the existing stage. | Pan, zoom, fit, move between views and return, no second renderer. |
| WZ3 | Queue intentions and hand off one request at a time to the existing agent flow. | Review the exact text, withdraw, stop, fail, resume and time out a simulated worker. |
| WZ4 | Source, supplementary references, eight views and three fitting guides. | Reject the sheet, show exactly which pictures changed and refuse an unchanged resubmission. |
| WZ5 | Compare the four parts against the references on the textured assembly. | Each decision names a comparison. Hair binds to the approved head and clothing to the approved body. |
| WZ6 | Return a part with a marked picture and go back to the appropriate production step. | Reopen, redo hair, recheck the shared head when changed and keep the unchanged body and clothing. |
| WZ7 | Check the fit and the integrated VRM. Separate final review from making a version. | No shortcut to a version. Open the version in Character and Animation. |
| WZ8 | Run the regression and accessibility checks and update the guides. | Both languages and themes, narrow and wide windows, keyboard, reopening and the original steps. |

## Ownership

The graph computes readiness from the actual production data, including the selected mesh and its textures. A decision is tied to the content, the inputs it used and a particular comparison. Losing the assembly suspends its four approvals. Restoring identical parts restores the decisions that still match. Replacing a shared mesh requires a new comparison of both parts. Any missing prerequisite blocks the final decision.

Blender gives the same assembled surface a fresh export time and fresh local object numbers each time. For those static FBX parts, the comparison maps object numbers and their connections to file order and ignores that clock. Geometry, materials, embedded textures, UVs, placement within the mesh and the links between objects still count. For other formats the entire file counts. Registration, file verification, publishing a job and selecting a finished VRM always use the original bytes.

A single project request can write at a time. The local agent uses the folder in the answer to `begin`. The live character is written only at successful completion after rechecking the original revision and the registered files. Unpublished work can be dropped without touching the character. The kit's original routes and data format remain usable without starting a Wizard.

The separate local records are outside `project.json` and the files listed in a `.charakit`. Local backups include them. Duplicating a character or sending a character to another person carries no approval on their behalf. The owner can stop using the graph without deleting any production data.

## Further work

Independent production meshes for hair and garments, separate garments, extra specialist views, simultaneous workers, provider APIs, automated visual checks, variants, hosted production and portable review histories each need their own production or privacy design. This release uses the existing mesh and image contracts and an explicit handoff for every job.
