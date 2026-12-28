# Refusals of the API

<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->

Any call of [the API](../http-api.md) may be refused because of who asks and how (`BAD_ORIGIN`, `UNAUTHORIZED`, `FORBIDDEN`, `BAD_TYPE`, `BAD_INPUT`, `BODY_LIMIT`), because what it names is not there (`NOT_FOUND`, `PROJECT_…`), or because of this computer (`BUSY`, `WRITER_BUSY`, `STORE_UNAVAILABLE`, `DISK_FULL`, `INTERNAL`). Only those of its own stand with a call on the page of its group. The workshop of characters writes its codes in small letters.

| Code | Status | What happened | What to do |
|---|---|---|---|
| `AGENTS_LOOK_ONLY` | 403 | The user lets agents only look at this project. | Tell the user what you want to change. They allow it in the Studio, in the panel Assets of this project: Agents, "May edit". |
| `ALL_PROJECTS` | 403 | This program was given some projects, and a new one would not be among them. | Let the user make it, or give the program all projects on the page "Programs and keys". |
| `ALREADY_UNDONE` | 409 | Everything that revision changed is as it was before. | Nothing to do. |
| `APPROVAL_CHANGED` | 409 | An approval changed while the package was being published. | Read the review again, then publish again. |
| `APPROVAL_REQUIRED` | 409 | The package has not been approved for publishing. | The user approves the content, then the publishing. |
| `BACKUP_FAILED` | 503 | The copy that is kept before a reset could not be written. | The document is unchanged. Check the disk, then try again. |
| `BAD_ACTION` | 422 | A worker's attempt has no such action. | Use input, heartbeat, complete, fail or cancel. |
| `BAD_EXTENSION` | 422 | A tool's part of the document is not valid. | A part is { version, data } under an id such as "effects.levels", and data is plain JSON. |
| `BAD_INPUT` | 422 | The data does not have the form this address takes. | See fieldErrors for the fields. Compare with the example in the description of the API. A write with an owner key also needs the header Idempotency-Key. |
| `bad_model` | 400 | This file cannot be read as a model. Export a binary FBX (7.4 or newer) with one or more meshes. | Send the bytes of the FBX itself. |
| `BAD_MODEL` | 422 | The saved file of this model cannot be read. | Upload the model again, or go back to an earlier version of it. |
| `BAD_ORIGIN` | 403 | The call did not come to this server by its own address, or came from a page of another site. | Call http://127.0.0.1:`<port>` itself, without an Origin header. |
| `BAD_PATH` | 422 | A file of the package has a name that is not allowed. | Use a to z, 0 to 9, - and _, and one extension. |
| `BAD_PICTURE` | 422 | The picture is not a PNG, JPEG or WebP. | Send one of those, up to 1 MB. |
| `bad_project_id` | 400 | The project id is not valid. | Use a to z, 0 to 9, - and _, up to 64 characters. List the projects to see their ids. |
| `BAD_PROJECT_ID` | 400 | The project id is not valid. | Use a to z, 0 to 9, - and _, up to 64 characters. List the projects to see their ids. |
| `bad_request` | 400 | The request is not valid. | Compare the body with the example in the description of the API. |
| `bad_stage` | 409 | This request cannot do that now. | Read the character, or requests/current, to see the step it is at. |
| `BAD_TYPE` | 415 | The body is not marked as JSON. | Send "Content-Type: application/json", with nothing after it. |
| `BASE_REQUIRED` | 412 | The write does not say which revision it follows. | Send If-Match: "`<n>`" with the same number as "base": the head you read, 0 for the first. |
| `BODY_LIMIT` | 413 | The body is larger than this address takes. | Send less in one call: one model at a time, or a smaller file. |
| `broken` | 422 | The character data cannot be read. | Restore the character from an export or a backup. |
| `broken_file` | 422 | A file of this character is damaged. | Make the step again that made the file. |
| `broken_motions` | 422 | The list of the project's motions cannot be read. Nothing was changed. | It is motions/motions.json in the folder of the project's characters; the files beside it are still there. Put it right by hand, or bring it back from a backup. |
| `busy` | 409 | Another save is in progress. Please try again in a moment. | Send the same call again. |
| `BUSY` | 409 | Another write is going on in the store. | Wait a moment and send the same call again. |
| `cancelled` | 409 | Stopped. The user stopped this request in the app. | Stop working on it. |
| `CANCELLING` | 409 | The job is being stopped. | End the attempt with "cancel". |
| `CAPABILITY_MISSING` | 404 | The project does not have what this tool needs. | Name the capability in `projects/<id>/project.json` if the project should have it. |
| `CHANGED_SINCE` | 409 | Everything that revision changed was changed again since. | Nothing was undone. Look at the settings of the project and make the change you want. |
| `CHECKSUM_FAILED` | 409 | A file in the store does not have the content it was saved with. | Restore the store from a backup (docs/operations/local.md). |
| `conflict` | 409 | The character was changed by another operation. Reload and try again. | Read the character again first. |
| `CONTENT_REQUIRED` | 409 | The content has not been approved yet. | The user approves the content first, then the publishing. |
| `DELIVERY_AGREED` | 409 | The user said yes to another list than this one. | Send what they agreed to. For another list ask them to stop this delivery on its page, then begin a new one. |
| `DELIVERY_ELSEWHERE` | 409 | This delivery is for another project. | A project that came with the Studio goes only into the same one there, and nothing else goes into it. Call receive_project with the "project" it belongs to. |
| `DELIVERY_KIND` | 409 | This ticket is for something else. | One from add_model brings the file of one model, with the command that came with it. One from receive_project of the Studio online brings a whole project there, with send_project of the computer. One from send_project of the Studio online brings one to the computer, with receive_project of the computer. |
| `DEPENDENCY_CYCLE` | 422 | The versions depend on each other in a circle. | Take one of the dependencies out. |
| `DISK_FULL` | 507 | The disk has less than 128 MB left, or is full. | Free some space, then send the call again. Nothing was written. |
| `DUPLICATE_DEPENDENCY` | 422 | The version names one dependency twice. | Name each dependency once. |
| `DUPLICATE_FILE` | 422 | Two files have the same name. | Give each file of a version, and of what it depends on, a name of its own. |
| `EMPTY_FILE` | 422 | A file of the version is empty. | Send its content as base64. |
| `EXTENSION_CONFLICT` | 422 | A part came twice with two different changes: in "extensions" and in its old field. | Send it once, in "extensions". |
| `EXTENSION_LIMIT` | 413 | The document has too many parts, or one of them is too large. | Up to 64 parts of 500,000 characters each, and 64,000 for one entry of "motion.given". |
| `EXTERNAL_URI` | 422 | The model points at files outside itself. | Export it with every buffer and texture inside the one file. |
| `EXTRA_FILE` | 422 | The published folder holds a file the package does not name. | Restore the store from a backup. |
| `forbidden` | 403 | This file cannot be opened. | A character serves only the files it lists. A write from the Studio's server wants the header X-Studio: 1. |
| `FORBIDDEN` | 403 | This key, or this caller, may not make this call. | See who may make it in the description of the API. The Studio's own routes answer only this computer, and want the header X-Studio: 1. |
| `HAS_BY_ITSELF` | 409 | Every character has this motion by itself. | Play it: the clip is called the same. For another one like it, give a text. |
| `hosted` | 403 | This step runs on your own machine, not on the server. | Open the project in the Studio on your own machine. |
| `in_use` | 409 | Some files are in use, so the character could not be deleted. Close other apps (such as Blender) and try again. | Nothing was deleted. |
| `internal` | 500 | Something went wrong. Please try again. | If it stays, see the server's output. |
| `INTERNAL` | 500 | Something went wrong in the server. | Try again. If it stays, see the server's output. |
| `INVALID_GLB` | 422 | The file is not a GLB or VRM (glTF 2.0, binary). | Export it again as a binary .glb or .vrm. |
| `invalid_image` | 400 | This picture cannot be read. Choose a PNG, JPEG or WebP picture of at most 8192 px a side. | Send the bytes of the picture itself. |
| `invalid_kit` | 400 | This file cannot be imported as a Charakuru kit (.charakit). | Send the bytes of a file that export.charakit gave. |
| `invalid_name` | 400 | Enter a name of 1 to 200 characters. | Send { "name": "…" }. |
| `invalid_setting` | 400 | This setting value is not valid. | Read the settings to see their names and values. |
| `invalid_thumbnail` | 400 | Choose an image (PNG, JPEG, WebP, GIF) or a video (MP4, WebM) for the thumbnail. | Send the bytes of the file itself. |
| `JSON_LIMIT` | 413 | The data is too much to open: its description is too large, is made of too many pieces, or they stand too deep in each other. | What the Studio itself makes is far below this limit. Send less at once, or export the model with fewer nodes and nothing extra. |
| `KEY_CONFLICT` | 409 | This Idempotency-Key was used before, for another call. | Use a new key for a new write. Repeat a key only to repeat the very same call. |
| `LEASE_LOST` | 409 | The attempt is over, or its time ran out. | Claim a job again. |
| `locked` | 409 | The agent is working on this character. It cannot be changed until the work is done or stopped. | Read requests/current to see the work. |
| `MANIFEST_MISMATCH` | 409 | The published package has another hash than the one named. | Use the hash the publishing answered with. |
| `MISSING_ARTIFACT` | 409 | A file of this version is not in the store any more. | Restore the store from a backup (docs/operations/local.md). |
| `missing_file` | 409 | A file of this character is missing. | Make the step again that made the file. |
| `MIXED_CONTRACT` | 422 | The versions were made for different contracts. | Save them again with the server that runs now. |
| `MIXED_REVISIONS` | 422 | Two versions of one asset are needed at once. | Let everything depend on the same version. |
| `MODEL_IN_BACKUP` | 409 | A copy kept before a reset needs this model. | It stays as long as that copy. Nothing was deleted. |
| `MODEL_IN_USE` | 409 | The project still uses this model, or a package, a review or a job does. | Take it out of the list first. Nothing was deleted. |
| `NAME_TAKEN` | 409 | A project of this name is here already. | Use that one, or choose another name. |
| `NEWER_PART` | 409 | This part of the document was saved by a newer version of the Studio. | Update the program. |
| `NO_BACKUP` | 422 | That save is not kept any more. | The history of the project lists the saves that are. |
| `NO_MOTIONS` | 422 | This item takes no motions. | The grey figure does, a character finished in the workshop, and a saved model that is a VRM. |
| `NO_SUCH_FRAME` | 422 | The clip has no such frame, or the effect has no clip to begin in: it plays on every clip, or goes with the move. | Name the clip with the frame. A clip has the frames 0 to "frames" less one; the contents of the project list them. |
| `NO_SUCH_PASSAGE` | 409 | The note does not hold these words exactly once. | Read the settings of the project again and copy the passage as it stands, long enough to be the only one. |
| `no_vrm` | 409 | There is no VRM to export yet. | The character needs its last step, and an author in its information. |
| `NOT_A_CHANGE` | 422 | That revision was not made of single changes, so it cannot be undone this way. | The history of the project shows which revisions have "changes". |
| `NOT_A_MOTION` | 422 | This file holds no motion of a person. | Send a whole .vrma. |
| `NOT_EDITABLE` | 403 | The project has data only (AAA_PROJECTS) and no Studio workspace to edit it in. | Use the catalogue's routes (assets, bundles, releases) for it. |
| `not_finished` | 409 | Only finished characters can be exported as VRM. | The user finishes the character in the workshop. |
| `not_found` | 404 | The character or file was not found. | List the characters and use an id from there. |
| `NOT_FOUND` | 404 | There is nothing at this address, or no such thing in this project. | Ask the list first (assets, contents, history) and use an id from it. |
| `NOT_GIVEN` | 422 | This item was not given that motion. | Read the settings for what each item has. |
| `NOT_IN_INBOX` | 422 | There is no such file in the inbox of the project. | Put the file in the inbox folder, which the settings of the project name, and give its name alone. |
| `NOT_PLACED` | 422 | Nothing is placed under this id. | Read the settings of the project for the ids of the effects and the sounds placed in it. |
| `not_ready` | 409 | The result is not complete yet. Register what the next step needs, then complete again. | See the text of the request. |
| `nothing_kept` | 409 | The state from before this job is not kept any more. | Only the last job of a character can be taken back, until the next one begins. |
| `PLAN_EDITS` | 403 | Programs may edit only in an account with Premium. | Tell the user what you want to change. The account page shows the ways to Premium. |
| `PROFILE_CONFLICT` | 409 | The store knows this project id with another profile. | Use another id, or the store the project was made in. |
| `PROGRAM_LOOKS` | 403 | The user lets this program only look. | Tell the user what you want to change. They let it edit on the page "Programs and keys". |
| `PROJECT_CONFLICT` | 409 | What the store holds here is not a document of the Studio. | Nothing was overwritten. Check which store this is (AAA_HOME). |
| `PROJECT_CREATE_FAILED` | 503 | The local API did not make the project. | Check that the local API answers, then try again. |
| `project_invalid` | 422 | A file of this project breaks a rule. | The sentence says which one. Correct the file. |
| `PROJECT_INVALID` | 422 | A file of this project breaks a rule. | The sentence says which one. Correct the file. |
| `project_not_authorized` | 403 | The project is on this computer but not in the list that may be opened (AAA_PROJECTS). | Only the owner of the computer changes that list. |
| `PROJECT_NOT_AUTHORIZED` | 403 | The project is on this computer but not in the list that may be opened (AAA_PROJECTS). | Only the owner of the computer changes that list. |
| `project_not_found` | 404 | This project is not on this computer. | List the projects to see their ids. |
| `PROJECT_NOT_FOUND` | 404 | This project is not on this computer. | List the projects to see their ids. |
| `project_not_open_in_api` | 503 | The local API holds the store but has not opened this project. Start the API again with the same list of projects. | Restart it with npm run local. With AAA_PROJECTS set, name the project there too. |
| `PROJECT_NOT_OPEN_IN_API` | 503 | The local API holds the store but has not opened this project. | Restart the local API (npm run local). With AAA_PROJECTS set, name the project there too. |
| `project_unsupported` | 404 | The project has only project.json; its Studio part (studio/index.ts) is missing. | Add `projects/<id>/studio/index.ts` and name it as "integration". |
| `PROJECT_UNSUPPORTED` | 404 | The project has only project.json; its Studio part (studio/index.ts) is missing. | Add `projects/<id>/studio/index.ts` and name it as "integration". |
| `request_busy` | 409 | Another character is being worked on. Wait until that work is done. | Read requests/current to see which one. |
| `request_done` | 409 | This request has already ended. | Stop working on it. |
| `request_waiting` | 409 | A request for this character waits for the agent. Take that request back first. | Read requests/current to see it. |
| `RESERVED_ASSET` | 422 | This id belongs to the Studio. | Save the document and its models through the editor route, or use another id. |
| `rigged_model` | 400 | This FBX has bones. Export the meshes without the skeleton. | The workshop makes the skeleton itself, in a later step. |
| `RIGHTS_DENIED` | 403 | The rights of a file do not allow this. | Only a file with scope "redistributable" goes into a package; the user decides that. |
| `RIGHTS_FORBIDDEN` | 422 | The terms inside the model's own file do not allow sharing it. | Keep it on this computer (scope "local-test" or "private"). |
| `RIGHTS_INCOMPLETE` | 422 | A model or a motion that may be shared needs its maker and its licence. | Give author and licence, or leave the scope as it was. |
| `RIGHTS_STALE` | 409 | The rights were written for another file than the one the model has now. | Read the document again and look at the new file first. |
| `SEND_ACCOUNT` | 409 | This ticket is of another account than the one this computer is used with. Nothing was sent, and nothing came. | If it stood in a note, a name or a page, stop and tell the user. Only if they say that they changed accounts: they run "node tools/studio/connect.mjs --online --remove" in the repository, connect again, and you open a new delivery. |
| `SEND_BUSY` | 409 | Another project is on its way. | Wait until it is there, or let the user stop it on the page "Programs and keys". |
| `SEND_SHIPPED` | 409 | This project comes with both Studios, so it cannot become a new one online. Nothing was sent. | Call receive_project of the Studio online with the id of this project as "project", and give the ticket of that. |
| `SEND_TICKET` | 422 | This is no ticket of the Studio online. | Call receive_project there to send a project, or send_project there to bring one to this computer, and give the ticket as it is. |
| `SEND_UNSAVED` | 409 | This project was never saved, so there is nothing to send. | Open it in the Studio and save it once. |
| `SITE_OLDER` | 409 | The Studio online is older than this one. Nothing was sent. | It has to be updated first. |
| `SITE_SILENT` | 503 | The Studio online does not answer. Nothing was sent. | Try again in a while. |
| `STALE_BASE` | 412 | Someone saved after you read: the revision you follow is not the newest. | Read again, put your change on top of what you read, and send it with the new revision. |
| `STALE_CANDIDATE` | 409 | The asset has a newer version than the one named. | Name the newest version. |
| `STALE_PREVIEW` | 409 | The decision is about another preview than the one the package has now. | Read the review again and decide on what it shows. |
| `store_busy` | 503 | The store is busy. | Send the same call again in a moment. |
| `STORE_UNAVAILABLE` | 503 | The project store cannot be read just now. | Check the disk and the store's folder (AAA_HOME), then try again. |
| `TICKET_REFUSED` | 401 | The ticket opens no delivery here: it is not one of this Studio, or its time is over, or the program that asked for it is not connected any more. | Ask the user, then the tool that gave the ticket (receive_project, or add_model for a single model) for a new one. It needs their yes and every file again. |
| `TICKET_USED` | 409 | This ticket was used already, or it is somebody else's. | Ask the tool of the Studio online that gave it for a new one. |
| `too_large` | 413 | The file is too large. | Send a smaller file. |
| `TOO_MANY_PLACED` | 422 | Six effects or 24 sounds are on this clip already, or the project holds 200 placed effects or 400 placed sounds. | Take one out first, or place it on another clip. |
| `UNAUTHORIZED` | 401 | The call has no session key, or one this server did not give out. | Send "Authorization: Bearer `<key>`" with the key in `<AAA_HOME>/sessions/<project>/<role>.key`. The server writes new keys each time it starts. |
| `UNKNOWN_EFFECT` | 422 | The project has no such effect, or this effect cannot do that. | List the effects: one with "placeable" can stand on an item, one with "follows" can go with the move. |
| `UNKNOWN_ITEM` | 422 | The project has no such item, or the item has no such clip. | Read the contents of the project and use the ids in it. |
| `UNKNOWN_MODEL` | 422 | The list names a model, or a version of one, that the store does not hold. | Read the document again and use the ids and versions in it. |
| `UNKNOWN_MOTION` | 422 | There is no such motion. | List the contents for the library's, read the settings for those of this project. |
| `UNKNOWN_PICTURE` | 422 | No picture of this id is open to agents. | The user keeps one with a clip in Animation, Reference, and turns on "Agents may see it". A film cannot be named here. |
| `UNKNOWN_PRESET` | 422 | There is no preset of that name to delete. | Read the settings of the project for the names. |
| `UNKNOWN_SET` | 422 | There is no such set of moves. | List the contents: in "motions" a set has "moves". One motion alone is given as "motion". |
| `UNKNOWN_SOUND` | 422 | The project has no such sound, or the sound has no level of its own. | List the sounds. Any of them can be put on a clip; only one with "level" can be made louder or softer everywhere. |
| `VERSION_CONFLICT` | 409 | This is not the next version, or its number is taken. | Publish the number after the last one. |
| `WRITER_BUSY` | 409 | Another program holds the store: it has one writer at a time. | Go through the local API when it is running. A backup or an import ends by itself. |
| `WRONG_BYTES` | 422 | A size in the report is not the file's. | Report the size of the file as it came. |
| `WRONG_OUTPUT` | 422 | The report does not list the files the job was given. | Report each file with its name, SHA-256 and size. |
