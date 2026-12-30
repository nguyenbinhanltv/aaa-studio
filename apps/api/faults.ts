// Every refusal of the API, in one place: the status a code answers with, what happened, and what to do about it. The
// store's server (server.ts), the Studio's server (tools/vite-project.ts, project-scope.ts), the hosted one (apps/host)
// and the workshop (avatar/server-api.mjs) answer from here, so a code has one status everywhere, and the API's page of
// refusals (docs/reference/http-api/refusals.md) lists the same words. The Studio shows its own words, in the reader's language, by code
// (apps/studio/project/errors.ts, apps/studio/avatar/api.ts).
//
// No dependency, not even Node's: the Vite configuration bundles this file.
export interface Refusal {
  status: number
  /** What happened. */
  message: string
  /** What the caller can do. */
  hint: string
}
type Row = [status: number, message: string, hint: string]

const FAULTS = {
  // Who asks, and how.
  BAD_ORIGIN: [403, 'The call did not come to this server by its own address, or came from a page of another site.', 'Call http://127.0.0.1:<port> itself, without an Origin header.'],
  UNAUTHORIZED: [401, 'The call has no session key, or one this server did not give out.', 'Send "Authorization: Bearer <key>" with the key in <AAA_HOME>/sessions/<project>/<role>.key. The server writes new keys each time it starts.'],
  FORBIDDEN: [403, 'This key, or this caller, may not make this call.', 'See who may make it in the description of the API. The Studio\'s own routes answer only this computer, and want the header X-Studio: 1.'],
  BAD_METHOD: [405, 'This address does not take this method.', 'See its methods in the description of the API.'],
  BAD_TYPE: [415, 'The body is not marked as JSON.', 'Send "Content-Type: application/json", with nothing after it.'],
  JSON_LIMIT: [413, 'The data is too much to open: its description is too large, is made of too many pieces, or they stand too deep in each other.', 'What the Studio itself makes is far below this limit. Send less at once, or export the model with fewer nodes and nothing extra.'],
  BAD_INPUT: [422, 'The data does not have the form this address takes.', 'See fieldErrors for the fields. Compare with the example in the description of the API. A write with an owner key also needs the header Idempotency-Key.'],
  BODY_LIMIT: [413, 'The body is larger than this address takes.', 'Send less in one call: one model at a time, or a smaller file.'],
  BAD_ACTION: [422, 'A worker\'s attempt has no such action.', 'Use input, heartbeat, complete, fail or cancel.'],
  NOT_FOUND: [404, 'There is nothing at this address, or no such thing in this project.', 'Ask the list first (assets, contents, history) and use an id from it.'],
  KEY_CONFLICT: [409, 'This Idempotency-Key was used before, for another call.', 'Use a new key for a new write. Repeat a key only to repeat the very same call.'],
  BASE_REQUIRED: [412, 'The write does not say which revision it follows.', 'Send If-Match: "<n>" with the same number as "base": the head you read, 0 for the first.'],
  STALE_BASE: [412, 'Someone saved after you read: the revision you follow is not the newest.', 'Read again, put your change on top of what you read, and send it with the new revision.'],

  // The store.
  BUSY: [409, 'Another write is going on in the store.', 'Wait a moment and send the same call again.'],
  WRITER_BUSY: [409, 'Another program holds the store: it has one writer at a time.', 'Go through the local API when it is running. A backup or an import ends by itself.'],
  DISK_FULL: [507, 'The disk has less than 128 MB left, or is full.', 'Free some space, then send the call again. Nothing was written.'],
  STORE_UNAVAILABLE: [503, 'The project store cannot be read just now.', 'Check the disk and the store\'s folder (AAA_HOME), then try again.'],
  PROJECT_NOT_OPEN_IN_API: [503, 'The local API holds the store but has not opened this project.', 'Restart the local API (npm run local). With AAA_PROJECTS set, name the project there too.'],
  INTERNAL: [500, 'Something went wrong in the server.', 'Try again. If it stays, see the server\'s output.'],
  MISSING_ARTIFACT: [409, 'A file of this version is not in the store any more.', 'Restore the store from a backup (docs/operations/local.md).'],
  CHECKSUM_FAILED: [409, 'A file in the store does not have the content it was saved with.', 'Restore the store from a backup (docs/operations/local.md).'],
  UNSAFE_PATH: [422, 'A folder on the way to the store is a link.', 'Set AAA_HOME to a real folder.'],
  USE_LOCAL_DIRECTORY_OUTSIDE_REPO: [422, 'The store may not lie inside the program\'s folder or on a network drive.', 'Set AAA_HOME to a folder on this computer, outside the repository.'],
  SHORT_WRITE: [422, 'The disk did not take the whole file.', 'Check the disk, then try again.'],
  SQLITE_CONFIG: [422, 'The database did not take its settings.', 'Check that the store\'s folder is on a normal local disk.'],
  NEWER_SCHEMA: [422, 'The store was last opened by a newer version of the program.', 'Update the program.'],
  MIGRATION_GAP: [422, 'The store lacks a step of its own history.', 'Restore the store from a backup.'],
  MIGRATION_CHANGED: [422, 'A step of the store\'s history is not the one it was made with.', 'Restore the program\'s .sql files, or the store from a backup.'],

  // Projects.
  BAD_PROJECT_ID: [400, 'The project id is not valid.', 'Use a to z, 0 to 9, - and _, up to 64 characters. List the projects to see their ids.'],
  PROJECT_NOT_FOUND: [404, 'This project is not on this computer.', 'List the projects to see their ids.'],
  PROJECT_UNSUPPORTED: [404, 'The project has only project.json; its Studio part (studio/index.ts) is missing.', 'Add projects/<id>/studio/index.ts and name it as "integration".'],
  PROJECT_INVALID: [422, 'A file of this project breaks a rule.', 'The sentence says which one. Correct the file.'],
  PROJECT_NOT_AUTHORIZED: [403, 'The project is on this computer but not in the list that may be opened (AAA_PROJECTS).', 'Only the owner of the computer changes that list.'],
  NOT_EDITABLE: [403, 'The project has data only (AAA_PROJECTS) and no Studio workspace to edit it in.', 'Use the catalogue\'s routes (assets, bundles, releases) for it.'],
  CAPABILITY_MISSING: [404, 'The project does not have what this tool needs.', 'Name the capability in projects/<id>/project.json if the project should have it.'],
  PROJECT_CREATE_FAILED: [503, 'The local API did not make the project.', 'Check that the local API answers, then try again.'],
  PROFILE_CONFLICT: [409, 'The store knows this project id with another profile.', 'Use another id, or the store the project was made in.'],
  PROJECT_CONFLICT: [409, 'What the store holds here is not a document of the Studio.', 'Nothing was overwritten. Check which store this is (AAA_HOME).'],
  UNKNOWN_ITEM: [422, 'The project has no such item, or the item has no such clip.', 'Read the contents of the project and use the ids in it.'],

  // The working document.
  UNKNOWN_MODEL: [422, 'The list names a model, or a version of one, that the store does not hold.', 'Read the document again and use the ids and versions in it.'],
  BAD_MODEL: [422, 'The saved file of this model cannot be read.', 'Upload the model again, or go back to an earlier version of it.'],
  INVALID_GLB: [422, 'The file is not a GLB or VRM (glTF 2.0, binary).', 'Export it again as a binary .glb or .vrm.'],
  EXTERNAL_URI: [422, 'The model points at files outside itself.', 'Export it with every buffer and texture inside the one file.'],
  BAD_VIDEO: [422, 'The file is no video (MP4, WebM) and no picture (PNG, JPEG, WebP).', 'Save it as one of those and send it again; a picture with at most 8192 px a side.'],
  UNKNOWN_PICTURE: [422, 'No picture of this id is open to agents.', 'The user keeps one with a clip in Animation, Reference, and turns on "Agents may see it". A film cannot be named here.'],
  REFERENCES_FULL: [409, 'The project keeps a video or a picture with 500 clips already.', 'Take one away first.'],
  BAD_PICTURE: [422, 'The picture is not a PNG, JPEG or WebP.', 'Send one of those, up to 1 MB.'],
  MODEL_IN_USE: [409, 'The project still uses this model, or a package, a review or a job does.', 'Take it out of the list first. Nothing was deleted.'],
  MODEL_IN_BACKUP: [409, 'A copy kept before a reset needs this model.', 'It stays as long as that copy. Nothing was deleted.'],
  RIGHTS_INCOMPLETE: [422, 'A model or a motion that may be shared needs its maker and its licence.', 'Give author and licence, or leave the scope as it was.'],
  RIGHTS_FORBIDDEN: [422, 'The terms inside the model\'s own file do not allow sharing it.', 'Keep it on this computer (scope "local-test" or "private").'],
  RIGHTS_STALE: [409, 'The rights were written for another file than the one the model has now.', 'Read the document again and look at the new file first.'],
  BAD_EXTENSION: [422, 'A tool\'s part of the document is not valid.', 'A part is { version, data } under an id such as "effects.levels", and data is plain JSON.'],
  EXTENSION_LIMIT: [413, 'The document has too many parts, or one of them is too large.', 'Up to 64 parts of 500,000 characters each, and 64,000 for one entry of "motion.given".'],
  EXTENSION_CONFLICT: [422, 'A part came twice with two different changes: in "extensions" and in its old field.', 'Send it once, in "extensions".'],
  BACKUP_FAILED: [503, 'The copy that is kept before a reset could not be written.', 'The document is unchanged. Check the disk, then try again.'],
  NO_BACKUP: [422, 'That save is not kept any more.', 'The history of the project lists the saves that are.'],

  // What an agent changes (changes.ts).
  AGENTS_LOOK_ONLY: [403, 'The user lets agents only look at this project.', 'Tell the user what you want to change. They allow it in the Studio, in the panel Assets of this project: Agents, "May edit".'],
  UNKNOWN_SOUND: [422, 'The project has no such sound, or the sound has no level of its own.', 'List the sounds. Any of them can be put on a clip; only one with "level" can be made louder or softer everywhere.'],
  UNKNOWN_PRESET: [422, 'There is no preset of that name to delete.', 'Read the settings of the project for the names.'],
  FIXED_LOOK: [422, 'This effect has no colours or numbers of its own to change.', 'Its size on an item is the "scale" where it is placed. For another colour offer the user an effect with "colors" in the list of effects.'],
  UNKNOWN_EFFECT: [422, 'The project has no such effect, or this effect cannot do that.', 'List the effects: one with "placeable" can stand on an item, one with "follows" can go with the move.'],
  NOT_PLACED: [422, 'Nothing is placed under this id.', 'Read the settings of the project for the ids of the effects and the sounds placed in it.'],
  NO_SUCH_FRAME: [422, 'The clip has no such frame, or the effect has no clip to begin in: it plays on every clip, or goes with the move.', 'Name the clip with the frame. A clip has the frames 0 to "frames" less one; the contents of the project list them.'],
  TOO_MANY_PLACED: [422, 'Six effects or 24 sounds are on this clip already, or the project holds 200 placed effects or 400 placed sounds.', 'Take one out first, or place it on another clip.'],
  NO_SUCH_PASSAGE: [409, 'The note does not hold these words exactly once.', 'Read the settings of the project again and copy the passage as it stands, long enough to be the only one.'],
  UNKNOWN_MOTION: [422, 'There is no such motion.', 'List the contents for the library\'s, read the settings for those of this project.'],
  UNKNOWN_SET: [422, 'There is no such set of moves.', 'List the contents: in "motions" a set has "moves". One motion alone is given as "motion".'],
  HAS_BY_ITSELF: [409, 'Every character has this motion by itself.', 'Play it: the clip is called the same. For another one like it, give a text.'],
  NO_MOTIONS: [422, 'This item takes no motions.', 'The grey figure does, a character finished in the workshop, and a saved model that is a VRM.'],
  NOT_GIVEN: [422, 'This item was not given that motion.', 'Read the settings for what each item has.'],
  NOT_A_MOTION: [422, 'This file holds no motion of a person.', 'Send a whole .vrma.'],
  NOT_IN_INBOX: [422, 'There is no such file in the inbox of the project.', 'Put the file in the inbox folder, which the settings of the project name, and give its name alone.'],
  NEWER_PART: [409, 'This part of the document was saved by a newer version of the Studio.', 'Update the program.'],
  NOT_A_CHANGE: [422, 'That revision was not made of single changes, so it cannot be undone this way.', 'The history of the project shows which revisions have "changes".'],
  ALREADY_UNDONE: [409, 'Everything that revision changed is as it was before.', 'Nothing to do.'],
  CHANGED_SINCE: [409, 'Everything that revision changed was changed again since.', 'Nothing was undone. Look at the settings of the project and make the change you want.'],
  NAME_TAKEN: [409, 'A project of this name is here already.', 'Use that one, or choose another name.'],

  // The catalogue.
  RESERVED_ASSET: [422, 'This id belongs to the Studio.', 'Save the document and its models through the editor route, or use another id.'],
  EMPTY_FILE: [422, 'A file of the version is empty.', 'Send its content as base64.'],
  DUPLICATE_FILE: [422, 'Two files have the same name.', 'Give each file of a version, and of what it depends on, a name of its own.'],
  DUPLICATE_DEPENDENCY: [422, 'The version names one dependency twice.', 'Name each dependency once.'],
  DEPENDENCY_CYCLE: [422, 'The versions depend on each other in a circle.', 'Take one of the dependencies out.'],
  MIXED_REVISIONS: [422, 'Two versions of one asset are needed at once.', 'Let everything depend on the same version.'],
  MIXED_CONTRACT: [422, 'The versions were made for different contracts.', 'Save them again with the server that runs now.'],
  RIGHTS_DENIED: [403, 'The rights of a file do not allow this.', 'Only a file with scope "redistributable" goes into a package; the user decides that.'],
  STALE_CANDIDATE: [409, 'The asset has a newer version than the one named.', 'Name the newest version.'],

  // Packages, jobs and the worker.
  STALE_PREVIEW: [409, 'The decision is about another preview than the one the package has now.', 'Read the review again and decide on what it shows.'],
  CONTENT_REQUIRED: [409, 'The content has not been approved yet.', 'The user approves the content first, then the publishing.'],
  APPROVAL_REQUIRED: [409, 'The package has not been approved for publishing.', 'The user approves the content, then the publishing.'],
  APPROVAL_CHANGED: [409, 'An approval changed while the package was being published.', 'Read the review again, then publish again.'],
  VERSION_CONFLICT: [409, 'This is not the next version, or its number is taken.', 'Publish the number after the last one.'],
  MANIFEST_MISMATCH: [409, 'The published package has another hash than the one named.', 'Use the hash the publishing answered with.'],
  BAD_PATH: [422, 'A file of the package has a name that is not allowed.', 'Use a to z, 0 to 9, - and _, and one extension.'],
  EXTRA_FILE: [422, 'The published folder holds a file the package does not name.', 'Restore the store from a backup.'],
  CANCELLING: [409, 'The job is being stopped.', 'End the attempt with "cancel".'],
  LEASE_LOST: [409, 'The attempt is over, or its time ran out.', 'Claim a job again.'],
  WRONG_OUTPUT: [422, 'The report does not list the files the job was given.', 'Report each file with its name, SHA-256 and size.'],
  WRONG_BYTES: [422, 'A size in the report is not the file\'s.', 'Report the size of the file as it came.'],

  // The finished characters.
  BAD_AVATAR: [422, 'A character has an id that is not one.', 'An id is c_ and eight letters or digits.'],
  BAD_VERSION: [422, 'The version is not a whole number from 1.', 'Use a number from the list of versions.'],

  CHARACTER_BUSY: [409, 'An agent works on this character just now, for a request of the workshop.', 'Wait until the request is done, or stop it in the workshop.'],
  CHARACTER_BROKEN: [409, 'The character cannot be read: its project.json, or a file it names, is missing or damaged.', 'Open it in the workshop, which names the file.'],

  // What an account of the hosted Studio may hold (plans.ts).
  SIGN_IN: [401, 'Nobody is signed in.', 'Open /sign-in in the browser and sign in.'],
  PLAN_STORAGE: [409, 'The storage of this account is full.', 'Delete models for good or characters that are not needed, then send the call again. Nothing was saved.'],
  PLAN_PROJECTS: [409, 'This account has as many projects as its plan allows.', 'The account page shows the plan and what is in use. Nothing was made.'],
  PLAN_CHARACTERS: [409, 'This account has as many characters in the workshop as its plan allows.', 'Delete one first. Nothing was made.'],
  PLAN_FILE: [413, 'The file is larger than the plan of this account allows.', 'Send a smaller file.'],
  PLAN_TODAY: [429, 'This account sent as much today as it may in one day.', 'Go on tomorrow. What was saved before stays.'],
  PLAN_LINKS: [409, 'This account has as many links to look as its plan allows.', 'Remove one on the page "Sharing" first.'],
  PLAN_MEMBERS: [409, 'As many people edit this project, or are invited to, as the plan allows.', 'Remove one on the page "Sharing" first. Without Premium nobody else can be let in to edit.'],
  PLAN_KEYS: [409, 'This account has as many keys as its plan allows.', 'Remove one on the page "Programs and keys" first.'],

  // Its programs: the personal API and /mcp (programs.ts).
  KEY_REFUSED: [401, 'The key is not one of this Studio, was removed, or its time is over.', 'Send "Authorization: Bearer <key>" with a key from the page "Programs and keys". A key opens /api/v1 and nothing else.'],
  TOKEN_REFUSED: [401, 'The program is not connected to an account of this Studio, or not any more.', 'Connect it again. A key for /api/v1 does not open this address.'],
  PROGRAM_LOOKS: [403, 'The user lets this program only look.', 'Tell the user what you want to change. They let it edit on the page "Programs and keys".'],
  PLAN_EDITS: [403, 'Programs may edit only in an account with Premium.', 'Tell the user what you want to change. The account page shows the ways to Premium.'],
  ALL_PROJECTS: [403, 'This program was given some projects, and a new one would not be among them.', 'Let the user make it, or give the program all projects on the page "Programs and keys".'],
  CALLS_USED_UP: [429, 'The programs of this account made all the calls its plan allows for one day.', 'Go on tomorrow: the count begins again at midnight in Vietnam (UTC+7). The page "Programs and keys" shows it.'],
  TOO_FAST: [429, 'The programs of this account call too often: more than 120 times in a minute.', 'Wait for the time in Retry-After, then go on more slowly.'],

  // A project on its way from another Studio (delivery.ts, deliveries.ts).
  TICKET_REFUSED: [401, 'The ticket opens no delivery here: it is not one of this Studio, or its time is over, or the program that asked for it is not connected any more.', 'Ask the user, then the tool that gave the ticket (receive_project, or add_model for a single model) for a new one. It needs their yes and every file again.'],
  DELIVERY_OPEN: [409, 'A project is on its way to or from this account just now.', 'Wait until it is done, or let the user stop it on the page "Programs and keys".'],
  DELIVERY_OVER: [409, 'This delivery is over: the user said no or stopped it, a new one took its place, or what came could not be read there.', 'Nothing was made. Ask the user before you begin a new one.'],
  DELIVERY_GONE: [404, 'There is no such delivery in this account.', 'One that came to nothing is forgotten after a night, and no project was made. Ask the user before you begin a new one.'],
  DELIVERY_WAITS: [409, 'The user has not said yes to this delivery.', 'Give them the link "page" from the answer of the delivery, and go on when its state is "agreed".'],
  MODELS_FULL: [422, 'The project has 100 saved models, the most that one can hold.', 'Let the user delete one in Assets, then do the same again.'],
  DELIVERY_KIND: [409, 'This ticket is for something else.', 'One from add_model brings the file of one model, with the command that came with it. One from receive_project of the Studio online brings a whole project there, with send_project of the computer. One from send_project of the Studio online brings one to the computer, with receive_project of the computer.'],
  DELIVERY_AGREED: [409, 'The user said yes to another list than this one.', 'Send what they agreed to. For another list ask them to stop this delivery on its page, then begin a new one.'],
  DELIVERY_UNLISTED: [404, 'This file is not on the list of the delivery.', 'Send the files that "missing" names.'],
  DELIVERY_FILE: [422, 'The file is not the one on the list: its size or its SHA-256 is another.', 'Send the file as it was when the list was made. If it has changed since, ask the user to stop this delivery on its page, then begin a new one.'],
  DELIVERY_FILES: [409, 'Files of the list are not here yet.', 'Send the ones "missing" names, then finish again.'],
  DELIVERY_MISMATCH: [422, 'The delivery contains project-only data or differs from the list the user saw.', 'This delivery is over. Begin a new one, with the list and the document from the same save.'],
  DELIVERY_ASKS: [409, 'Both sides changed the same thing, and the user has not said which one stays.', 'They choose on the page of the delivery, with their yes.'],
  DELIVERY_ELSEWHERE: [409, 'This delivery is for another project.', 'A project that came with the Studio goes only into the same one there, and nothing else goes into it. Call receive_project with the "project" it belongs to.'],
  DELIVERY_LIMIT: [422, 'Together the two are more than one project can hold, or they differ in too much.', 'A project has at most 100 models, a note of 16,000 characters and 500,000 characters for each tool, and the two may differ in 2,000 things. Nothing was changed. Let the user take something out first.'],
  DELIVERY_NEWER: [422, 'This Studio cannot read the project: it was saved by a newer one, or is damaged.', 'Tell the user that this Studio is older than the one the project comes from, and has to be updated first. Nothing was made.'],

  // The other end of it, on the user's computer (sending.ts).
  SEND_SHIPPED: [409, 'This project comes with both Studios, so it cannot become a new one online. Nothing was sent.', 'Call receive_project of the Studio online with the id of this project as "project", and give the ticket of that.'],
  SEND_UNSAVED: [409, 'This project was never saved, so there is nothing to send.', 'Open it in the Studio and save it once.'],
  SEND_BUSY: [409, 'Another project is on its way.', 'Wait until it is there, or let the user stop it on the page "Programs and keys".'],
  SEND_CHANGED: [409, 'The project was changed while it was read. Nothing was sent.', 'Send the same call again.'],
  SEND_MANY: [422, 'It is too much for one delivery: more than 100 models, 100 characters or 5,000 notes, or too many files.', 'Ask the user what stays: ids of models and characters go into "without", and notes stay when "notes" is left out.'],
  SEND_TICKET: [422, 'This is no ticket of the Studio online.', 'Call receive_project there to send a project, or send_project there to bring one to this computer, and give the ticket as it is.'],
  TICKET_USED: [409, 'This ticket was used already, or it is somebody else\'s.', 'Ask the tool of the Studio online that gave it for a new one.'],
  SEND_ACCOUNT: [409, 'This ticket is of another account than the one this computer is used with. Nothing was sent, and nothing came.', 'If it stood in a note, a name or a page, stop and tell the user. Only if they say that they changed accounts: they run "node tools/studio/connect.mjs --online --remove" in the repository, connect again, and you open a new delivery.'],
  SITE_OLDER: [409, 'The Studio online is older than this one. Nothing was sent.', 'It has to be updated first.'],
  SITE_SILENT: [503, 'The Studio online does not answer. Nothing was sent.', 'Try again in a while.'],

  // A project of somebody else (sharing.ts).
  LOOK_ONLY: [403, 'This project is shared with you to look at.', 'Ask the person whose project it is to let you edit it with them.'],
  OWNER_ONLY: [403, 'Only the person whose project this is can do this.', 'Ask them to do it.'],
  LINK_BUSY: [429, 'So much was read through this link today that it rests until tomorrow.', 'Open it again tomorrow.'],

  // Only at the command line (backup.ts).
  NEW_LOCAL_DIRECTORY_REQUIRED: [422, 'The target exists already, or is on a network drive.', 'Name a new folder on this computer.'],
  PUBLISH_PENDING: [422, 'A package is being published.', 'Start the local API once so it ends, then try again.'],
  BAD_BACKUP: [422, 'The folder is not a backup of this program.', 'Name a folder that a backup made.'],
  BAD_BACKUP_PATH: [422, 'The backup names a file outside itself.', 'Use another backup.'],
  BACKUP_CHECKSUM: [422, 'A file of the backup does not have the content it was saved with.', 'Use another backup.'],
  BAD_BYTES: [422, 'A file has another size than the store says.', 'Restore the store from a backup.'],
  INTEGRITY_FAILED: [422, 'The database is damaged.', 'Restore the store from a backup.'],
  RESTORE_MISMATCH: [422, 'What was restored is not what the backup holds.', 'Use another backup.'],
  NO_DATABASE: [422, 'There is no store here to copy.', 'Set AAA_HOME to the folder of the store.'],
} satisfies Record<string, Row>

/** The workshop's codes: the engine it is made of answers { error: { code, message, hint } }, in lower case. */
const WORKSHOP = {
  bad_request: [400, 'The request is not valid.', 'Compare the body with the example in the description of the API.'],
  bad_model: [400, 'This file cannot be read as a model. Export a binary FBX (7.4 or newer) with one or more meshes.', 'Send the bytes of the FBX itself.'],
  rigged_model: [400, 'This FBX has bones. Export the meshes without the skeleton.', 'The workshop makes the skeleton itself, in a later step.'],
  invalid_name: [400, 'Enter a name of 1 to 200 characters.', 'Send { "name": "…" }.'],
  invalid_setting: [400, 'This setting value is not valid.', 'Read the settings to see their names and values.'],
  invalid_kit: [400, 'This file cannot be imported as a Charakuru kit (.charakit).', 'Send the bytes of a file that export.charakit gave.'],
  invalid_image: [400, 'This picture cannot be read. Choose a PNG, JPEG or WebP picture of at most 8192 px a side.', 'Send the bytes of the picture itself.'],
  invalid_thumbnail: [400, 'Choose an image (PNG, JPEG, WebP, GIF) or a video (MP4, WebM) for the thumbnail.', 'Send the bytes of the file itself.'],
  invalid_project: [400, 'The character data to save is not valid.', 'Read the character again and change only what the step makes.'],
  forbidden: [403, 'This file cannot be opened.', 'A character serves only the files it lists. A write from the Studio\'s server wants the header X-Studio: 1.'],
  hosted: [403, 'This step runs on your own machine, not on the server.', 'Open the project in the Studio on your own machine.'],
  not_found: [404, 'The character or file was not found.', 'List the characters and use an id from there.'],
  method_not_allowed: [405, 'This operation is not supported.', 'See the methods of this address in the description of the API.'],
  busy: [409, 'Another save is in progress. Please try again in a moment.', 'Send the same call again.'],
  conflict: [409, 'The character was changed by another operation. Reload and try again.', 'Read the character again first.'],
  in_use: [409, 'Some files are in use, so the character could not be deleted. Close other apps (such as Blender) and try again.', 'Nothing was deleted.'],
  not_finished: [409, 'Only finished characters can be exported as VRM.', 'The user finishes the character in the workshop.'],
  no_vrm: [409, 'There is no VRM to export yet.', 'The character needs its last step, and an author in its information.'],
  missing_file: [409, 'A file of this character is missing.', 'Make the step again that made the file.'],
  locked: [409, 'The agent is working on this character. It cannot be changed until the work is done or stopped.', 'Read requests/current to see the work.'],
  request_busy: [409, 'Another character is being worked on. Wait until that work is done.', 'Read requests/current to see which one.'],
  cancelled: [409, 'Stopped. The user stopped this request in the app.', 'Stop working on it.'],
  request_done: [409, 'This request has already ended.', 'Stop working on it.'],
  not_ready: [409, 'The result is not complete yet. Register what the next step needs, then complete again.', 'See the text of the request.'],
  bad_stage: [409, 'This request cannot do that now.', 'Read the character, or requests/current, to see the step it is at.'],
  nothing_kept: [409, 'The state from before this job is not kept any more.', 'Only the last job of a character can be taken back, until the next one begins.'],
  request_waiting: [409, 'A request for this character waits for the agent. Take that request back first.', 'Read requests/current to see it.'],
  too_large: [413, 'The file is too large.', 'Send a smaller file.'],
  broken: [422, 'The character data cannot be read.', 'Restore the character from an export or a backup.'],
  broken_file: [422, 'A file of this character is damaged.', 'Make the step again that made the file.'],
  broken_motions: [422, 'The list of the project\'s motions cannot be read. Nothing was changed.', 'It is motions/motions.json in the folder of the project\'s characters; the files beside it are still there. Put it right by hand, or bring it back from a backup.'],
  internal: [500, 'Something went wrong. Please try again.', 'If it stays, see the server\'s output.'],
  store_busy: [503, 'The store is busy.', 'Send the same call again in a moment.'],
  project_not_open_in_api: [503, 'The local API holds the store but has not opened this project. Start the API again with the same list of projects.', 'Restart it with npm run local. With AAA_PROJECTS set, name the project there too.'],
} satisfies Record<string, Row>

export type Code = keyof typeof FAULTS
export type WorkshopCode = keyof typeof WORKSHOP

const known = (code: unknown): code is Code => typeof code === 'string' && Object.hasOwn(FAULTS, code)
const refusal = ([status, message, hint]: Row): Refusal => ({ status, message, hint })
export const refusalOf = (code: Code) => refusal(FAULTS[code])
/** A refusal of the workshop; the registry's decision on a project comes there in lower case. */
export const workshopRefusal = (code: string): Refusal | undefined => {
  const upper = code.toUpperCase()
  return Object.hasOwn(WORKSHOP, code) ? refusal(WORKSHOP[code as WorkshopCode]) : known(upper) ? refusalOf(upper) : undefined
}
export const CODES = Object.keys(FAULTS) as Code[]
export const WORKSHOP_CODES = Object.keys(WORKSHOP) as WorkshopCode[]

export interface Failure extends Refusal {
  code: Code
  /** The fields a body or a query got wrong. */
  fields: PropertyKey[][]
}
/** What an error means to the caller; undefined for one this table does not know. */
export function failureOf(error: unknown): Failure | undefined {
  const e = error as { name?: string; message?: string; code?: string; errcode?: number; said?: string; issues?: { path: PropertyKey[]; message: string }[] } | undefined
  const as = (code: Code, message = refusalOf(code).message, fields: PropertyKey[][] = []): Failure => ({ ...refusalOf(code), code, message, fields })
  if (e?.name === 'ZodError' && e.issues) {
    const [first] = e.issues
    // Where the form was known, wrong.ts has said what to send instead (form.ts).
    return as('BAD_INPUT', `${refusalOf('BAD_INPUT').message} ${e.said ?? `${first.path.length ? first.path.join('.') + ': ' : ''}${first.message}.`}`, e.issues.map((i) => i.path))
  }
  if (error instanceof SyntaxError) return as('BAD_INPUT', 'The body is not JSON.')
  if (known(e?.code)) return as(e.code, e.message)
  if (known(e?.message)) return as(e.message, e.said)
  if (e?.code === 'ENOSPC' || e?.errcode === 13) return as('DISK_FULL')
  if (e?.errcode === 5) return as('BUSY')
  // PostgreSQL's own codes: a full disk; and somebody else first, no answer in time, or no database there just now.
  if (e?.code === '53100') return as('DISK_FULL')
  if (e?.code === '22021' || e?.code === '22P05') return as('BAD_INPUT') // a character it does not keep: NUL
  if (/^(08...|40001|40P01|53300|55P03|57...)$/.test(e?.code ?? '') || ['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT'].includes(e?.code ?? '')) return as('BUSY')
}
